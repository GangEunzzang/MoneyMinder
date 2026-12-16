import type { Transaction } from '@/entities/transaction/model';

import {
  allowanceLine,
  headlineText,
  paceLine,
  pastMonthLine,
  rowRight,
  rowSub,
  STATUS_LABEL,
  unbudgetedLine,
  urgentText,
  weekLine,
} from './budgetCopy';
import {
  burnDown,
  categoryBudgetRows,
  dailySpend,
  daysInMonth,
  daysPassed,
  isPastMonth,
  pace,
  thisWeekSpend,
  urgentCategory,
  weeklyBudget,
} from './budgetView';

let seq = 0;
function tx(
  date: string,
  amount: number,
  categoryId = 'food',
  type: 'expense' | 'income' = 'expense',
): Transaction {
  seq += 1;

  return {
    id: `t${seq}`,
    type,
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
  } as Transaction;
}

const DEC8 = new Date(2026, 11, 8);

describe('달 경계', () => {
  it('말일 수', () => {
    expect(daysInMonth('2026-12')).toBe(31);
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
  });

  it('지난 날 수 — 이번 달은 오늘까지, 지난 달은 전부, 미래는 0', () => {
    expect(daysPassed('2026-12', DEC8)).toBe(8);
    expect(daysPassed('2026-11', DEC8)).toBe(30);
    expect(daysPassed('2027-01', DEC8)).toBe(0);
  });

  it('지난 달만 보기 전용이다', () => {
    expect(isPastMonth('2026-11', DEC8)).toBe(true);
    expect(isPastMonth('2026-12', DEC8)).toBe(false);
  });
});

describe('속도 판정', () => {
  it('계획 대비 1.1 위는 빠르다, 0.9 아래는 여유', () => {
    expect(pace(1_200_000, 742_000, 8, 31).status).toBe('fast');
    expect(pace(1_000_000, 250_000, 10, 30).status).toBe('slow');
    expect(pace(1_000_000, 333_333, 10, 30).status).toBe('onPlan');
  });

  it('경계값 — 정확히 1.1 과 0.9 는 계획대로', () => {
    expect(pace(3_000, 110, 1, 30).status).toBe('onPlan');
    expect(pace(3_000, 90, 1, 30).status).toBe('onPlan');
  });

  it('계획 금액과 차이', () => {
    const p = pace(1_200_000, 742_000, 8, 31);
    expect(Math.round(p.planned)).toBe(309_677);
    expect(Math.round(p.gap)).toBe(432_323);
  });

  it('지난 날이 0 이면 비율은 0', () => {
    expect(pace(1_000_000, 0, 0, 30).ratio).toBe(0);
  });
});

describe('남은 돈 선', () => {
  it('1일 아침부터 오늘까지 점을 찍는다', () => {
    const daily = [100, 0, 50, 0];
    expect(burnDown(1_000, daily, 3)).toEqual([
      { day: 0, left: 1_000 },
      { day: 1, left: 900 },
      { day: 2, left: 900 },
      { day: 3, left: 850 },
    ]);
  });

  it('넘기면 0 아래로 내려간다', () => {
    expect(burnDown(100, [150], 1).at(-1)?.left).toBe(-50);
  });

  it('날마다 쓴 돈 — 수입과 다른 달은 빼고', () => {
    const d = dailySpend(
      [
        tx('2026-12-01', 5_000),
        tx('2026-12-01', 1_000),
        tx('2026-12-03', 2_000),
        tx('2026-12-03', 9_000, 'salary', 'income'),
        tx('2026-11-30', 7_000),
      ],
      '2026-12',
    );
    expect(d).toHaveLength(31);
    expect(d.slice(0, 3)).toEqual([6_000, 0, 2_000]);
  });
});

describe('하루 · 주 단위', () => {
  it('이번 주는 월요일부터 오늘까지', () => {
    const daily = new Array(31).fill(0).map((_, i) => i + 1);
    // 2026-12-08 은 화요일 → 7일(월) + 8일(화)
    expect(thisWeekSpend(daily, DEC8)).toBe(15);
  });

  it('달이 주 중간에 시작하면 1일부터 센다', () => {
    const daily = new Array(30).fill(10);
    // 2026-09-02 는 수요일, 그 주 월요일은 8월 31일
    expect(thisWeekSpend(daily, new Date(2026, 8, 2))).toBe(20);
  });

  it('한 주 예산은 달 예산을 날로 나눠 7일치', () => {
    expect(weeklyBudget(1_200_000, 31)).toBe(270_968);
  });
});

