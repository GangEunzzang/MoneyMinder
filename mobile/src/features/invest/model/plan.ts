import type { PortfolioKind } from "./calc";

export type Slice = { id: string; label: string; amount: number };

export type Plan = {
  emergencyMonths: number;
  emergencySaved: number;
  portfolio: PortfolioKind;
  pensionPaid: number;
  /** pensionPaid 를 넣은 해. 해가 바뀌면 넣은 돈은 0 부터 다시 센다. */
  pensionYear: number;
  allocation: Slice[];
};

export const EMPTY_PLAN: Plan = {
  emergencyMonths: 3,
  emergencySaved: 0,
  portfolio: "balanced",
  pensionPaid: 0,
  pensionYear: 0,
  allocation: [],
};

/** 아무것도 정하지 않은 계획인가. */
export function isUntouched(plan: Plan): boolean {
  return (
    plan.emergencyMonths === EMPTY_PLAN.emergencyMonths &&
    plan.emergencySaved === 0 &&
    plan.portfolio === EMPTY_PLAN.portfolio &&
    plan.pensionPaid === 0 &&
    plan.allocation.length === 0
  );
}

export const EMERGENCY_SLICE = "emergency";
export const MAX_SLICES = 20;

export function forYear(plan: Plan, year: number): Plan {
  return plan.pensionYear >= year
    ? plan
    : { ...plan, pensionPaid: 0, pensionYear: year };
}

/** 해를 적기 전에 저장된 계획은 그때 값이 올해 것이라고 본다. */
export function restorePlan(
  stored: Partial<Plan> | null | undefined,
  year: number,
): Plan {
  return forYear(
    { ...EMPTY_PLAN, ...stored, pensionYear: stored?.pensionYear ?? year },
    year,
  );
}

/** 평균 지출은 원 단위로 떨어지지 않으므로 만원으로 올린다. */
export function emergencyTarget(monthlyExpense: number, months: number) {
  return Math.ceil((monthlyExpense * months) / 10000) * 10000;
}

export function emergencyProgress(input: {
  expense: number;
  months: number;
  saved: number;
  monthly: number;
}) {
  const target = emergencyTarget(input.expense, input.months);
  const left = Math.max(0, target - input.saved);

  return {
    target,
    left,
    filled: target > 0 && left === 0,
    /** 매달 넣는 돈이 없으면 언제 채울지 알 수 없다. */
    monthsToFill: input.monthly > 0 ? Math.ceil(left / input.monthly) : null,
  };
}

export function sliceAmount(allocation: Slice[], id: string) {
  return allocation.find((s) => s.id === id)?.amount ?? 0;
}

export function allocated(allocation: Slice[]) {
  return allocation.reduce((sum, s) => sum + s.amount, 0);
}

/** 남는 돈이 없으면 나눌 수 있는 돈은 0 이다. 아무것도 안 정했으면 넘친 게 아니다. */
export function room(average: number, allocation: Slice[]) {
  const budget = Math.max(0, average);
  const total = allocated(allocation);

  return {
    budget,
    total,
    left: Math.max(0, budget - total),
    over: Math.max(0, total - budget),
  };
}

/** 있으면 금액만 바꾸고, 없으면 맨 뒤에 넣는다. 꽉 차서 못 넣으면 null 이다. */
export function putSlice(allocation: Slice[], slice: Slice): Slice[] | null {
  if (allocation.some((s) => s.id === slice.id)) {
    return allocation.map((s) => (s.id === slice.id ? slice : s));
  }

  return allocation.length >= MAX_SLICES ? null : [...allocation, slice];
}
