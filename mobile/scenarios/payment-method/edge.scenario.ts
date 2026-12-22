import { aliasHolder, describe as caption, stackSegments } from '@/entities/payment-method/model';
import { percent } from '@/shared/lib/format';

import { Person, Phone } from '../phone';
import { savedOn } from '../server';
import {
  addMethod,
  expectSame,
  guestPhone,
  long,
  methodOf,
  methods,
  signedInPhone,
  spending,
  withoutSeedRecurring,
} from './helpers';

describe('결제수단 · 경계', () => {
  it('결제일은 1일과 31일도 고른 그대로 보인다', async () => {
    const phone = await guestPhone();
    await addMethod(phone, { name: '첫날', billingDay: 1 });
    await addMethod(phone, { name: '끝날', billingDay: 31 });
    await phone.open();

    expect(['첫날', '끝날'].map((name) => caption(methodOf(phone, name)))).toEqual(['신용 · 매월 1일 결제', '신용 · 매월 31일 결제']);
  });

  it('결제수단 이름을 31자로 지어도 앱을 다시 켰을 때 사라지지 않는다', async () => {
    const phone = await signedInPhone(new Person());
    const name = '가'.repeat(31);
    await addMethod(phone, { name });
    await phone.open();

    expect(phone.methods.map((m) => m.name)).toContain(name);
  });

  it('255자 · 이모지 · 따옴표가 든 이름도 한 글자도 바뀌지 않는다', async () => {
    const phone = await guestPhone();
    const names = [long(255), '👨‍👩‍👧‍👦 생활비 💳', `"엄마" 'card' <b>&amp;</b> %_\\`];
    for (const name of names) await addMethod(phone, { name });
    await phone.open();

    expect(phone.methods.slice(-3).map((m) => m.name)).toEqual(names);
  });

  it('이름과 종류가 같은 카드 두 장을 서버에 닿기 전에 만들어도 두 장 다 올라가고 기록은 제 카드를 지킨다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    for (const [id, billingDay] of [['pm-a', 5], ['pm-b', 20]] as const) {
      methods(phone).add({ id, name: '같은카드', kind: 'card', color: 'mint', billingDay });
    }
    await phone.record({ amount: 1000, merchant: '첫째', paymentMethodId: 'pm-a' });
    await phone.record({ amount: 2000, merchant: '둘째', paymentMethodId: 'pm-b' });
    phone.network = 'on';
    await phone.open();
    const days = Object.fromEntries(
      phone.records
        .filter((t) => t.source !== 'recurring')
        .map((t) => [t.merchant, phone.methods.find((m) => m.id === t.paymentMethodId)?.billingDay]),
    );

    expect(phone.methods.filter((m) => m.name === '같은카드')).toHaveLength(2);
    expect(days).toEqual({ 첫째: 5, 둘째: 20 });
  });

  it('띄어쓰기와 대소문자만 다른 결제 알림 이름은 같은 카드로 보고 한 수단에만 붙는다', async () => {
    const phone = await guestPhone();
    methods(phone).linkAlias(methodOf(phone, '신한체크').id, 'KB 1234');
    await phone.quiet();
    expect(aliasHolder(phone.methods, 'kb1234', methodOf(phone, '국민카드').id)?.name).toBe('신한체크');
    methods(phone).linkAlias(methodOf(phone, '국민카드').id, 'kb1234');
    await phone.quiet();
    await phone.open();

    expect(phone.methods.filter((m) => m.captureAlias).map((m) => [m.name, m.captureAlias])).toEqual([['국민카드', 'kb1234']]);
  });

  it('결제 알림 이름은 50자까지 껐다 켜도 그대로다', async () => {
    const phone = await guestPhone();
    methods(phone).linkAlias(methodOf(phone, '신한체크').id, long(50));
    await phone.quiet();
    await phone.open();

    expect(methodOf(phone, '신한체크').captureAlias).toBe(long(50));
  });

  it.failing('결제 알림 이름을 51자 넘게 넣으면 받아 놓고 다시 켤 때 말없이 버리지 않는다 (#325)', async () => {
    const phone = await guestPhone();
    methods(phone).linkAlias(methodOf(phone, '신한체크').id, long(51));
    await phone.quiet();
    const accepted = methodOf(phone, '신한체크').captureAlias;
    await phone.open();

    expect(methodOf(phone, '신한체크').captureAlias).toBe(accepted);
  });

  it('쓴 돈이 없으면 합계 · 비율이 0 이고 막대는 비어 있다', async () => {
    const phone = await guestPhone();
    await withoutSeedRecurring(phone);
    const { cards, others, total, spendById } = spending(phone);

    expect([cards, others, total, percent(cards, total)]).toEqual([0, 0, 0, 0]);
    expect(stackSegments(phone.methods, spendById)).toEqual([]);
  });

  it('한 수단에 아주 큰 금액과 1원이 함께 있어도 합계가 1원까지 맞는다', async () => {
    const phone = await guestPhone();
    await withoutSeedRecurring(phone);
    const paymentMethodId = methodOf(phone, '국민카드').id;
    await phone.record({ amount: 999_999_999_999, merchant: '집', paymentMethodId });
    await phone.record({ amount: 1, merchant: '봉투', paymentMethodId });
    await phone.open();

    expect(spending(phone).cards).toBe(1_000_000_000_000);
  });

  it('결제수단을 모두 지운 폰은 껐다 켜도 빈 채고, 수단 없이 기록하고 새로 하나만 더할 수 있다', async () => {
    const phone = await guestPhone();
    for (const { id } of phone.methods) methods(phone).remove(id);
    await phone.quiet();
    await phone.open();
    expect(phone.methods).toEqual([]);
    await phone.record({ amount: 1000, merchant: '점심' });
    await addMethod(phone, { name: '하나뿐인 카드' });
    await phone.open();

    expect(phone.methods.map((m) => m.name)).toEqual(['하나뿐인 카드']);
    expect((await savedOn(phone.guest()!)).methods.map((m) => m.name)).toEqual(['하나뿐인 카드']);
    await expectSame(phone, { records: ['점심|1000|-'] });
  });
});
