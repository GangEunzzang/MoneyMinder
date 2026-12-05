export type RiskGrade = 1 | 2 | 3 | 4 | 5 | 6 | "none" | "varies" | "ungraded";

export const RISK_LABEL: Record<RiskGrade, string> = {
  1: "매우 높은 위험",
  2: "높은 위험",
  3: "다소 높은 위험",
  4: "보통 위험",
  5: "낮은 위험",
  6: "매우 낮은 위험",
  none: "원금 보장",
  varies: "담는 상품에 따라 달라요",
  ungraded: "등급 없음 · 값이 크게 움직여요",
};
