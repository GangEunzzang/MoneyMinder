import { dayGroupIndex, dayGroups, type Transaction } from './model';

function txn(date: string, type: Transaction['type'] = 'expense'): Transaction {
  return {
    id: `${date}-${type}`,
    type,
    amount: 1000,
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

describe('dayGroups', () => {
  const all = [txn('2026-12-01'), txn('2026-12-04', 'income'), txn('2026-12-06'), txn('2026-12-01', 'income')];
  const groups = dayGroups(all);

  it('기록이 있는 날만 최신순으로 한 번씩 나온다', () => {
    expect(groups.map((g) => [g.date, g.rows.length])).toEqual([
      ['2026-12-06', 1],
      ['2026-12-04', 1],
      ['2026-12-01', 2],
    ]);
  });

  it('수입만 있는 날도 보통 날 묶음이다', () => {
    expect(groups[1].rows).toEqual([all[1]]);
  });

  it('기록이 없는 날은 바로 앞선 날의 묶음을 가리킨다', () => {
    expect(dayGroupIndex(groups, '2026-12-06')).toBe(0);
    expect(dayGroupIndex(groups, '2026-12-05')).toBe(1);
    expect(dayGroupIndex(groups, '2026-12-03')).toBe(2);
  });

  it('앞선 기록이 없으면 -1 이다', () => {
    expect(dayGroupIndex(groups, '2026-11-30')).toBe(-1);
    expect(dayGroupIndex([], '2026-12-01')).toBe(-1);
  });
});
