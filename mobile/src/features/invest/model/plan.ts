import type { PortfolioKind } from "./calc";

export type Slice = { id: string; label: string; amount: number };

export type Plan = {
  emergencyMonths: number;
  emergencySaved: number;
  portfolio: PortfolioKind;
  pensionPaid: number;
  allocation: Slice[];
};

export const EMPTY_PLAN: Plan = {
  emergencyMonths: 3,
  emergencySaved: 0,
  portfolio: "balanced",
  pensionPaid: 0,
  allocation: [],
};

export const EMERGENCY_SLICE = "emergency";
export const MAX_SLICES = 20;

/** 평균 지출은 원 단위로 떨어지지 않으므로 만원으로 올린다. */
export function emergencyTarget(monthlyExpense: number, months: number) {
  return Math.ceil((monthlyExpense * months) / 10000) * 10000;
}

export function sliceAmount(allocation: Slice[], id: string) {
  return allocation.find((s) => s.id === id)?.amount ?? 0;
}

export function allocated(allocation: Slice[]) {
  return allocation.reduce((sum, s) => sum + s.amount, 0);
}

/** 있으면 금액만 바꾸고, 없으면 맨 뒤에 넣는다. 꽉 찼으면 그대로 둔다. */
export function putSlice(allocation: Slice[], slice: Slice): Slice[] {
  if (allocation.some((s) => s.id === slice.id)) {
    return allocation.map((s) => (s.id === slice.id ? slice : s));
  }

  return allocation.length >= MAX_SLICES ? allocation : [...allocation, slice];
}
