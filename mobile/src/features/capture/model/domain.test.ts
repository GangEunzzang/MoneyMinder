import type { Transaction } from '@/entities/transaction/model';

import { findCancelTarget, findOverlap } from './dedupe';
import { guessCategory, matchMethod, normalizeMerchant, suffixMatches } from './guess';
import { parsePayment, type ParsedPayment } from './parse';
import { type CaptureContext, pendingToTransaction, planCapture } from './plan';

let seq = 0;

function txn(over: Partial<Transaction> = {}): Transaction {
  seq += 1;

  return {
    id: `t${seq}`,
    type: 'expense',
    amount: 12_000,
    categoryId: 'cafe',
    paymentMethodId: null,
    merchant: '스타벅스',
    memo: '',
    date: '2026-12-06',
    autoRecorded: false,
    source: 'manual',
    captureKey: null,
    occurredAt: null,
    needsReview: false,
    pendingShareGroupId: null,
    ...over,
  };
}

function read(body: string, extra: object = {}): ParsedPayment {
  const result = parsePayment({ body, receivedAt: new Date('2026-12-06T14:31:00'), ...extra });
  if (!result.ok) throw new Error(result.reason);

  return result.payment;
}

const CATEGORIES = [
  { id: 'food' },
  { id: 'cafe' },
  { id: 'transport' },
  { id: 'shopping' },
  { id: 'etc' },
  { id: 'salary', income: true },
];

const SMS = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스 누적1,234,567원';

function ctx(over: Partial<CaptureContext> = {}): CaptureContext {
  return { transactions: [], methods: [], categories: CATEGORIES, seenKeys: [], pending: [], ...over };
}

