export type MonthFlow = {
  year: number;
  month: number;
  income: number;
  expense: number;
};

export type Surplus = {
  average: number;
  income: number;
  expense: number;
  /** 본 기간에 기록이 하나라도 있는가. 없으면 평균을 보여 주지 않는다. */
  enough: boolean;
  months: (MonthFlow & { surplus: number })[];
};

/** 이번 달은 아직 안 끝났으므로 빼고, 그 앞의 끝난 달만 오래된 순으로. */
export function recentMonths(
  today: Date,
  count: number,
): { year: number; month: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (count - i), 1);

    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
}

export function summarize(flows: MonthFlow[]): Surplus {
  const n = Math.max(1, flows.length);
  const income = Math.round(flows.reduce((sum, f) => sum + f.income, 0) / n);
  const expense = Math.round(flows.reduce((sum, f) => sum + f.expense, 0) / n);

  return {
    average: income - expense,
    income,
    expense,
    enough: flows.some((f) => f.income > 0 || f.expense > 0),
    months: flows.map((f) => ({ ...f, surplus: f.income - f.expense })),
  };
}
