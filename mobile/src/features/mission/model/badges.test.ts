import type { Transaction } from '@/entities/transaction/model';

import { badgeStates } from './badges';
import { pendingDay } from './no-spend';

const spend = (date: string) => ({ id: date, type: 'expense', amount: 1000, categoryId: 'food', date }) as Transaction;

function earned(spent: string[], day: string, celebrated: string[] = [], received: string[] = []): string[] {
  const today = new Date(`${day}T12:00:00`);

  return badgeStates(spent.map(spend), day.slice(0, 7), today, celebrated, pendingDay([], today), received)
    .filter((b) => b.earned)
    .map((b) => b.id);
}

describe('badgeStates', () => {
  it('한 번 이룬 연속과 한 달 일수는 끊기거나 달이 바뀌어도 받은 것이다', () => {
    expect(earned(['2026-03-02', '2026-03-11'], '2026-03-12')).toEqual(['first', 'streak7', 'week']);
    expect(earned(['2026-03-02', '2026-03-31'], '2026-04-01')).toEqual(expect.arrayContaining(['first', 'week']));
  });

  it('이미 준 배지는 기록을 고쳐 조건이 깨져도 남는다', () => {
    expect(earned(['2026-03-11'], '2026-03-11', [], ['streak7'])).toEqual(['streak7']);
  });

  it('카페 완주 배지는 카페 다이어트를 완주해야 받고, 완주 횟수 배지는 모든 미션을 센다', () => {
    const others = ['delivery-cut:2026-03-02', 'budget-keep:2026-02'];

    expect(earned([], '2026-03-11', others)).toEqual(['delivery']);
    expect(earned([], '2026-03-11', ['cafe-diet:2026-03-02'])).toEqual(['cafe']);
  });
});
