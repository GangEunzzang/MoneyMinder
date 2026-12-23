import {
  api,
  ApiError,
  type ServerInvestProduct,
  type ServerInvestProductDetail,
  type ServerInvestProfile,
  type ServerPolicyEligibility,
  type ServerSavingsPlan,
} from "@/shared/lib/api";

import { EMPTY_PLAN } from "../model/plan";
import { serverAccount, serverReference } from "./serverGateway";

jest.mock("@/shared/lib/api", () => ({
  ...jest.requireActual("@/shared/lib/api"),
  api: {
    invest: {
      surplus: jest.fn(),
      profile: jest.fn(),
      patchProfile: jest.fn(),
      plan: jest.fn(),
      patchPlan: jest.fn(),
      products: jest.fn(),
      product: jest.fn(),
      policy: jest.fn(),
      market: jest.fn(),
      content: jest.fn(),
      contentVersion: jest.fn(),
    },
  },
}));

const invest = jest.mocked(api.invest);

const product = (patch: object = {}) =>
  ({
    code: "parking",
    group: "SAFE",
    name: "파킹통장",
    icon: "wallet",
    summary: "",
    riskGrade: "NONE",
    lockText: "",
    detailType: "GENERIC",
    ...patch,
  }) as ServerInvestProduct;

const plan = (patch: object = {}) =>
  ({
    emergencyMonths: 3,
    emergencySaved: 0,
    portfolioType: "GROWTH",
    pensionPaid: 1200000,
    pensionYear: 2026,
    allocations: [{ productCode: "isa", label: "ISA", amount: 100000 }],
    ...patch,
  }) as ServerSavingsPlan;

const eligibility = (patch: object = {}) =>
  ({
    code: "youth",
    name: "청년미래적금",
    monthlyLimit: 500000,
    months: 36,
    recruiting: false,
    roundNote: "",
    asOf: "2026-12-06",
    source: "",
    profileEntered: true,
    conditions: [
      { key: "AGE", verdict: "MET" },
      { key: "INCOME", verdict: "NOT_MET" },
    ],
    contributionType: "PREFERRED",
    contributionRate: 0.12,
    generalRate: 0.06,
    preferredRate: 0.12,
    ...patch,
  }) as ServerPolicyEligibility;

describe("상품", () => {
  it("서버 값을 앱 모양으로 옮긴다", async () => {
    invest.products.mockResolvedValue([
      product({ riskGrade: "4", detailType: "POLICY" }),
    ]);

    expect(await serverReference.products()).toEqual([
      {
        id: "parking",
        group: "safe",
        name: "파킹통장",
        icon: "wallet",
        summary: "",
        risk: 4,
        lock: "",
        route: "/invest/policy",
      },
    ]);
  });

  it("모르는 아이콘 · 위험등급은 기본값으로 바꾼다", async () => {
    invest.products.mockResolvedValue([
      product({ icon: "rocket", riskGrade: "9" }),
    ]);

    expect(await serverReference.products()).toEqual([
      expect.objectContaining({ icon: "tag", risk: "ungraded" }),
    ]);
  });

  it("처음 보는 묶음의 상품도 묶음 코드를 달아 그대로 낸다", async () => {
    invest.products.mockResolvedValue([
      product({ code: "usd", group: "GLOBAL" }),
      product(),
    ]);

    expect(
      (await serverReference.products()).map((p) => [p.id, p.group]),
    ).toEqual([
      ["usd", "global"],
      ["parking", "safe"],
    ]);
  });

  it("모양이 틀린 상품만 빼고, 하나도 못 쓰면 실패로 친다", async () => {
    invest.products.mockResolvedValue([
      product(),
      { code: "broken" },
    ] as ServerInvestProduct[]);

    expect((await serverReference.products()).map((p) => p.id)).toEqual([
      "parking",
    ]);

    invest.products.mockResolvedValue([{ code: 1 }] as never);

    await expect(serverReference.products()).rejects.toThrow();
  });

  it("숫자 자리에 글자가 온 상품 설명은 받지 않는다", async () => {
    invest.product.mockResolvedValue({
      ...product(),
      facts: [],
      goods: [],
      cautions: [],
      faqs: [],
      source: "",
      asOf: "2026-12-06",
      calcType: "ACCUMULATE",
      rangeLow: "0.01",
      rangeHigh: 0.07,
    } as unknown as ServerInvestProductDetail);

    await expect(serverReference.product("parking")).rejects.toThrow();
  });

  it("서버에 없는 상품(404)은 없는 것으로 친다", async () => {
    invest.product.mockRejectedValue(new ApiError(404, "not found"));

    expect(await serverReference.product("gone")).toBeNull();
  });
});

