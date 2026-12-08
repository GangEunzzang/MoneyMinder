import { isExpense, type Transaction } from '@/entities/transaction/model';
import { monthKey, weekdayIndex } from '@/shared/lib/format';

export type PaceStatus = 'fast' | 'onPlan' | 'slow';

/** 계획 대비 몇 배를 썼나. 1.1 위는 빠르다, 0.9 아래는 여유. 사이는 계획대로로 본다. */
export const FAST_ABOVE = 1.1;
export const SLOW_BELOW = 0.9;

export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);

  return new Date(y, m, 0).getDate();
}

/** 지난 달은 한 달 전부가 지났다. 이번 달은 오늘까지(오늘 포함). */
export function daysPassed(ym: string, today: Date): number {
  const now = monthKey(today);
  if (ym < now) return daysInMonth(ym);
  if (ym > now) return 0;

  return today.getDate();
}

export function isPastMonth(ym: string, today: Date): boolean {
  return ym < monthKey(today);
}

/** 1일부터 말일까지 날마다 쓴 돈. 인덱스 0 이 1일이다. */
export function dailySpend(txns: readonly Transaction[], ym: string): number[] {
  const out = new Array<number>(daysInMonth(ym)).fill(0);

  for (const t of txns) {
    if (!isExpense(t) || !t.date.startsWith(ym)) continue;
    out[Number(t.date.slice(8)) - 1] += t.amount;
  }

  return out;
}

export type Pace = {
  spent: number;
  /** 지금까지 날 수만큼 고르게 썼다면 쓴 돈. */
  planned: number;
  /** 쓴 돈 - 계획. 양수면 계획보다 더 썼다. */
  gap: number;
  ratio: number;
  status: PaceStatus;
};

export function pace(budget: number, spent: number, passed: number, days: number): Pace {
  const planned = budget * (passed / days);
  const ratio = planned > 0 ? spent / planned : 0;
  const status: PaceStatus = ratio > FAST_ABOVE ? 'fast' : ratio < SLOW_BELOW ? 'slow' : 'onPlan';

  return { spent, planned, gap: spent - planned, ratio, status };
}

export type BurnPoint = { day: number; left: number };

/**
 * 1일 아침(0일째)부터 지난 날까지 남은 돈. 미래는 그리지 않는다.
 * 0 아래로 내려가도 자르지 않는다 — 넘긴 만큼 선이 바닥을 뚫어야 넘겼다는 것이 보인다.
 */
export function burnDown(budget: number, daily: readonly number[], passed: number): BurnPoint[] {
  const points: BurnPoint[] = [{ day: 0, left: budget }];
  let left = budget;

  for (let d = 1; d <= passed; d += 1) {
    left -= daily[d - 1] ?? 0;
    points.push({ day: d, left });
  }

  return points;
}

/** 월요일부터 오늘까지. 달이 주 중간에 시작하면 1일부터 센다. */
export function thisWeekSpend(daily: readonly number[], today: Date): number {
  const start = Math.max(1, today.getDate() - weekdayIndex(today));
  let sum = 0;

  for (let d = start; d <= today.getDate(); d += 1) sum += daily[d - 1] ?? 0;

  return sum;
}

export function weeklyBudget(budget: number, days: number): number {
  return Math.round((budget / days) * 7);
}

export type CategoryBudgetRow = {
  id: string;
  limit: number;
  used: number;
  count: number;
  /** 남은 돈. 음수면 넘긴 금액. */
  left: number;
  over: boolean;
};

/** 넘긴 것 먼저(많이 넘긴 순), 그다음 많이 쓴 비율 순. 예산 없는 카테고리는 따로 센다. */
export function categoryBudgetRows(
  ids: readonly string[],
  limits: Readonly<Record<string, number>>,
  txns: readonly Transaction[],
  ym: string,
): { rows: CategoryBudgetRow[]; unbudgeted: string[] } {
  const used = new Map<string, number>();
  const count = new Map<string, number>();

  for (const t of txns) {
    if (!isExpense(t) || !t.date.startsWith(ym)) continue;
    used.set(t.categoryId, (used.get(t.categoryId) ?? 0) + t.amount);
    count.set(t.categoryId, (count.get(t.categoryId) ?? 0) + 1);
  }

  const rows: CategoryBudgetRow[] = [];
  const unbudgeted: string[] = [];

  for (const id of ids) {
    const limit = limits[id] ?? 0;
    if (limit <= 0) {
      unbudgeted.push(id);
      continue;
    }
    const u = used.get(id) ?? 0;
    rows.push({
      id,
      limit,
      used: u,
      count: count.get(id) ?? 0,
      left: limit - u,
      over: u > limit,
    });
  }

  rows.sort((a, b) => {
    if (a.over !== b.over) return a.over ? -1 : 1;
    if (a.over) return a.left - b.left;

    return b.used / b.limit - a.used / a.limit;
  });

  return { rows, unbudgeted };
}

/** 알약에 올릴 한 줄. 넘긴 카테고리, 없으면 80% 넘게 쓴 카테고리. 둘 다 없으면 띄우지 않는다. */
export const NEAR_LIMIT = 0.8;

export function urgentCategory(rows: readonly CategoryBudgetRow[]): CategoryBudgetRow | null {
  const first = rows[0];
  if (!first) return null;
  if (first.over) return first;

  return first.used / first.limit >= NEAR_LIMIT ? first : null;
}
