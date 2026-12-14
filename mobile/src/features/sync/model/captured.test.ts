import type { Transaction } from '@/entities/transaction/model';
import { ApiError, type ServerTransaction } from '@/shared/lib/api';

import { pushRows, replaceWithServer, unsaved, withPushed } from './captured';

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
    pendingShareGroupId: null,
    ...over,
  };
}

function row(accountId: number): ServerTransaction {
  return { accountId, amount: 12_000 } as ServerTransaction;
}

describe('unsaved', () => {
  it('서버 id 가 없는 행은 손으로 넣은 것까지 고른다', () => {
    const local = [
      txn({}),
      txn({ id: '5', captureKey: 'k2' }),
      txn({ id: 'local-2', source: 'manual', captureKey: null }),
    ];

    expect(unsaved(local, '2026-12').map((t) => t.id)).toEqual(['local-1', 'local-2']);
  });

  it('서버가 대신 기록하는 이번 달 고정지출은 뺀다', () => {
    const local = [
      txn({ id: 'now', source: 'recurring', captureKey: null }),
      txn({ id: 'past', source: 'recurring', captureKey: null, date: '2026-11-05' }),
    ];

    expect(unsaved(local, '2026-12').map((t) => t.id)).toEqual(['past']);
  });
});

describe('pushRows', () => {
  it('자동기록은 키와 함께, 손으로 넣은 것은 키 없이 올린다', async () => {
    const create = jest.fn().mockResolvedValueOnce(row(7)).mockResolvedValueOnce(row(8));
    const local = [txn({}), txn({ id: 'local-2', source: 'manual', captureKey: null })];

    const result = await pushRows(local, create, () => null);

    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledWith(expect.not.objectContaining({ captureKey: expect.anything() }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ captureKey: 'k1', source: 'NOTIFICATION' }));
    expect(result.saved).toEqual([row(7), row(8)]);
    expect([...result.keyById]).toEqual([['8', 'k1']]);
    expect(result.kept).toEqual([]);
  });

  it('올라간 뒤 걸 공유를 서버 id 로 짝지어 둔다', async () => {
    const create = jest.fn().mockResolvedValueOnce(row(9));

    const result = await pushRows([txn({ pendingShareGroupId: '3' })], create, () => null);

    expect([...result.shareById]).toEqual([['9', '3']]);
  });

  it('오래된 것부터 올린다', async () => {
    const create = jest.fn().mockResolvedValue(row(7));

    await pushRows([txn({ id: 'new', captureKey: 'new' }), txn({ id: 'old', captureKey: 'old' })], create, () => null);

    expect(create.mock.calls.map(([input]) => input.captureKey)).toEqual(['old', 'new']);
  });

  it('서버에서 지운 것(410)은 버리고, 닿지 못한 것은 남긴다', async () => {
    const create = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(410, 'gone'))
      .mockRejectedValueOnce(new Error('network'));
    const local = [txn({ id: 'b', captureKey: 'kb' }), txn({ id: 'a', captureKey: 'ka' })];

    const result = await pushRows(local, create, () => null);

    expect(result.saved).toEqual([]);
    expect(result.kept.map((t) => t.id)).toEqual(['b']);
  });

  it('결제수단은 넘겨받은 함수가 정한 서버 id 로 보낸다', async () => {
    const create = jest.fn().mockResolvedValue(row(7));

    await pushRows([txn({ paymentMethodId: '3' })], create, (t) => Number(t.paymentMethodId));

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ paymentMethodId: 3 }));
  });
});

describe('서버 목록으로 바꿀 때', () => {
  const manual = txn({ id: 'local-2', source: 'manual', captureKey: null });

  it('올리지 못한 손 기록은 기기에 남는다', async () => {
    const local = [manual, txn({ id: '5', captureKey: null })];
    const pushed = await pushRows(unsaved(local, '2026-12'), jest.fn().mockRejectedValue(new Error('network')), () => null);
    const server = [txn({ id: '9' }), txn({ id: '5' })];

    expect(replaceWithServer(local, local, pushed.kept, server).map((t) => t.id)).toEqual(['local-2', '9', '5']);
  });

  it('올라간 손 기록은 서버 행으로 바뀌어 한 번만 남는다', async () => {
    const local = [manual];
    const pushed = await pushRows(unsaved(local, '2026-12'), jest.fn().mockResolvedValue(row(12)), () => null);
    const server = withPushed([row(9)], pushed.saved).map((r) => txn({ id: String(r.accountId) }));

    expect(replaceWithServer(local, local, pushed.kept, server).map((t) => t.id)).toEqual(['12', '9']);
  });

  it('맞추는 사이 새로 넣거나 고친 행은 지금 모습 그대로 둔다', () => {
    const added = txn({ id: 'local-3', source: 'manual', captureKey: null });
    const edited = { ...manual, memo: '고침' };

    expect(replaceWithServer([added, edited], [manual], [manual], [txn({ id: '9' })])).toEqual([
      added,
      edited,
      txn({ id: '9' }),
    ]);
  });

  it('맞추는 사이 지운 행은 되살리지 않는다', () => {
    expect(replaceWithServer([], [manual], [manual], [txn({ id: '9' })]).map((t) => t.id)).toEqual(['9']);
  });
});

describe('withPushed', () => {
  it('목록에 이미 있는 행은 다시 넣지 않고 id 내림차순으로 둔다', () => {
    expect(withPushed([row(9), row(5)], [row(5), row(12)]).map((r) => r.accountId)).toEqual([12, 9, 5]);
  });
});