describe("여유자금", () => {
  it("기록이 있는 달 수를 달별 값에서 센다", async () => {
    invest.surplus.mockResolvedValue({
      average: 800000,
      income: 3000000,
      expense: 2200000,
      enough: true,
      months: [
        { year: 2026, month: 9, income: 0, expense: 0, surplus: 0 },
        {
          year: 2026,
          month: 10,
          income: 3000000,
          expense: 2000000,
          surplus: 1000000,
        },
        {
          year: 2026,
          month: 11,
          income: 3000000,
          expense: 2400000,
          surplus: 600000,
        },
      ],
    });

    expect((await serverReference.surplus()).recorded).toBe(2);
  });
});

describe("정책 판정", () => {
  it("서버가 준 기준 숫자를 쓴다", async () => {
    invest.policy.mockResolvedValue(
      eligibility({
        ageMin: 19,
        ageMax: 39,
        incomeMax: 80000000,
        generalIncomeMax: 65000000,
        preferredIncomeMax: 40000000,
      }),
    );

    expect(await serverReference.policy("youth", null)).toMatchObject({
      ageMax: 39,
      incomeMax: 80000000,
      generalIncomeMax: 65000000,
      preferredIncomeMax: 40000000,
      age: "met",
      income: "notMet",
      household: "selfCheck",
      type: "preferred",
      rate: 0.12,
    });
  });

  it("기준 숫자가 없는 옛 서버면 앱에 담긴 값을 쓴다", async () => {
    invest.policy.mockResolvedValue(eligibility());

    expect(await serverReference.policy("youth", null)).toMatchObject({
      ageMin: 19,
      ageMax: 34,
      incomeMax: 75000000,
      generalIncomeMax: 60000000,
      preferredIncomeMax: 36000000,
    });
  });

  it("한도가 글자로 온 판정은 받지 않는다", async () => {
    invest.policy.mockResolvedValue(
      eligibility({ monthlyLimit: "500000" }) as ServerPolicyEligibility,
    );

    await expect(serverReference.policy("youth", null)).rejects.toThrow();
  });

  it("모르는 판정 · 유형은 확인 전으로 둔다", async () => {
    invest.policy.mockResolvedValue(
      eligibility({
        conditions: [{ key: "AGE", verdict: "PENDING" }],
        contributionType: "SPECIAL",
      }),
    );

    expect(await serverReference.policy("youth", null)).toMatchObject({
      age: "selfCheck",
      income: "selfCheck",
      type: "unknown",
    });
  });
});

describe("투자 정보", () => {
  it("서버 이름을 앱 이름으로 옮기고 판을 함께 준다", async () => {
    invest.content.mockResolvedValue({
      version: "abc",
      groups: [{ code: "SAFE", label: "원금 지키기", hint: "" }],
      glossary: [{ group: "세금", items: [{ term: "비과세", text: "풀이" }] }],
      parameters: [{ key: "k", type: "MONEY", value: 1 }],
      texts: [{ key: "type.note", content: "문구" }, { content: "이름 없음" }],
    });

    expect(await serverReference.content()).toEqual({
      version: "abc",
      document: {
        groups: [{ id: "safe", label: "원금 지키기", hint: "" }],
        glossary: [
          { group: "세금", items: [{ term: "비과세", text: "풀이" }] },
        ],
        parameters: [{ key: "k", type: "MONEY", value: 1 }],
        texts: { "type.note": "문구" },
      },
    });
  });

  it("묶음이 통째로 빠진 응답도 받은 만큼만 넘긴다", async () => {
    invest.content.mockResolvedValue({ parameters: "깨짐" });

    expect(await serverReference.content()).toEqual({
      version: null,
      document: {
        groups: undefined,
        glossary: undefined,
        parameters: "깨짐",
        texts: undefined,
      },
    });
  });

  it("응답이 아예 다른 모양이면 실패로 친다", async () => {
    invest.content.mockResolvedValue(["?"]);

    await expect(serverReference.content()).rejects.toThrow();
  });

  it("판을 모르면 null 이다", async () => {
    invest.contentVersion.mockResolvedValue({ version: "abc" });
    expect(await serverReference.contentVersion()).toBe("abc");

    invest.contentVersion.mockResolvedValue({});
    expect(await serverReference.contentVersion()).toBeNull();
  });
});

