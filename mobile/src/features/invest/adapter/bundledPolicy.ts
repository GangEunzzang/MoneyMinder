import type { PolicyLimits, PolicyTerms } from "../model/policy";

export const YOUTH: PolicyTerms & PolicyLimits = {
  code: "youth",
  name: "청년미래적금",
  monthlyLimit: 500000,
  months: 36,
  recruiting: false,
  roundNote: "3차 모집은 2027년 1분기 예정이에요",
  asOf: "2026-12-06",
  source: "금융위원회 2026년 9월 16일 보도자료",
  generalRate: 0.06,
  preferredRate: 0.12,
  ageMin: 19,
  ageMax: 34,
  incomeMax: 75000000,
  generalIncomeMax: 60000000,
  preferredIncomeMax: 36000000,
};
