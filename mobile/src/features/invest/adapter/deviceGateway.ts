import { useLedger } from "@/entities/transaction/store";

import { judge, type PolicyLimits, type PolicyTerms } from "../model/policy";
import { recentMonths, summarize } from "../model/surplus";
import type { InvestReference } from "../port/InvestGateway";
import { BUNDLED_PRODUCTS } from "./bundledCatalog";

const YOUTH: PolicyTerms & PolicyLimits = {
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

const RATES = [
  {
    code: "BOK_BASE",
    label: "한국은행 기준금리",
    value: 3.25,
    asOf: "2026-11-26",
  },
  {
    code: "DEPOSIT_NEW",
    label: "신규 정기예금 평균",
    value: 3.56,
    asOf: "2026-10-31",
  },
];

/** 서버가 닿지 않을 때 기기 안 가계부와 앱에 담긴 자료로 같은 답을 낸다. */
export const deviceReference: InvestReference = {
  surplus: async () => {
    const { transactions } = useLedger.getState();

    return summarize(
      recentMonths(new Date(), 3).map(({ year, month }) => {
        const key = `${year}-${String(month).padStart(2, "0")}`;
        const inMonth = transactions.filter((t) => t.date.startsWith(key));
        const total = (type: "income" | "expense") =>
          inMonth
            .filter((t) => t.type === type)
            .reduce((sum, t) => sum + t.amount, 0);

        return {
          year,
          month,
          income: total("income"),
          expense: total("expense"),
        };
      }),
    );
  },

  products: async () => BUNDLED_PRODUCTS,

  product: async (id) => BUNDLED_PRODUCTS.find((p) => p.id === id) ?? null,

  policy: async (_code, profile) => judge(YOUTH, YOUTH, profile),

  market: async () => ({ rates: RATES, quotes: [] }),
};
