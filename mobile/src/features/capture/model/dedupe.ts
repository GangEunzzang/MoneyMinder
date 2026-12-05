import { normalizeMerchant } from './guess';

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

type Incoming = { amount: number; merchant: string; occurredAt: string; captureKey: string };

const DAY = 86_400_000;
/** 같은 결제의 문자와 앱 푸시가 따로 오면 시각이 조금 어긋난다. */
const SAME_PAYMENT_WINDOW = 3 * 60_000;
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

export type Overlap =
  /** 이미 읽어 넣은 같은 결제. 조용히 버린다. */
  | { kind: 'same'; id: string }
  /** 손으로 적었거나 고정지출이 넣은 기록과 겹쳐 보인다. 사용자에게 묻는다. */
  | { kind: 'likely'; id: string }
  | null;

export function findOverlap(incoming: Incoming, recorded: readonly Recorded[]): Overlap {
  const date = incoming.occurredAt.slice(0, 10);
  const expenses = recorded.filter((t) => t.type === 'expense' && t.amount === incoming.amount);

  const byKey = recorded.find((t) => t.captureKey === incoming.captureKey);
  if (byKey) return { kind: 'same', id: byKey.id };

  const at = new Date(incoming.occurredAt).getTime();
  const twin = expenses.find(
    (t) =>
      captured(t) &&
      t.occurredAt != null &&
      Math.abs(new Date(t.occurredAt).getTime() - at) <= SAME_PAYMENT_WINDOW &&
      (similar(t.merchant, incoming.merchant) || !t.merchant || !incoming.merchant),
  );
  if (twin) return { kind: 'same', id: twin.id };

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