describe("시장 지표", () => {
  it("값이 숫자가 아닌 금리는 빼고 낸다", async () => {
    invest.market.mockResolvedValue({
      rates: [
        {
          code: "BOK_BASE",
          label: "기준금리",
          value: 3.25,
          asOf: "2026-11-26",
        },
        { code: "X", label: "깨짐", value: "3.5", asOf: "2026-11-26" },
      ],
      quotes: [],
      quotesAvailable: false,
    } as never);

    expect((await serverReference.market()).rates.map((r) => r.code)).toEqual([
      "BOK_BASE",
    ]);
  });
});

describe("내 조건 · 계획", () => {
  const profile = (workType: string) =>
    ({
      birthYear: 1998,
      annualSalary: 33600000,
      workType,
      homeless: true,
      age: 28,
    }) as ServerInvestProfile;

  it("모르는 근무 형태는 직장인으로 본다", async () => {
    invest.profile.mockResolvedValue(profile("FREELANCER"));

    expect((await serverAccount.profile())?.work).toBe("employee");
  });

  it("고친 칸만 서버 이름으로 올린다", async () => {
    invest.patchProfile.mockResolvedValue(profile("SME"));
    const mine = { age: 28, salary: 33600000, work: "sme", homeless: true } as const;

    await serverAccount.saveProfile(["work", "age"], mine, 2026);

    expect(invest.patchProfile).toHaveBeenCalledWith({
      workType: "SME",
      birthYear: 1998,
    });
  });

  it("서버에 내 조건이 없으면 네 칸을 모두 올린다", async () => {
    invest.patchProfile
      .mockRejectedValueOnce(new ApiError(404, "없음"))
      .mockResolvedValueOnce(profile("SME"));
    const mine = { age: 28, salary: 33600000, work: "sme", homeless: true } as const;

    await serverAccount.saveProfile(["salary"], mine, 2026);

    expect(invest.patchProfile).toHaveBeenLastCalledWith({
      birthYear: 1998,
      annualSalary: 33600000,
      workType: "SME",
      homeless: true,
    });
  });

  it("연금을 넣은 해를 읽어 온다", async () => {
    invest.plan.mockResolvedValue(plan({ pensionYear: 2025 }));

    expect(await serverAccount.plan()).toEqual({
      emergencyMonths: 3,
      emergencySaved: 0,
      portfolio: "growth",
      pensionPaid: 1200000,
      pensionYear: 2025,
      allocation: [{ id: "isa", label: "ISA", amount: 100000 }],
    });
  });

  it("모르는 포트폴리오는 균형형으로 본다", async () => {
    invest.plan.mockResolvedValue(plan({ portfolioType: "AGGRESSIVE" }));

    expect((await serverAccount.plan()).portfolio).toBe("balanced");
  });

  it("넣은 돈은 계획에 적힌 해와 함께 올린다", async () => {
    invest.patchPlan.mockResolvedValue(plan());

    await serverAccount.savePlan(["portfolio", "pensionPaid"], {
      ...EMPTY_PLAN,
      portfolio: "stable",
      pensionPaid: 1200000,
      pensionYear: 2025,
    });

    expect(invest.patchPlan).toHaveBeenCalledWith({
      portfolioType: "STABLE",
      pensionPaid: 1200000,
      pensionYear: 2025,
    });
  });
});
