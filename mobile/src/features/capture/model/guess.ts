import { CATEGORY_KEYWORDS, type KeywordGroup } from './keywords';
import type { ParsedPayment } from './parse';
import { ISSUERS } from './patterns';

type PastRecord = { type: string; merchant: string; categoryId: string; date: string };
type CategoryRef = { id: string; label?: string; income?: boolean };
type MethodRef = { id: string; name: string; kind: string; captureAlias?: string | null };

/** 지운 카테고리의 기록이 모이는 자리다. 내가 붙인 분류로 보지 않고 낱말로 정할 수 있으면 그쪽을 따른다. */
const UNSORTED = 'etc';

export function normalizeMerchant(merchant: string): string {
  return merchant
    .replace(/\(주\)|주식회사|㈜/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function mostUsed(records: readonly PastRecord[]): string | null {
  const tally = new Map<string, { count: number; latest: string }>();

  for (const r of records) {
    const seen = tally.get(r.categoryId) ?? { count: 0, latest: '' };
    tally.set(r.categoryId, { count: seen.count + 1, latest: r.date > seen.latest ? r.date : seen.latest });
  }

  const ranked = [...tally.entries()].sort(
    ([, a], [, b]) => b.count - a.count || b.latest.localeCompare(a.latest),
  );

  return ranked[0]?.[0] ?? null;
}

/** 가장 긴 낱말이 이긴다 — 「이마트24」는 「이마트」보다, 「스타벅스」는 그 안의 「벅스」보다 먼저다. */
function longestWord(
  merchant: string,
  keywords: readonly KeywordGroup[],
): { word: string; group: KeywordGroup } | null {
  const upper = merchant.toUpperCase();
  let best: { word: string; group: KeywordGroup } | null = null;

  for (const group of keywords) {
    for (const word of group.words) {
      if (word.length > (best?.word.length ?? 0) && upper.includes(word.toUpperCase())) best = { word, group };
    }
  }

  return best;
}

/**
 * 카테고리를 짐작한다. 내가 같은 곳에 전에 붙인 카테고리가 먼저고, 없으면 이름의 낱말로 본다.
 * 못 정하면 null — 아무 카테고리나 붙이지 않는다.
 */
export function guessCategory(
  merchant: string,
  history: readonly PastRecord[],
  categories: readonly CategoryRef[],
  keywords: readonly KeywordGroup[] = CATEGORY_KEYWORDS,
): string | null {
  const name = normalizeMerchant(merchant);
  if (name.length < 2) return null;

  const usable = new Set(categories.filter((c) => !c.income).map((c) => c.id));
  const spent = history.filter((t) => t.type === 'expense' && t.merchant && usable.has(t.categoryId));

  const same = mostUsed(spent.filter((t) => normalizeMerchant(t.merchant) === name));
  if (same && same !== UNSORTED) return same;

  const best = longestWord(merchant, keywords);
  const near = same ?? mostUsed(
    spent.filter((t) => {
      const past = normalizeMerchant(t.merchant);
      if (past.length < 3 || (!name.includes(past) && !past.includes(name))) return false;

      // 「이마트」와 「이마트24」는 이름이 겹쳐도 다른 가게다.
      const word = longestWord(t.merchant, keywords)?.word;

      return !word || !best || word === best.word;
    }),
  );
  if (near && near !== UNSORTED) return near;

  if (!best) return near;

  const { categoryId, labels } = best.group;
  const expense = categories.filter((c) => !c.income);
  const target =
    expense.find((c) => c.id === categoryId) ?? expense.find((c) => labels.some((hint) => c.label?.includes(hint)));

  return target?.id ?? near;
}

type Alias = { issuer: string; suffix: string | null };

function readAlias(alias: string): Alias {
  const compact = alias.replace(/\s+/g, '');
  const tail = /[\d*]{4}$/.exec(compact);
  const head = (tail ? compact.slice(0, tail.index) : compact).replace(/체크카드|카드|[()]/g, '');

  return { issuer: head.toLowerCase(), suffix: tail ? tail[0] : null };
}

/** 가려진 자리(`*`)는 무엇과도 맞는다. `1*3*` 는 `1234` 와 같은 카드일 수 있다. */
export function suffixMatches(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  return [...a].every((ch, i) => ch === '*' || b[i] === '*' || ch === b[i]);
}

function sameIssuer(aliasIssuer: string, payment: Pick<ParsedPayment, 'issuer' | 'issuerLabel'>): boolean {
  if (!aliasIssuer) return false;

  const issuer = ISSUERS.find((i) => i.id === payment.issuer);
  const names = [payment.issuerLabel, ...(issuer?.names ?? [])].map((n) => n.replace(/\\/g, '').toLowerCase());

  return names.some((name) => aliasIssuer === name || aliasIssuer.startsWith(name));
}

export type MethodMatch = { methodId: string | null; by: 'alias' | 'issuer' | 'name' | 'none' };

/** 이름에 체크 · 신용이 적혀 있고 문구의 카드 종류와 다르면 같은 카드사의 다른 카드다. */
function otherCardType(name: string, cardType: ParsedPayment['cardType']): boolean {
  if (cardType === 'credit') return /체크/.test(name);
  if (cardType === 'check') return /신용/.test(name);

  return false;
}

/**
 * 결제 알림의 카드를 결제수단에 맞춘다. 둘 이상이 맞으면 고르지 않는다 —
 * 틀린 카드에 붙이는 것보다 비워 두는 편이 낫다.
 */
export function matchMethod(
  payment: Pick<ParsedPayment, 'issuer' | 'issuerLabel' | 'cardSuffix'> & Partial<Pick<ParsedPayment, 'cardType'>>,
  methods: readonly MethodRef[],
): MethodMatch {
  const aliased = methods
    .filter((m) => m.captureAlias)
    .map((m) => ({ id: m.id, alias: readAlias(m.captureAlias as string) }))
    .filter((m) => sameIssuer(m.alias.issuer, payment));

  if (payment.cardSuffix) {
    const exact = aliased.filter((m) => m.alias.suffix && suffixMatches(m.alias.suffix, payment.cardSuffix as string));
    if (exact.length === 1) return { methodId: exact[0].id, by: 'alias' };
    if (exact.length > 1) return { methodId: null, by: 'none' };
  }

  const issuerOnly = aliased.filter((m) => m.alias.suffix == null);
  if (issuerOnly.length === 1) return { methodId: issuerOnly[0].id, by: 'issuer' };

  // 끝자리가 다른 표시가 이미 있으면 이름으로 넘겨짚지 않는다. 같은 카드사의 다른 카드다.
  if (aliased.length > 0) return { methodId: null, by: 'none' };

  const label = payment.issuerLabel.toLowerCase();
  const named = methods.filter(
    (m) =>
      m.kind !== 'cash' &&
      !m.captureAlias &&
      m.name.replace(/\s+/g, '').toLowerCase().includes(label) &&
      !otherCardType(m.name, payment.cardType ?? null),
  );

  return named.length === 1 ? { methodId: named[0].id, by: 'name' } : { methodId: null, by: 'none' };
}
