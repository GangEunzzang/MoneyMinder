import { contribution, eligibility, judge } from "./policy";
import type { Profile } from "./profile";

const terms = {
  code: "youth",
  name: "청년미래적금",
  monthlyLimit: 500000,
  months: 36,
  recruiting: false,
  roundNote: "",
  asOf: "2026-12-06",
  source: "",
  generalRate: 0.06,
  preferredRate: 0.12,
};
const limits = {
  ageMin: 19,
  ageMax: 34,
  incomeMax: 75000000,
  generalIncomeMax: 60000000,
  preferredIncomeMax: 36000000,
};
const me = (patch: Partial<Profile> = {}): Profile => ({
  age: 28,
  salary: 33600000,
  work: "employee",
  homeless: true,
  ...patch,
});

describe("judge", () => {
  it("내 조건이 없으면 입력을 청하고 일반형 비율로 보여 준다", () => {
    const p = judge(terms, limits, null);

    expect([p.age, p.income, p.household]).toEqual([
      "needInput",
      "needInput",
      "selfCheck",
    ]);
    expect(p.type).toBe("unknown");
    expect(p.rate).toBe(0.06);
  });

  it("직장인은 일반형이다", () => {
    expect(judge(terms, limits, me()).type).toBe("general");
  });

  it("중소기업 재직에 총급여가 낮으면 우대형이다", () => {
    const p = judge(terms, limits, me({ work: "sme" }));

    expect(p.type).toBe("preferred");
    expect(p.rate).toBe(0.12);
  });

  it("중소기업 재직이라도 총급여가 넘으면 일반형이다", () => {
    expect(
      judge(terms, limits, me({ work: "sme", salary: 40000000 })).type,
    ).toBe("general");
  });

  it("총급여가 일반형 선을 넘으면 기여금이 없다", () => {
    const p = judge(terms, limits, me({ salary: 70000000 }));

    expect(p.type).toBe("none");
    expect(p.rate).toBe(0);
    expect(p.income).toBe("met");
  });

  it("나이나 소득이 벗어나면 가입할 수 없다", () => {
    expect(judge(terms, limits, me({ age: 35 }))).toMatchObject({
      age: "notMet",
      type: "ineligible",
      rate: 0,
    });
    expect(judge(terms, limits, me({ salary: 80000000 }))).toMatchObject({
      income: "notMet",
      type: "ineligible",
    });
  });
});

it("기여금은 넣은 돈에 비율을 곱한다", () => {
  expect(contribution(500000, 36, 0.06)).toBe(1080000);
});

describe("eligibility", () => {
  it("내 조건이 없거나 판정 전이면 입력이 필요하다", () => {
    expect(eligibility(null)).toBe("needInput");
    expect(eligibility(judge(terms, limits, null))).toBe("needInput");
  });

  it("기여금이 없어도 가입은 할 수 있다", () => {
    expect(eligibility(judge(terms, limits, me()))).toBe("eligible");
    expect(eligibility(judge(terms, limits, me({ salary: 70000000 })))).toBe(
      "eligible",
    );
  });

  it("나이나 소득이 벗어나면 맞지 않는다", () => {
    expect(eligibility(judge(terms, limits, me({ age: 35 })))).toBe(
      "ineligible",
    );
  });
});

it("판정에 쓴 기준 숫자를 함께 낸다", () => {
  expect(judge(terms, limits, null)).toMatchObject(limits);
});