describe('guessCategory', () => {
  it('같은 곳에 전에 붙인 카테고리를 쓴다', () => {
    const history = [txn({ merchant: '한빛상회', categoryId: 'shopping' })];

    expect(guessCategory('한빛상회', history, CATEGORIES)).toBe('shopping');
  });

  it('여러 번 쓴 쪽을 고르고, 같으면 최근 것을 고른다', () => {
    const history = [
      txn({ merchant: '한빛상회', categoryId: 'shopping', date: '2026-11-01' }),
      txn({ merchant: '한빛상회', categoryId: 'food', date: '2026-11-02' }),
      txn({ merchant: '한빛상회', categoryId: 'food', date: '2026-11-03' }),
    ];

    expect(guessCategory('한빛상회', history, CATEGORIES)).toBe('food');
    expect(guessCategory('한빛상회', history.slice(0, 2), CATEGORIES)).toBe('food');
  });

  it('내 기록이 낱말 표보다 먼저다', () => {
    const history = [txn({ merchant: '스타벅스', categoryId: 'food' })];

    expect(guessCategory('스타벅스', history, CATEGORIES)).toBe('food');
  });

  it('기타로 남은 기록은 낱말로 정할 수 없을 때만 따른다', () => {
    const history = ['스타벅스', '한빛상회'].map((merchant) => txn({ merchant, categoryId: 'etc' }));

    expect(guessCategory('스타벅스', history, CATEGORIES)).toBe('cafe');
    expect(guessCategory('한빛상회', history, CATEGORIES)).toBe('etc');
  });

  it('지점 이름이 붙어도 같은 곳으로 본다', () => {
    const history = [txn({ merchant: '한빛상회', categoryId: 'shopping' })];

    expect(guessCategory('한빛상회 역삼점', history, CATEGORIES)).toBe('shopping');
  });

  it('기록이 없으면 이름의 낱말로 본다', () => {
    expect(guessCategory('스타벅스 역삼점', [], CATEGORIES)).toBe('cafe');
    expect(guessCategory('카카오T택시', [], CATEGORIES)).toBe('transport');
    expect(guessCategory('GS25역삼점', [], CATEGORIES)).toBe('food');
  });

  it('지운 카테고리로는 짐작하지 않는다', () => {
    const withoutCafe = CATEGORIES.filter((c) => c.id !== 'cafe');
    const history = [txn({ merchant: '스타벅스', categoryId: 'cafe' })];

    expect(guessCategory('스타벅스', history, withoutCafe)).toBeNull();
  });

  it('수입 기록·수입 카테고리는 보지 않는다', () => {
    const history = [txn({ type: 'income', merchant: '한빛상회', categoryId: 'salary' })];

    expect(guessCategory('한빛상회', history, CATEGORIES)).toBeNull();
  });

  it('서버에서 내려받아 id 가 다른 카테고리는 이름으로 찾는다', () => {
    const fromServer = [{ id: 's12', label: '카페·간식' }, { id: 's13', label: '교통비' }];

    expect(guessCategory('스타벅스', [], fromServer)).toBe('s12');
    expect(guessCategory('카카오T택시', [], fromServer)).toBe('s13');
    expect(guessCategory('CGV강남', [], fromServer)).toBeNull();
  });

  it('낱말이 여럿 걸리면 가장 긴 낱말이 이긴다', () => {
    const all = [...CATEGORIES, { id: 'living' }, { id: 'culture' }];

    expect(guessCategory('이마트24 역삼점', [], all)).toBe('food');
    expect(guessCategory('이마트 성수점', [], all)).toBe('living');
    expect(guessCategory('쿠팡이츠', [], all)).toBe('food');
    expect(guessCategory('쿠팡', [], all)).toBe('shopping');
    expect(guessCategory('만화카페 놀숲', [], all)).toBe('culture');
  });

  it('가장 긴 낱말의 카테고리가 없으면 그 안의 짧은 낱말로 넘겨짚지 않는다', () => {
    const withoutCafe = CATEGORIES.filter((c) => c.id !== 'cafe');

    expect(guessCategory('스타벅스 강남점', [], withoutCafe)).toBeNull();
  });

  it('받아 둔 낱말표가 있으면 그것을 쓴다', () => {
    const table = [{ categoryId: 'shopping', labels: ['쇼핑'], words: ['한빛상회'] }];

    expect(guessCategory('한빛상회', [], CATEGORIES, table)).toBe('shopping');
    expect(guessCategory('스타벅스', [], CATEGORIES, table)).toBeNull();
  });

  it('모르면 null 이다', () => {
    expect(guessCategory('ㅁㄴㅇㄹ상사', [], CATEGORIES)).toBeNull();
    expect(guessCategory('', [], CATEGORIES)).toBeNull();
  });

  it('(주) 와 공백은 같은 이름으로 본다', () => {
    expect(normalizeMerchant('(주) 한빛 상사')).toBe(normalizeMerchant('한빛상사'));
  });
});

