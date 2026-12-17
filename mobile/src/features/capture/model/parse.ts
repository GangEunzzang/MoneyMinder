import {
  APPROVAL_WORDS,
  CANCEL_WORDS,
  DEBIT_CARD_WITHDRAWAL,
  FOOTER_NOISE,
  FOREIGN_CURRENCIES,
  ISSUER_ATTACHED,
  ISSUER_SUFFIX,
  ISSUER_TAIL,
  ISSUERS,
  type IssuerId,
  type IssuerPattern,
  issuerByPackage,
  NOT_THE_AMOUNT,
  PLAIN_WITHDRAWAL,
  REJECT,
  SENTENCE_NOISE,
} from './patterns';

export type RawMessage = {
  /** Android 는 알림을 띄운 앱의 패키지. 붙여넣기·문자는 비운다. */
  sender?: string | null;
  title?: string | null;
  body: string;
  receivedAt: Date;
  /**
   * 받은 시각을 믿을 수 있는가. 알림은 도착 시각이 고정이라 믿는다.
   * 붙여넣기는 "지금"이라 믿지 않는다 — 시각 없는 문구를 두 번 붙이면 키가 달라진다.
   */
  receivedAtExact?: boolean;
};

export type ParsedPayment = {
  kind: 'approval' | 'cancel';
  issuer: IssuerId;
  issuerLabel: string;
  /** 원화 금액. 해외 결제처럼 원화가 없으면 null. */
  amount: number | null;
  foreign: { currency: string; amount: number } | null;
  merchant: string;
  /** 카드 끝자리. 가려져 오면 `1*3*` 그대로다. */
  cardSuffix: string | null;
  /** 결제수단과 맞춰 보는 표시. `신한 1234` */
  cardLabel: string;
  /** 0 이면 일시불·체크. */
  installmentMonths: number;
  /** 체크카드는 일시불 · 할부가 없다. 문구로 가를 수 없으면 null. */
  cardType: 'check' | 'credit' | null;
  /** YYYY-MM-DDTHH:mm:00, 기기 시간대. */
  occurredAt: string;
  /** 문구에 시각이 없어 받은 시각으로 대신했다. */
  timeEstimated: boolean;
  confidence: 'high' | 'low';
  captureKey: string;
};

function cardTypeOf(text: string): ParsedPayment['cardType'] {
  if (/체크/.test(text)) return 'check';
  if (/신용|일시불|할부|\d{1,2}\s*개월/.test(text)) return 'credit';

  return null;
}

export type ParseFailure = 'empty' | 'rejected' | 'no-issuer' | 'no-amount' | 'not-payment';

export type ParseResult =
  | { ok: true; payment: ParsedPayment }
  | { ok: false; reason: ParseFailure; rule?: string };

const GAP = '\n';

const NAME_TOKEN = /(^|[\s)\]])(?:[가-힣*]{1,5}님|[가-힣]{2,4} 님|[가-힣]{1,2}\*[가-힣*]{0,2}|\*{2,4})(?=$|[\s.,(/])/gm;
const DATE_TIME = /(\d{1,2})[/.](\d{1,2})\s+(\d{1,2}):(\d{2})/;
const DATE_TIME_KO = /(\d{1,2})월\s*(\d{1,2})일\s+(\d{1,2}):(\d{2})/;
const TIME_ONLY = /(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])/;
const WON_AMOUNT = /(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d{1,9})\s*원/;
const BARE_AMOUNT = /^[ \t]*(\d{1,3}(?:,\d{3})+|\d{3,9})[ \t]*$/m;
const ACCOUNT_MASK = /\d+\*{2,}\d+/g;
const MASKED_SUFFIX = /(?<![\d,*])(\d\*\d\*|\*\d\*\d|\d\*\*\d|\*\*\d\d)(?![\d,*])/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function normalize(raw: RawMessage): string {
  return [raw.title, raw.body]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join('\n')
    .replace(/\r/g, '')
    .replace(/[　 ]/g, ' ')
    .replace(/[⎸│｜]/g, '\n')
    .replace(/[\[(](?:Web|국외|국제)발신[\])]/g, '')
    .trim();
}

