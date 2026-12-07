import { z } from "zod";

import type { PortfolioKind } from "./calc";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const parameterSchema = z.object({
  key: z.string().min(1),
  type: z.enum(["MONEY", "RATE", "NUMBER"]),
  value: z.number().finite(),
  unit: z.string().nullable(),
  label: z.string(),
  asOf: z.string().regex(ISO_DATE),
  source: z.string().nullable(),
});

const groupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  hint: z.string(),
});

const glossarySchema = z.object({
  group: z.string().min(1),
  items: z
    .array(z.object({ term: z.string().min(1), text: z.string().min(1) }))
    .min(1),
});

export type Parameter = z.infer<typeof parameterSchema>;
export type ContentGroup = z.infer<typeof groupSchema>;
export type GlossaryGroup = z.infer<typeof glossarySchema>;

export type ContentDocument = {
  groups: ContentGroup[];
  glossary: GlossaryGroup[];
  parameters: Parameter[];
  texts: Record<string, string>;
};

const PORTFOLIO_KINDS: PortfolioKind[] = ["stable", "balanced", "growth"];
const PORTFOLIO_PARTS = ["deposit", "global", "domestic", "bond"] as const;

const PENSION_KEYS = {
  savingsLimit: "pension.credit.limit.savings",
  totalLimit: "pension.credit.limit.total",
  incomeLine: "pension.credit.income.line",
  lowIncomeRate: "pension.credit.rate.low-income",
  highIncomeRate: "pension.credit.rate.high-income",
} as const;

type Lookup = (key: string) => Parameter | undefined;

function lookup(parameters: Parameter[]): Lookup {
  const byKey = new Map(parameters.map((p) => [p.key, p]));

  return (key) => byKey.get(key);
}

function list<T>(schema: z.ZodType<T>, input: unknown): T[] | null {
  const parsed = z.array(schema).min(1).safeParse(input);

  return parsed.success ? parsed.data : null;
}

function validItems<T>(schema: z.ZodType<T>, input: unknown): T[] {
  if (!Array.isArray(input)) return [];

  return input.flatMap((item) => {
    const parsed = schema.safeParse(item);

    return parsed.success ? [parsed.data] : [];
  });
}

function validTexts(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};

  return Object.fromEntries(
    Object.entries(input).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" && entry[1].trim().length > 0,
    ),
  );
}

function sane(p: Parameter) {
  if (p.type === "MONEY") return Number.isInteger(p.value) && p.value >= 0;
  if (p.type === "RATE") return Math.abs(p.value) <= 1;

  return true;
}

function pensionOk(get: Lookup) {
  const savings = get(PENSION_KEYS.savingsLimit)?.value;
  const total = get(PENSION_KEYS.totalLimit)?.value;
  const line = get(PENSION_KEYS.incomeLine)?.value;
  const low = get(PENSION_KEYS.lowIncomeRate)?.value;
  const high = get(PENSION_KEYS.highIncomeRate)?.value;

  return (
    savings != null &&
    total != null &&
    line != null &&
    low != null &&
    high != null &&
    savings > 0 &&
    savings <= total &&
    line > 0 &&
    low >= 0 &&
    low <= 1 &&
    high >= 0 &&
    high <= 1
  );
}

function portfolioKeys(kind: PortfolioKind) {
  return [
    `portfolio.${kind}.return.low`,
    `portfolio.${kind}.return.high`,
    ...PORTFOLIO_PARTS.map((part) => `portfolio.${kind}.share.${part}`),
  ];
}

function portfolioOk(get: Lookup, kind: PortfolioKind) {
  const low = get(`portfolio.${kind}.return.low`)?.value;
  const high = get(`portfolio.${kind}.return.high`)?.value;
  const shares = PORTFOLIO_PARTS.map(
    (part) => get(`portfolio.${kind}.share.${part}`)?.value,
  );

  return (
    low != null &&
    high != null &&
    low <= high &&
    shares.every((s) => s != null && s >= 0) &&
    shares.reduce<number>((sum, s) => sum + (s ?? 0), 0) === 100
  );
}

function shown(p: Parameter) {
  if (p.type === "MONEY") {
    return `${Math.round(p.value / 10000).toLocaleString("ko-KR")}만원`;
  }
  if (p.type === "RATE") return `${Number((p.value * 100).toFixed(1))}%`;

  return p.value.toLocaleString("ko-KR");
}

