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
  /** 기록이 있는 달 수. 평균은 이 달들로만 낸다. */
  recorded: number;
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

export function recordedMonths(
  flows: Pick<MonthFlow, "income" | "expense">[],
) {
  return flows.filter((f) => f.income > 0 || f.expense > 0).length;
}

export function summarize(flows: MonthFlow[]): Surplus {
  const recorded = recordedMonths(flows);
  const n = Math.max(1, recorded);
  const income = Math.round(flows.reduce((sum, f) => sum + f.income, 0) / n);
  const expense = Math.round(flows.reduce((sum, f) => sum + f.expense, 0) / n);

  return {
    average: income - expense,
    income,
    expense,
    enough: recorded > 0,
    recorded,
    months: flows.map((f) => ({ ...f, surplus: f.income - f.expense })),
  };
}

export function averageLabel(s: Pick<Surplus, "recorded" | "months">) {
  return s.recorded < s.months.length
    ? `기록이 있는 ${s.recorded}개월 평균`
    : `최근 ${s.months.length}개월 평균`;
}

export type Balance = {
  kind: "surplus" | "even" | "deficit";
  /** 남거나 모자라는 크기. 늘 0 이상이다. */
  amount: number;
  /** 나눠 담을 수 있는 돈. 모자라면 0 이다. */
  spendable: number;
};

export function balance(average: number): Balance {
  return {
    kind: average > 0 ? "surplus" : average < 0 ? "deficit" : "even",
    amount: Math.abs(average),
    spendable: Math.max(0, average),
  };
}