function issuerRegex(issuer: IssuerPattern, flags: string): RegExp {
  const names = `(?:${issuer.names.join('|')})`;

  // 붙여 쓴 `삼성카드` 뒤가 띄어쓰기면 거기까지가 카드사다. 이 갈래가 없으면 뒤 낱말이 ISSUER_TAIL 에 없을 때 `카드` 가 가맹점에 남는다.
  return new RegExp(
    `(?:${names}${ISSUER_ATTACHED}(?:[ \\t]+${ISSUER_ATTACHED})*(?=\\s|$)|${names}${ISSUER_SUFFIX}${ISSUER_TAIL})`,
    flags,
  );
}

/** 가장 먼저 나온 카드사를 고른다. `농협BC` 는 농협이다. */
function findIssuer(text: string): IssuerPattern | null {
  let best: { issuer: IssuerPattern; index: number } | null = null;

  for (const issuer of ISSUERS) {
    const match = issuerRegex(issuer, 'm').exec(text);
    if (match && (best == null || match.index < best.index)) best = { issuer, index: match.index };
  }

  return best?.issuer ?? null;
}

function toNumber(digits: string): number {
  return Number(digits.replace(/,/g, ''));
}

/**
 * 문구의 월·일에 해를 붙인다. 해가 바뀐 직후 받은 12월 결제는 작년이다.
 */
function resolveDate(month: number, day: number, hour: number, minute: number, receivedAt: Date): Date {
  const candidate = new Date(receivedAt.getFullYear(), month - 1, day, hour, minute);
  const twoDays = 2 * 86_400_000;

  if (candidate.getTime() - receivedAt.getTime() > twoDays) {
    candidate.setFullYear(candidate.getFullYear() - 1);
  }

  return candidate;
}

function toLocalIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

function tidyMerchant(segment: string): string {
  let value = segment
    .replace(new RegExp(`${SENTENCE_NOISE}\\s*$`), '')
    .replace(/(?<=[가-힣A-Za-z0-9)])에서\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-/.,:;·|*]+|[\s\-/.,:;·|*]+$/g, '');

  const opens = (value.match(/\(/g) ?? []).length;
  const closes = (value.match(/\)/g) ?? []).length;

  if (opens > closes) value = value.slice(0, value.lastIndexOf('(')).trim();
  if (closes > opens) value = value.replace(')', '').trim();

  return value;
}