describe('matchMethod', () => {
  const payment = read(SMS);

  it('카드사와 끝자리가 맞는 표시를 고른다', () => {
    const methods = [
      { id: 'a', name: '생활비 카드', kind: 'card', captureAlias: '신한 1234' },
      { id: 'b', name: '회사 카드', kind: 'card', captureAlias: '신한 5678' },
    ];

    expect(matchMethod(payment, methods)).toEqual({ methodId: 'a', by: 'alias' });
  });

  it('표시는 띄어쓰기·"카드" 유무를 가리지 않는다', () => {
    const methods = [{ id: 'a', name: '생활비', kind: 'card', captureAlias: '신한카드(1234)' }];

    expect(matchMethod(payment, methods).methodId).toBe('a');
  });

  it('가려진 끝자리는 가려지지 않은 자리만 맞으면 된다', () => {
    const masked = read('신한카드승인 홍*동(1*3*) 12/06 21:31 (일시불)39,500원 한빛상사');
    const methods = [{ id: 'a', name: '생활비', kind: 'card', captureAlias: '신한 1234' }];

    expect(matchMethod(masked, methods).methodId).toBe('a');
    expect(suffixMatches('1*3*', '1234')).toBe(true);
    expect(suffixMatches('1*3*', '1244')).toBe(false);
    expect(suffixMatches('12', '1234')).toBe(false);
  });

  it('둘 이상 맞으면 고르지 않는다', () => {
    const masked = read('신한카드승인 홍*동(1*3*) 12/06 21:31 (일시불)39,500원 한빛상사');
    const methods = [
      { id: 'a', name: 'A', kind: 'card', captureAlias: '신한 1234' },
      { id: 'b', name: 'B', kind: 'card', captureAlias: '신한 1935' },
    ];

    expect(matchMethod(masked, methods)).toEqual({ methodId: null, by: 'none' });
  });

  it('끝자리 없는 표시는 그 카드사 전부를 받는다', () => {
    const methods = [{ id: 'a', name: '내 카드', kind: 'card', captureAlias: '신한' }];

    expect(matchMethod(payment, methods)).toEqual({ methodId: 'a', by: 'issuer' });
  });

  it('다른 카드사 표시는 맞지 않는다', () => {
    const methods = [{ id: 'a', name: '내 카드', kind: 'card', captureAlias: '삼성 1234' }];

    expect(matchMethod(payment, methods).methodId).toBeNull();
  });

  it('표시가 없으면 이름에 카드사가 든 수단 하나를 고른다', () => {
    const methods = [
      { id: 'a', name: '신한카드', kind: 'card', captureAlias: null },
      { id: 'b', name: '현금', kind: 'cash', captureAlias: null },
    ];

    expect(matchMethod(payment, methods)).toEqual({ methodId: 'a', by: 'name' });
  });

  it('같은 카드사의 다른 끝자리 표시가 있으면 이름으로 넘겨짚지 않는다', () => {
    const methods = [
      { id: 'a', name: '신한카드', kind: 'card', captureAlias: '신한 9999' },
      { id: 'b', name: '신한 체크', kind: 'card', captureAlias: null },
    ];

    expect(matchMethod(payment, methods).methodId).toBeNull();
  });

  it('이름이 둘 맞으면 고르지 않는다', () => {
    const methods = [
      { id: 'a', name: '신한카드', kind: 'card', captureAlias: null },
      { id: 'b', name: '신한 생활비', kind: 'card', captureAlias: null },
    ];

    expect(matchMethod(payment, methods).methodId).toBeNull();
  });

  it('일시불 문구면 같은 카드사 중 체크가 아닌 수단을 고른다', () => {
    const methods = [
      { id: 'a', name: '신한카드', kind: 'card', captureAlias: null },
      { id: 'b', name: '신한 체크', kind: 'card', captureAlias: null },
    ];

    expect(matchMethod(payment, methods)).toEqual({ methodId: 'a', by: 'name' });
  });

  it('일시불 · 할부 문구는 신용카드다. 이름에 체크가 든 수단에 붙이지 않는다', () => {
    const credit = read('[Web발신] 신한카드(1234)승인 이*은 12,500원 일시불 12/17 12:31 스타벅스');
    const methods = [{ id: 'shinhan', name: '신한체크', kind: 'card', captureAlias: null }];

    expect(credit.cardType).toBe('credit');
    expect(matchMethod(credit, methods)).toEqual({ methodId: null, by: 'none' });
  });

  it('체크 문구는 체크카드 수단에 붙이고 신용 수단은 고르지 않는다', () => {
    const check = read('[Web발신] 신한체크승인 이*은 8,000원 12/17 12:40 GS25역삼점');
    const methods = [
      { id: 'credit', name: '신한 신용', kind: 'card', captureAlias: null },
      { id: 'check', name: '신한체크', kind: 'card', captureAlias: null },
    ];

    expect(check.cardType).toBe('check');
    expect(matchMethod(check, methods)).toEqual({ methodId: 'check', by: 'name' });
  });

  it('KB 표기는 국민과 같은 카드사다', () => {
    const kb = read('KB국민카드1*3*승인 홍*동 4,500원 일시불 12/06 09:12 GS25역삼점');
    const methods = [{ id: 'a', name: '내 카드', kind: 'card', captureAlias: 'KB국민 1234' }];

    expect(matchMethod(kb, methods).methodId).toBe('a');
  });
});

