import AsyncStorage from '@react-native-async-storage/async-storage';

import { useCapture } from '@/entities/capture/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';
import { api } from '@/shared/lib/api';

import { drainSummary, ingestShortcuts } from './shortcut-inbox';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/shared/lib/api', () => {
  const actual = jest.requireActual('@/shared/lib/api');
  const never = () => new Promise(() => undefined);

  return {
    ...actual,
    api: {
      transactions: { create: jest.fn(never), update: jest.fn(never), remove: jest.fn(never), markReviewed: jest.fn(never) },
      paymentMethods: { create: jest.fn(never), update: jest.fn(never), remove: jest.fn(never) },
    },
  };
});

const create = api.transactions.create as jest.Mock;

const SMS = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스 누적1,234,567원';
const SMS2 = '신한카드(1234)승인 홍*동 4,500원(일시불)12/06 15:10 메가커피 누적1,239,067원';
const at = new Date('2026-12-06T14:31:00').getTime();

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  useLedger.setState({ transactions: [] });
  useCapture.getState().wipe();
  usePaymentMethods.setState({
    methods: [{ id: 'pm1', name: '생활비', kind: 'card', color: 'violet', billingDay: null, captureAlias: null }],
  });
});

describe('ingestShortcuts', () => {
  it('단축어가 넘긴 결제 문자는 확인 없이 내역에 들어가고 연결로 센다', () => {
    ingestShortcuts([{ text: SMS, at }]);

    const [saved] = useLedger.getState().transactions;
    expect(saved).toMatchObject({ amount: 12_000, merchant: '스타벅스', source: 'shortcut' });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ source: 'SHORTCUT' }));
    expect(useCapture.getState()).toMatchObject({ autoLastAt: at, autoCount: 1 });
  });

  it('같은 문자가 두 번 와도 한 건이다', () => {
    ingestShortcuts([{ text: SMS, at }]);
    ingestShortcuts([{ text: SMS, at: at + 5_000 }]);

    expect(useLedger.getState().transactions).toHaveLength(1);
    expect(useCapture.getState().autoCount).toBe(2);
  });

  it('쌓여 있던 여러 건을 차례로 넣는다', () => {
    ingestShortcuts([
      { text: SMS, at },
      { text: SMS2, at: at + 60_000 },
    ]);

    expect(useLedger.getState().transactions.map((t) => t.merchant).sort()).toEqual(['메가커피', '스타벅스']);
    expect(useCapture.getState().autoLastAt).toBe(at + 60_000);
  });

  it('결제가 아닌 글은 넣지 않는다', () => {
    const readings = ingestShortcuts([{ text: '[인증번호 123456] 머니마인더 로그인', at }]);

    expect(readings.every((r) => !r.ok)).toBe(true);
    expect(useLedger.getState().transactions).toHaveLength(0);
  });

  it('승인취소 문자는 짝이 되는 기록을 뺀다', () => {
    ingestShortcuts([{ text: SMS, at }]);
    ingestShortcuts([{ text: '신한카드(1234)승인취소 홍*동 12,000원(일시불)12/06 14:40 스타벅스', at: at + 600_000 }]);

    expect(useLedger.getState().transactions).toHaveLength(0);
  });

  it('본문에 카드사가 없는 앱 알림은 동작에서 고른 카드 앱으로 읽는다', () => {
    const push = '한빛커피에서 4,800원 결제했어요';

    expect(ingestShortcuts([{ text: push, at }])[0]).toMatchObject({ ok: false, reason: 'no-issuer' });
    ingestShortcuts([{ text: push, at, app: 'toss' }]);

    expect(useLedger.getState().transactions[0]).toMatchObject({ amount: 4_800, merchant: '한빛커피' });
  });

  it('카드 앱 알림의 제목 + 본문을 한 글로 받아 읽는다', () => {
    ingestShortcuts([{ text: '17,000원 결제\nKB국민카드 ⎸ 한빛스트리밍서비스(일시불)', at }]);

    expect(useLedger.getState().transactions[0]).toMatchObject({ amount: 17_000, merchant: '한빛스트리밍서비스' });
  });

  it('받은 글마다 결과를 최근 순으로 남긴다', () => {
    ingestShortcuts([{ text: SMS, at }]);
    ingestShortcuts([{ text: SMS, at: at + 1_000 }]);
    ingestShortcuts([{ text: '한빛커피에서 4,800원 결제했어요', at: at + 2_000 }]);

    expect(useCapture.getState().shortcutLog.map((e) => [e.outcome, e.reason])).toEqual([
      ['unread', 'no-issuer'],
      ['duplicate', undefined],
      ['recorded', undefined],
    ]);
    expect(useCapture.getState().shortcutLog[2].text).toBe(SMS);
  });
});

describe('drainSummary', () => {
  it('넣은 건수를 먼저 말한다', () => {
    expect(drainSummary(ingestShortcuts([{ text: SMS, at }, { text: SMS2, at: at + 60_000 }]))).toBe(
      '결제 2건을 기록했어요',
    );
  });

  it('취소만 있으면 반영한 것을 말한다', () => {
    ingestShortcuts([{ text: SMS, at }]);
    const cancel = '신한카드(1234)승인취소 홍*동 12,000원(일시불)12/06 14:40 스타벅스';

    expect(drainSummary(ingestShortcuts([{ text: cancel, at: at + 600_000 }]))).toBe('결제 취소 1건을 반영했어요');
  });

  it('이미 넣은 것 · 못 읽은 것만 있으면 알리지 않는다', () => {
    ingestShortcuts([{ text: SMS, at }]);

    expect(
      drainSummary(ingestShortcuts([{ text: SMS, at: at + 5_000 }, { text: '[인증번호 123456] 로그인', at }])),
    ).toBeNull();
  });
});
