import { useLedger } from "@/entities/transaction/store";

import { judge } from "../model/policy";
import { recentMonths, summarize } from "../model/surplus";
import type { InvestReference } from "../port/InvestGateway";
import { BUNDLED_PRODUCTS } from "./bundledCatalog";
import { YOUTH } from "./bundledPolicy";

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

    const real = summarize(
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

    // 미리보기 전용: 지난달 기록이 없으면 예시 숫자로 화면을 보여준다. 실제 앱에는 넣지 않는다.
    if (real.enough) return real;

    return summarize(
      recentMonths(new Date(), 3).map(({ year, month }, k) => ({
        year,
        month,
        income: 3200000,
        expense: [1950000, 2100000, 1820000][k] ?? 2000000,
      })),
    );
  },

  products: async () => BUNDLED_PRODUCTS,

  product: async (id) => BUNDLED_PRODUCTS.find((p) => p.id === id) ?? null,

  policy: async (_code, profile) => judge(YOUTH, YOUTH, profile),

  market: async () => ({ rates: RATES, quotes: [] }),
};
