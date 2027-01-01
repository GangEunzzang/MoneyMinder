import type { ColorName } from "@/shared/theme";

export type PortfolioKind = "stable" | "balanced" | "growth";

export const PORTFOLIO_LABEL: Record<PortfolioKind, string> = {
  stable: "안정형",
  balanced: "균형형",
  growth: "성장형",
};

type Shares = {
  deposit: number;
  global: number;
  domestic: number;
  bond: number;
};

export function portfolioParts(
  shares: Shares,
): { label: string; ratio: number; color: ColorName }[] {
  return [
    { label: "예·적금", ratio: shares.deposit, color: "brandFill" },
    { label: "해외 주식", ratio: shares.global, color: "accentViolet" },
    { label: "국내 주식", ratio: shares.domestic, color: "positive" },
    { label: "채권", ratio: shares.bond, color: "caution" },
  ];
}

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

/** 가정한 손익의 범위. 손해면 -, 이익이면 + 를 붙인다. */
export function profitRange(low: number, high: number) {
  const signed = (n: number) => {
    const man = Math.round(n / 10000);

    return `${man > 0 ? "+" : ""}${(man || 0).toLocaleString("ko-KR")}`;
  };

  return `${signed(low)}~${signed(high)}만원`;
}

export type RefundRules = {
  totalLimit: number;
  incomeLine: number;
  lowIncomeRate: number;
  highIncomeRate: number;
};

export function refund(yearly: number, salary: number, rules: RefundRules) {
  const rate =
    salary <= rules.incomeLine ? rules.lowIncomeRate : rules.highIncomeRate;

  return {
    rate,
    amount: Math.round(Math.min(yearly, rules.totalLimit) * rate),
  };
}
