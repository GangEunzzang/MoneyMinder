import type { Transaction } from '@/entities/transaction/model';
import { ApiError, type ServerTransaction } from '@/shared/lib/api';

import { pushCaptured, withPushed } from './captured';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

function txn(over: Partial<Transaction>): Transaction {
  return {
    id: 'local-1',
    type: 'expense',
    amount: 12_000,
    categoryId: 'cafe',
    paymentMethodId: null,
    merchant: '스타벅스',
    memo: '',
    date: '2026-12-06',
    autoRecorded: false,
    source: 'notification',
    captureKey: 'k1',
    occurredAt: '2026-12-06T14:30:00',
    needsReview: false,
    ...over,
  };
}

function row(accountId: number): ServerTransaction {
  return { accountId, amount: 12_000 } as ServerTransaction;
}

describe('pushCaptured', () => {
  it('서버에 못 올라간 자동기록만 올린다', async () => {
    const create = jest.fn().mockResolvedValue(row(7));
    const local = [
      txn({}),
      txn({ id: '5', captureKey: 'k2' }),
      txn({ id: 'local-2', source: 'manual', captureKey: null }),
    ];

    const result = await pushCaptured(local, create, () => null);

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ captureKey: 'k1', source: 'NOTIFICATION' }));
    expect(result.saved).toEqual([row(7)]);
    expect(result.keyById.get('7')).toBe('k1');
    expect(result.kept).toEqual([]);
  });

  it('오래된 것부터 올린다', async () => {
    const create = jest.fn().mockResolvedValue(row(7));

    await pushCaptured([txn({ id: 'new', captureKey: 'new' }), txn({ id: 'old', captureKey: 'old' })], create, () => null);

    expect(create.mock.calls.map(([input]) => input.captureKey)).toEqual(['old', 'new']);
  });

  it('서버에서 지운 것(410)은 버리고, 닿지 못한 것은 남긴다', async () => {
    const create = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(410, 'gone'))
      .mockRejectedValueOnce(new Error('network'));
    const local = [txn({ id: 'b', captureKey: 'kb' }), txn({ id: 'a', captureKey: 'ka' })];

    const result = await pushCaptured(local, create, () => null);

    expect(result.saved).toEqual([]);
    expect(result.kept.map((t) => t.id)).toEqual(['b']);
  });

  it('결제수단은 넘겨받은 함수가 정한 서버 id 로 보낸다', async () => {
    const create = jest.fn().mockResolvedValue(row(7));

    await pushCaptured([txn({ paymentMethodId: '3' })], create, (t) => Number(t.paymentMethodId));

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ paymentMethodId: 3 }));
  });
});

describe('withPushed', () => {
  it('목록에 이미 있는 행은 다시 넣지 않고 id 내림차순으로 둔다', () => {
    expect(withPushed([row(9), row(5)], [row(5), row(12)]).map((r) => r.accountId)).toEqual([12, 9, 5]);
  });
});
