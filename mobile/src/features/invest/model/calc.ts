import type { ColorName } from "@/shared/theme";

export type PortfolioKind = "stable" | "balanced" | "growth";

type Part = { label: string; ratio: number; color: ColorName };

const PARTS = (a: number, b: number, c: number, d: number): Part[] => [
  { label: "예·적금", ratio: a, color: "brandFill" },
  { label: "해외 주식", ratio: b, color: "accentViolet" },
  { label: "국내 주식", ratio: c, color: "positive" },
  { label: "채권", ratio: d, color: "caution" },
];

export const PORTFOLIOS: Record<
  PortfolioKind,
  { label: string; parts: Part[]; low: number; high: number }
> = {
  stable: {
    label: "안정형",
    parts: PARTS(60, 15, 10, 15),
    low: 0.01,
    high: 0.04,
  },
  balanced: {
    label: "균형형",
    parts: PARTS(40, 30, 20, 10),
    low: 0.01,
    high: 0.07,
  },
  growth: {
    label: "성장형",
    parts: PARTS(20, 45, 25, 10),
    low: -0.01,
    high: 0.1,
  },
};

/** 매달 같은 금액을 넣었을 때 연 수익률 r 로 n 년 뒤 모이는 돈. */
export function accumulate(monthly: number, years: number, rate: number) {
  const n = years * 12;
  const r = rate / 12;
  const total =
    r === 0 ? monthly * n : monthly * ((Math.pow(1 + r, n) - 1) / r);

  // 가정 수익률로 낸 값이라 만원 아래는 의미가 없다.
  return Math.round(total / 10000) * 10000;
}

/** 돈 넣은 만큼과 가정 범위를 해마다 한 점씩. */
export function project(
  monthly: number,
  years: number,
  low: number,
  high: number,
) {
  const at = (rate: number, y: number) => {
    const n = y * 12;
    const r = rate / 12;

    return r === 0 ? monthly * n : monthly * ((Math.pow(1 + r, n) - 1) / r);
  };
  const steps = Array.from({ length: years + 1 }, (_, y) => y);

  return {
    principal: steps.map((y) => monthly * y * 12),
    low: steps.map((y) => at(low, y)),
    high: steps.map((y) => at(high, y)),
  };
}

export function manwon(n: number) {
  return `${Math.round(n / 10000).toLocaleString("ko-KR")}만원`;
}

export const PENSION = {
  savingsLimit: 6000000,
  totalLimit: 9000000,
  lowIncome: 55000000,
};

export function refund(yearly: number, salary: number) {
  const rate = salary <= PENSION.lowIncome ? 0.165 : 0.132;

  return {
    rate,
    amount: Math.round(Math.min(yearly, PENSION.totalLimit) * rate),
  };
}
