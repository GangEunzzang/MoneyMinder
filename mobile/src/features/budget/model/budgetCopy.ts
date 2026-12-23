import { wonUnit } from '@/shared/lib/format';

import type { CategoryBudgetRow, Pace, PaceStatus } from './budgetView';

/** 지난 달은 남은 돈이 아니라 그 달에 쓴 돈이 결론이다. */
export function headlineText(budget: number, spent: number, pastMonth?: number): string {
  if (pastMonth != null) return `${pastMonth}월에 ${wonUnit(spent)} 썼어요`;
  const left = budget - spent;

  return left >= 0 ? `${wonUnit(left)} 남았어요` : `예산보다 ${wonUnit(-left)} 더 썼어요`;
}

export const STATUS_LABEL: Record<PaceStatus, string> = {
  fast: '계획보다 빨라요',
  onPlan: '계획대로예요',
  slow: '여유 있어요',
};

/** 「계획대로예요」일 때 차이가 1만 원 아래면 같다고 말한다. 「2,300원 더 썼어요」는 판정을 흐린다. */
export const GAP_MIN = 10_000;

export function paceLine(p: Pace, day: number, past: boolean): string {
  const until = past ? '' : `${day}일까지 `;
  if (p.gap === 0 || (p.status === 'onPlan' && Math.abs(p.gap) < GAP_MIN)) return `${until}계획만큼 썼어요`.trim();

  return `${until}계획보다 ${wonUnit(Math.abs(p.gap))} ${p.gap > 0 ? '더' : '덜'} 썼어요`;
}

export function pastMonthLine(budget: number, spent: number): string {
  const left = budget - spent;

  return left >= 0 ? `예산을 ${wonUnit(left)} 남겼어요` : `예산을 ${wonUnit(-left)} 넘겼어요`;
}

export function allowanceLine(perDay: number, daysLeft: number): string {
  return perDay > 0
    ? `하루 ${wonUnit(perDay)}까지 · ${daysLeft}일 남음`
    : `남은 예산이 없어요 · ${daysLeft}일 남음`;
}

export function weekLine(spentThisWeek: number, weekBudget: number): string {
  return `이번 주 ${wonUnit(spentThisWeek)} 썼어요 · 한 주 예산 ${wonUnit(weekBudget)} 중`;
}

export function rowRight(row: CategoryBudgetRow): {
  main: string;
  sub: string;
} {
  return {
    main: row.over ? `${wonUnit(-row.left)} 넘김` : `${wonUnit(row.left)} 남음`,
    sub: `${wonUnit(row.limit)} 중`,
  };
}

export function rowSub(row: CategoryBudgetRow, perDay: number | null, pastMonth?: number): string {
  if (pastMonth != null) return `${pastMonth}월 ${row.count}건`;
  // 하루 몫이 100원 아래면 「하루 0원까지」가 된다. 그때는 건수가 더 쓸모 있다.
  if (row.over || perDay == null || perDay < 100) return `이번 달 ${row.count}건`;

  return `하루 ${wonUnit(perDay)}까지`;
}

export function urgentText(label: string, row: CategoryBudgetRow): string {
  return row.over ? `${label} ${wonUnit(-row.left)} 넘김` : `${label} ${wonUnit(row.left)} 남음`;
}

export function unbudgetedLine(n: number): string {
  return `예산 없는 카테고리 ${n}개`;
}
