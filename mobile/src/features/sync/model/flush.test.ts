import { useLedger } from '@/entities/transaction/store';
import { resetUnsent } from '@/entities/unsent/store';
import { api, ApiError, type ServerTransaction } from '@/shared/lib/api';

import { flushLocalRecords } from './flush';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/shared/lib/api', () => ({
  ...jest.requireActual('@/shared/lib/api'),
  api: { transactions: { create: jest.fn(), update: jest.fn(), remove: jest.fn(), listAll: jest.fn() } },
}));

const transactions = jest.mocked(api.transactions);
const lunch = { type: 'expense', amount: 9_000, categoryId: 'food', paymentMethodId: null, date: '2026-12-06' } as const;
const saved: ServerTransaction = {
  accountId: 41, amount: 9_000, transactionDate: '2026-12-06', memo: '', paymentMethodId: null, merchant: '',
  autoRecorded: false, categoryCode: 'DC006', categoryName: '식비', categoryType: 'EXPENSE',
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  jest.resetAllMocks();
  resetUnsent();
  useLedger.setState({ transactions: [], budgetIds: {}, removedIds: [] });
});

describe('flushLocalRecords', () => {
  it('올릴 것이 없으면 서버를 부르지 않고 0 이다', async () => {
    expect(await flushLocalRecords()).toBe(0);
    expect(transactions.create).not.toHaveBeenCalled();
  });

  it('끊긴 사이 적은 것을 다 올리면 0, 못 올리면 남은 건수다', async () => {
    transactions.create.mockRejectedValue(new Error('network'));
    transactions.listAll.mockResolvedValue([]);
    useLedger.getState().add(lunch);
    await settled();

    expect(await flushLocalRecords()).toBe(1);

    transactions.create.mockResolvedValue(saved);
    expect(await flushLocalRecords()).toBe(0);
    expect(useLedger.getState().transactions.map((t) => t.id)).toEqual(['41']);
  });

  it('보낼 목록에 늦게 오른 옛 기록이 있어도 먼저 적은 것부터 올린다', async () => {
    const old = { ...lunch, id: 'old', merchant: '옛것', memo: '', autoRecorded: false, source: 'manual' as const,
      captureKey: null, occurredAt: null, needsReview: false, pendingShareGroupId: null };
    useLedger.setState({ transactions: [old] });
    transactions.listAll.mockResolvedValue([]);
    transactions.create.mockRejectedValueOnce(new Error('network'));
    useLedger.getState().add({ ...lunch, merchant: '새것' });
    await settled();
    transactions.create.mockReset();
    transactions.create.mockResolvedValueOnce(saved).mockResolvedValueOnce({ ...saved, accountId: 42 });

    expect(await flushLocalRecords()).toBe(0);
    expect(transactions.create.mock.calls.map(([input]) => input.merchant)).toEqual(['옛것', '새것']);
  });

  it('끊긴 사이 고치거나 지운 것도 남은 것으로 센다', async () => {
    transactions.create.mockResolvedValueOnce(saved).mockResolvedValueOnce({ ...saved, accountId: 42 });
    useLedger.getState().add(lunch);
    useLedger.getState().add(lunch);
    await settled();
    transactions.update.mockRejectedValue(new Error('network'));
    transactions.remove.mockRejectedValue(new Error('network'));
    useLedger.getState().update('41', { amount: 1 });
    useLedger.getState().remove('42');

    expect(await flushLocalRecords()).toBe(2);
  });

  it('서버가 거절한 수정은 로그아웃을 막지 않는다', async () => {
    transactions.create.mockResolvedValueOnce(saved);
    useLedger.getState().add(lunch);
    await settled();
    transactions.update.mockRejectedValue(new ApiError(400, '안 받음'));
    useLedger.getState().update('41', { amount: 1 });

    expect(await flushLocalRecords()).toBe(0);
  });
});
