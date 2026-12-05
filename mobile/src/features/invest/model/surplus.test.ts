import { recentMonths, summarize } from "./surplus";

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
  });
});
