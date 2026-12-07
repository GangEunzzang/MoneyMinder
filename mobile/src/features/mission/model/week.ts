import { isExpense, toDateKey, type Transaction } from '@/entities/transaction/model';
import { won } from '@/shared/lib/format';

import { firstRecordDate, startOfWeek } from './no-spend';

export type WeekCell = {
  date: string;
  day: number;
  expense: number;
  /** `outside` 는 보고 있는 달 밖, `ahead` 는 아직 오지 않은 날, `none` 은 기록을 시작하기 전이거나 걸러 보는 중이라 판정하지 않는 날. */
  state: 'spent' | 'noSpend' | 'none' | 'ahead' | 'outside';
  today: boolean;
};

export type WeekView = {
  start: string;
  end: string;
  cells: WeekCell[];
  /** 보고 있는 달에 속한 날만 더한다. 달 밖의 날은 그 달의 목록에 없다. */
  total: number;
};

function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);

  return new Date(y, m - 1, d);
}

function shiftDays(key: string, days: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);

  return toDateKey(d);
}

/**
 * 그 달에 걸친 주의 시작일(월요일) 목록, 오래된 순. 이번 달은 오늘이 든 주에서 끝난다.
 * 주를 넘기는 화살표는 이 범위 안에서만 움직인다 — 달을 바꾸는 건 월 선택이 한다.
 */
export function monthWeeks(ym: string, today: Date): string[] {
  const [y, m] = ym.split('-').map(Number);
  const lastOfMonth = toDateKey(new Date(y, m, 0));
  const todayKey = toDateKey(today);
  const last = lastOfMonth < todayKey ? lastOfMonth : todayKey;
  const weeks: string[] = [];

  for (
    let start = toDateKey(startOfWeek(new Date(y, m - 1, 1)));
    start <= last;
    start = shiftDays(start, 7)
  ) {
    weeks.push(start);
  }

  return weeks;
}

/** 그 달을 열었을 때 먼저 보일 주. 이번 달은 오늘이 든 주, 지난 달은 마지막 주. */
export function defaultWeek(ym: string, today: Date): string {
  const weeks = monthWeeks(ym, today);

  return weeks[weeks.length - 1] ?? toDateKey(startOfWeek(today));
}

/**
 * 한 주의 날짜별 지출과 무지출 여부. `scope` 는 금액을 셀 목록이고 `all` 은 무지출을 판정할 전체 기록이다.
 * 걸러 보는 중이면 `withNoSpend` 를 꺼서 무지출 표시를 내린다 — 걸러낸 금액 옆의 체크는 뜻이 어긋난다.
 */
export function weekView(
  all: readonly Transaction[],
  scope: readonly Transaction[],
  weekStart: string,
  ym: string,
  today: Date,
  withNoSpend: boolean,
): WeekView {
  const todayKey = toDateKey(today);
  const first = firstRecordDate(all);
  const spentAll = new Set(all.filter(isExpense).map((t) => t.date));
  const byDate = new Map<string, number>();

  for (const t of scope) {
    if (isExpense(t)) byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.amount);
  }

  const cells: WeekCell[] = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDays(weekStart, i);
    const expense = byDate.get(date) ?? 0;
    const judged = withNoSpend && first != null && date >= first && !spentAll.has(date);
    const state = !date.startsWith(ym)
      ? 'outside'
      : date > todayKey
        ? 'ahead'
        : expense > 0
          ? 'spent'
          : judged
            ? 'noSpend'
            : 'none';

    return {
      date,
      day: Number(date.slice(8)),
      expense: state === 'outside' ? 0 : expense,
      state,
      today: date === todayKey && state !== 'outside',
    };
  });

  return {
    start: weekStart,
    end: shiftDays(weekStart, 6),
    cells,
    total: cells.reduce((sum, cell) => sum + cell.expense, 0),
  };
}

/**
 * 한 주 띠의 칸 금액. 칸이 좁아 만원부터는 만 단위 한 가지 꼴로 쓴다 — 소수 한 자리, 끝의 .0 은 뗀다.
 * 백만원부터는 소수까지 넣으면 칸을 넘어서 정수 만만 쓴다.
 */
export function weekCellAmount(expense: number): string {
  if (expense < 10_000) return `-${won(expense)}`;
  if (expense >= 1_000_000) return `-${won(Math.round(expense / 10_000))}만`;

  const tenths = Math.round(expense / 1_000);
  const whole = Math.floor(tenths / 10);
  const rest = tenths % 10;

  return rest === 0 ? `-${won(whole)}만` : `-${won(whole)}.${rest}만`;
}
