import { z } from 'zod';

import { monthKey, toDateKey } from '@/shared/lib/format';

export const transactionTypeSchema = z.enum(['expense', 'income']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

/**
 * 어디서 온 기록인가. notification·paste·shortcut 은 결제 알림을 읽어 넣은 것이다.
 */
export const transactionSourceSchema = z.enum(['manual', 'recurring', 'notification', 'paste', 'shortcut']);
export type TransactionSource = z.infer<typeof transactionSourceSchema>;

export const transactionSchema = z.object({
  id: z.string(),
  type: transactionTypeSchema,
  /** 항상 양수. 방향은 type이 정한다. */
  amount: z.number().positive(),
  categoryId: z.string(),
  paymentMethodId: z.string().nullable(),
  merchant: z.string().default(''),
  memo: z.string().default(''),
  /** YYYY-MM-DD */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** 고정지출에서 자동 생성된 건지 — 내역에 "자동기록"으로 표시. */
  autoRecorded: z.boolean().default(false),
  source: transactionSourceSchema.default('manual'),
  /** 같은 결제 알림을 두 번 넣지 않기 위한 키. 서버는 이 키를 돌려주지 않아 기기에만 남는다. */
  captureKey: z.string().max(100).nullable().default(null),
  /** 결제 시각 YYYY-MM-DDTHH:mm:ss. 손으로 넣은 기록에는 없다. */
  occurredAt: z.string().nullable().default(null),
  /** 읽어 넣었지만 사용자가 한 번 봐야 하는 기록. 합계에는 이미 들어가 있다. */
  needsReview: z.boolean().default(false),
  /** 서버 id 를 받으면 걸 공유. SHARE_OFF 면 카드 자동 공유를 이 기록만 끈다. */
  pendingShareGroupId: z.string().nullable().default(null),
});

export const SHARE_OFF = 'off';

export type Transaction = z.infer<typeof transactionSchema>;

/** 저장할 때 넘기는 모양. 기본값이 있는 칸은 비워도 된다. */
export type NewTransaction = Omit<z.input<typeof transactionSchema>, 'id'>;

export function isCaptured(t: Pick<Transaction, 'source'>): boolean {
  return t.source === 'notification' || t.source === 'paste' || t.source === 'shortcut';
}

/** 옛 저장분에는 source 가 없다. 고정지출 자동기록만 구분해 채운다. */
export function withDefaults(stored: unknown): Transaction | null {
  const record = stored as { autoRecorded?: boolean; source?: string } | null;
  const parsed = transactionSchema.safeParse({
    ...record,
    source: record?.source ?? (record?.autoRecorded ? 'recurring' : 'manual'),
  });

  return parsed.success ? parsed.data : null;
}

export { monthKey, toDateKey };

export function isExpense(t: Transaction): boolean {
  return t.type === 'expense';
}

/** 목록 행의 제목. 상호가 없으면 카테고리가 대신 선다. */
export function txnTitle(t: Transaction, categoryLabel: string): string {
  return t.merchant || categoryLabel;
}

/**
 * 제목 아래 보조 줄. 제목이 이미 카테고리면 카테고리를 빼야 같은 말이 두 번 나오지 않는다.
 */
export function txnMeta(t: Transaction, categoryLabel: string, methodName?: string | null): string {
  const parts = [
    t.merchant ? categoryLabel : null,
    methodName,
    t.autoRecorded ? '자동기록' : null,
    isCaptured(t) ? '자동' : null,
    t.needsReview ? '확인 필요' : null,
  ];

  return parts.filter(Boolean).join(' · ');
}

export function sumExpense(txns: readonly Transaction[]): number {
  return txns.reduce((sum, t) => (isExpense(t) ? sum + t.amount : sum), 0);
}

export function sumIncome(txns: readonly Transaction[]): number {
  return txns.reduce((sum, t) => (isExpense(t) ? sum : sum + t.amount), 0);
}

export function isSameMonth(dateKey: string, ym: string): boolean {
  return dateKey.startsWith(ym);
}

export function filterMonth(txns: readonly Transaction[], ym: string): Transaction[] {
  return txns.filter((t) => isSameMonth(t.date, ym));
}

export function groupByDate(txns: readonly Transaction[]): Map<string, Transaction[]> {
  const map = new Map<string, Transaction[]>();

  for (const t of txns) {
    const bucket = map.get(t.date);
    if (bucket) bucket.push(t);
    else map.set(t.date, [t]);
  }

  return map;
}

export type DayGroup = { date: string; rows: Transaction[] };

/** 기록이 있는 날만, 최신순. */
export function dayGroups(txns: readonly Transaction[]): DayGroup[] {
  return [...groupByDate(txns).entries()]
    .map(([date, rows]) => ({ date, rows }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** 그 날짜의 묶음 위치. 기록이 없는 날이면 바로 앞선 날의 묶음, 그보다 앞이 없으면 -1. */
export function dayGroupIndex(groups: readonly DayGroup[], date: string): number {
  return groups.findIndex((g) => g.date <= date);
}

/** 띄어쓰기 · 대소문자만 다른 이름은 같은 가게다. */
export function storeKey(name: string): string {
  return name.replace(/\s+/g, '').toLowerCase();
}

export function sumByCategory(txns: readonly Transaction[]): Map<string, number> {
  const map = new Map<string, number>();

  for (const t of txns) {
    if (!isExpense(t)) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
  }

  return map;
}

export function sumByPaymentMethod(txns: readonly Transaction[]): Map<string, number> {
  const map = new Map<string, number>();

  for (const t of txns) {
    if (!isExpense(t) || t.paymentMethodId == null) continue;
    map.set(t.paymentMethodId, (map.get(t.paymentMethodId) ?? 0) + t.amount);
  }

  return map;
}
