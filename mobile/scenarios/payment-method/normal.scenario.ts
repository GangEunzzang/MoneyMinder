import { describe as caption, isCard, type PaymentMethod, stackSegments } from '@/entities/payment-method/model';
import { shiftMonth } from '@/shared/lib/format';

import { savedOn } from '../server';
import {
  addMethod,
  addRecurring,
  addSamples,
  edit,
  guestPhone,
  livedIn,
  methodOf,
  methods,
  recordOf,
  recurring,
  recurringOf,
  signedInPhone,
  spending,
  thisMonth,
  withoutSeedRecurring,
} from './helpers';
import { Person } from '../phone';

const shown = (list: readonly PaymentMethod[]) => list.map(({ name, kind, color, billingDay }) => ({ name, kind, color, billingDay }));

describe('결제수단 · 기본 흐름', () => {
  it('신용카드 · 체크카드 · 계좌 · 현금을 더하면 고른 종류 · 색 · 결제일이 껐다 켜도 더한 순서대로 남는다', async () => {
    const phone = await guestPhone();
    const added = [
      { name: '여행 신용', kind: 'card', color: 'mint', billingDay: 14 },
      { name: '생활 체크', kind: 'card', color: 'violetDeep', billingDay: null },
      { name: '월급 통장', kind: 'account', color: 'violet', billingDay: null },
      { name: '비상금 봉투', kind: 'cash', color: 'mist', billingDay: null },
    ] as const;
    for (const method of added) await addMethod(phone, method);
    await phone.open();

    expect(shown(phone.methods).slice(-4)).toEqual(added);
    expect((await savedOn(phone.guest()!)).methods.slice(-4)).toMatchObject(added.map((m) => ({ ...m, kind: m.kind.toUpperCase() })));
    expect(phone.methods.slice(-4).map(caption)).toEqual(['신용 · 매월 14일 결제', '체크 · 결제 즉시 출금', '입출금 계좌', '']);
  });

  it('이름 · 색 · 결제일을 고치면 껐다 켜도 고친 대로고 결제 알림 이름은 그대로 이어져 있다', async () => {
    const phone = await guestPhone();
    const id = await addMethod(phone, { name: '여행카드', billingDay: 14, captureAlias: '신한 1234' });
    methods(phone).update(id, { name: '출장카드', kind: 'card', color: 'mint', billingDay: 25 });
    await phone.open();

    expect(methodOf(phone, '출장카드')).toMatchObject({ id, name: '출장카드', kind: 'card', color: 'mint', billingDay: 25, captureAlias: '신한 1234' });
    expect(methodOf(phone, '여행카드')).toBeUndefined();
  });

  it('신용카드를 체크카드나 계좌로 바꾸면 결제일이 없어지고 계좌는 현금 · 계좌 묶음으로 옮겨 간다', async () => {
    const phone = await guestPhone();
    const id = await addMethod(phone, { name: '바꿀 카드', billingDay: 14 });
    methods(phone).update(id, { billingDay: null });
    await phone.open();
    expect(caption(methodOf(phone, '바꿀 카드'))).toBe('체크 · 결제 즉시 출금');
    methods(phone).update(id, { kind: 'account', billingDay: null });
    await phone.open();

    expect(methodOf(phone, '바꿀 카드')).toMatchObject({ kind: 'account', billingDay: null });
    expect(isCard(methodOf(phone, '바꿀 카드'))).toBe(false);
    expect(phone.refused).toEqual([]);
  });

  it('결제 알림 이름을 이은 카드를 현금으로 바꾸면 알림 연결도 끊긴다 (#325)', async () => {
    const phone = await guestPhone();
    const id = await addMethod(phone, { name: '바꿀 카드', captureAlias: '신한 1234' });
    methods(phone).update(id, { name: '바꿀 카드', kind: 'cash', color: 'violet', billingDay: null });
    await phone.open();

    expect(methodOf(phone, '바꿀 카드')).toMatchObject({ kind: 'cash', captureAlias: null });
  });

  it('수단별 이번 달 금액의 합이 묶음 합계와 같고, 수입 · 지난달 · 수단 없는 기록은 빠진다', async () => {
    const phone = await guestPhone();
    await withoutSeedRecurring(phone);
    const [check, credit, bank, cash] = ['신한체크', '국민카드', '카카오뱅크', '현금'].map((n) => methodOf(phone, n).id);
    await phone.record({ amount: 10_000, merchant: '가', paymentMethodId: check });
    await phone.record({ amount: 25_000, merchant: '나', paymentMethodId: credit });
    await phone.record({ amount: 5000, merchant: '다', paymentMethodId: credit });
    await phone.record({ amount: 7000, merchant: '라', paymentMethodId: bank });
    await phone.record({ amount: 3000, merchant: '마', paymentMethodId: cash });
    await phone.record({ amount: 900, merchant: '수단 없음' });
    await phone.record({ amount: 50_000, merchant: '환급', type: 'income', categoryId: 'salary', paymentMethodId: check });
    await phone.record({ amount: 80_000, merchant: '지난달', paymentMethodId: credit, date: `${shiftMonth(thisMonth, -1)}-15` });

    for (let time = 0; time < 2; time += 1) {
      const { spendById, ...seen } = spending(phone);
      expect(seen).toEqual({
        by: { 신한체크: 10_000, 국민카드: 30_000, 카카오뱅크: 7000, 현금: 3000 },
        cards: 40_000,
        others: 10_000,
        total: 50_900,
      });
      const bar = stackSegments(phone.methods, spendById);
      expect(bar.map((s) => s.amount)).toEqual([30_000, 10_000, 7000, 3000]);
      expect(bar.reduce((sum, s) => sum + s.ratio, 0)).toBeCloseTo(1);
      await phone.open();
    }
  });

  it('기록의 결제수단을 바꾸면 금액이 옮겨 가고, 없음으로 바꾸면 어느 수단에도 남지 않는다', async () => {
    const phone = await guestPhone();
    await withoutSeedRecurring(phone);
    await phone.record({ amount: 10_000, merchant: '점심', paymentMethodId: methodOf(phone, '국민카드').id });
    await edit(phone, '점심', { paymentMethodId: methodOf(phone, '현금').id });
    await phone.open();
    expect(spending(phone)).toMatchObject({ by: { 국민카드: 0, 현금: 10_000 }, cards: 0, others: 10_000 });
    await edit(phone, '점심', { paymentMethodId: null });
    await phone.open();

    expect(spending(phone)).toMatchObject({ by: { 국민카드: 0, 현금: 0 }, cards: 0, others: 0, total: 10_000 });
  });

  it('결제수단을 지우면 목록에서만 빠지고 기록과 전체 지출은 그대로며, 그 수단의 기록은 없음이 된다', async () => {
    const phone = await guestPhone();
    await withoutSeedRecurring(phone);
    await phone.record({ amount: 10_000, merchant: '점심', paymentMethodId: methodOf(phone, '국민카드').id });
    methods(phone).remove(methodOf(phone, '국민카드').id);
    await phone.open();

    expect(methodOf(phone, '국민카드')).toBeUndefined();
    expect(phone.merchants).toEqual(['점심']);
    expect(phone.methods.some((m) => m.id === recordOf(phone, '점심').paymentMethodId)).toBe(false);
    expect(spending(phone)).toMatchObject({ cards: 0, total: 10_000 });
  });

  it('지운 카드와 같은 이름으로 다시 만들면 새 카드라 예전 기록의 금액이 따라오지 않는다', async () => {
    const phone = await guestPhone();
    await phone.record({ amount: 10_000, merchant: '점심', paymentMethodId: methodOf(phone, '국민카드').id });
    const old = methodOf(phone, '국민카드').id;
    methods(phone).remove(old);
    await phone.quiet();
    expect(await addMethod(phone, { name: '국민카드', billingDay: 25 })).not.toBe(old);
    await phone.open();

    expect(phone.methods.filter((m) => m.name === '국민카드')).toHaveLength(1);
    expect(spending(phone).by['국민카드']).toBe(0);
  });

  it('결제 알림 이름을 이었다가 끊으면 껐다 켜도 끊긴 채다', async () => {
    const phone = await guestPhone();
    const { id } = methodOf(phone, '신한체크');
    methods(phone).linkAlias(id, ' 신한 1234 ');
    await phone.open();
    expect(methodOf(phone, '신한체크').captureAlias).toBe('신한 1234');
    methods(phone).linkAlias(id, null);
    await phone.open();

    expect(methodOf(phone, '신한체크').captureAlias).toBeNull();
  });

  it('결제수단을 추가하면서 적은 결제 알림 이름은 껐다 켜도 이어져 있다 (#316)', async () => {
    const phone = await guestPhone();
    methods(phone).add({ id: 'pm-new', name: '새카드', kind: 'card', color: 'mint', billingDay: null, captureAlias: null });
    phone.app.ingest.linkCard('우리 5678', 'pm-new');
    await phone.quiet();
    await phone.open();

    expect(methodOf(phone, '새카드').captureAlias).toBe('우리 5678');
  });

  it('지운 카드로 나가던 고정지출도 이번 달 자동기록이 빠지지 않는다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '정수기', cycleDay: 1, paymentMethodId: methodOf(phone, '국민카드').id });
    methods(phone).remove(methodOf(phone, '국민카드').id);
    await phone.quiet();
    await phone.open();

    expect(phone.records.filter((t) => t.merchant === '정수기')).toHaveLength(1);
    expect(recurringOf(phone, '정수기').amount).toBe(10_000);
  });

  it('결제수단을 지운 뒤에도 그 수단으로 적은 기록을 고칠 수 있다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await phone.record({ amount: 1000, merchant: '점심', paymentMethodId: methodOf(phone, '국민카드').id });
    methods(phone).remove(methodOf(phone, '국민카드').id);
    await phone.quiet();
    await edit(phone, '점심', { amount: 1500 });
    expect(recordOf(phone, '점심').amount).toBe(1500);
    await phone.open();

    expect(recordOf(phone, '점심').amount).toBe(1500);
    expect((await savedOn(person.account!)).records.map((r) => r.amount)).toEqual([1500]);
  });

  it('결제수단을 지운 뒤 그 결제수단으로 적었던 기록을 고쳐도 고친 금액이 남는다', async () => {
    const phone = await livedIn();
    methods(phone).remove(methodOf(phone, '신한체크').id);
    await phone.quiet();
    await phone.open();
    await edit(phone, '예전카페', { amount: 5500 });
    await phone.open();

    expect((await savedOn(phone.guest()!)).records.find((r) => r.merchant === '예전카페')!.amount).toBe(5500);
    expect(recordOf(phone, '예전카페').amount).toBe(5500);
  });

  it('결제수단을 지운 뒤 그 결제수단으로 나가던 고정지출을 고쳐도 고친 금액이 남는다', async () => {
    const phone = await livedIn();
    await addSamples(phone);
    methods(phone).remove(methodOf(phone, '신한체크').id);
    await phone.quiet();
    recurring(phone).update(recurringOf(phone, '넷플릭스').id, { amount: 13_500 });
    await phone.quiet();
    await phone.open();

    expect((await savedOn(phone.guest()!)).recurrings.find((r) => r.name === '넷플릭스')!.amount).toBe(13_500);
  });
});