describe('findOverlap', () => {
  const incoming = { amount: 12_000, merchant: '스타벅스', occurredAt: '2026-12-06T14:30:00', captureKey: 'k1' };

  it('같은 키는 같은 결제다', () => {
    const recorded = [txn({ source: 'paste', captureKey: 'k1' })];

    expect(findOverlap(incoming, recorded)).toEqual({ kind: 'same', id: recorded[0].id });
  });

  it('문자와 앱 푸시가 따로 온 같은 결제를 알아본다', () => {
    const recorded = [txn({ source: 'notification', captureKey: 'k0', occurredAt: '2026-12-06T14:31:00' })];

    expect(findOverlap(incoming, recorded)?.kind).toBe('same');
  });

  it('같은 통로로 2분 뒤 또 오거나 카드가 다르면 버리지 않고 묻는다', () => {
    const [first, later, otherCard] = [SMS, SMS.replace('14:30', '14:28'), SMS.replace('신한카드(1234)', '삼성카드(5678)')].map((body) => ({
      ...read(body),
      amount: 12_000,
      source: 'paste' as const,
    }));
    const recorded = [txn({ source: 'paste', captureKey: first.captureKey, occurredAt: first.occurredAt })];

    expect(findOverlap(later, recorded)?.kind).toBe('likely');
    expect(findOverlap(otherCard, recorded)?.kind).toBe('likely');
    expect(findOverlap({ ...later, timeEstimated: true, source: 'notification' }, recorded)?.kind).toBe('same');
  });

  it('한참 뒤 같은 곳 같은 금액은 다른 결제다', () => {
    const recorded = [txn({ source: 'notification', captureKey: 'k0', occurredAt: '2026-12-06T09:00:00' })];

    expect(findOverlap(incoming, recorded)).toBeNull();
  });

  it('같은 날 같은 금액을 손으로 적어 뒀으면 겹쳐 보인다', () => {
    const recorded = [txn({ merchant: '' })];

    expect(findOverlap(incoming, recorded)).toEqual({ kind: 'likely', id: recorded[0].id });
  });

  it('손으로 적은 것이 여럿이면 이름이 같은 쪽을 가리킨다', () => {
    const recorded = [txn({ merchant: '점심' }), txn({ merchant: '스타벅스 역삼' })];

    expect(findOverlap(incoming, recorded)).toEqual({ kind: 'likely', id: recorded[1].id });
  });

  it('다른 날·다른 금액·수입은 겹치지 않는다', () => {
    expect(findOverlap(incoming, [txn({ date: '2026-12-05' })])).toBeNull();
    expect(findOverlap(incoming, [txn({ amount: 12_100 })])).toBeNull();
    expect(findOverlap(incoming, [txn({ type: 'income' })])).toBeNull();
  });

  it('고정지출 자동기록은 결제일이 며칠 어긋나도 겹쳐 보인다', () => {
    const recorded = [txn({ source: 'recurring', autoRecorded: true, merchant: '넷플릭스', date: '2026-12-04' })];

    expect(findOverlap(incoming, recorded)?.kind).toBe('likely');
    expect(findOverlap(incoming, [txn({ source: 'recurring', date: '2026-11-25' })])).toBeNull();
  });
});

