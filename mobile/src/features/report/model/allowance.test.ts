import { dailyAllowance, daysLeftInMonth } from './allowance';

describe('daysLeftInMonth', () => {
  it('오늘을 포함해 센다', () => {
    expect(daysLeftInMonth(new Date(2026, 11, 6))).toBe(26);
    expect(daysLeftInMonth(new Date(2026, 11, 31))).toBe(1);
  });

  it('윤년 2월은 29일까지다', () => {
    expect(daysLeftInMonth(new Date(2028, 1, 1))).toBe(29);
  });
});

describe('dailyAllowance', () => {
  const today = new Date(2026, 11, 6);

  it('남은 예산을 남은 날로 나누고 내림한다', () => {
    expect(dailyAllowance({ budget: 1_200_000, spent: 212_000, spentToday: 0, today })).toBe(38_000);
    expect(dailyAllowance({ budget: 100_000, spent: 0, spentToday: 0, today })).toBe(3_800);
  });

  it('오늘 쓴 돈으로는 오늘 몫이 줄지 않는다', () => {
    expect(dailyAllowance({ budget: 1_200_000, spent: 222_000, spentToday: 10_000, today })).toBe(38_000);
  });

  it('하루 100원이 안 돼도 남은 돈이 있으면 0이라고 하지 않는다', () => {
    expect(dailyAllowance({ budget: 100_000, spent: 98_500, spentToday: 0, today })).toBe(57);
    expect(dailyAllowance({ budget: 100_000, spent: 99_999, spentToday: 0, today })).toBe(1);
  });

  it('예산을 넘겼으면 0이다', () => {
    expect(dailyAllowance({ budget: 100_000, spent: 150_000, spentToday: 0, today })).toBe(0);
  });

  it('예산이 없으면 값이 없다', () => {
    expect(dailyAllowance({ budget: 0, spent: 10_000, spentToday: 0, today })).toBeNull();
  });

  it('말일에는 남은 예산 전부다', () => {
    expect(
      dailyAllowance({ budget: 100_000, spent: 40_000, spentToday: 0, today: new Date(2026, 11, 31) }),
    ).toBe(60_000);
  });
});
