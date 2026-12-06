import type { Profile } from "./profile";

export type Verdict = "met" | "notMet" | "needInput" | "selfCheck";

export type ContributionType =
  | "general"
  | "preferred"
  | "none"
  | "ineligible"
  | "unknown";

export type PolicyTerms = {
  code: string;
  name: string;
  monthlyLimit: number;
  months: number;
  recruiting: boolean;
  roundNote: string;
  asOf: string;
  source: string;
  generalRate: number;
  preferredRate: number;
};

export type PolicyLimits = {
  ageMin: number;
  ageMax: number;
  incomeMax: number;
  generalIncomeMax: number;
  preferredIncomeMax: number;
};

export type Policy = PolicyTerms &
  PolicyLimits & {
    age: Verdict;
    income: Verdict;
    household: Verdict;
    type: ContributionType;
    rate: number;
  };

export function judge(
  terms: PolicyTerms,
  limits: PolicyLimits,
  profile: Profile | null,
): Policy {
  if (!profile) {
    return {
      ...terms,
      ...limits,
      age: "needInput",
      income: "needInput",
      household: "selfCheck",
      type: "unknown",
      rate: terms.generalRate,
    };
  }

  const ageOk = profile.age >= limits.ageMin && profile.age <= limits.ageMax;
  const incomeOk = profile.salary <= limits.incomeMax;
  const type: ContributionType = !(ageOk && incomeOk)
    ? "ineligible"
    : profile.work === "sme" && profile.salary <= limits.preferredIncomeMax
      ? "preferred"
      : profile.salary <= limits.generalIncomeMax
        ? "general"
        : "none";

  return {
    ...terms,
    ...limits,
    age: ageOk ? "met" : "notMet",
    income: incomeOk ? "met" : "notMet",
    household: "selfCheck",
    type,
    rate:
      type === "preferred"
        ? terms.preferredRate
        : type === "general"
          ? terms.generalRate
          : 0,
  };
}

export function contribution(monthly: number, months: number, rate: number) {
  return Math.round(monthly * months * rate);
}

export type Eligibility = "eligible" | "ineligible" | "needInput";

export function eligibility(policy: Pick<Policy, "type"> | null): Eligibility {
  if (!policy || policy.type === "unknown") return "needInput";

  return policy.type === "ineligible" ? "ineligible" : "eligible";
}
