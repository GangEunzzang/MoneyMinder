import AsyncStorage from '@react-native-async-storage/async-storage';

import { useCapture } from '@/entities/capture/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { migrateLedger, useLedger } from '@/entities/transaction/store';
import { txnMeta } from '@/entities/transaction/model';
import { mergeServerTransactions, toAppTransaction, toTransactionInput } from '@/entities/transaction/serverAdapter';
import { toAppPaymentMethod } from '@/entities/payment-method/serverAdapter';
import { api, ApiError, type ServerTransaction } from '@/shared/lib/api';

import { acceptPending, confirmReview, dismissPending, ingest, ingestNotification, linkCard, readMessage } from './ingest';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/shared/lib/api', () => {
  const actual = jest.requireActual('@/shared/lib/api');
  const never = () => new Promise(() => undefined);

  return {
    ...actual,
    api: {
      transactions: {
        create: jest.fn(never),
        update: jest.fn(never),
        remove: jest.fn(never),
        markReviewed: jest.fn(never),
      },
      paymentMethods: { create: jest.fn(never), patch: jest.fn(never), remove: jest.fn(never) },
    },
  };
});

const create = api.transactions.create as jest.Mock;
const markReviewed = api.transactions.markReviewed as jest.Mock;
const patchMethod = api.paymentMethods.patch as jest.Mock;

const SMS = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스 누적1,234,567원';
const at = new Date('2026-12-06T14:31:00');

function paste(body: string) {
  return ingest({ body, receivedAt: at }, 'paste');
}

function serverRow(over: Partial<ServerTransaction> = {}): ServerTransaction {
  return {
    accountId: 101,
    amount: 12_000,
    memo: '',
    merchant: '스타벅스',
    transactionDate: '2026-12-06',
    paymentMethodId: null,
    autoRecorded: false,
    categoryCode: 'cafe',
    categoryName: '카페',
    categoryType: 'EXPENSE',
    source: 'PASTE',
    occurredAt: '2026-12-06T14:30:00',
    needsReview: false,
    ...over,
  } as ServerTransaction;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  useLedger.setState({ transactions: [] });
  useCapture.getState().wipe();
  usePaymentMethods.setState({
    methods: [{ id: 'pm1', name: '생활비', kind: 'card', color: 'violet', billingDay: null, captureAlias: null }],
  });
});

describe('ingestNotification', () => {
  const posted = { packageName: 'com.shcard.smartpay', postedAt: at.getTime() };

  it('읽힌 알림은 내역에 들어간다', () => {
    ingestNotification({ ...posted, title: '신한카드 승인', text: '스타벅스에서 12,000원 결제되었습니다', redacted: false });

    expect(useLedger.getState().transactions.filter((t) => t.merchant === '스타벅스')).toHaveLength(1);
    expect(useCapture.getState().hiddenCount).toBe(0);
  });

  it('가려진 알림은 내역에 넣지 않고 수만 센다', () => {
    const before = useLedger.getState().transactions.length;
    const hidden = { ...posted, title: 'stub', text: 'Sensitive notification content hidden', redacted: true };

    expect(ingestNotification(hidden)).toBeNull();
    expect(ingestNotification({ ...hidden, postedAt: posted.postedAt + 1 })).toBeNull();

    expect(useLedger.getState().transactions).toHaveLength(before);
    expect(useCapture.getState().hiddenCount).toBe(2);
  });
});

