import { z } from 'zod';

import { daysBetween, monthKey } from '@/shared/lib/format';

export const recurringSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  amount: z.number().positive(),
  /** 매월 N일. 말일이 없는 달은 그 달의 마지막 날로 당긴다. */
  cycleDay: z.number().int().min(1).max(31),
  categoryId: z.string(),
  paymentMethodId: z.string().nullable(),
  autoRecord: z.boolean().default(true),
  remindBeforeDays: z.number().int().min(0).max(14).default(3),
  /** 마지막으로 자동기록된 달 (YYYY-MM). 중복 기록 방지의 핵심. */
  lastRecordedMonth: z.string().nullable().default(null),
  /** 자동기록을 시작한 달 (YYYY-MM). 이보다 앞선 달은 만들지 않는다. */
  recordFrom: z.string().nullable().optional(),
});

export type Recurring = z.infer<typeof recurringSchema>;

/** 2월 30일 같은 날짜를 요구받으면 그 달 말일로 클램프한다. */
export function billingDate(year: number, month: number, cycleDay: number): Date {
  const lastDay = new Date(year, month + 1, 0).getDate();

  return new Date(year, month, Math.min(cycleDay, lastDay));
}

export function nextBillingDate(r: Pick<Recurring, 'cycleDay'>, today: Date): Date {
  const thisMonth = billingDate(today.getFullYear(), today.getMonth(), r.cycleDay);

  if (daysBetween(today, thisMonth) >= 0) return thisMonth;

  return billingDate(today.getFullYear(), today.getMonth() + 1, r.cycleDay);
}

export function daysUntilBilling(r: Pick<Recurring, 'cycleDay'>, today: Date): number {
  return daysBetween(today, nextBillingDate(r, today));
}

/** 이번 달 결제가 이미 지났는지 — 목록을 "곧 결제 / 이번 달 완료"로 가르는 기준. */
export function isSettledThisMonth(r: Pick<Recurring, 'cycleDay'>, today: Date): boolean {
  return daysBetween(billingDate(today.getFullYear(), today.getMonth(), r.cycleDay), today) > 0;
}

export function monthlyTotal(items: readonly Pick<Recurring, 'amount'>[]): number {
  return items.reduce((sum, r) => sum + r.amount, 0);
}

/** 이번 달 아직 안 빠져나간 금액. 헤더 "이번 달 남은"에 쓴다. */
export function remainingThisMonth(
  items: readonly Pick<Recurring, 'amount' | 'cycleDay'>[],
  today: Date,
): number {
  return items.reduce((sum, r) => (isSettledThisMonth(r, today) ? sum : sum + r.amount), 0);
}

function shiftMonth(ym: string, by: number): string {
  const [year, month] = ym.split('-').map(Number);

  return monthKey(new Date(year, month - 1 + by, 1));
}

/**
 * 결제일이 지났는데 아직 기록 안 된 달(YYYY-MM)을 앞선 달부터. 앱을 켜지 않은 달도 들어간다.
 * 시작한 달을 모르면 지난 한 달까지만 거슬러 간다.
 */
export function unrecordedMonths(r: Recurring, today: Date): string[] {
  if (!r.autoRecord) return [];

  const thisMonth = monthKey(today);
  const from = r.recordFrom ?? (r.lastRecordedMonth ? shiftMonth(thisMonth, -1) : thisMonth);
  const next = r.lastRecordedMonth ? shiftMonth(r.lastRecordedMonth, 1) : from;
  const months: string[] = [];

  for (let ym = next > from ? next : from; ym <= thisMonth; ym = shiftMonth(ym, 1)) {
    if (daysBetween(billingDateIn(ym, r.cycleDay), today) >= 0) months.push(ym);
  }

  return months;
}

export function billingDateIn(ym: string, cycleDay: number): Date {
  const [year, month] = ym.split('-').map(Number);

  return billingDate(year, month - 1, cycleDay);
}

/** lastRecordedMonth로 멱등성을 보장한다 — 앱을 하루 열 번 켜도 한 번만 기록된다. */
export function shouldAutoRecord(r: Recurring, today: Date): boolean {
  return unrecordedMonths(r, today).includes(monthKey(today));
}

/** 고정지출 번호와 달이 회차 하나다. 서버와 기기가 같은 회차를 두 번 적지 않게 가른다. */
export function occurrenceKey(id: string, ym: string): string {
  return `r1.${id}.${ym}`;
}

/** 회차 열쇠에서 고정지출 번호를 읽는다. 회차 열쇠가 아니면 null. */
export function recurringIdOf(key: string | null | undefined): string | null {
  return key?.match(/^r1\.(.+)\.\d{4}-\d{2}$/)?.[1] ?? null;
}

/** 이 고정지출이 낸 돈인가. 자동기록은 번호로 이어져 이름을 고쳐도 따라온다. 직접 적은 것은 이름으로 찾는다. */
export function paidFor(
  r: Pick<Recurring, 'id' | 'name'>,
  t: { type: string; merchant: string; captureKey: string | null },
): boolean {
  if (t.type !== 'expense') return false;

  const owner = recurringIdOf(t.captureKey);

  return owner ? owner === r.id : t.merchant === r.name;
}

export function dueForReminder(r: Recurring, today: Date): boolean {
  if (r.remindBeforeDays === 0) return false;
  const left = daysUntilBilling(r, today);

  return left > 0 && left <= r.remindBeforeDays;
}

export function sortByUpcoming<T extends Pick<Recurring, 'cycleDay'>>(items: readonly T[], today: Date): T[] {
  return [...items].sort((a, b) => daysUntilBilling(a, today) - daysUntilBilling(b, today));
}
