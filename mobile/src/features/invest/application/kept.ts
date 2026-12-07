import { z } from "zod";

import type { Market } from "../model/market";
import {
  type InvestType,
  type ProductSummary,
  TYPE_ICONS,
} from "../model/product";

const risk = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.enum(["none", "varies", "ungraded"]),
]);

const summary = z.object({
  id: z.string().min(1),
  group: z.string().min(1),
  name: z.string().min(1),
  icon: z.enum(TYPE_ICONS),
  summary: z.string(),
  risk,
  lock: z.string(),
  route: z.literal("/invest/policy").optional(),
});

const detail = summary.extend({
  facts: z.array(z.object({ label: z.string(), value: z.string() })),
  good: z.array(z.string()),
  caution: z.array(z.string()),
  faq: z.array(z.object({ q: z.string(), a: z.string() })),
  source: z.string(),
  calc: z.enum(["accumulate", "refund"]).optional(),
  range: z.tuple([z.number().finite(), z.number().finite()]).optional(),
});

const market = z.object({
  rates: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
      value: z.number().finite(),
      asOf: z.string(),
    }),
  ),
  quotes: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      group: z.string(),
      value: z.number().finite(),
      changePercent: z.number().finite(),
      asOf: z.string().optional(),
      source: z.string().optional(),
    }),
  ),
});

/** 서버에서 마지막으로 잘 받은 답. 서버가 닿지 않을 때 앱에 담긴 자료보다 먼저 쓴다. */
export type Kept = {
  products: ProductSummary[] | null;
  details: Record<string, InvestType>;
  market: Market | null;
};

export const NOTHING_KEPT: Kept = { products: null, details: {}, market: null };

/** 기기에 적어 둔 값도 앱이 바뀌면 모양이 안 맞을 수 있다. 틀린 조각만 버린다. */
export function restoreKept(stored: unknown): Kept {
  const from = (stored ?? {}) as Record<string, unknown>;
  const products = z.array(summary).min(1).safeParse(from.products);
  const kept = market.safeParse(from.market);
  const details =
    from.details && typeof from.details === "object"
      ? Object.entries(from.details).flatMap(([id, value]) => {
          const parsed = detail.safeParse(value);

          return parsed.success ? [[id, parsed.data] as const] : [];
        })
      : [];

  return {
    products: products.success ? products.data : null,
    details: Object.fromEntries(details),
    market: kept.success ? kept.data : null,
  };
}
