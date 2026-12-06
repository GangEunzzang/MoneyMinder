import {
  api,
  ApiError,
  type ServerInvestProduct,
  type ServerInvestProductDetail,
  type ServerInvestProfile,
  type ServerPolicyEligibility,
  type ServerSavingsPlan,
  type ServerSurplus,
  type ServerWorkType,
} from "@/shared/lib/api";

import type { PortfolioKind } from "../model/calc";
import { koreanDate } from "../model/date";
import type { Plan } from "../model/plan";
import type { ContributionType, Policy, Verdict } from "../model/policy";
import {
  type InvestType,
  type ProductSummary,
  TYPE_ICONS,
  type TypeGroup,
  type TypeIcon,
} from "../model/product";
import type { Profile, Work } from "../model/profile";
import type { RiskGrade } from "../model/risk";
import { recordedMonths, type Surplus } from "../model/surplus";
import type { InvestAccount, InvestReference } from "../port/InvestGateway";
import { YOUTH } from "./bundledPolicy";

// 서버 문자열은 앱보다 먼저 늘 수 있다. 모르는 값이 화면까지 가지 않게 표로만 옮긴다.
const VERDICT: Record<string, Verdict> = {
  MET: "met",
  NOT_MET: "notMet",
  NEED_INPUT: "needInput",
  SELF_CHECK: "selfCheck",
};

const GROUP: Record<string, TypeGroup> = {
  SAFE: "safe",
  POLICY: "policy",
  TAX: "tax",
  MARKET: "market",
};

const RISK: Record<string, RiskGrade> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  NONE: "none",
  VARIES: "varies",
  UNGRADED: "ungraded",
};

const WORK: Record<string, Work> = {
  EMPLOYEE: "employee",
  SME: "sme",
  SELF: "self",
  NONE: "none",
};

const WORK_OUT: Record<Work, ServerWorkType> = {
  employee: "EMPLOYEE",
  sme: "SME",
  self: "SELF",
  none: "NONE",
};

const PORTFOLIO: Record<string, PortfolioKind> = {
  STABLE: "stable",
  BALANCED: "balanced",
  GROWTH: "growth",
};

const PORTFOLIO_OUT: Record<PortfolioKind, ServerSavingsPlan["portfolioType"]> =
  {
    stable: "STABLE",
    balanced: "BALANCED",
    growth: "GROWTH",
  };

const CONTRIBUTION: Record<string, ContributionType> = {
  GENERAL: "general",
  PREFERRED: "preferred",
  NONE: "none",
  INELIGIBLE: "ineligible",
  UNKNOWN: "unknown",
};

const FALLBACK_ICON: TypeIcon = "tag";

function toIcon(icon: string): TypeIcon {
  return TYPE_ICONS.find((known) => known === icon) ?? FALLBACK_ICON;
}

function toSummary(p: ServerInvestProduct): ProductSummary | null {
  const group = GROUP[p.group];

  if (!group) return null;

  return {
    id: p.code,
    group,
    name: p.name,
    icon: toIcon(p.icon),
    summary: p.summary,
    risk: RISK[p.riskGrade] ?? "ungraded",
    lock: p.lockText,
    ...(p.detailType === "POLICY" ? { route: "/invest/policy" as const } : {}),
  };
}

function toDetail(p: ServerInvestProductDetail): InvestType | null {
  const summary = toSummary(p);

  if (!summary) return null;

  return {
    ...summary,
    facts: p.facts,
    good: p.goods,
    caution: p.cautions,
    faq: p.faqs.map((f) => ({ q: f.question, a: f.answer })),
    source: `${koreanDate(p.asOf)} 기준 · ${p.source}`,
    ...(p.calcType === "ACCUMULATE" ? { calc: "accumulate" as const } : {}),
    ...(p.calcType === "REFUND" ? { calc: "refund" as const } : {}),
    ...(p.rangeLow != null && p.rangeHigh != null
      ? { range: [p.rangeLow, p.rangeHigh] as [number, number] }
      : {}),
  };
}

