import { profitRange } from "./calc";

describe("가정한 손익 범위", () => {
  it("낮은 쪽이 손해면 -, 높은 쪽이 이익이면 + 를 붙인다", () => {
    expect(profitRange(-290_000, 3_490_000)).toBe("-29~+349만원");
  });

  it("둘 다 이익이면 둘 다 + 를 붙인다", () => {
    expect(profitRange(120_000, 12_340_000)).toBe("+12~+1,234만원");
  });

  it("만원이 안 되는 손해는 0 으로 쓴다", () => {
    expect(profitRange(-3_000, 0)).toBe("0~0만원");
  });
});
