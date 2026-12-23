import { normalizeMerchant, suffixMatches } from './guess';

type Recorded = {
  id: string;
  paymentMethodId?: string | null;
  type: string;
  amount: number;
  merchant: string;
  date: string;
  source: string;
  captureKey: string | null;
  occurredAt: string | null;
};

type Notice = {
  occurredAt: string;
  captureKey: string | null;
  /** 문자 · 앱 알림처럼 받은 통로. */
  source?: string;
  timeEstimated?: boolean;
};

type Incoming = Notice & { amount: number; merchant: string; captureKey: string };

const DAY = 86_400_000;
/** 같은 결제의 문자와 앱 푸시가 따로 오면 시각이 조금 어긋난다. */
const SAME_PAYMENT_WINDOW = 3 * 60_000;
const MINUTE = 60_000;
/** 고정지출 자동기록은 결제일에 찍히지만 카드 승인은 며칠 어긋날 수 있다. */
const RECURRING_WINDOW_DAYS = 3;

function captured(t: Pick<Recorded, 'source'>): boolean {
  return t.source === 'notification' || t.source === 'paste' || t.source === 'shortcut';
}

function similar(a: string, b: string): boolean {
  const x = normalizeMerchant(a);
  const y = normalizeMerchant(b);
  if (!x || !y) return false;

  return x === y || (Math.min(x.length, y.length) >= 2 && (x.includes(y) || y.includes(x)));
}

function daysApart(a: string, b: string): number {
  return Math.abs(new Date(`${a}T00:00:00`).getTime() - new Date(`${b}T00:00:00`).getTime()) / DAY;
}

/** `c1.카드사.a.금액.시각.끝자리.가게` */
function readKey(key: string | null) {
  const [version, issuer, kind, money, when, suffix, merchant] = key?.split('.') ?? [];

  return version === 'c1' && merchant ? { issuer, kind, money, when, suffix, merchant } : null;
}

/** 두 알림이 서로 다른 카드의 것인가. 한쪽이라도 카드를 모르면 다르다고 하지 않는다. */
function differentCards(a: string | null, b: string | null): boolean {
  const [x, y] = [readKey(a), readKey(b)];
  if (!x || !y) return false;

  return x.issuer !== y.issuer || (x.suffix !== 'x' && y.suffix !== 'x' && !suffixMatches(x.suffix, y.suffix));
}

const guessedTime = (n: Notice) => n.timeEstimated === true || readKey(n.captureKey)?.when.length === 8;

/** 같은 통로로 다른 시각에 온 것은 또 결제한 것일 수 있다. 통로가 다르면 시각이 조금 어긋나도 같은 결제다. */
function timing(a: Notice, b: Notice): 'same' | 'near' | 'far' {
  const gap = Math.abs(new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());
  if (gap > SAME_PAYMENT_WINDOW) return 'far';
  if (gap < MINUTE) return 'same';

  return a.source !== b.source && (gap <= MINUTE || guessedTime(a) || guessedTime(b)) ? 'same' : 'near';
}

const alike = (a: string, b: string) => similar(a, b) || !a || !b;

type Waiting = Notice & {
  kind: string;
  amount: number | null;
  foreign: { currency: string; amount: number } | null;
  merchant: string;
};

/** 이미 확인함에서 묻고 있는 것과 같은 알림인가. */
export function alreadyAsked(incoming: Waiting, pending: readonly Waiting[]): boolean {
  return pending.some(
    (p) =>
      p.kind === incoming.kind &&
      p.amount === incoming.amount &&
      p.foreign?.currency === incoming.foreign?.currency &&
      p.foreign?.amount === incoming.foreign?.amount &&
      alike(p.merchant, incoming.merchant) &&
      !differentCards(p.captureKey, incoming.captureKey) &&
      timing(p, incoming) === 'same',
  );
}

