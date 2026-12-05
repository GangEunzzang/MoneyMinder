import {
  api,
  ApiError,
  type ServerInvestProduct,
  type ServerInvestProductDetail,
  type ServerInvestProfile,
  type ServerPolicyVerdict,
  type ServerSavingsPlan,
} from "@/shared/lib/api";

import type { PortfolioKind } from "../model/calc";
import { koreanDate } from "../model/date";
import type { Plan } from "../model/plan";
import type { ContributionType, Verdict } from "../model/policy";
import type { InvestType, ProductSummary, TypeIcon } from "../model/product";
import type { Profile, Work } from "../model/profile";
import type { RiskGrade } from "../model/risk";
import type { InvestAccount, InvestReference } from "../port/InvestGateway";

const VERDICT: Record<ServerPolicyVerdict, Verdict> = {
  MET: "met",
  NOT_MET: "notMet",
  NEED_INPUT: "needInput",
  SELF_CHECK: "selfCheck",
};

function toRisk(grade: ServerInvestProduct["riskGrade"]): RiskGrade {
  if (grade === "NONE") return "none";
  if (grade === "VARIES") return "varies";
  if (grade === "UNGRADED") return "ungraded";

  return Number(grade) as RiskGrade;
}

function toSummary(p: ServerInvestProduct): ProductSummary {
  return {
    id: p.code,
    group: p.group.toLowerCase() as ProductSummary["group"],
    name: p.name,
    icon: p.icon as TypeIcon,
    summary: p.summary,
    risk: toRisk(p.riskGrade),
    lock: p.lockText,
    ...(p.detailType === "POLICY" ? { route: "/invest/policy" as const } : {}),
  };
}

function toDetail(p: ServerInvestProductDetail): InvestType {
  return {
    ...toSummary(p),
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

function toProfile(p: ServerInvestProfile): Profile {
  return {
    age: p.age,
    salary: p.annualSalary,
    work: p.workType.toLowerCase() as Work,
    homeless: p.homeless,
  };
}

function toPlan(p: ServerSavingsPlan): Plan {
  return {
    emergencyMonths: p.emergencyMonths,
    emergencySaved: p.emergencySaved,
    portfolio: p.portfolioType.toLowerCase() as PortfolioKind,
    pensionPaid: p.pensionPaid,
    allocation: p.allocations.map((a) => ({
      id: a.productCode,
      label: a.label,
      amount: a.amount,
    })),
  };
}

export const serverReference: InvestReference = {
  surplus: () => api.invest.surplus(),

  products: async () => (await api.invest.products()).map(toSummary),

  product: async (id) => {
    try {
      return toDetail(await api.invest.product(id));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;

      throw error;
    }
  },

  // 판정은 서버에 저장된 내 조건으로 한다. 넘겨받은 값은 쓰지 않는다.
  policy: async (code) => {
    const p = await api.invest.policy(code);
    const verdict = (key: "AGE" | "INCOME" | "HOUSEHOLD") =>
      VERDICT[p.conditions.find((c) => c.key === key)?.verdict ?? "SELF_CHECK"];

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
      age: verdict("AGE"),
      income: verdict("INCOME"),
      household: verdict("HOUSEHOLD"),
      type: p.contributionType.toLowerCase() as ContributionType,
      rate: p.contributionRate,
    };
  },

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
        workType: profile.work.toUpperCase() as ServerInvestProfile["workType"],
        homeless: profile.homeless,
      }),
    ),

  plan: async () => toPlan(await api.invest.plan()),

  savePlan: async (plan) =>
    toPlan(
      await api.invest.savePlan({
        emergencyMonths: plan.emergencyMonths,
        emergencySaved: plan.emergencySaved,
        portfolioType:
          plan.portfolio.toUpperCase() as ServerSavingsPlan["portfolioType"],
        pensionPaid: plan.pensionPaid,
        pensionYear: new Date().getFullYear(),
        allocations: plan.allocation.map((s) => ({
          productCode: s.id,
          label: s.label,
          amount: s.amount,
        })),
      }),
    ),
};