describe('findCancelTarget', () => {
  const cancel = { amount: 12_000, merchant: '스타벅스', occurredAt: '2026-12-06T15:00:00' };

  it('같은 금액·같은 곳의 자동기록 하나를 찾는다', () => {
    const recorded = [txn({ source: 'notification', captureKey: 'k1' })];

    expect(findCancelTarget(cancel, recorded)).toBe(recorded[0].id);
  });

  it('손으로 적은 기록은 건드리지 않는다', () => {
    expect(findCancelTarget(cancel, [txn()])).toBeNull();
  });

  it('둘 이상이면 고르지 않는다', () => {
    const recorded = [txn({ source: 'paste' }), txn({ source: 'paste' })];

    expect(findCancelTarget(cancel, recorded)).toBeNull();
  });

  it('가맹점이 다르면 찾지 않는다', () => {
    expect(findCancelTarget(cancel, [txn({ source: 'paste', merchant: '한빛마트' })])).toBeNull();
  });

  it('취소보다 뒤의 기록·오래된 기록은 아니다', () => {
    expect(findCancelTarget(cancel, [txn({ source: 'paste', date: '2026-12-07' })])).toBeNull();
    expect(findCancelTarget(cancel, [txn({ source: 'paste', date: '2026-08-01' })])).toBeNull();
  });

  it('다른 카드의 취소는 짝이 아니다', () => {
    const recorded = [txn({ source: 'paste', paymentMethodId: 'kb' })];

    expect(findCancelTarget({ ...cancel, paymentMethodId: 'shinhan' }, recorded)).toBeNull();
    expect(findCancelTarget({ ...cancel, paymentMethodId: 'kb' }, recorded)).toBe(recorded[0].id);
    expect(findCancelTarget({ ...cancel, paymentMethodId: null }, recorded)).toBe(recorded[0].id);
  });

  it('취소 알림에 가맹점이 없으면 금액으로만 하나일 때 찾는다', () => {
    const recorded = [txn({ source: 'paste' })];

    expect(findCancelTarget({ ...cancel, merchant: '' }, recorded)).toBe(recorded[0].id);
  });
});

