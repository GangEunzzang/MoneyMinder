import type { PaymentMethod } from '@/entities/payment-method/model';

import { Person, Phone } from '../phone';
import { savedOn } from '../server';
import {
  addMethod,
  diskOf,
  edit,
  expectSame,
  guestPhone,
  livedIn,
  methodOf,
  METHODS,
  methods,
  mixedUp,
  recordOf,
  signedInAs,
  signedInPhone,
  writeOnServer,
} from './helpers';

const SEEDS = ['국민카드', '신한체크', '카카오뱅크', '현금'].sort();
const names = (phone: Phone) => phone.methods.map((m) => m.name).sort();

describe('결제수단 · 계정', () => {
  it('게스트가 만든 카드와 결제 알림 이름은 새 소셜 계정으로 가입해도 기록에 붙은 채 이어진다', async () => {
    const phone = await guestPhone();
    const paymentMethodId = await addMethod(phone, { name: '여행카드', billingDay: 14, captureAlias: '신한 1234' });
    await phone.record({ amount: 1000, merchant: '점심', paymentMethodId });
    const person = new Person();
    await phone.login(person);
    const other = await signedInPhone(person);

    for (const each of [phone, other]) {
      expect(names(each)).toEqual([...SEEDS, '여행카드'].sort());
      expect(methodOf(each, '여행카드')).toMatchObject({ billingDay: 14, captureAlias: '신한 1234' });
      expect(recordOf(each, '점심').paymentMethodId).toBe(methodOf(each, '여행카드').id);
    }
  });

  it('이미 가입한 계정으로 로그인하면 그 계정의 카드만 보이고 폰의 카드는 계정에 섞이지 않는다', async () => {
    const person = new Person();
    await addMethod(await signedInPhone(person), { name: '계정카드' });
    const phone = await guestPhone();
    await addMethod(phone, { name: '폰카드' });
    await phone.record({ amount: 1000, merchant: '폰 기록' });
    await phone.login(person);

    expect(names(phone)).toEqual([...SEEDS, '계정카드'].sort());
    expect((await savedOn(person.account!)).methods.map((m) => m.name).sort()).toEqual([...SEEDS, '계정카드'].sort());
  });

  it('로그아웃하면 카드와 결제 알림 이름이 비워지고, 같은 사람이 돌아오면 이어진 채 돌아온다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    const paymentMethodId = await addMethod(phone, { name: '여행카드', captureAlias: '신한 1234' });
    await phone.record({ amount: 1000, merchant: '점심', paymentMethodId });
    expect(await phone.logout()).toBe(0);
    expect(names(phone)).toEqual(SEEDS);
    expect(phone.methods.some((m) => m.captureAlias)).toBe(false);
    await phone.login(person);

    expect(methodOf(phone, '여행카드').captureAlias).toBe('신한 1234');
    expect(recordOf(phone, '점심').paymentMethodId).toBe(methodOf(phone, '여행카드').id);
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 앞사람 카드가 보이지 않고, 같은 결제 알림 이름을 따로 쓸 수 있다', async () => {
    const [before, after] = [new Person(), new Person()];
    const phone = await signedInPhone(before);
    await addMethod(phone, { name: '앞사람카드', captureAlias: '신한 1234' });
    await phone.logout();
    await phone.login(after);
    expect(names(phone)).toEqual(SEEDS);
    methods(phone).linkAlias(methodOf(phone, '신한체크').id, '신한 1234');
    await phone.quiet();
    await phone.open();

    expect(methodOf(phone, '신한체크').captureAlias).toBe('신한 1234');
    expect((await savedOn(before.account!)).methods.map((m) => m.name)).toContain('앞사람카드');
    expect((await savedOn(after.account!)).methods.map((m) => m.name).sort()).toEqual(SEEDS);
  });

  it('탈퇴하고 다시 시작하면 만든 카드는 없고 새 번호의 기본 수단으로 바로 기록할 수 있다', async () => {
    const phone = await guestPhone();
    await addMethod(phone, { name: '여행카드', captureAlias: '신한 1234' });
    const old = phone.methods.map((m) => m.id);
    await phone.withdraw();
    await phone.open();
    expect(names(phone)).toEqual(SEEDS);
    expect(phone.methods.some((m) => old.includes(m.id))).toBe(false);
    await phone.record({ amount: 1000, merchant: '점심', paymentMethodId: methodOf(phone, '현금').id });

    await expectSame(phone, { records: ['점심|1000|현금'] });
  });

  it('결제 알림 이름 칸이 없던 옛 버전의 저장분도 그대로 올라가고 기록의 카드를 지킨다', async () => {
    const old = new Phone();
    old.network = 'off';
    await old.open();
    methods(old).add({ id: 'old-card', name: '옛카드', kind: 'card', color: 'mint', billingDay: 14 });
    await old.record({ amount: 1000, merchant: '점심', paymentMethodId: 'old-card' });
    const { state } = JSON.parse(old.disk.get(METHODS)!) as { state: { methods: PaymentMethod[] } };
    const phone = diskOf(old);
    phone.disk.set(
      METHODS,
      JSON.stringify({ state: { methods: state.methods.map(({ captureAlias: _, ...m }) => m) }, version: 0 }),
    );
    await phone.open();

    expect(methodOf(phone, '옛카드')).toMatchObject({ billingDay: 14, captureAlias: null });
    await expectSame(phone, { records: ['점심|1000|옛카드'] });
  });

  it('서버가 끊긴 사이 만든 결제수단은 로그아웃했다가 다시 로그인해도 남아 있다 (#312)', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    phone.network = 'off';
    methods(phone).add({ id: 'new-card', name: '새카드', kind: 'card', color: 'mint', billingDay: 14 });
    await phone.quiet();
    phone.network = 'on';
    if ((await phone.logout()) === 0) await phone.login(person);

    expect(names(phone)).toContain('새카드');
  });

  it('다른 계정의 번호가 남은 폰에서 결제수단을 골라 적은 기록은 결제수단까지 저장된다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    await phone.record({ amount: 5000, merchant: '새카페', paymentMethodId: methodOf(phone, '신한체크').id });
    const saved = await savedOn(me.account!);

    expect(saved.records.map((r) => r.merchant).sort()).toEqual(['내기록', '새카페']);
    expect(saved.methods.map((m) => m.paymentMethodId)).toContain(saved.records.find((r) => r.merchant === '새카페')!.paymentMethodId);
  });

  it('다른 계정의 번호를 물고 있던 못 올린 기록은 그 결제수단을 새로 올려 이어서 저장된다 (#302)', async () => {
    const old = await livedIn();
    old.network = 'off';
    await old.record({ amount: 8000, merchant: '못올린것', paymentMethodId: methodOf(old, '신한체크').id });
    const phone = diskOf(old);
    phone.disk.delete('moneyminder.unsent.v1');
    const me = await Person.joined();
    await writeOnServer(me, '내기록');
    await signedInAs(phone, me);
    await phone.open();
    const saved = await savedOn(me.account!);
    const method = saved.methods.find((m) => m.paymentMethodId === saved.records.find((r) => r.merchant === '못올린것')?.paymentMethodId);

    expect(method?.name).toBe('신한체크');
    expect(phone.methods.find((m) => m.id === recordOf(phone, '못올린것').paymentMethodId)?.name).toBe('신한체크');
  });

  it('다른 계정의 번호가 남은 폰에서 기록에 결제수단을 골라 고치면 고친 금액이 저장된다', async () => {
    const { phone, me } = await mixedUp();
    await edit(phone, '내기록', { amount: 9900, paymentMethodId: methodOf(phone, '신한체크').id });
    await phone.open();

    expect((await savedOn(me.account!)).records.map((r) => r.amount)).toEqual([9900]);
    expect(recordOf(phone, '내기록').amount).toBe(9900);
  });

  it('다른 계정의 번호가 남은 폰을 껐다 켜도 카드 화면이 남의 결제수단 번호를 묻지 않는다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    await phone.open();
    const mine = (await savedOn(me.account!)).methods.map((m) => String(m.paymentMethodId));
    const strangers = phone.methods.map((m) => m.id).filter((id) => Number(id) > 0 && !mine.includes(id));

    expect(strangers).toEqual([]);
  });

  it('다른 계정의 번호가 남은 폰에서 로그아웃했다 다시 로그인하면 고른 결제수단이 서버에 남는다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    await phone.logout();
    await phone.login(me);
    await phone.record({ amount: 6000, merchant: '다시카페', paymentMethodId: methodOf(phone, '신한체크').id });
    const saved = await savedOn(me.account!);

    expect(saved.methods.map((m) => m.paymentMethodId)).toContain(saved.records.find((r) => r.merchant === '다시카페')!.paymentMethodId);
  });
});