/** 다른 통로로 먼저 온 같은 취소를 이미 처리했는가. */
export function alreadyCancelled(cancel: Notice & { captureKey: string }, seenKeys: readonly string[]): boolean {
  const mine = readKey(cancel.captureKey);
  if (!mine) return false;

  return seenKeys.some((key) => {
    const seen = readKey(key);
    if (seen?.kind !== 'c' || seen.money !== mine.money || seen.merchant !== mine.merchant) return false;
    if (differentCards(key, cancel.captureKey)) return false;

    const { when } = seen;
    const day = `${when.slice(0, 4)}-${when.slice(4, 6)}-${when.slice(6, 8)}`;
    if (when.length === 8) return cancel.occurredAt.startsWith(day);

    return timing({ captureKey: key, occurredAt: `${day}T${when.slice(8, 10)}:${when.slice(10, 12)}:00` }, cancel) === 'same';
  });
}

export type Overlap =
  /** 이미 읽어 넣은 같은 결제. 조용히 버린다. */
  | { kind: 'same'; id: string }
  /** 손으로 적었거나 고정지출이 넣은 기록, 또는 카드나 시각이 다른 결제와 겹쳐 보인다. 사용자에게 묻는다. */
  | { kind: 'likely'; id: string }
  | null;

export function findOverlap(incoming: Incoming, recorded: readonly Recorded[]): Overlap {
  const date = incoming.occurredAt.slice(0, 10);
  const expenses = recorded.filter((t) => t.type === 'expense' && t.amount === incoming.amount);

  const byKey = recorded.find((t) => t.captureKey === incoming.captureKey);
  if (byKey) return { kind: 'same', id: byKey.id };

  const near = expenses.flatMap((t) => {
    if (!captured(t) || t.occurredAt == null || !alike(t.merchant, incoming.merchant)) return [];

    const when = timing({ ...t, occurredAt: t.occurredAt }, incoming);
    if (when === 'far') return [];

    return [{ id: t.id, same: when === 'same' && !differentCards(t.captureKey, incoming.captureKey) }];
  });
  const twin = near.find((t) => t.same) ?? near[0];
  if (twin) return { kind: twin.same ? 'same' : 'likely', id: twin.id };

  const manual = expenses.filter((t) => t.source === 'manual' && t.date === date);
  const manualMatch = manual.find((t) => similar(t.merchant, incoming.merchant)) ?? manual[0];
  if (manualMatch) return { kind: 'likely', id: manualMatch.id };

  const recurring = expenses.find(
    (t) => t.source === 'recurring' && daysApart(t.date, date) <= RECURRING_WINDOW_DAYS,
  );

  return recurring ? { kind: 'likely', id: recurring.id } : null;
}

/**
 * 취소 알림이 가리키는 자동기록을 찾는다. 하나로 좁혀질 때만 돌려준다.
 * 손으로 적은 기록은 건드리지 않는다.
 */
export function findCancelTarget(
  cancel: { amount: number; merchant: string; occurredAt: string; paymentMethodId?: string | null },
  recorded: readonly Recorded[],
): string | null {
  const day = cancel.occurredAt.slice(0, 10);
  // 둘 다 결제수단을 아는데 서로 다르면 다른 카드의 결제다.
  const otherCard = (t: Recorded) =>
    cancel.paymentMethodId != null && t.paymentMethodId != null && t.paymentMethodId !== cancel.paymentMethodId;
  const candidates = recorded.filter(
    (t) =>
      captured(t) &&
      t.type === 'expense' &&
      t.amount === cancel.amount &&
      t.date <= day &&
      daysApart(t.date, day) <= 60 &&
      !otherCard(t),
  );

  const named = cancel.merchant ? candidates.filter((t) => similar(t.merchant, cancel.merchant)) : [];
  const pool = named.length > 0 ? named : cancel.merchant ? [] : candidates;

  return pool.length === 1 ? pool[0].id : null;
}
