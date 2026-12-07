import { calendarMonth, cellAmount, defaultPick, spendOfIncome } from './calendarMonth';
import type { Transaction } from './model';

function txn(date: string, amount: number, type: 'expense' | 'income' = 'expense'): Transaction {
  return {
    id: `${date}-${type}-${amount}`,
    type,
    amount,
    categoryId: 'food',
    paymentMethodId: null,
    merchant: '',
    memo: '',
    date,
    autoRecorded: false,
    source: 'manual',
    captureKey: null,
    occurredAt: null,
    needsReview: false,
  };
}

function day(txns: Transaction[], ym: string, key: string) {
  return calendarMonth(txns, ym).days.find((d) => d.key === key && !d.outside);
}

describe('calendarMonth', () => {
  it('수입만 있는 날은 수입만 싣는다', () => {
    const d = day([txn('2026-12-10', 3_200_000, 'income')], '2026-12', '2026-12-10');

    expect(d).toMatchObject({ income: 3_200_000, spend: 0 });
  });

  it('수입과 지출이 같이 있는 날은 따로 더한다', () => {
    const txns = [
      txn('2026-12-10', 50_000, 'income'),
      txn('2026-12-10', 4_500),
      txn('2026-12-10', 12_000),
      txn('2026-12-10', 30_000, 'income'),
    ];

    expect(day(txns, '2026-12', '2026-12-10')).toMatchObject({ income: 80_000, spend: 16_500 });
  });

  it('7자리 · 8자리 날도 그대로 더한다', () => {
    const txns = [
      txn('2026-12-03', 1_234_500),
      txn('2026-12-04', 9_000_000),
      txn('2026-12-04', 3_345_600),
      txn('2026-12-04', 10_000_000, 'income'),
    ];
    const month = calendarMonth(txns, '2026-12');

    expect(day(txns, '2026-12', '2026-12-03')?.spend).toBe(1_234_500);
    expect(day(txns, '2026-12', '2026-12-04')).toMatchObject({
      income: 10_000_000,
      spend: 12_345_600,
    });
    expect(month.spend).toBe(13_580_100);
    expect(month.income).toBe(10_000_000);
  });

  it('다른 달 기록은 합계에도 칸에도 들어가지 않는다', () => {
    const txns = [txn('2026-11-30', 7_000), txn('2026-12-01', 1_000), txn('2027-01-01', 9_000)];
    const month = calendarMonth(txns, '2026-12');

    expect(month.spend).toBe(1_000);
    expect(month.days.filter((d) => d.outside).every((d) => d.spend === 0 && d.income === 0)).toBe(
      true,
    );
  });

  it('빈 달은 합계 0, 칸은 모두 빈 금액이다', () => {
    const month = calendarMonth([], '2026-12');

    expect(month).toMatchObject({ income: 0, spend: 0 });
    expect(month.days.every((d) => d.income === 0 && d.spend === 0)).toBe(true);
    expect(month.days.filter((d) => !d.outside)).toHaveLength(31);
  });

  it('앞뒤를 이웃 달 날짜로 채워 7의 배수로 맞춘다', () => {
    const { days } = calendarMonth([], '2026-12');

    expect(days).toHaveLength(35);
    expect(days.slice(0, 2)).toEqual([
      { key: '2026-11-29', day: 29, outside: true, income: 0, spend: 0 },
      { key: '2026-11-30', day: 30, outside: true, income: 0, spend: 0 },
    ]);
    expect(days[2]).toMatchObject({ key: '2026-12-01', outside: false });
    expect(days.slice(-2).map((d) => d.key)).toEqual(['2027-01-01', '2027-01-02']);
  });

  it('일요일에 시작하는 달은 앞을 채우지 않는다', () => {
    const { days } = calendarMonth([], '2026-11');

    expect(days[0]).toMatchObject({ key: '2026-11-01', outside: false });
    expect(days).toHaveLength(35);
    expect(days.slice(-5).map((d) => d.key)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
  });

  it('토요일에 시작하는 31일 달은 여섯 줄이다', () => {
    const { days } = calendarMonth([], '2026-08');

    expect(days).toHaveLength(42);
    expect(days.slice(0, 6).every((d) => d.outside)).toBe(true);
    expect(days[6]).toMatchObject({ key: '2026-08-01', outside: false });
    expect(days[41].key).toBe('2026-09-05');
  });

  it('윤년 2월은 29일까지 있다', () => {
    const txns = [txn('2028-02-29', 2_900)];
    const { days, spend } = calendarMonth(txns, '2028-02');

    expect(days.filter((d) => !d.outside)).toHaveLength(29);
    expect(day(txns, '2028-02', '2028-02-29')?.spend).toBe(2_900);
    expect(spend).toBe(2_900);
  });

  it('일요일에 시작하는 평년 2월은 네 줄이다', () => {
    const { days } = calendarMonth([], '2026-02');

    expect(days).toHaveLength(28);
    expect(days.some((d) => d.outside)).toBe(false);
  });
});

describe('cellAmount', () => {
  it('부호도 단위도 없이 쉼표만 넣는다', () => {
    expect(cellAmount(8_500)).toBe('8,500');
    expect(cellAmount(1_234_500)).toBe('1,234,500');
    expect(cellAmount(12_345_600)).toBe('12,345,600');
  });

  it('0 은 비운다', () => {
    expect(cellAmount(0)).toBeNull();
  });
});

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

describe('defaultPick', () => {
  it('이번 달이면 오늘을 고른다', () => {
    expect(defaultPick('2026-12', new Date(2026, 11, 7))).toBe('2026-12-07');
  });

  it('다른 달이면 고르지 않는다', () => {
    expect(defaultPick('2026-11', new Date(2026, 11, 7))).toBeNull();
    expect(defaultPick('2027-12', new Date(2026, 11, 7))).toBeNull();
  });
});
