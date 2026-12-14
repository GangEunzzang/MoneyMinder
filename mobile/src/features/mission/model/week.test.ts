import type { Transaction } from '@/entities/transaction/model';

import { defaultWeek, monthWeeks, weekCellAmount, weekView } from './week';

function txn(date: string, amount = 1000, type: Transaction['type'] = 'expense'): Transaction {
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
    pendingShareGroupId: null,
  };
}

const TODAY = new Date(2026, 11, 6);

describe('monthWeeks', () => {
  it('월요일에 시작하고 달의 1일이 든 주부터 센다', () => {
    expect(monthWeeks('2026-11', TODAY)).toEqual([
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
  });

  it('이번 달은 오늘이 든 주에서 끝난다', () => {
    expect(monthWeeks('2026-12', TODAY)).toEqual(['2026-11-30']);
    expect(monthWeeks('2026-12', new Date(2026, 11, 7))).toEqual(['2026-11-30', '2026-12-07']);
  });

  it('처음 보이는 주는 이번 달이면 오늘이 든 주, 지난 달이면 마지막 주다', () => {
    expect(defaultWeek('2026-12', new Date(2026, 11, 16))).toBe('2026-12-14');
    expect(defaultWeek('2026-11', TODAY)).toBe('2026-11-30');
    expect(defaultWeek('2026-10', TODAY)).toBe('2026-10-26');
  });
});

describe('weekView', () => {
  const all = [
    txn('2026-11-30', 9000),
    txn('2026-12-01', 103000),
    txn('2026-12-02', 86400),
    txn('2026-12-02', 5600),
    txn('2026-12-04', 50000, 'income'),
    txn('2026-12-06', 12000),
  ];

  it('달 밖의 날은 비우고 합계에서도 뺀다', () => {
    const week = weekView(all, all, '2026-11-30', '2026-12', TODAY, true);

    expect(week.end).toBe('2026-12-06');
    expect(week.cells[0]).toMatchObject({ date: '2026-11-30', state: 'outside', expense: 0 });
    expect(week.total).toBe(207000);
  });

  it('같은 주를 지난 달로 보면 그 달의 날만 남는다', () => {
    const week = weekView(all, all, '2026-11-30', '2026-11', TODAY, true);

    expect(week.cells.map((c) => c.state)).toEqual([
      'spent',
      'outside',
      'outside',
      'outside',
      'outside',
      'outside',
      'outside',
    ]);
    expect(week.total).toBe(9000);
    expect(week.cells.some((c) => c.today)).toBe(false);
  });

  it('하루 지출을 더하고 안 쓴 날과 수입만 있는 날은 무지출이다', () => {
    const { cells } = weekView(all, all, '2026-11-30', '2026-12', TODAY, true);

    expect(cells[2]).toMatchObject({ day: 2, expense: 92000, state: 'spent' });
    expect(cells[3].state).toBe('noSpend');
    expect(cells[4]).toMatchObject({ day: 4, expense: 0, state: 'noSpend' });
    expect(cells[6]).toMatchObject({ state: 'spent', today: true });
  });

  it('아직 오지 않은 날은 판정하지 않는다', () => {
    const { cells } = weekView(all, all, '2026-11-30', '2026-12', new Date(2026, 11, 3), true);

    expect(cells.map((c) => c.state).slice(3)).toEqual(['noSpend', 'ahead', 'ahead', 'ahead']);
  });

  it('첫 기록 전은 무지출로 치지 않는다', () => {
    const late = [txn('2026-12-05')];

    expect(weekView(late, late, '2026-11-30', '2026-12', TODAY, true).cells.map((c) => c.state)).toEqual([
      'outside',
      'none',
      'none',
      'none',
      'none',
      'spent',
      'noSpend',
    ]);
  });

  it('걸러 보는 중에는 걸러진 금액만 세고 무지출 표시를 내린다', () => {
    const scope = [all[2]];
    const week = weekView(all, scope, '2026-11-30', '2026-12', TODAY, false);

    expect(week.total).toBe(86400);
    expect(week.cells[1].state).toBe('none');
    expect(week.cells[3].state).toBe('none');
  });
});

describe('weekCellAmount', () => {
  it.each([
    [5600, '-5,600'],
    [9999, '-9,999'],
    [10000, '-1만'],
    [12000, '-1.2만'],
    [92000, '-9.2만'],
    [99960, '-10만'],
    [120000, '-12만'],
    [125500, '-12.6만'],
    [9800000, '-980만'],
    [12345600, '-1,235만'],
  ])('%i → %s', (amount, text) => {
    expect(weekCellAmount(amount)).toBe(text);
  });
});
