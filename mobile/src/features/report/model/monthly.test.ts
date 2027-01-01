import type { Transaction } from '@/entities/transaction/model';

import { biggestJump, categoryRows, headline, monthlyReport, trend, trendBy } from './monthly';

function spend(date: string, amount: number, categoryId = 'cafe'): Transaction {
  return {
    id: `${date}-${categoryId}-${amount}`,
    type: 'expense',
    amount,
    categoryId,
    paymentMethodId: null,
    merchant: '',
    memo: '',
    date,
    autoRecorded: false,
    source: 'manual',
    captureKey: null,
    occurredAt: null,
    needsReview: false,
    pendingShareGroupId: null,
  };
}

const TXNS: Transaction[] = [
  spend('2026-07-02', 200_000, 'food'),
  spend('2026-07-10', 100_000, 'cafe'),
  spend('2026-07-15', 50_000, 'transport'),
  spend('2026-06-03', 250_000, 'food'),
  spend('2026-06-11', 50_000, 'cafe'),
];

describe('monthlyReport', () => {
  it('이번 달·지난달 지출과 차액을 함께 낸다', () => {
    const r = monthlyReport(TXNS, '2026-07');

    expect(r.expense).toBe(350_000);
    expect(r.prevExpense).toBe(300_000);
    expect(r.saved).toBe(-50_000);
  });

  it('수입은 지출 합계에 섞이지 않는다', () => {
    const withIncome: Transaction[] = [
      ...TXNS,
      { ...spend('2026-07-20', 2_600_000, 'salary'), type: 'income' },
    ];

    expect(monthlyReport(withIncome, '2026-07').expense).toBe(350_000);
  });
});

describe('categoryRows', () => {
  it('많이 쓴 순으로 비중과 전월 대비를 낸다', () => {
    const rows = categoryRows(TXNS, '2026-07');

    expect(rows.map((r) => r.categoryId)).toEqual(['food', 'cafe', 'transport']);
    expect(rows[0]).toMatchObject({ amount: 200_000, share: 57, delta: -20 });
    expect(rows[1]).toMatchObject({ amount: 100_000, share: 29, delta: 100 });
  });

  it('지난달에 없던 카테고리는 비교 불가라 delta 가 null', () => {
    expect(categoryRows(TXNS, '2026-07')[2].delta).toBeNull();
  });

  it('limit 만큼만 자른다', () => {
    expect(categoryRows(TXNS, '2026-07', 2)).toHaveLength(2);
  });

  it('기록이 없는 달은 빈 배열', () => {
    expect(categoryRows(TXNS, '2026-05')).toEqual([]);
  });
});

describe('trend', () => {
  it('기준 달까지 6개월을 오름차순으로 낸다', () => {
    const points = trend(TXNS, '2026-07');

    expect(points).toHaveLength(6);
    expect(points.map((p) => p.ym)).toEqual([
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
    ]);
    expect(points.at(-1)).toEqual({ ym: '2026-07', expense: 350_000, current: true });
  });

  it('기록 없는 달도 0으로 남긴다 — 막대 높이를 비교해야 하므로', () => {
    expect(trend(TXNS, '2026-07')[0].expense).toBe(0);
  });
});

