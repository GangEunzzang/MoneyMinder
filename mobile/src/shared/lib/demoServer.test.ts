import type { ServerGroupBudgetUsage, ServerGroupHome, ServerGroupRecord } from './api';
import { demoAnswer } from './demoServer';

const NOW = new Date(2026, 11, 23);
const get = <T>(path: string, now = NOW) => demoAnswer('GET', `/api/v1/${path}`, now) as T;

describe('웹 데모 예시 공유 그룹', () => {
  it('그룹 홈의 쓴 돈은 그달 내역의 합과 같다', () => {
    const rows = get<ServerGroupRecord[]>('share-groups/1/records?year=2026&month=12');
    const home = get<ServerGroupHome>('share-groups/1/home?year=2026&month=12');

    expect(rows.length).toBeGreaterThan(5);
    expect(home.budget.spent).toBe(rows.reduce((total, r) => total + r.amount, 0));
    expect(home.budget.daysLeft).toBe(9);
  });

  it('오늘 뒤의 기록은 없고, 지난달은 한 달치가 다 있다', () => {
    const december = get<ServerGroupRecord[]>('share-groups/1/records?year=2026&month=12');
    const november = get<ServerGroupRecord[]>('share-groups/1/records?year=2026&month=11');

    expect(december.every((r) => r.transactionDate <= '2026-12-23')).toBe(true);
    expect(november.length).toBeGreaterThan(december.length);
  });

  it('매달 1일에도 비지 않는다', () => {
    const usage = get<ServerGroupBudgetUsage>('share-groups/1/budgets/2027-01', new Date(2027, 0, 1));

    expect(usage.expenseCount).toBe(1);
    expect(usage.categories[0].percent).toBe(100);
  });

  it('쓰기와 모르는 주소에는 답하지 않는다', () => {
    expect(demoAnswer('POST', '/api/v1/share-groups', NOW)).toBeUndefined();
    expect(get('account-books')).toBeUndefined();
  });
});
