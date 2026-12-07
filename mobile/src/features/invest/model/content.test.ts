/// <reference types="node" />
import { readFileSync } from "fs";
import { join } from "path";

import { BUNDLED_CONTENT } from "../adapter/bundledContent";
import { manwon, portfolioParts, refund } from "./calc";
import {
  type ContentDocument,
  faqOf,
  pensionRules,
  portfolioRule,
  resolveContent,
  textOf,
} from "./content";

const SEED = readFileSync(
  join(
    __dirname,
    "../../../../../backend/src/main/resources/db/migration/V16__invest_content_seed.sql",
  ),
  "utf8",
);

const quoted = (value: string) => `'${value.replace(/'/g, "''")}'`;

function rows(table: string) {
  const start = SEED.indexOf(`insert into ${table} `);
  const end = SEED.indexOf(";\n", start);

  return SEED.slice(SEED.indexOf("values\n", start) + 7, end).split(
    /,\n(?= {4}\()/,
  );
}

const param = (doc: ContentDocument, key: string) =>
  doc.parameters.find((p) => p.key === key);

const withParam = (key: string, value: unknown) => ({
  parameters: [{ ...param(BUNDLED_CONTENT, key), value }],
});

describe("앱에 담긴 값과 서버 시드", () => {
  it("묶음 · 용어 · 기준값 · 문구가 한 줄도 다르지 않다", () => {
    expect(rows("invest_group")).toEqual(
      BUNDLED_CONTENT.groups.map(
        (g, i) =>
          `    (${quoted(g.id.toUpperCase())}, ${quoted(g.label)}, ${quoted(g.hint)}, ${i + 1}, now(), now())`,
      ),
    );
    expect(rows("invest_glossary_term")).toEqual(
      BUNDLED_CONTENT.glossary.flatMap((g, gi) =>
        g.items.map(
          (t, ti) =>
            `    (${quoted(g.group)}, ${gi + 1}, ${quoted(t.term)}, ${quoted(t.text)}, ${ti + 1}, now(), now())`,
        ),
      ),
    );
    expect(
      rows("invest_parameter").map((row: string) => row.split(", ").slice(0, 3)),
    ).toEqual(
      BUNDLED_CONTENT.parameters.map((p) => [
        `    (${quoted(p.key)}`,
        quoted(p.type),
        String(p.value),
      ]),
    );
    BUNDLED_CONTENT.parameters.forEach((p, i) => {
      const row = rows("invest_parameter")[i];

      expect(row).toContain(`${quoted(p.label)}, ${quoted(p.asOf)}, `);
      expect(row).toContain(p.source == null ? ", null, " : quoted(p.source));
    });
    expect(rows("invest_text")).toEqual(
      Object.entries(BUNDLED_CONTENT.texts).map(
        ([key, text]) => `    (${quoted(key)}, ${quoted(text)}, now(), now())`,
      ),
    );
  });
});

describe("옮기기 전 화면 값", () => {
  const rules = pensionRules(BUNDLED_CONTENT);

  it("연금 계좌 한도와 공제율이 그대로다", () => {
    expect(rules).toEqual({
      savingsLimit: 6000000,
      totalLimit: 9000000,
      incomeLine: 55000000,
      lowIncomeRate: 0.165,
      highIncomeRate: 0.132,
      asOf: "2026-12-06",
      source: "국세청",
    });
    expect(manwon(rules.incomeLine)).toBe("5,500만원");
    expect(refund(6000000, 55000000, rules)).toEqual({
      rate: 0.165,
      amount: 990000,
    });
    expect(refund(6000000, 55000001, rules)).toEqual({
      rate: 0.132,
      amount: 792000,
    });
    expect(refund(12000000, 40000000, rules).amount).toBe(1485000);
  });

  it("예시 구성과 가정 수익률이 그대로다", () => {
    const of = (kind: "stable" | "balanced" | "growth") => {
      const rule = portfolioRule(BUNDLED_CONTENT, kind);

      return [
        ...portfolioParts(rule.shares).map((p) => p.ratio),
        rule.low,
        rule.high,
      ];
    };

    expect(of("stable")).toEqual([60, 15, 10, 15, 0.01, 0.04]);
    expect(of("balanced")).toEqual([40, 30, 20, 10, 0.01, 0.07]);
    expect(of("growth")).toEqual([20, 45, 25, 10, -0.01, 0.1]);
    expect(
      portfolioParts(portfolioRule(BUNDLED_CONTENT, "stable").shares).map(
        (p) => p.label,
      ),
    ).toEqual(["예·적금", "해외 주식", "국내 주식", "채권"]);
  });

  it("기준값으로 채우는 문구가 전과 같은 글자로 나온다", () => {
    expect(textOf(BUNDLED_CONTENT, "compare.limit.pension")).toBe("900만원");
    expect(textOf(BUNDLED_CONTENT, "compare.pick.pension")).toBe(
      "연 600만원까지 · 누구나 · 일부만 뺄 수 있어요",
    );
    expect(textOf(BUNDLED_CONTENT, "compare.pick.irp")).toBe(
      "연금저축과 합쳐 900만원 · 위험자산 70%까지",
    );
    expect(textOf(BUNDLED_CONTENT, "type.note")).toBe(
      "일반 정보이고 투자 권유가 아니에요. 가입은 각 금융회사에서 해요.",
    );
    expect(faqOf(BUNDLED_CONTENT, "policy.youth.faq").map((f) => f.q)).toEqual([
      "청년도약계좌가 있는데 갈아탈 수 있나요?",
      "2027년에 달라지는 게 있나요?",
      "어디서 가입하나요?",
    ]);
  });
});

describe("받은 값 거르기", () => {
  it("받은 게 없거나 통째로 깨졌으면 가진 값 그대로다", () => {
    expect(resolveContent(BUNDLED_CONTENT, undefined)).toEqual(BUNDLED_CONTENT);
    expect(resolveContent(BUNDLED_CONTENT, "?")).toEqual(BUNDLED_CONTENT);
    expect(
      resolveContent(BUNDLED_CONTENT, {
        groups: "x",
        glossary: [],
        parameters: 3,
        texts: [],
      }),
    ).toEqual(BUNDLED_CONTENT);
  });

  it("바뀐 한도 하나가 계산과 문구에 함께 반영된다", () => {
    const next = resolveContent(
      BUNDLED_CONTENT,
      withParam("pension.credit.limit.total", 10000000),
    );

    expect(pensionRules(next).totalLimit).toBe(10000000);
    expect(textOf(next, "compare.limit.pension")).toBe("1,000만원");
    expect(next.parameters).toHaveLength(BUNDLED_CONTENT.parameters.length);
  });

  it.each([
    ["글자로 온 숫자", "9000000"],
    ["없는 값", null],
    ["원 단위가 아닌 금액", 9000000.5],
    ["음수 금액", -1],
    ["연금저축 한도보다 작은 합계 한도", 5000000],
  ])("%s 는 버리고 가진 값을 쓴다", (_, value) => {
    const next = resolveContent(
      BUNDLED_CONTENT,
      withParam("pension.credit.limit.total", value),
    );

    expect(pensionRules(next)).toEqual(pensionRules(BUNDLED_CONTENT));
  });

  it("퍼센트로 잘못 적은 공제율은 버린다", () => {
    const next = resolveContent(
      BUNDLED_CONTENT,
      withParam("pension.credit.rate.low-income", 16.5),
    );

    expect(pensionRules(next).lowIncomeRate).toBe(0.165);
  });

  it("비중 합이 100 이 아니면 그 유형만 통째로 되돌린다", () => {
    const next = resolveContent(BUNDLED_CONTENT, {
      parameters: [
        {
          ...param(BUNDLED_CONTENT, "portfolio.stable.share.deposit"),
          value: 70,
        },
        {
          ...param(BUNDLED_CONTENT, "portfolio.growth.return.high"),
          value: 0.12,
        },
      ],
    });

    expect(portfolioRule(next, "stable")).toEqual(
      portfolioRule(BUNDLED_CONTENT, "stable"),
    );
    expect(portfolioRule(next, "growth").high).toBe(0.12);
  });

  it("묶음과 용어는 목록째로 바꾸고, 한 줄이라도 틀리면 가진 목록을 쓴다", () => {
    const groups = [
      ...BUNDLED_CONTENT.groups,
      { id: "global", label: "해외 자산", hint: "달러로 사는 자산" },
    ];

    expect(resolveContent(BUNDLED_CONTENT, { groups }).groups).toEqual(groups);
    expect(
      resolveContent(BUNDLED_CONTENT, { groups: [...groups, { id: "x" }] })
        .groups,
    ).toEqual(BUNDLED_CONTENT.groups);
    expect(
      resolveContent(BUNDLED_CONTENT, {
        glossary: [
          { group: "세금", items: [{ term: "새 용어", text: "풀이" }] },
        ],
      }).glossary,
    ).toEqual([{ group: "세금", items: [{ term: "새 용어", text: "풀이" }] }]);
  });

  it("문구는 이름별로 덮고, 빈 문구와 채울 값이 없는 문구는 버린다", () => {
    const next = resolveContent(BUNDLED_CONTENT, {
      texts: {
        "type.note": "새 문구",
        "home.note": "  ",
        "refund.note": "한도 {pension.credit.limit.none}",
        "market.note": 3,
        "policy.youth.faq.4.q": "새 질문",
        "policy.youth.faq.4.a": "새 답",
      },
    });

    expect(textOf(next, "type.note")).toBe("새 문구");
    expect(textOf(next, "home.note")).toBe(
      textOf(BUNDLED_CONTENT, "home.note"),
    );
    expect(textOf(next, "refund.note")).toBe(
      textOf(BUNDLED_CONTENT, "refund.note"),
    );
    expect(textOf(next, "market.note")).toBe(
      textOf(BUNDLED_CONTENT, "market.note"),
    );
    expect(faqOf(next, "policy.youth.faq")).toHaveLength(4);
    expect(textOf(next, "없는.이름")).toBe("");
  });
});