describe('ingest', () => {
  it('확실한 결제는 내역에 바로 들어가고 자동으로 표시된다', () => {
    const reading = paste(SMS);
    const [saved] = useLedger.getState().transactions;

    expect(reading.ok && reading.plan.action).toBe('insert');
    expect(saved).toMatchObject({ amount: 12_000, merchant: '스타벅스', source: 'paste', needsReview: false });
    expect(txnMeta(saved, '카페·간식', undefined)).toContain('자동');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'PASTE', captureKey: saved.captureKey, occurredAt: '2026-12-06T14:30:00', needsReview: false }),
    );
  });

  it('같은 문자를 두 번 넣어도 한 건이다', () => {
    paste(SMS);
    const again = paste(SMS);

    expect(again.ok && again.plan).toEqual({ action: 'skip', reason: 'seen' });
    expect(useLedger.getState().transactions).toHaveLength(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('지운 자동기록은 같은 문자가 다시 와도 되살아나지 않는다', () => {
    paste(SMS);
    useLedger.getState().remove(useLedger.getState().transactions[0].id);
    paste(SMS);

    expect(useLedger.getState().transactions).toHaveLength(0);
  });

  it('결제가 아닌 글은 아무것도 남기지 않는다', () => {
    const reading = paste('(광고)[현대카드] 12월 이벤트! 5,000원 캐시백');

    expect(reading).toEqual({ ok: false, reason: 'rejected' });
    expect(useLedger.getState().transactions).toHaveLength(0);
    expect(useCapture.getState().seenKeys).toHaveLength(0);
  });

  it('애매한 것은 넣고 이유를 남긴다', () => {
    paste(SMS.replace('스타벅스', '한빛상사'));
    const [saved] = useLedger.getState().transactions;

    expect(saved.needsReview).toBe(true);
    expect(useCapture.getState().reviewReasons[saved.captureKey as string]).toBe('no-category');
    expect(txnMeta(saved, '기타', undefined)).toContain('확인 필요');
  });

  it('확인하면 표시와 이유가 사라지고 서버에도 알린다', () => {
    paste(SMS.replace('스타벅스', '한빛상사'));
    useLedger.setState((s) => ({ transactions: s.transactions.map((t) => ({ ...t, id: '55' })) }));
    const [saved] = useLedger.getState().transactions;

    confirmReview(saved.id, saved.captureKey);

    expect(useLedger.getState().transactions[0].needsReview).toBe(false);
    expect(useCapture.getState().reviewReasons).toEqual({});
    expect(markReviewed).toHaveBeenCalledWith(55);
  });

  it('손으로 적은 기록과 겹치면 내역에 넣지 않고 둔다', () => {
    useLedger.getState().add({
      type: 'expense', amount: 12_000, categoryId: 'cafe', paymentMethodId: null,
      merchant: '', memo: '', date: '2026-12-06', autoRecorded: false,
    });

    paste(SMS);

    expect(useLedger.getState().transactions).toHaveLength(1);
    expect(useCapture.getState().pending).toMatchObject([{ reason: 'duplicate' }]);
    expect(readMessage({ body: SMS, receivedAt: at }, 'paste')).toMatchObject({ plan: { action: 'skip' } });
  });

  it('겹쳐 보인 것을 따로 기록하면 내역에 들어간다', () => {
    useLedger.getState().add({
      type: 'expense', amount: 12_000, categoryId: 'cafe', paymentMethodId: null,
      merchant: '', memo: '', date: '2026-12-06', autoRecorded: false,
    });
    paste(SMS);

    acceptPending(useCapture.getState().pending[0]);

    expect(useLedger.getState().transactions).toHaveLength(2);
    expect(useCapture.getState().pending).toHaveLength(0);
    expect(paste(SMS)).toMatchObject({ plan: { action: 'skip' } });
  });

  it('같은 결제라고 하면 버리고 다시 묻지 않는다', () => {
    useLedger.getState().add({
      type: 'expense', amount: 12_000, categoryId: 'cafe', paymentMethodId: null,
      merchant: '', memo: '', date: '2026-12-06', autoRecorded: false,
    });
    paste(SMS);

    dismissPending(useCapture.getState().pending[0]);
    paste(SMS);

    expect(useLedger.getState().transactions).toHaveLength(1);
    expect(useCapture.getState().pending).toHaveLength(0);
  });

  it('해외 결제는 원화 금액을 받아야 들어간다', () => {
    paste('신한카드(1234)해외승인\nUSD 42.50\n12/06 03:20\nAMAZON MKTPLACE');
    const [item] = useCapture.getState().pending;

    acceptPending(item);
    expect(useLedger.getState().transactions).toHaveLength(0);

    acceptPending(item, 58_900);
    expect(useLedger.getState().transactions[0]).toMatchObject({ amount: 58_900, memo: 'USD 42.5' });
  });

  it('취소 알림은 넣어 둔 자동기록을 지운다', () => {
    paste(SMS);
    const reading = paste(SMS.replace('승인', '승인취소').replace('14:30', '14:50'));

    expect(reading.ok && reading.plan.action).toBe('cancel');
    expect(useLedger.getState().transactions).toHaveLength(0);
  });

  it('짝 없는 취소는 확인함에 둔다', () => {
    paste(SMS.replace('승인', '승인취소'));

    expect(useCapture.getState().pending).toMatchObject([{ reason: 'cancel-unmatched', kind: 'cancel' }]);
  });

  it('카드를 결제수단에 묶으면 이미 들어온 기록에도 채워지고 다음부터 그 수단으로 들어온다', () => {
    paste(SMS);
    expect(useCapture.getState().unlinked).toEqual({ '신한 1234': [expect.any(String)] });

    linkCard('신한 1234', 'pm1');

    expect(useLedger.getState().transactions[0].paymentMethodId).toBe('pm1');
    expect(useCapture.getState().unlinked).toEqual({});
    expect(usePaymentMethods.getState().methods[0].captureAlias).toBe('신한 1234');

    paste(SMS.replace('14:30', '18:10').replace('스타벅스', '투썸'));
    expect(useLedger.getState().transactions[0]).toMatchObject({ merchant: '투썸', paymentMethodId: 'pm1' });
  });
});

describe('결제수단 표시', () => {
  const serverMethod = { paymentMethodId: 1, name: 'A', kind: 'CARD', color: 'violet', billingDay: null, sortOrder: 0, captureAlias: null };

  it('표시 하나는 수단 하나에만 붙는다', () => {
    usePaymentMethods.setState({
      methods: [
        { id: '1', name: 'A', kind: 'card', color: 'violet', billingDay: null, captureAlias: '신한 1234' },
        { id: '2', name: 'B', kind: 'card', color: 'mint', billingDay: null, captureAlias: null },
      ],
    });
    patchMethod.mockResolvedValue(serverMethod);

    usePaymentMethods.getState().linkAlias('2', '신한1234');

    expect(usePaymentMethods.getState().methods.map((m) => m.captureAlias)).toEqual([null, '신한1234']);
    expect(patchMethod).toHaveBeenCalledWith(1, { captureAlias: '' });
  });

  it('쥐고 있던 쪽을 서버에서 먼저 푼 뒤 붙인다', async () => {
    usePaymentMethods.setState({
      methods: [
        { id: '1', name: 'A', kind: 'card', color: 'violet', billingDay: null, captureAlias: '신한 1234' },
        { id: '2', name: 'B', kind: 'card', color: 'mint', billingDay: null, captureAlias: null },
      ],
    });
    patchMethod.mockResolvedValue(serverMethod);

    usePaymentMethods.getState().linkAlias('2', '신한 1234');
    await flush();

    expect(patchMethod.mock.calls.map(([id, input]) => [id, input.captureAlias])).toEqual([
      [1, ''],
      [2, '신한 1234'],
    ]);
  });

  it('끊으면 서버에 빈 문자열을 보낸다', async () => {
    usePaymentMethods.setState({
      methods: [{ id: '1', name: 'A', kind: 'card', color: 'violet', billingDay: null, captureAlias: '신한 1234' }],
    });
    patchMethod.mockResolvedValue(serverMethod);

    usePaymentMethods.getState().linkAlias('1', null);
    await flush();

    expect(usePaymentMethods.getState().methods[0].captureAlias).toBeNull();
    expect(patchMethod).toHaveBeenCalledWith(1, { captureAlias: '' });
  });

  it('서버 응답의 표시를 읽고, 없으면 null 이다', () => {
    const base = { paymentMethodId: 3, name: 'A', kind: 'CARD', color: 'violet', billingDay: null, sortOrder: 0 } as const;

    expect(toAppPaymentMethod({ ...base, captureAlias: '신한 1234' }).captureAlias).toBe('신한 1234');
    expect(toAppPaymentMethod(base).captureAlias).toBeNull();
  });
});

describe('거래 저장소', () => {
  it('서버가 받으면 id 만 바뀌고 키는 남는다', async () => {
    create.mockResolvedValueOnce(serverRow());
    paste(SMS);
    const key = useLedger.getState().transactions[0].captureKey;

    await flush();

    expect(useLedger.getState().transactions[0]).toMatchObject({ id: '101', captureKey: key, source: 'paste' });
  });

  it('서버에서 지운 기록(410)은 기기에서도 버린다', async () => {
    create.mockRejectedValueOnce(new ApiError(410, 'gone'));
    paste(SMS);

    await flush();

    expect(useLedger.getState().transactions).toHaveLength(0);
  });

  it('서버에 닿지 못하면 기기에 남는다', async () => {
    create.mockRejectedValueOnce(new ApiError(500, 'down'));
    paste(SMS);

    await flush();

    expect(useLedger.getState().transactions).toHaveLength(1);
  });

  it('응답을 기다리는 사이 확인을 끝냈으면 그 결정이 남는다', async () => {
    let respond: (row: ServerTransaction) => void = () => undefined;
    create.mockReturnValueOnce(new Promise<ServerTransaction>((resolve) => (respond = resolve)));
    paste(SMS.replace('스타벅스', '한빛상사'));
    const [saved] = useLedger.getState().transactions;

    confirmReview(saved.id, saved.captureKey);
    respond(serverRow({ needsReview: true }));
    await flush();

    expect(useLedger.getState().transactions[0]).toMatchObject({ id: '101', needsReview: false });
    expect(markReviewed).toHaveBeenCalledWith(101);
  });

  it('옛 저장분에 출처와 확인 여부를 채운다', () => {
    const old = {
      budget: 500_000,
      transactions: [
        { id: 'a', type: 'expense', amount: 1000, categoryId: 'food', paymentMethodId: null, merchant: '', memo: '', date: '2026-12-01', autoRecorded: false },
        { id: 'b', type: 'expense', amount: 17_000, categoryId: 'subscription', paymentMethodId: null, merchant: '넷플릭스', memo: '', date: '2026-12-02', autoRecorded: true },
        { id: 'broken' },
      ],
    };

    expect(migrateLedger(old)).toEqual({
      budget: 500_000,
      transactions: [
        expect.objectContaining({ id: 'a', source: 'manual', captureKey: null, occurredAt: null, needsReview: false }),
        expect.objectContaining({ id: 'b', source: 'recurring', autoRecorded: true }),
      ],
    });
    expect(migrateLedger(undefined)).toEqual({ transactions: [] });
  });
});

describe('서버 어댑터', () => {
  it('새 필드가 없는 옛 서버 응답도 읽는다', () => {
    const { source: _s, occurredAt: _o, needsReview: _n, ...old } = serverRow();

    expect(toAppTransaction(old as ServerTransaction)).toMatchObject({ source: 'manual', occurredAt: null, needsReview: false });
    expect(toAppTransaction({ ...old, autoRecorded: true } as ServerTransaction).source).toBe('recurring');
  });

  it('서버의 출처·시각·확인 여부를 읽는다', () => {
    expect(toAppTransaction(serverRow({ source: 'NOTIFICATION', needsReview: true }))).toMatchObject({
      source: 'notification',
      occurredAt: '2026-12-06T14:30:00',
      needsReview: true,
      captureKey: null,
    });
  });

  it('손으로 넣은 기록에는 자동기록 칸을 보내지 않는다', () => {
    const manual = toAppTransaction(serverRow({ source: 'MANUAL', occurredAt: null }));

    expect(Object.keys(toTransactionInput(manual, null)).sort()).toEqual(
      ['amount', 'categoryCode', 'memo', 'merchant', 'paymentMethodId', 'transactionDate'],
    );
  });

  it('서버 목록으로 바꿔도 이 기기가 알던 키는 남는다', () => {
    const local = [{ ...toAppTransaction(serverRow()), captureKey: 'k1' }];
    const merged = mergeServerTransactions(local, [serverRow(), serverRow({ accountId: 102 })], new Map([['102', 'k2']]));

    expect(merged.map((t) => [t.id, t.captureKey])).toEqual([['101', 'k1'], ['102', 'k2']]);
  });
});