describe('카테고리 줄', () => {
  const txns = [
    tx('2026-12-02', 98_000, 'cafe'),
    tx('2026-12-02', 143_000, 'shop'),
    tx('2026-12-03', 412_000, 'food'),
    tx('2026-12-04', 61_000, 'bus'),
    tx('2026-11-04', 61_000, 'bus'),
  ];
  const limits = { cafe: 80_000, shop: 150_000, food: 450_000, bus: 90_000 };

  it('넘긴 것 먼저, 그다음 많이 쓴 비율 순, 예산 없는 카테고리는 따로', () => {
    const { rows, unbudgeted } = categoryBudgetRows(
      ['food', 'cafe', 'shop', 'bus', 'gift'],
      limits,
      txns,
      '2026-12',
    );
    expect(rows.map((r) => r.id)).toEqual(['cafe', 'shop', 'food', 'bus']);
    expect(rows[0]).toMatchObject({ over: true, left: -18_000, count: 1 });
    expect(unbudgeted).toEqual(['gift']);
  });

  it('넘긴 것끼리는 많이 넘긴 순', () => {
    const { rows } = categoryBudgetRows(
      ['a', 'b'],
      { a: 10_000, b: 10_000 },
      [tx('2026-12-01', 12_000, 'a'), tx('2026-12-01', 30_000, 'b')],
      '2026-12',
    );
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('알약 — 넘긴 것, 없으면 80% 넘게 쓴 것, 그것도 없으면 없음', () => {
    const over = categoryBudgetRows(['cafe', 'food'], limits, txns, '2026-12').rows;
    expect(urgentCategory(over)?.id).toBe('cafe');

    const near = categoryBudgetRows(['food', 'bus'], limits, txns, '2026-12').rows;
    expect(urgentCategory(near)?.id).toBe('food');

    const calm = categoryBudgetRows(['bus'], { bus: 1_000_000 }, txns, '2026-12').rows;
    expect(urgentCategory(calm)).toBeNull();
    expect(urgentCategory([])).toBeNull();
  });
});

describe('문구', () => {
  it('맨 위 한 줄', () => {
    expect(headlineText(1_200_000, 742_000)).toBe('458,000원 남았어요');
    expect(headlineText(1_200_000, 1_300_000)).toBe('예산보다 100,000원 더 썼어요');
    expect(headlineText(1_200_000, 639_000, 11)).toBe('11월에 639,000원 썼어요');
  });

  it('판정 칩', () => {
    expect(STATUS_LABEL).toEqual({
      fast: '계획보다 빨라요',
      onPlan: '계획대로예요',
      slow: '여유 있어요',
    });
  });

  it('계획 대비 줄 — 결과 먼저, 1만 원 아래 차이는 같다고 말한다', () => {
    expect(paceLine(pace(1_200_000, 742_000, 8, 31), 8, false)).toBe(
      '8일까지 계획보다 432,323원 더 썼어요',
    );
    expect(paceLine(pace(1_000_000, 200_000, 10, 30), 10, false)).toBe(
      '10일까지 계획보다 133,333원 덜 썼어요',
    );
    expect(paceLine(pace(3_000_000, 1_005_000, 10, 30), 10, false)).toBe(
      '10일까지 계획만큼 썼어요',
    );
  });

  it('지난 달 한 줄', () => {
    expect(pastMonthLine(1_200_000, 1_000_000)).toBe('예산을 200,000원 남겼어요');
    expect(pastMonthLine(1_200_000, 1_300_000)).toBe('예산을 100,000원 넘겼어요');
  });

  it('하루 · 주 줄', () => {
    expect(allowanceLine(19_000, 24)).toBe('하루 19,000원까지 · 24일 남음');
    expect(allowanceLine(0, 24)).toBe('남은 예산이 없어요 · 24일 남음');
    expect(weekLine(80_000, 270_968)).toBe('이번 주 80,000원 썼어요 · 한 주 예산 270,968원 중');
  });

  it('카테고리 줄 오른쪽 · 아래', () => {
    const over = { id: 'cafe', limit: 80_000, used: 98_000, count: 17, left: -18_000, over: true };
    const ok = { id: 'food', limit: 450_000, used: 412_000, count: 23, left: 38_000, over: false };
    expect(rowRight(over)).toEqual({ main: '18,000원 넘김', sub: '80,000원 중' });
    expect(rowRight(ok)).toEqual({ main: '38,000원 남음', sub: '450,000원 중' });
    expect(rowSub(over, 1_000)).toBe('이번 달 17건');
    expect(rowSub(ok, 1_500)).toBe('하루 1,500원까지');
    expect(rowSub(ok, null)).toBe('이번 달 23건');
    expect(rowSub(ok, 0)).toBe('이번 달 23건');
    expect(rowSub(ok, null, 11)).toBe('11월 23건');
    expect(urgentText('카페·간식', over)).toBe('카페·간식 18,000원 넘김');
    expect(unbudgetedLine(3)).toBe('예산 없는 카테고리 3개');
  });
});
