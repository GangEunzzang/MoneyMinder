import { api, ApiError, type ServerTransaction } from '@/shared/lib/api';

import { type NewTransaction, SHARE_OFF } from './model';
import {
  flushRemovals,
  migrateLedger,
  settlePendingShares,
  TOTAL_BUDGET_KEY,
  useLedger,
  withoutRemoved,
} from './store';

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
      cancelCapture: jest.fn(),
    },
    budgets: { create: jest.fn(), update: jest.fn() },
    sharing: { shareRecord: jest.fn(), unshareRecord: jest.fn() },
  },
}));

const transactions = jest.mocked(api.transactions);
const budgets = jest.mocked(api.budgets);
const sharing = jest.mocked(api.sharing);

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

function withId(id: string) {
  return {
    ...lunch,
    id,
    memo: '',
    merchant: lunch.merchant ?? '',
    autoRecorded: false,
    source: 'manual' as const,
    captureKey: null,
    occurredAt: null,
    needsReview: false,
    pendingShareGroupId: null,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  transactions.update.mockResolvedValue(saved());
  transactions.remove.mockResolvedValue(undefined);
  transactions.markReviewed.mockResolvedValue(saved());
  useLedger.setState({ transactions: [], budgetIds: {}, removedIds: [] });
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

  it('같은 키로 다시 보내고, 답을 잃은 채 지우면 그 키로 지운다', async () => {
    const lost = new Error('network');
    transactions.create.mockRejectedValue(lost);
    transactions.cancelCapture.mockResolvedValue(saved());
    const id = useLedger.getState().add(lunch);
    await new Promise((resolve) => setTimeout(resolve, 0));
    useLedger.getState().update(id, { memo: '둘이서' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const [first, second] = transactions.create.mock.calls.map(([input]) => input.captureKey);

    useLedger.getState().remove(id);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(transactions.cancelCapture).toHaveBeenCalledWith({ captureKey: first });
    transactions.create.mockReset();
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

describe('서버 id 를 받기 전에 켠 공유', () => {
  it('서버 id 를 받으면 그 그룹에 공유하고 비운다', async () => {
    sharing.shareRecord.mockResolvedValueOnce({} as never);
    const respond = pendingCreate();

    useLedger.getState().add({ ...lunch, pendingShareGroupId: '7' });
    await respond(saved());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sharing.shareRecord).toHaveBeenCalledWith(41, 7);
    expect(useLedger.getState().transactions[0]).toMatchObject({ id: '41', pendingShareGroupId: null });
  });

  it('카드 자동 공유를 이 기록만 끄면 올라간 뒤 공유를 끈다', async () => {
    sharing.unshareRecord.mockResolvedValueOnce(undefined);
    const respond = pendingCreate();

    useLedger.getState().add({ ...lunch, pendingShareGroupId: SHARE_OFF });
    await respond(saved());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sharing.unshareRecord).toHaveBeenCalledWith(41);
  });

  it('서버에 닿지 못하면 남겨 두고, 다음에 마저 건다', async () => {
    sharing.shareRecord.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({} as never);
    useLedger.setState({
      transactions: [
        { ...withId('41'), pendingShareGroupId: '7' },
        { ...withId('local-1'), pendingShareGroupId: '7' },
      ],
    });

    await settlePendingShares();
    expect(useLedger.getState().transactions[0].pendingShareGroupId).toBe('7');

    await settlePendingShares();
    expect(useLedger.getState().transactions.map((t) => t.pendingShareGroupId)).toEqual([null, '7']);
    expect(sharing.shareRecord).toHaveBeenCalledTimes(2);
  });

  it('서버가 잠깐 멈췄으면(503) 남겨 둔다', async () => {
    sharing.shareRecord.mockRejectedValueOnce(new ApiError(503, 'busy'));
    useLedger.setState({ transactions: [{ ...withId('41'), pendingShareGroupId: '7' }] });

    await settlePendingShares();

    expect(useLedger.getState().transactions[0].pendingShareGroupId).toBe('7');
  });

  it('서버가 거절하면(확인 필요) 그만둔다', async () => {
    sharing.shareRecord.mockRejectedValueOnce(new ApiError(409, 'needs review'));
    useLedger.setState({ transactions: [{ ...withId('41'), pendingShareGroupId: '7' }] });

    await settlePendingShares();

    expect(useLedger.getState().transactions[0].pendingShareGroupId).toBeNull();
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
      budgetsToSend: true,
    });
  });
});

describe('서버에 닿지 못한 삭제', () => {
  it('토큰 전에 지운 행은 남겨 뒀다가 다음 맞추기에서 지우고, 그 전엔 서버 목록에서 뺀다', async () => {
    useLedger.setState({ transactions: [withId('77')] });
    transactions.remove.mockRejectedValueOnce(new ApiError(401, 'unauthorized'));

    useLedger.getState().remove('77');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useLedger.getState().removedIds).toEqual(['77']);
    expect(withoutRemoved([saved({ accountId: 77 }), saved({ accountId: 78 })]).map((r) => r.accountId)).toEqual([78]);

    await flushRemovals();

    expect(transactions.remove).toHaveBeenLastCalledWith(77);
    expect(useLedger.getState().removedIds).toEqual([]);
  });

  it('서버에 이미 없으면(404) 다 지운 것으로 본다', async () => {
    useLedger.setState({ transactions: [withId('79')] });
    transactions.remove.mockRejectedValueOnce(new ApiError(404, 'not found'));

    useLedger.getState().remove('79');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useLedger.getState().removedIds).toEqual([]);
  });
});
