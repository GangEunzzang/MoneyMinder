import {
  EMPTY_PLAN,
  emergencyProgress,
  forYear,
  MAX_SLICES,
  putSlice,
  restorePlan,
  room,
  type Slice,
} from "./plan";

const slice = (id: string, amount = 0): Slice => ({ id, label: id, amount });

describe("forYear", () => {
  const paid = { ...EMPTY_PLAN, pensionPaid: 6000000, pensionYear: 2026 };

  it("같은 해면 넣은 돈을 그대로 둔다", () => {
    expect(forYear(paid, 2026)).toBe(paid);
  });

  it("해가 바뀌면 넣은 돈을 0 부터 다시 센다", () => {
    expect(forYear(paid, 2027)).toMatchObject({
      pensionPaid: 0,
      pensionYear: 2027,
    });
  });
});

describe("restorePlan", () => {
  it("해가 없는 옛 저장분은 올해 것으로 본다", () => {
    expect(restorePlan({ pensionPaid: 1200000 }, 2026)).toEqual({
      ...EMPTY_PLAN,
      pensionPaid: 1200000,
      pensionYear: 2026,
    });
  });

  it("저장분이 없으면 빈 계획이다", () => {
    expect(restorePlan(undefined, 2026)).toEqual({
      ...EMPTY_PLAN,
      pensionYear: 2026,
    });
  });

  it("지난해 저장분은 넣은 돈을 비운다", () => {
    expect(
      restorePlan({ pensionPaid: 1200000, pensionYear: 2025 }, 2026),
    ).toMatchObject({ pensionPaid: 0, pensionYear: 2026 });
  });
});

describe("emergencyProgress", () => {
  it("목표 · 남은 돈 · 채우는 데 걸리는 달을 낸다", () => {
    expect(
      emergencyProgress({
        expense: 2204000,
        months: 3,
        saved: 1000000,
        monthly: 500000,
      }),
    ).toEqual({ target: 6620000, left: 5620000, filled: false, monthsToFill: 12 });
  });

  it("매달 넣는 돈이 없으면 언제 채울지 모른다", () => {
    expect(
      emergencyProgress({ expense: 2000000, months: 3, saved: 0, monthly: 0 })
        .monthsToFill,
    ).toBeNull();
  });

  it("목표만큼 모았으면 다 채운 것이다", () => {
    expect(
      emergencyProgress({
        expense: 2000000,
        months: 3,
        saved: 7000000,
        monthly: 0,
      }),
    ).toMatchObject({ left: 0, filled: true });
  });

  it("지출 기록이 없으면 채웠다고 하지 않는다", () => {
    expect(
      emergencyProgress({ expense: 0, months: 3, saved: 0, monthly: 0 }).filled,
    ).toBe(false);
  });
});

describe("room", () => {
  it("남는 돈에서 정한 돈을 뺀다", () => {
    expect(room(500000, [slice("a", 200000)])).toEqual({
      budget: 500000,
      total: 200000,
      left: 300000,
      over: 0,
    });
  });

  it("남는 돈보다 많이 정하면 넘친 만큼을 알린다", () => {
    expect(room(500000, [slice("a", 700000)])).toMatchObject({
      left: 0,
      over: 200000,
    });
  });

  it("남는 돈이 없어도 아무것도 안 정했으면 넘친 게 아니다", () => {
    expect(room(-300000, [slice("a", 0)])).toEqual({
      budget: 0,
      total: 0,
      left: 0,
      over: 0,
    });
  });
});

describe("putSlice", () => {
  const full = Array.from({ length: MAX_SLICES }, (_, i) => slice(`s${i}`));

  it("없으면 맨 뒤에 넣는다", () => {
    expect(putSlice([slice("a")], slice("b"))).toEqual([slice("a"), slice("b")]);
  });

  it("있으면 금액만 바꾼다", () => {
    expect(putSlice([slice("a")], slice("a", 100000))).toEqual([
      slice("a", 100000),
    ]);
  });

  it("꽉 찼으면 못 넣었다고 알린다", () => {
    expect(putSlice(full, slice("new"))).toBeNull();
  });

  it("꽉 차도 이미 있는 것은 바꿀 수 있다", () => {
    expect(putSlice(full, slice("s0", 100000))?.[0].amount).toBe(100000);
  });
});