const SLOT = /\{([a-z0-9.-]+)\}/g;

function fill(template: string, get: Lookup): string | null {
  let missing = false;
  const filled = template.replace(SLOT, (_, key: string) => {
    const parameter = get(key);

    if (!parameter) missing = true;

    return parameter ? shown(parameter) : "";
  });

  return missing ? null : filled;
}

/**
 * 받은 값을 가진 값 위에 덮는다. 모양이 틀린 묶음 · 값은 버리고 가진 값을 그대로 둔다.
 * 함께 써야 말이 되는 숫자(한도끼리, 비중 합)는 묶어서 본다. 하나만 틀려도 그 묶음 전체를 되돌린다.
 * 문구 안의 {기준값 이름} 자리를 채울 값이 없으면 그 문구도 버린다.
 */
export function resolveContent(
  base: ContentDocument,
  incoming: unknown,
): ContentDocument {
  const from = (incoming ?? {}) as Record<string, unknown>;
  const received = validItems(parameterSchema, from.parameters).filter(sane);
  const merged = new Map(base.parameters.map((p) => [p.key, p]));

  received.forEach((p) => merged.set(p.key, p));

  const revert = (keys: string[]) =>
    keys.forEach((key) => {
      const original = base.parameters.find((p) => p.key === key);

      if (original) merged.set(key, original);
      else merged.delete(key);
    });
  const get: Lookup = (key) => merged.get(key);

  if (!pensionOk(get)) revert(Object.values(PENSION_KEYS));
  PORTFOLIO_KINDS.forEach((kind) => {
    if (!portfolioOk(get, kind)) revert(portfolioKeys(kind));
  });

  return {
    groups: list(groupSchema, from.groups) ?? base.groups,
    glossary: list(glossarySchema, from.glossary) ?? base.glossary,
    parameters: [...merged.values()],
    texts: {
      ...base.texts,
      ...Object.fromEntries(
        Object.entries(validTexts(from.texts)).filter(
          ([, text]) => fill(text, get) != null,
        ),
      ),
    },
  };
}

export type PensionRules = {
  savingsLimit: number;
  totalLimit: number;
  incomeLine: number;
  lowIncomeRate: number;
  highIncomeRate: number;
  asOf: string;
  source: string | null;
};

export function pensionRules(content: ContentDocument): PensionRules {
  const get = lookup(content.parameters);
  const value = (key: string) => get(key)?.value ?? 0;
  const total = get(PENSION_KEYS.totalLimit);

  return {
    savingsLimit: value(PENSION_KEYS.savingsLimit),
    totalLimit: value(PENSION_KEYS.totalLimit),
    incomeLine: value(PENSION_KEYS.incomeLine),
    lowIncomeRate: value(PENSION_KEYS.lowIncomeRate),
    highIncomeRate: value(PENSION_KEYS.highIncomeRate),
    asOf: total?.asOf ?? "",
    source: total?.source ?? null,
  };
}

export type PortfolioRule = {
  low: number;
  high: number;
  shares: Record<(typeof PORTFOLIO_PARTS)[number], number>;
};

export function portfolioRule(
  content: ContentDocument,
  kind: PortfolioKind,
): PortfolioRule {
  const get = lookup(content.parameters);
  const value = (key: string) => get(key)?.value ?? 0;

  return {
    low: value(`portfolio.${kind}.return.low`),
    high: value(`portfolio.${kind}.return.high`),
    shares: {
      deposit: value(`portfolio.${kind}.share.deposit`),
      global: value(`portfolio.${kind}.share.global`),
      domestic: value(`portfolio.${kind}.share.domestic`),
      bond: value(`portfolio.${kind}.share.bond`),
    },
  };
}

export function textOf(content: ContentDocument, key: string): string {
  return fill(content.texts[key] ?? "", lookup(content.parameters)) ?? "";
}

/** `prefix.1.q` · `prefix.1.a` 부터 차례로, 끊기는 번호 앞까지. */
export function faqOf(content: ContentDocument, prefix: string) {
  const items: { q: string; a: string }[] = [];

  for (let n = 1; ; n += 1) {
    const q = textOf(content, `${prefix}.${n}.q`);
    const a = textOf(content, `${prefix}.${n}.a`);

    if (!q || !a) return items;

    items.push({ q, a });
  }
}
