import { toDateKey, won } from '@/shared/lib/format';

import { isExpense, type Transaction } from './model';

export type CalendarDay = {
  /** YYYY-MM-DD */
  key: string;
  day: number;
  /** 줄을 채우려고 끌어온 앞뒤 달의 날. 금액은 싣지 않는다. */
  outside: boolean;
  income: number;
  spend: number;
};

export type CalendarMonth = {
  /** 일요일 시작, 7의 배수. */
  days: CalendarDay[];
  income: number;
  spend: number;
};

export function calendarMonth(txns: readonly Transaction[], ym: string): CalendarMonth {
  const [y, m] = ym.split('-').map(Number);
  const lead = new Date(y, m - 1, 1).getDay();
  const last = new Date(y, m, 0).getDate();
  const total = Math.ceil((lead + last) / 7) * 7;

  const sums = new Map<string, { income: number; spend: number }>();
  let income = 0;
  let spend = 0;

  for (const t of txns) {
    if (!t.date.startsWith(`${ym}-`)) continue;
    const sum = sums.get(t.date) ?? { income: 0, spend: 0 };
    if (isExpense(t)) {
      sum.spend += t.amount;
      spend += t.amount;
    } else {
      sum.income += t.amount;
      income += t.amount;
    }
    sums.set(t.date, sum);
  }

  const days: CalendarDay[] = [];
  for (let i = 0; i < total; i += 1) {
    const date = new Date(y, m - 1, 1 - lead + i);
    const key = toDateKey(date);
    const outside = i < lead || i >= lead + last;
    const sum = outside ? undefined : sums.get(key);

    days.push({
      key,
      day: date.getDate(),
      outside,
      income: sum?.income ?? 0,
      spend: sum?.spend ?? 0,
    });
  }

  return { days, income, spend };
}

/** 달력 칸의 금액. 부호도 단위도 없이 숫자만 — 색과 줄 위치가 뜻을 전한다. 0 은 비운다. */
export function cellAmount(n: number): string | null {
  return n > 0 ? won(n) : null;
}

/** 이번 달을 열면 오늘이 골라져 있다. 다른 달은 고른 날 없이 연다. */
export function defaultPick(ym: string, today: Date): string | null {
  const key = toDateKey(today);

  return key.startsWith(`${ym}-`) ? key : null;
}