function toSurplus(s: ServerSurplus): Surplus {
  return { ...s, recorded: recordedMonths(s.months) };
}

function toProfile(p: ServerInvestProfile): Profile {
  return {
    age: p.age,
    salary: p.annualSalary,
    work: WORK[p.workType] ?? "employee",
    homeless: p.homeless,
  };
}

function toPlan(p: ServerSavingsPlan): Plan {
  return {
    emergencyMonths: p.emergencyMonths,
    emergencySaved: p.emergencySaved,
    portfolio: PORTFOLIO[p.portfolioType] ?? "balanced",
    pensionPaid: p.pensionPaid,
    pensionYear: p.pensionYear,
    allocation: p.allocations.map((a) => ({
      id: a.productCode,
      label: a.label,
      amount: a.amount,
    })),
  };
}

function toPolicy(p: ServerPolicyEligibility): Policy {
  const verdict = (key: "AGE" | "INCOME" | "HOUSEHOLD") =>
    VERDICT[p.conditions.find((c) => c.key === key)?.verdict ?? ""] ??
    "selfCheck";

  return {
    code: p.code,
    name: p.name,
    monthlyLimit: p.monthlyLimit,
    months: p.months,
    recruiting: p.recruiting,
    roundNote: p.roundNote,
    asOf: p.asOf,
    source: p.source,
    generalRate: p.generalRate,
    preferredRate: p.preferredRate,
    ageMin: p.ageMin ?? YOUTH.ageMin,
    ageMax: p.ageMax ?? YOUTH.ageMax,
    incomeMax: p.incomeMax ?? YOUTH.incomeMax,
    generalIncomeMax: p.generalIncomeMax ?? YOUTH.generalIncomeMax,
    preferredIncomeMax: p.preferredIncomeMax ?? YOUTH.preferredIncomeMax,
    age: verdict("AGE"),
    income: verdict("INCOME"),
    household: verdict("HOUSEHOLD"),
    type: CONTRIBUTION[p.contributionType] ?? "unknown",
    rate: p.contributionRate,
  };
}

export const serverReference: InvestReference = {
  surplus: async () => toSurplus(await api.invest.surplus()),

  products: async () =>
    (await api.invest.products())
      .map(toSummary)
      .filter((p): p is ProductSummary => p != null),

  product: async (id) => {
    try {
      return toDetail(await api.invest.product(id));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;

      throw error;
    }
  },

  // 판정은 서버에 저장된 내 조건으로 한다. 넘겨받은 값은 쓰지 않는다.
  policy: async (code) => toPolicy(await api.invest.policy(code)),

  market: async () => {
    const m = await api.invest.market();

    return { rates: m.rates, quotes: m.quotesAvailable ? m.quotes : [] };
  },
};

export const serverAccount: InvestAccount = {
  profile: async () => {
    const p = await api.invest.profile();

    return p ? toProfile(p) : null;
  },

  saveProfile: async (profile) =>
    toProfile(
      await api.invest.saveProfile({
        birthYear: new Date().getFullYear() - profile.age,
        annualSalary: profile.salary,
        workType: WORK_OUT[profile.work],
        homeless: profile.homeless,
      }),
    ),

  plan: async () => toPlan(await api.invest.plan()),

  savePlan: async (plan) =>
    toPlan(
      await api.invest.savePlan({
        emergencyMonths: plan.emergencyMonths,
        emergencySaved: plan.emergencySaved,
        portfolioType: PORTFOLIO_OUT[plan.portfolio],
        pensionPaid: plan.pensionPaid,
        pensionYear: plan.pensionYear,
        allocations: plan.allocation.map((s) => ({
          productCode: s.id,
          label: s.label,
          amount: s.amount,
        })),
      }),
    ),
};
