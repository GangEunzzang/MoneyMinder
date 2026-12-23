import {
  filterMonth,
  monthKey,
  sumByCategory,
  sumExpense,
  type Transaction,
} from '@/entities/transaction/model';
import { shiftMonth } from '@/shared/lib/format';

import { isQuiet, monthPace, quietSentence } from './pace';
import { sumUntil } from './report';

export type CategoryRow = {
  categoryId: string;
  amount: number;
  /** 이 달 지출에서 차지하는 비중 (0~100). */
  share: number;
  /** 전월 대비 증감률. 진행 중인 달은 지난달 같은 날까지와 견준다. 견줄 지출이 없으면 null. */
  delta: number | null;
  /** 이 카테고리에 처음 쓴 달인가. */
  first: boolean;
};

/** label 이 없으면 막대 아래에 그 달(`N월`)을 적는다. */
export type TrendPoint = { ym: string; expense: number; current: boolean; label?: string };

export type TrendSpan = 'month' | 'quarter' | 'year';

export type MonthlyReport = {
  ym: string;
  /** 진행 중인 달인지. 비교 기준과 문구가 갈린다. */
  running: boolean;
  expense: number;
  prevExpense: number;
  /** 지난달보다 덜 쓴 금액. 음수면 더 썼다는 뜻. */
  saved: number;
  /** 이 달보다 앞선 기록이 없다. */
  first: boolean;
  /** 지난달 이날까지는 쓴 돈이 없고 그 뒤에만 있다. 아니면 null. */
  quietUntil: number | null;
  categories: CategoryRow[];
  trend: TrendPoint[];
};

function ratio(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function changeRate(current: number, previous: number): number | null {
  if (previous <= 0) return null;

  return Math.round(((current - previous) / previous) * 100);
}

/** 카테고리를 많이 쓴 순으로. 지출 0인 카테고리는 뺀다 — 결산은 요약이지 목록이 아니다. */
export function categoryRows(
  txns: readonly Transaction[],
  ym: string,
  limit = 4,
  today: Date = new Date(),
): CategoryRow[] {
  const until = ym === monthKey(today) ? today.getDate() : 31;
  const current = sumByCategory(filterMonth(txns, ym));
  const sofar = sumUntil(txns, ym, until);
  const previous = sumUntil(txns, shiftMonth(ym, -1), until);
  const before = sumByCategory(txns.filter((t) => t.date < ym));
  const total = sumExpense(filterMonth(txns, ym));

  return [...current.entries()]
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      share: ratio(amount, total),
      delta: changeRate(sofar.get(categoryId) ?? 0, previous.get(categoryId) ?? 0),
      first: !before.has(categoryId),
    }));
}

/** 최근 months 개월 지출 추이. 막대 높이 비교용이라 0인 달도 남긴다. */
export function trend(txns: readonly Transaction[], ym: string, months = 6): TrendPoint[] {
  return Array.from({ length: months }, (_, i) => {
    const key = shiftMonth(ym, i - (months - 1));

    return { ym: key, expense: sumExpense(filterMonth(txns, key)), current: key === ym };
  });
}

/**
 * 분기 · 해 단위 추이. 달력의 분기(1~3월 …)와 해로 묶는다 — 오늘에서 거꾸로 석 달씩 끊으면
 * 막대마다 이름을 붙일 수 없다. 마지막 막대는 진행 중인 분기 · 해다.
 */
export function trendBy(
  txns: readonly Transaction[],
  ym: string,
  span: TrendSpan,
  bars = 6,
): TrendPoint[] {
  if (span === 'month') return trend(txns, ym, bars);

  const size = span === 'quarter' ? 3 : 12;
  const [year, month] = ym.split('-').map(Number);
  const firstMonth = span === 'quarter' ? month - ((month - 1) % 3) : 1;
  const head = `${year}-${String(firstMonth).padStart(2, '0')}`;

  return Array.from({ length: bars }, (_, i) => {
    const start = shiftMonth(head, (i - (bars - 1)) * size);
    let expense = 0;
    for (let m = 0; m < size; m += 1) expense += sumExpense(filterMonth(txns, shiftMonth(start, m)));

    const startMonth = Number(start.slice(5));

    return {
      ym: start,
      expense,
      current: i === bars - 1,
      label: span === 'quarter' ? `${(startMonth - 1) / 3 + 1}분기` : `${start.slice(2, 4)}년`,
    };
  });
}

/**
 * 진행 중인 달은 지난달 "전체"와 견주면 안 된다 — 3일에 "지난달보다 55만원 덜 썼어요"는
 * 아직 안 끝났을 뿐인데 잘한 것처럼 말한다. 내역의 `monthPace` 와 같은 기준을 쓴다.
 */
export function monthlyReport(
  txns: readonly Transaction[],
  ym: string,
  categoryLimit = 4,
  today: Date = new Date(),
): MonthlyReport {
  const expense = sumExpense(filterMonth(txns, ym));
  const running = ym === monthKey(today);
  const pace = monthPace(txns, ym, today);

  return {
    ym,
    running,
    expense,
    prevExpense: running ? pace.previous : sumExpense(filterMonth(txns, shiftMonth(ym, -1))),
    saved: running ? pace.saved : sumExpense(filterMonth(txns, shiftMonth(ym, -1))) - expense,
    first: !txns.some((t) => t.date < ym),
    quietUntil: running && isQuiet(pace) ? pace.until : null,
    categories: categoryRows(txns, ym, categoryLimit, today),
    trend: trend(txns, ym),
  };
}

/**
 * 결산 한 줄 요약. 비교 대상이 없으면 지난달을 들먹이지 않는다 —
 * 첫 달 사용자에게 "지난달보다 642,000원 덜 썼어요"는 거짓말이다.
 */
export function headline(report: MonthlyReport): string {
  if (report.first) return '이번 달 첫 기록이에요';
  if (report.quietUntil != null) return quietSentence(report.quietUntil);
  if (report.prevExpense <= 0) return '지난달에는 쓴 돈이 없어요';

  const scope = report.running ? '지난달 같은 기간보다' : '지난달보다';
  const tail = report.running ? '쓰는 중' : '썼어요';

  if (report.saved > 0) return `${scope} ${report.saved.toLocaleString('ko-KR')}원 덜 ${tail}`;
  if (report.saved < 0) return `${scope} ${(-report.saved).toLocaleString('ko-KR')}원 더 ${tail}`;

  return report.running ? '지난달 같은 기간과 똑같이 쓰는 중' : '지난달과 똑같이 썼어요';
}

/** 가장 크게 늘어난 카테고리. 결산 하단 인사이트에 쓴다. */
export function biggestJump(categories: readonly CategoryRow[]): CategoryRow | null {
  const risen = categories.filter((c) => c.delta != null && c.delta > 0);
  if (risen.length === 0) return null;

  return risen.reduce((max, c) => ((c.delta ?? 0) > (max.delta ?? 0) ? c : max));
}
