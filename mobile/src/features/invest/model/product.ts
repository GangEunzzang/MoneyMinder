import type { RiskGrade } from "./risk";

export type TypeGroup = "safe" | "policy" | "tax" | "market";

export const GROUPS: { id: TypeGroup; label: string; hint: string }[] = [
  { id: "safe", label: "원금 지키기", hint: "곧 쓸 돈과 비상금을 두는 곳" },
  {
    id: "policy",
    label: "정부 지원",
    hint: "조건이 맞으면 정부가 보태 주는 상품",
  },
  { id: "tax", label: "절세 계좌", hint: "세금을 돌려받거나 덜 내는 계좌" },
  {
    id: "market",
    label: "시장 투자",
    hint: "값이 오르내리고 원금을 잃을 수 있어요",
  },
];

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
  group: TypeGroup;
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
