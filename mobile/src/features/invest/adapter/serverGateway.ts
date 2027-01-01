import { z } from "zod";

import {
  api,
  ApiError,
  type InvestProfileInput,
  type ServerInvestProfile,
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

const PROFILE_OUT: Record<keyof Profile, keyof InvestProfileInput> = {
  age: "birthYear",
  salary: "annualSalary",
  work: "workType",
  homeless: "homeless",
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

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const amount = z.number().finite().nonnegative();
const ratio = z.number().finite().min(0).max(1);

// 숫자가 글자로 오거나 빠진 응답은 통째로 버린다. 반쯤 읽은 값이 화면에 가지 않게 한다.
const productSchema = z.object({
  code: z.string().min(1),
  group: z.string().min(1),
  name: z.string().min(1),
  icon: z.string(),
  summary: z.string(),
  riskGrade: z.string(),
  lockText: z.string(),
  detailType: z.string(),
});

const detailSchema = productSchema.extend({
  facts: z.array(z.object({ label: z.string(), value: z.string() })),
  goods: z.array(z.string()),
  cautions: z.array(z.string()),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
  source: z.string(),
  asOf: z.string().regex(ISO_DATE),
  calcType: z.string(),
  rangeLow: z.number().finite().nullable(),
  rangeHigh: z.number().finite().nullable(),
});

const policySchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  monthlyLimit: amount,
  months: z.number().int().positive(),
  recruiting: z.boolean(),
  roundNote: z.string(),
  asOf: z.string().regex(ISO_DATE),
  source: z.string(),
  conditions: z.array(z.object({ key: z.string(), verdict: z.string() })),
  contributionType: z.string(),
  contributionRate: ratio,
  generalRate: ratio,
  preferredRate: ratio,
  ageMin: z.number().int().nonnegative().optional(),
  ageMax: z.number().int().nonnegative().optional(),
  incomeMax: amount.optional(),
  generalIncomeMax: amount.optional(),
  preferredIncomeMax: amount.optional(),
});

const rateSchema = z.object({
  code: z.string().min(1),
  label: z.string().min(1),
  value: z.number().finite(),
  asOf: z.string().regex(ISO_DATE),
});

const quoteSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  group: z.string(),
  value: z.number().finite(),
  changePercent: z.number().finite(),
  asOf: z.string().regex(ISO_DATE).optional(),
  source: z.string().min(1).optional(),
});

const marketSchema = z.object({
  rates: z.array(z.unknown()),
  quotes: z.array(z.unknown()),
  quotesAvailable: z.boolean(),
});

type ServerProduct = z.infer<typeof productSchema>;
type ServerDetail = z.infer<typeof detailSchema>;
type ServerPolicy = z.infer<typeof policySchema>;

function each<T>(schema: z.ZodType<T>, items: unknown[]): T[] {
  return items.flatMap((item) => {
    const parsed = schema.safeParse(item);

    return parsed.success ? [parsed.data] : [];
  });
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

const lower = (value: unknown) =>
  typeof value === "string" ? value.toLowerCase() : value;

/** 서버 이름을 앱 이름으로만 옮긴다. 값이 맞는지는 resolveContent 가 본다. */
function toDocument(raw: Record<string, unknown>) {
  const groups = Array.isArray(raw.groups)
    ? raw.groups.map((g) => {
        const group = record(g);

        return {
          id: lower(group?.code),
          label: group?.label,
          hint: group?.hint,
        };
      })
    : undefined;
  const texts = Array.isArray(raw.texts)
    ? Object.fromEntries(
        raw.texts.flatMap((t) => {
          const text = record(t);

          return typeof text?.key === "string"
            ? [[text.key, text.content]]
            : [];
        }),
      )
    : undefined;

  return {
    groups,
    glossary: raw.glossary,
    parameters: raw.parameters,
    texts,
  };
}

const FALLBACK_ICON: TypeIcon = "tag";

function toIcon(icon: string): TypeIcon {
  return TYPE_ICONS.find((known) => known === icon) ?? FALLBACK_ICON;
}

function toSummary(p: ServerProduct): ProductSummary {
  return {
    id: p.code,
    group: p.group.toLowerCase(),
    name: p.name,
    icon: toIcon(p.icon),
    summary: p.summary,
    risk: RISK[p.riskGrade] ?? "ungraded",
    lock: p.lockText,
    ...(p.detailType === "POLICY" ? { route: "/invest/policy" as const } : {}),
  };
}

function toDetail(p: ServerDetail): InvestType {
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

function toPolicy(p: ServerPolicy): Policy {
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

  products: async () => {
    const products = each(
      productSchema,
      z.array(z.unknown()).parse(await api.invest.products()),
    ).map(toSummary);

    if (products.length === 0) throw new Error("쓸 수 있는 상품이 없어요");

    return products;
  },

  product: async (id) => {
    try {
      return toDetail(detailSchema.parse(await api.invest.product(id)));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;

      throw error;
    }
  },

  // 판정은 서버에 저장된 내 조건으로 한다. 넘겨받은 값은 쓰지 않는다.
  policy: async (code) =>
    toPolicy(policySchema.parse(await api.invest.policy(code))),

  market: async () => {
    const m = marketSchema.parse(await api.invest.market());

    return {
      rates: each(rateSchema, m.rates),
      quotes: m.quotesAvailable ? each(quoteSchema, m.quotes) : [],
    };
  },

  content: async () => {
    const raw = record(await api.invest.content());

    if (!raw) throw new Error("투자 정보를 읽지 못했어요");

    return {
      version: typeof raw.version === "string" ? raw.version : null,
      document: toDocument(raw),
    };
  },

  contentVersion: async () => {
    const version = record(await api.invest.contentVersion())?.version;

    return typeof version === "string" && version ? version : null;
  },
};

export const serverAccount: InvestAccount = {
  profile: async () => {
    const p = await api.invest.profile();

    return p ? toProfile(p) : null;
  },

  saveProfile: async (fields, profile, ageYear) => {
    const whole: InvestProfileInput = {
      birthYear: ageYear - profile.age,
      annualSalary: profile.salary,
      workType: WORK_OUT[profile.work],
      homeless: profile.homeless,
    };
    const patch = Object.fromEntries(
      fields.map((f) => [PROFILE_OUT[f], whole[PROFILE_OUT[f]]]),
    );

    try {
      return toProfile(await api.invest.patchProfile(patch));
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;

      // 서버에 내 조건이 없다. 일부만으로는 만들 수 없다.
      return toProfile(await api.invest.patchProfile(whole));
    }
  },

  plan: async () => toPlan(await api.invest.plan()),

  savePlan: async (fields, plan) => {
    const has = (field: keyof Plan) => fields.includes(field);

    return toPlan(
      await api.invest.patchPlan({
        ...(has("emergencyMonths")
          ? { emergencyMonths: plan.emergencyMonths }
          : {}),
        ...(has("emergencySaved")
          ? { emergencySaved: plan.emergencySaved }
          : {}),
        ...(has("portfolio")
          ? { portfolioType: PORTFOLIO_OUT[plan.portfolio] }
          : {}),
        ...(has("pensionPaid")
          ? { pensionPaid: plan.pensionPaid, pensionYear: plan.pensionYear }
          : {}),
        ...(has("allocation")
          ? {
              allocations: plan.allocation.map((s) => ({
                productCode: s.id,
                label: s.label,
                amount: s.amount,
              })),
            }
          : {}),
      }),
    );
  },
};
