import { monthSummaryFooter, spendOfIncome } from './monthSummary';

describe('spendOfIncome', () => {
  it('수입이 없으면 비율을 말하지 않는다', () => {
    expect(spendOfIncome(50_000, 0)).toBeNull();
    expect(spendOfIncome(0, 0)).toBeNull();
  });

  it('쓴 만큼을 수입의 몇 % 로 알린다', () => {
    expect(spendOfIncome(1_590_400, 2_850_000)).toEqual({
      ratio: 1_590_400 / 2_850_000,
      caption: '수입의 56%를 썼어요',
      over: false,
    });
  });

  it('1% 에 못 미쳐도 0% 라고 하지 않는다', () => {
    expect(spendOfIncome(1_000, 3_000_000)?.caption).toBe('수입의 1%를 썼어요');
  });

  it('수입을 다 썼으면 100% 다', () => {
    expect(spendOfIncome(1_000_000, 1_000_000)).toEqual({
      ratio: 1,
      caption: '수입의 100%를 썼어요',
      over: false,
    });
  });

  it('수입보다 더 쓰면 막대를 채우고 넘은 금액을 알린다', () => {
    expect(spendOfIncome(2_430_000, 1_000_000)).toEqual({
      ratio: 1,
      caption: '수입보다 1,430,000원 더 썼어요',
      over: true,
    });
  });

  it('쓴 돈이 없으면 빈 막대다', () => {
    expect(spendOfIncome(0, 3_000_000)).toEqual({
      ratio: 0,
      caption: '아직 쓴 돈이 없어요',
      over: false,
    });
  });
});

describe('monthSummaryFooter', () => {
  it('비율과 무지출 일수를 한 줄에 싣는다', () => {
    expect(monthSummaryFooter(470_000, 1_000_000, { noSpendDays: 6 })).toEqual({
      bar: { ratio: 0.47, over: false },
      share: '수입의 47%를 썼어요',
      noSpend: '무지출 6일',
    });
  });

  it('무지출 일수를 주지 않으면 비율만 싣는다', () => {
    expect(monthSummaryFooter(470_000, 1_000_000)).toEqual({
      bar: { ratio: 0.47, over: false },
      share: '수입의 47%를 썼어요',
      noSpend: null,
    });
  });

  it('무지출이 0일이면 그 말을 뺀다', () => {
    expect(monthSummaryFooter(470_000, 1_000_000, { noSpendDays: 0 })?.noSpend).toBeNull();
  });

  it('수입이 없으면 막대 없이 무지출만 남긴다', () => {
    expect(monthSummaryFooter(50_000, 0, { noSpendDays: 6 })).toEqual({
      bar: null,
      share: null,
      noSpend: '무지출 6일',
    });
  });

  it('수입도 무지출도 없으면 줄을 내린다', () => {
    expect(monthSummaryFooter(50_000, 0, { noSpendDays: 0 })).toBeNull();
    expect(monthSummaryFooter(0, 0)).toBeNull();
  });

  it('수입보다 더 써도 무지출 일수는 그대로 붙는다', () => {
    expect(monthSummaryFooter(1_529_400, 1_000_000, { noSpendDays: 6 })).toEqual({
      bar: { ratio: 1, over: true },
      share: '수입보다 529,400원 더 썼어요',
      noSpend: '무지출 6일',
    });
  });

  it('쓴 돈이 없으면 빈 막대에 무지출 일수를 붙인다', () => {
    expect(monthSummaryFooter(0, 1_000_000, { noSpendDays: 16 })).toEqual({
      bar: { ratio: 0, over: false },
      share: '아직 쓴 돈이 없어요',
      noSpend: '무지출 16일',
    });
  });

  it('걸러 보는 동안은 줄을 통째로 내린다', () => {
    expect(monthSummaryFooter(470_000, 1_000_000, { noSpendDays: 6, filtered: true })).toBeNull();
  });
});