describe('headline', () => {
  // 끝난 달 기준. 오늘이 언제든 결과가 같아야 한다.
  const DONE = new Date(2026, 7, 15);
  // 진행 중인 달 기준 (7월 15일).
  const RUNNING = new Date(2026, 6, 15);

  it('끝난 달은 지난달 전체와 견주고 과거형으로 말한다', () => {
    expect(headline(monthlyReport(TXNS, '2026-07', 4, DONE))).toBe('지난달보다 50,000원 더 썼어요');
  });

  it('진행 중인 달은 지난달 같은 기간과 견주고 진행형으로 말한다', () => {
    const txns = [spend('2026-07-10', 30_000), spend('2026-06-10', 10_000), spend('2026-06-28', 90_000)];

    // 6월 28일 지출은 아직 오지 않은 날이라 비교에서 빠진다.
    expect(headline(monthlyReport(txns, '2026-07', 4, RUNNING))).toBe(
      '지난달 같은 기간보다 20,000원 더 쓰는 중',
    );
  });

  it('비교할 지난달이 없으면 지난달을 들먹이지 않는다', () => {
    expect(headline(monthlyReport([spend('2026-07-01', 1000)], '2026-07', 4, DONE))).toBe(
      '이번 달 첫 기록이에요',
    );
  });

  it('끝난 달이 똑같으면 과거형으로 말한다', () => {
    const same = [spend('2026-07-01', 1000), spend('2026-06-01', 1000)];

    expect(headline(monthlyReport(same, '2026-07', 4, DONE))).toBe('지난달과 똑같이 썼어요');
  });

  it('진행 중인 달이 똑같으면 진행형으로 말한다', () => {
    const same = [spend('2026-07-01', 1000), spend('2026-06-01', 1000)];

    expect(headline(monthlyReport(same, '2026-07', 4, RUNNING))).toBe(
      '지난달 같은 기간과 똑같이 쓰는 중',
    );
  });
});

describe('견줄 것이 없을 때', () => {
  const TENTH = new Date(2026, 6, 10);
  const line = (txns: Transaction[], today: Date) => headline(monthlyReport(txns, '2026-07', 4, today));

  it('지난달에는 같은 기간 뒤에만 썼으면 며칠까지 비었는지 말한다', () => {
    expect(line([spend('2026-07-01', 1000), spend('2026-06-20', 1000)], TENTH)).toBe('지난달 10일까지는 쓴 돈이 없어요');
  });

  it('바로 앞 달만 비었으면 첫 기록이라고 하지 않는다', () => {
    expect(line([spend('2026-07-01', 1000), spend('2026-05-20', 1000)], TENTH)).toBe('지난달에는 쓴 돈이 없어요');
  });

  it('지난달 뒤쪽에만 쓴 카테고리는 처음이라고 하지 않는다', () => {
    expect(categoryRows([spend('2026-07-01', 1000), spend('2026-06-20', 1000)], '2026-07', 4, TENTH)[0]).toMatchObject({
      delta: null,
      first: false,
    });
  });
});

describe('biggestJump', () => {
  it('가장 크게 늘어난 카테고리를 고른다', () => {
    expect(biggestJump(categoryRows(TXNS, '2026-07'))?.categoryId).toBe('cafe');
  });

  it('늘어난 게 없으면 null', () => {
    expect(biggestJump(categoryRows(TXNS, '2026-06'))).toBeNull();
  });
});

describe('trendBy', () => {
  const txns = [
    spend('2026-12-03', 10_000),
    spend('2026-10-20', 20_000),
    spend('2026-09-30', 40_000),
    spend('2025-02-01', 80_000),
  ];

  it('분기는 달력의 분기로 묶고 막대마다 이름이 다르다', () => {
    const points = trendBy(txns, '2026-12', 'quarter');

    expect(points.map((p) => p.label)).toEqual(['3분기', '4분기', '1분기', '2분기', '3분기', '4분기']);
    expect(points.map((p) => p.ym)).toEqual(['2025-07', '2025-10', '2026-01', '2026-04', '2026-07', '2026-10']);
    expect(points.slice(-2).map((p) => p.expense)).toEqual([40_000, 30_000]);
    expect(points.filter((p) => p.current)).toHaveLength(1);
    expect(points[5].current).toBe(true);
  });

  it('연간은 해로 묶고 해 이름을 붙인다', () => {
    const points = trendBy(txns, '2026-12', 'year');

    expect(points.map((p) => p.label)).toEqual(['21년', '22년', '23년', '24년', '25년', '26년']);
    expect(points.slice(-2).map((p) => p.expense)).toEqual([80_000, 70_000]);
  });

  it('월은 기존 추이와 같다', () => {
    expect(trendBy(txns, '2026-12', 'month')).toEqual(trend(txns, '2026-12'));
  });
});
