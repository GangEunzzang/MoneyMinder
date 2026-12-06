import { averageLabel, balance, recentMonths, summarize } from "./surplus";

describe("recentMonths", () => {
  it("이번 달을 빼고 끝난 달만 오래된 순으로 낸다", () => {
    expect(recentMonths(new Date(2026, 11, 6), 3)).toEqual([
      { year: 2026, month: 9 },
      { year: 2026, month: 10 },
      { year: 2026, month: 11 },
    ]);
  });

  it("해를 넘어간다", () => {
    expect(recentMonths(new Date(2027, 1, 1), 3)).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });
});

describe("summarize", () => {
  it("수입 평균에서 지출 평균을 뺀다", () => {
    const s = summarize([
      { year: 2026, month: 9, income: 3000000, expense: 2000000 },
      { year: 2026, month: 10, income: 3000000, expense: 2600000 },
      { year: 2026, month: 11, income: 2400000, expense: 2000000 },
    ]);

    expect(s.income).toBe(2800000);
    expect(s.expense).toBe(2200000);
    expect(s.average).toBe(600000);
    expect(s.months.map((m) => m.surplus)).toEqual([1000000, 400000, 400000]);
    expect(s.enough).toBe(true);
  });

  it("기록이 없으면 부족하다고 알린다", () => {
    const s = summarize([{ year: 2026, month: 11, income: 0, expense: 0 }]);

    expect(s.enough).toBe(false);
    expect(s.average).toBe(0);
    expect(s.recorded).toBe(0);
  });

  it("기록이 없는 달은 평균에서 뺀다", () => {
    const s = summarize([
      { year: 2026, month: 9, income: 0, expense: 0 },
      { year: 2026, month: 10, income: 3000000, expense: 2000000 },
      { year: 2026, month: 11, income: 3000000, expense: 2400000 },
    ]);

    expect(s.recorded).toBe(2);
    expect(s.income).toBe(3000000);
    expect(s.expense).toBe(2200000);
    expect(s.average).toBe(800000);
    expect(averageLabel(s)).toBe("기록이 있는 2개월 평균");
  });

  it("모든 달에 기록이 있으면 최근 몇 달 평균이라고 한다", () => {
    const s = summarize([
      { year: 2026, month: 10, income: 3000000, expense: 2000000 },
      { year: 2026, month: 11, income: 3000000, expense: 2400000 },
    ]);

    expect(averageLabel(s)).toBe("최근 2개월 평균");
  });
});

describe("balance", () => {
  it("남으면 그만큼 나눌 수 있다", () => {
    expect(balance(600000)).toEqual({
      kind: "surplus",
      amount: 600000,
      spendable: 600000,
    });
  });

  it("모자라면 크기만 양수로 내고 나눌 돈은 없다", () => {
    expect(balance(-250000)).toEqual({
      kind: "deficit",
      amount: 250000,
      spendable: 0,
    });
  });

  it("딱 맞으면 남는 것도 모자라는 것도 아니다", () => {
    expect(balance(0)).toEqual({ kind: "even", amount: 0, spendable: 0 });
  });
});
