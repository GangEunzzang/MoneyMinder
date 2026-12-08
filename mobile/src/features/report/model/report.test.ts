import type { Transaction } from "@/entities/transaction/model";
import { wonShort } from "@/shared/lib/format";

import {
  biggestChange,
  categoryShares,
  firstRecordMonth,
  monthAverage,
  monthBars,
  NO_STORE,
  storeList,
  storeShares,
} from "./report";
import { averageLine, changeSentence, spentSentence } from "./reportCopy";

function spend(
  date: string,
  amount: number,
  categoryId = "cafe",
  merchant = "",
): Transaction {
  return {
    id: `${date}-${categoryId}-${amount}-${merchant}`,
    type: "expense",
    amount,
    categoryId,
    paymentMethodId: null,
    merchant,
    memo: "",
    date,
    autoRecorded: false,
    source: "manual",
    captureKey: null,
    occurredAt: null,
    needsReview: false,
  };
}

const TODAY = new Date(2026, 11, 8);

const TXNS: Transaction[] = [
  spend("2026-09-05", 300_000, "food"),
  spend("2026-10-05", 500_000, "food"),
  spend("2026-11-03", 200_000, "food", "스타벅스"),
  spend("2026-11-07", 50_000, "cafe", "스타벅스 "),
  spend("2026-11-20", 250_000, "food"),
  spend("2026-12-02", 100_000, "food", "스타 벅스"),
  spend("2026-12-05", 80_000, "cafe", "메가커피"),
  { ...spend("2026-12-06", 1_000_000, "salary"), type: "income" },
];

describe("monthBars", () => {
  it("ends at the chosen month and marks months before the first record", () => {
    const bars = monthBars(TXNS, "2026-12");

    expect(bars.map((b) => b.ym)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(bars.map((b) => b.beforeStart)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(bars[5]).toMatchObject({ expense: 180_000, selected: true });
  });

  it("marks every month when there is no record at all", () => {
    expect(monthBars([], "2026-12").every((b) => b.beforeStart)).toBe(true);
    expect(firstRecordMonth([])).toBeNull();
  });
});

describe("monthAverage", () => {
  it("counts finished months since the first record only", () => {
    const avg = monthAverage(monthBars(TXNS, "2026-12"), TODAY);

    expect(avg).toEqual({
      amount: 433_333,
      from: "2026-09",
      to: "2026-11",
      months: 3,
    });
  });

  it("includes the chosen month once it is over", () => {
    const avg = monthAverage(monthBars(TXNS, "2026-11"), TODAY);

    expect(avg).toMatchObject({ from: "2026-09", to: "2026-11", months: 3 });
  });

  it("is null in the first month of use", () => {
    expect(
      monthAverage(monthBars([spend("2026-12-01", 5_000)], "2026-12"), TODAY),
    ).toBeNull();
  });
});

describe("biggestChange", () => {
  it("compares a running month with the same days of last month", () => {
    const change = biggestChange(TXNS, "2026-12", TODAY);

    // 11월 1~8일: food 200,000 · cafe 50,000 / 12월 1~8일: food 100,000 · cafe 80,000
    expect(change).toEqual({
      categoryId: "food",
      diff: -100_000,
      running: true,
    });
  });

  it("compares a finished month with the whole previous month", () => {
    const change = biggestChange(
      [...TXNS, spend("2026-11-25", 30_000, "cafe")],
      "2026-11",
      TODAY,
    );

    // 10월 food 500,000 → 11월 food 450,000 · cafe 0 → 80,000
    expect(change).toEqual({
      categoryId: "cafe",
      diff: 80_000,
      running: false,
    });
  });

  it("stays quiet without last month or below the threshold", () => {
    expect(biggestChange(TXNS, "2026-09", TODAY)).toBeNull();
    const tiny = [spend("2026-10-02", 10_000), spend("2026-11-02", 15_000)];
    expect(biggestChange(tiny, "2026-11", TODAY)).toBeNull();
  });
});

describe("shares", () => {
  it("ranks categories with counts and shares, ignoring income", () => {
    expect(categoryShares(TXNS, "2026-12")).toEqual([
      { key: "food", label: "food", amount: 100_000, count: 1, share: 56 },
      { key: "cafe", label: "cafe", amount: 80_000, count: 1, share: 44 },
    ]);
  });

  it("groups stores by name ignoring spaces and case, unnamed last", () => {
    const rows = storeShares(
      [...TXNS, spend("2026-11-21", 1_000, "food")],
      "2026-11",
    );

    expect(rows.map((r) => [r.label, r.count, r.amount])).toEqual([
      ["스타벅스", 2, 250_000],
      ["", 2, 251_000],
    ]);
    expect(rows[rows.length - 1].key).toBe(NO_STORE);
  });
});

describe("copy", () => {
  it("writes the spend sentence for each state", () => {
    expect(spentSentence("2026-12", 742_000, false, TODAY)).toBe(
      "12월에 74.2만 썼어요",
    );
    expect(spentSentence("2026-12", 0, false, TODAY)).toBe(
      "12월에는 아직 쓴 돈이 없어요",
    );
    expect(spentSentence("2026-08", 0, true, TODAY)).toBe(
      "8월에는 기록이 없어요",
    );
    expect(spentSentence("2025-12", 0, false, TODAY)).toBe(
      "2025년 12월에는 쓴 돈이 없어요",
    );
  });

  it("writes the average line", () => {
    expect(
      averageLine(
        { amount: 765_000, from: "2026-07", to: "2026-11", months: 5 },
        "2026-12",
        TODAY,
      ),
    ).toEqual({
      lead: "월 평균 76.5만",
      rest: "7–11월 · 12월 8일까지",
    });
    expect(
      averageLine(
        { amount: 50_000, from: "2026-11", to: "2026-11", months: 1 },
        "2026-11",
        TODAY,
      ),
    ).toEqual({
      lead: "월 평균 5만",
      rest: "11월",
    });
    expect(averageLine(null, "2026-12", TODAY).lead).toBeNull();
  });

  it("writes the change pill with the right particle", () => {
    expect(
      changeSentence(
        { categoryId: "cafe", diff: 24_000, running: true },
        "카페·간식",
      ),
    ).toBe("카페·간식이 지난달 이맘때보다 2.4만 늘었어요");
    expect(
      changeSentence(
        { categoryId: "x", diff: -100_000, running: false },
        "쇼핑",
      ),
    ).toBe("쇼핑이 지난달보다 10만 줄었어요");
    expect(
      changeSentence({ categoryId: "x", diff: 30_000, running: false }, "교통"),
    ).toBe("교통이 지난달보다 3만 늘었어요");
  });

  it("shortens money", () => {
    expect([
      wonShort(9_800),
      wonShort(10_000),
      wonShort(742_000),
      wonShort(120_000_000),
    ]).toEqual(["9,800원", "1만", "74.2만", "1.2억"]);
  });
});

describe("storeList", () => {
  it("keeps the top stores open, folds the rest, and puts unnamed last", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      key: `s${i}`,
      label: `가게${i}`,
      amount: 100 - i,
      count: 1,
      share: 10,
    }));
    const list = storeList(
      [...rows, { key: NO_STORE, label: "", amount: 5, count: 3, share: 1 }],
      8,
    );

    expect(list.top).toHaveLength(8);
    expect(list.rest.map((r) => r.key)).toEqual(["s8", "s9"]);
    expect(list.unnamed?.count).toBe(3);
  });
});