describe('planCapture', () => {
  const asked = (payment: ParsedPayment, source: 'paste' | 'notification' = 'paste') => {
    const blocker = payment.amount == null ? [] : [txn({ amount: payment.amount, merchant: payment.merchant })];
    const plan = planCapture(payment, source, ctx({ transactions: blocker }));
    if (plan.action !== 'pending') throw new Error(plan.action);

    return plan.item;
  };

  it('확실한 결제는 바로 넣는다', () => {
    const plan = planCapture(read(SMS), 'paste', ctx());

    expect(plan).toMatchObject({
      action: 'insert',
      reviewReason: null,
      unlinkedCard: '신한 1234',
      transaction: {
        type: 'expense',
        amount: 12_000,
        categoryId: 'cafe',
        merchant: '스타벅스',
        date: '2026-12-06',
        source: 'paste',
        occurredAt: '2026-12-06T14:30:00',
        needsReview: false,
        autoRecorded: false,
      },
    });
  });

  it('결제수단 표시가 맞으면 그 수단으로 넣는다', () => {
    const methods = [{ id: 'm1', name: '생활비', kind: 'card', captureAlias: '신한 1234' }];
    const plan = planCapture(read(SMS), 'notification', ctx({ methods }));

    expect(plan).toMatchObject({ action: 'insert', unlinkedCard: null, transaction: { paymentMethodId: 'm1' } });
  });

  it('카테고리를 못 정하면 기타로 넣고 확인을 청한다', () => {
    const plan = planCapture(read(SMS.replace('스타벅스', '한빛상사')), 'paste', ctx());

    expect(plan).toMatchObject({
      action: 'insert',
      reviewReason: 'no-category',
      transaction: { categoryId: 'etc', needsReview: true },
    });
  });

  it('기타를 지웠으면 첫 지출 카테고리에 넣는다', () => {
    const categories = CATEGORIES.filter((c) => c.id !== 'etc');
    const plan = planCapture(read(SMS.replace('스타벅스', '한빛상사')), 'paste', ctx({ categories }));

    expect(plan).toMatchObject({ action: 'insert', transaction: { categoryId: 'food' } });
  });

  it('서버에서 내려받은 기타는 이름으로 찾는다', () => {
    const categories = [{ id: 's1', label: '식비' }, { id: 's9', label: '기타' }];
    const plan = planCapture(read(SMS.replace('스타벅스', '한빛상사')), 'paste', ctx({ categories }));

    expect(plan).toMatchObject({ action: 'insert', transaction: { categoryId: 's9' } });
  });

  it('확인 못 한 형식은 넣되 확인을 청한다', () => {
    const push = read('스타벅스에서 12,000원 결제했어요', { sender: 'viva.republica.toss', receivedAtExact: true });
    const plan = planCapture(push, 'notification', ctx());

    expect(plan).toMatchObject({ action: 'insert', reviewReason: 'unconfirmed-format', transaction: { needsReview: true } });
  });

  it('붙여넣은 글에 시각이 없으면 확인을 청한다', () => {
    const noTime = read('[현대카드]-승인\n홍길*님\n12,000원(일시불)\n스타벅스\n누적:354,220원');

    expect(planCapture(noTime, 'paste', ctx())).toMatchObject({ action: 'insert', reviewReason: 'time-guessed' });
    expect(planCapture(noTime, 'notification', ctx())).toMatchObject({ action: 'insert', reviewReason: null });
  });

  it('할부는 메모에 남긴다', () => {
    const plan = planCapture(read(SMS.replace('(일시불)', '(3개월)')), 'paste', ctx());

    expect(plan).toMatchObject({ action: 'insert', transaction: { memo: '3개월 할부', amount: 12_000 } });
  });

  it('이미 처리한 키는 건너뛴다', () => {
    const payment = read(SMS);

    expect(planCapture(payment, 'paste', ctx({ seenKeys: [payment.captureKey] }))).toEqual({ action: 'skip', reason: 'seen' });
    expect(planCapture(payment, 'paste', ctx({ pending: [asked(payment)] }))).toEqual({ action: 'skip', reason: 'seen' });
  });

  it('내역에 같은 키가 있으면 건너뛴다', () => {
    const payment = read(SMS);
    const transactions = [txn({ source: 'paste', captureKey: payment.captureKey })];

    expect(planCapture(payment, 'paste', ctx({ transactions }))).toEqual({ action: 'skip', reason: 'recorded' });
  });

  it('손으로 적은 기록과 겹치면 넣지 않고 묻는다', () => {
    const transactions = [txn()];
    const plan = planCapture(read(SMS), 'notification', ctx({ transactions }));

    expect(plan).toMatchObject({ action: 'pending', item: { reason: 'duplicate', duplicateOfId: transactions[0].id } });
  });

  it('원화 없는 해외 결제는 넣지 않고 묻는다', () => {
    const plan = planCapture(read('신한카드(1234)해외승인\nUSD 42.50\n12/06 03:20\nAMAZON MKTPLACE'), 'paste', ctx());

    expect(plan).toMatchObject({
      action: 'pending',
      item: { reason: 'foreign', amount: null, foreign: { currency: 'USD', amount: 42.5 } },
    });
  });

  it('취소는 짝이 하나면 그 기록을 지운다', () => {
    const transactions = [txn({ source: 'notification', captureKey: 'k1' })];
    const cancel = read(SMS.replace('승인', '승인취소').replace('14:30', '14:50'));

    expect(planCapture(cancel, 'notification', ctx({ transactions }))).toEqual({
      action: 'cancel',
      targetId: transactions[0].id,
    });
  });

  it('짝 없는 취소는 묻는다', () => {
    const cancel = read(SMS.replace('승인', '승인취소'));

    expect(planCapture(cancel, 'notification', ctx())).toMatchObject({
      action: 'pending',
      item: { reason: 'cancel-unmatched', kind: 'cancel' },
    });
  });

  it('수입은 만들지 않는다', () => {
    const plan = planCapture(read(SMS), 'paste', ctx());

    expect(plan.action === 'insert' && plan.transaction.type).toBe('expense');
  });
});

describe('pendingToTransaction', () => {
  it('해외 결제는 사용자가 넣은 원화 금액으로 기록하고 외화를 메모에 남긴다', () => {
    const plan = planCapture(read('신한카드(1234)해외승인\nUSD 42.50\n12/06 03:20\nAMAZON MKTPLACE'), 'paste', ctx());
    if (plan.action !== 'pending') throw new Error('pending 이 아니다');

    expect(pendingToTransaction(plan.item, 58_900)).toMatchObject({
      amount: 58_900,
      memo: 'USD 42.5',
      merchant: 'AMAZON MKTPLACE',
      source: 'paste',
      captureKey: plan.item.captureKey,
      needsReview: false,
    });
  });
});
