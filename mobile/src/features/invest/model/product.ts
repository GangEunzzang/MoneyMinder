import type { RiskGrade } from "./risk";

export const TYPE_ICONS = [
  "wallet",
  "bank",
  "lock",
  "graduation",
  "home",
  "umbrella",
  "persons",
  "tag",
  "chart",
  "globe",
  "certificate",
  "diamond",
  "thunder",
  "star",
] as const;

export type TypeIcon = (typeof TYPE_ICONS)[number];

export type ProductSummary = {
  id: string;
  /** 묶음 코드. 이름과 순서는 서버가 준 묶음 목록에서 찾는다. */
  group: string;
  name: string;
  icon: TypeIcon;
  summary: string;
  risk: RiskGrade;
  /** 목록 한 줄에 쓰는 묶이는 기간. */
  lock: string;
  route?: "/invest/policy";
};

export type InvestType = ProductSummary & {
  facts: { label: string; value: string }[];
  good: string[];
  caution: string[];
  faq: { q: string; a: string }[];
  source: string;
  calc?: "accumulate" | "refund";
  /** 가정 수익률 범위(연). 적립 계산에만 쓴다. */
  range?: [number, number];
};