/** 32비트 FNV-1a. 가맹점 이름을 키에 넣을 짧은 글자로 줄인다. */
function fnv1a(input: string): string {
  let hash = 0x811c9dc5;

  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * 같은 결제 알림은 언제 다시 읽어도 같은 키가 나와야 한다. 서버가 이 키로 두 번째 전송을 막는다.
 */
export function captureKeyOf(p: Omit<ParsedPayment, 'captureKey'>, receivedAtExact: boolean): string {
  const compact = p.occurredAt.replace(/[-:T]/g, '');
  const when = p.timeEstimated && !receivedAtExact ? compact.slice(0, 8) : compact.slice(0, 12);
  const money =
    p.amount != null
      ? String(p.amount)
      : `${p.foreign?.currency ?? 'X'}${Math.round((p.foreign?.amount ?? 0) * 100)}`;
  const merchant = fnv1a(p.merchant.replace(/\s+/g, '').toLowerCase());

  return ['c1', p.issuer, p.kind === 'cancel' ? 'c' : 'a', money, when, p.cardSuffix ?? 'x', merchant].join('.');
}

export function parsePayment(raw: RawMessage): ParseResult {
  const text = normalize(raw);
  if (!text) return { ok: false, reason: 'empty' };

  for (const rule of REJECT) {
    if (new RegExp(rule.pattern, 'i').test(text)) return { ok: false, reason: 'rejected', rule: rule.id };
  }

  if (new RegExp(PLAIN_WITHDRAWAL).test(text) && !new RegExp(DEBIT_CARD_WITHDRAWAL).test(text)) {
    return { ok: false, reason: 'rejected', rule: 'withdrawal' };
  }

  const fromPackage = issuerByPackage(raw.sender);
  const issuer = fromPackage ?? findIssuer(text);
  if (!issuer) return { ok: false, reason: 'no-issuer' };

  const kind = new RegExp(CANCEL_WORDS).test(text) ? 'cancel' : 'approval';
  const hasPaymentWord = kind === 'cancel' || new RegExp(APPROVAL_WORDS).test(text);

  let work = text.replace(/\[[^\]\n]*\]/g, GAP);
  let cardSuffix: string | null = null;

  const inParens = /\(([\d*]{4})\)/.exec(work);
  if (inParens && /\d/.test(inParens[1])) cardSuffix = inParens[1];

  // 카드사 이름 바로 뒤에 붙은 끝자리. `삼성가족2468승인` · `삼성가족카드승인9785` · `KB국민카드 2*5*`
  if (!cardSuffix) {
    const attached = new RegExp(
      `${issuerRegex(issuer, 'm').source}\\s*(?:(?:해외)?승인|취소)?\\s*([\\d*]{4})(?![\\d,.*]*\\s*원|[\\d*])`,
      'm',
    ).exec(work);

    if (attached && /\d/.test(attached[1])) {
      cardSuffix = attached[1];
      work = work.replace(attached[0], GAP);
    }
  }

  // `배민현대카드` 처럼 카드 이름이 카드사 앞에 붙어 오면 그 이름도 카드사 표기다.
  work = work
    .replace(new RegExp(`[가-힣A-Za-z]{1,6}(?=(?:${issuer.names.join('|')})카드)`, 'gm'), '')
    .replace(issuerRegex(issuer, 'gm'), GAP)
    .replace(new RegExp(NOT_THE_AMOUNT, 'g'), GAP)
    .replace(ACCOUNT_MASK, GAP)
    .replace(/\([\d*]{2,4}\)/g, GAP);

  if (!cardSuffix) {
    const masked = MASKED_SUFFIX.exec(work);

    if (masked) {
      cardSuffix = masked[1];
      work = work.replace(masked[0], GAP);
    }
  }

  let occurred: Date | null = null;
  const dated = DATE_TIME.exec(work) ?? DATE_TIME_KO.exec(work);

  if (dated) {
    const [, month, day, hour, minute] = dated.map(Number);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour <= 23 && minute <= 59) {
      occurred = resolveDate(month, day, hour, minute, raw.receivedAt);
      work = work.replace(dated[0], GAP);
    }
  }

  if (!occurred) {
    const timed = TIME_ONLY.exec(work);

    if (timed && Number(timed[1]) <= 23 && Number(timed[2]) <= 59) {
      occurred = new Date(raw.receivedAt);
      occurred.setHours(Number(timed[1]), Number(timed[2]), 0, 0);
      work = work.replace(timed[0], GAP);
    }
  }

  const timeEstimated = occurred == null;

  let foreign: ParsedPayment['foreign'] = null;
  const currencies = FOREIGN_CURRENCIES.join('|');
  const foreignAfter = new RegExp(`([\\d,]+(?:\\.\\d{1,2})?)\\s*\\(?(${currencies})\\)?`).exec(work);
  const foreignBefore = new RegExp(`(${currencies})\\s*([\\d,]+(?:\\.\\d{1,2})?)`).exec(work);

  if (foreignBefore) {
    foreign = { currency: foreignBefore[1].replace('US$', 'USD'), amount: toNumber(foreignBefore[2]) };
    work = work.replace(foreignBefore[0], GAP);
  } else if (foreignAfter) {
    foreign = { currency: foreignAfter[2].replace('US$', 'USD'), amount: toNumber(foreignAfter[1]) };
    work = work.replace(foreignAfter[0], GAP);
  }

  let amount: number | null = null;
  const won = WON_AMOUNT.exec(work);

  if (won) {
    amount = toNumber(won[1]);
    work = work.replace(won[0], GAP);
  } else if (!foreign) {
    const bare = BARE_AMOUNT.exec(work);

    if (bare) {
      amount = toNumber(bare[1]);
      work = work.replace(bare[0], GAP);
    }
  }

  if (amount != null && (!Number.isSafeInteger(amount) || amount <= 0)) amount = null;
  if (amount == null && !foreign) return { ok: false, reason: 'no-amount' };

  // 카드사 이름과 금액만으로는 광고도 결제로 읽힌다. 결제를 말하는 단어나 시각이 하나는 있어야 한다.
  if (!hasPaymentWord && timeEstimated) return { ok: false, reason: 'not-payment' };

  let installmentMonths = 0;
  const months = /\(?\s*(\d{1,2})\s*개월\s*\)?/.exec(work);

  if (months) {
    installmentMonths = Number(months[1]);
    work = work.replace(months[0], GAP);
  }

  work = work
    .replace(/\(?\s*일시불\s*\)?/g, GAP)
    .replace(/할부/g, GAP)
    .replace(NAME_TOKEN, `$1${GAP}`)
    .replace(new RegExp(`(?:해외[ \\t]*)?(?:${CANCEL_WORDS})|(?:해외[ \\t]*)?승인(?=[^가-힣]|$)|체크카드[ \\t]*출금`, 'g'), GAP)
    .replace(/(^|\s)(?:결제|체크)(?=$|\s)/gm, `$1${GAP}`)
    .replace(/\s사용\s*$/gm, GAP);

  const footer = new RegExp(FOOTER_NOISE, 'i');
  const merchant =
    work
      .split('\n')
      .map(tidyMerchant)
      .find((segment) => /[가-힣A-Za-z]/.test(segment) && segment.length <= 40 && !footer.test(segment)) ??
    '';

  const when = occurred ?? raw.receivedAt;
  const channel = fromPackage ? 'push' : 'sms';
  const confident = issuer.confirmed[channel] && merchant !== '' && amount != null;

  const base: Omit<ParsedPayment, 'captureKey'> = {
    kind,
    issuer: issuer.id,
    issuerLabel: issuer.label,
    amount,
    foreign: amount == null ? foreign : null,
    merchant,
    cardSuffix,
    cardLabel: cardSuffix ? `${issuer.label} ${cardSuffix}` : issuer.label,
    installmentMonths,
    cardType: cardTypeOf(text),
    occurredAt: toLocalIso(when),
    timeEstimated,
    confidence: confident ? 'high' : 'low',
  };

  return { ok: true, payment: { ...base, captureKey: captureKeyOf(base, raw.receivedAtExact ?? false) } };
}

/**
 * 붙여넣은 글에서 문자를 한 건씩 가른다. 빈 줄이나 `[Web발신]` 이 경계다.
 * 한 줄짜리 문자를 줄마다 이어 붙인 경우는 줄 단위로도 읽어 본다.
 */
export function splitMessages(text: string): string[] {
  const chunks = text
    .replace(/\r/g, '')
    .split(/\n[ \t]*\n+|(?=[\[(](?:Web|국외|국제)발신[\])])/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  return chunks.flatMap((chunk) => {
    const lines = chunk.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length < 2) return [chunk];

    const now = new Date();
    const eachIsPayment = lines.every((line) => parsePayment({ body: line, receivedAt: now }).ok);

    return eachIsPayment ? lines : [chunk];
  });
}
