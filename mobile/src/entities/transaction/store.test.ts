import { api, ApiError, type ServerTransaction } from '@/shared/lib/api';

import type { NewTransaction } from './model';
import { migrateLedger, TOTAL_BUDGET_KEY, useLedger } from './store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/shared/lib/api', () => ({
  ...jest.requireActual('@/shared/lib/api'),
  api: {
    transactions: {
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      markReviewed: jest.fn(),
    },
    budgets: { create: jest.fn(), update: jest.fn() },
  },
}));

const transactions = jest.mocked(api.transactions);
const budgets = jest.mocked(api.budgets);

const lunch: NewTransaction = {
  type: 'expense',
  amount: 9_000,
  categoryId: 'food',
  paymentMethodId: null,
  merchant: '김밥천국',
  date: '2026-12-06',
};

function saved(patch: Partial<ServerTransaction> = {}): ServerTransaction {
  return {
    accountId: 41,
    amount: 9_000,
    transactionDate: '2026-12-06',
    memo: '',
    paymentMethodId: null,
    merchant: '김밥천국',
    autoRecorded: false,
    categoryCode: 'DC001',
    categoryName: '식비',
    categoryType: 'EXPENSE',
    ...patch,
  };
}

/** 서버 응답을 원하는 때에 돌려준다. */
function pendingCreate() {
  let respond: (row: ServerTransaction) => void = () => undefined;

  transactions.create.mockReturnValueOnce(new Promise((resolve) => (respond = resolve)));

  return async (row: ServerTransaction) => {
    respond(row);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  transactions.update.mockResolvedValue(saved());
  transactions.remove.mockResolvedValue(undefined);
  transactions.markReviewed.mockResolvedValue(saved());
  useLedger.setState({ transactions: [], budgetIds: {} });
});

describe('서버 id 를 기다리는 사이', () => {
  it('아무 일도 없었으면 id 만 서버 것으로 바뀐다', async () => {
    const respond = pendingCreate();

    useLedger.getState().add(lunch);
    await respond(saved());

    expect(useLedger.getState().transactions.map((t) => t.id)).toEqual(['41']);
    expect(transactions.update).not.toHaveBeenCalled();
    expect(transactions.remove).not.toHaveBeenCalled();
  });

  it('서버에서 이미 지운 자동기록(410)은 기기에서도 사라지고, 닿지 못한 것은 남는다', async () => {
    transactions.create
      .mockRejectedValueOnce(new ApiError(410, 'gone'))
      .mockRejectedValueOnce(new Error('network'));

    useLedger.getState().add({ ...lunch, source: 'notification', captureKey: 'gone-key' });
    useLedger.getState().add({ ...lunch, merchant: '오프라인' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useLedger.getState().transactions.map((t) => t.merchant)).toEqual(['오프라인']);
  });

  it('지운 행은 서버에서도 지운다', async () => {
    const respond = pendingCreate();
    const id = useLedger.getState().add(lunch);

    useLedger.getState().remove(id);
    await respond(saved());

    expect(useLedger.getState().transactions).toEqual([]);
    expect(transactions.remove).toHaveBeenCalledWith(41);
  });

  it('고친 내용은 덮이지 않고 서버에 다시 올라간다', async () => {
    const respond = pendingCreate();
    const id = useLedger.getState().add(lunch);

    useLedger.getState().update(id, { amount: 12_000, memo: '둘이서' });
    useLedger.getState().update(id, { amount: 15_000 });
    await respond(saved());

    expect(useLedger.getState().transactions).toEqual([
      expect.objectContaining({ id: '41', amount: 15_000, memo: '둘이서' }),
    ]);
    expect(transactions.update).toHaveBeenCalledTimes(1);
    expect(transactions.update).toHaveBeenCalledWith(
      41,
      expect.objectContaining({ amount: 15_000, memo: '둘이서' }),
    );
  });

  it('id 를 받은 뒤의 수정은 한 번만 올라간다', async () => {
    const respond = pendingCreate();

    useLedger.getState().add(lunch);
    await respond(saved());
    useLedger.getState().update('41', { amount: 10_000 });

    expect(transactions.update).toHaveBeenCalledTimes(1);
    expect(transactions.update).toHaveBeenCalledWith(41, expect.objectContaining({ amount: 10_000 }));
  });
});

describe('예산 id 는 달마다 따로 둔다', () => {
  afterEach(() => jest.useRealTimers());

  it('달이 바뀌면 지난달 행을 고치지 않고 새로 만든다', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 6) });
    useLedger.setState({ budgetIds: { '2026-11': { [TOTAL_BUDGET_KEY]: 3 } } });
    const row = {
      budgetId: 8,
      year: 2026,
      month: 12,
      amount: 900_000,
      categoryCode: null,
      categoryName: null,
    };
    budgets.create.mockResolvedValue(row);
    budgets.update.mockResolvedValue(row);

    useLedger.getState().setBudget(900_000);
    await jest.advanceTimersByTimeAsync(0);

    expect(budgets.update).not.toHaveBeenCalled();
    expect(budgets.create).toHaveBeenCalledWith(2026, 12, 900_000, null);
    expect(useLedger.getState().budgetIds).toEqual({ '2026-12': { [TOTAL_BUDGET_KEY]: 8 } });

    useLedger.getState().setBudget(800_000);

    expect(budgets.update).toHaveBeenCalledWith(8, 800_000);
  });

  it('달 구분 없이 저장된 옛 id 는 버린다', () => {
    expect(migrateLedger({ transactions: [], budgetIds: { __total__: 3 } }, 1)).toEqual({
      transactions: [],
      budgetIds: {},
    });
  });
});
