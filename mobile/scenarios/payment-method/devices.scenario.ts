import { savedOn } from '../server';
import { addMethod, livedIn, methodOf, methods, signedInPhone, twoPhones } from './helpers';
import { Person, type Phone } from '../phone';

const names = (phone: Phone) => phone.methods.map((m) => m.name);

describe('결제수단 · 여러 기기', () => {
  it('더하고 고치고 지운 것이 결제일 · 카드 표시까지 다른 폰에 그대로 보인다', async () => {
    const { first, second } = await twoPhones();
    await addMethod(first, { name: '여행카드', color: 'mint', billingDay: 31, captureAlias: '신한 1234' });
    await second.open();
    expect(methodOf(second, '여행카드')).toMatchObject({ kind: 'card', color: 'mint', billingDay: 31, captureAlias: '신한 1234' });

    methods(first).update(methodOf(first, '여행카드').id, { name: '출장카드', billingDay: null, captureAlias: null });
    methods(first).remove(methodOf(first, '현금').id);
    await first.quiet();
    await second.open();

    expect(names(second).sort()).toEqual(['국민카드', '신한체크', '출장카드', '카카오뱅크'].sort());
    expect(methodOf(second, '출장카드')).toMatchObject({ billingDay: null, captureAlias: null });
  });

  it('카드 표시를 다른 카드로 옮기면 다른 폰에서도 옮긴 카드 하나에만 붙어 있다', async () => {
    const { first, second } = await twoPhones();
    methods(first).linkAlias(methodOf(first, '신한체크').id, '신한 1234');
    await first.quiet();
    methods(first).linkAlias(methodOf(first, '국민카드').id, '신한 1234');
    await first.quiet();
    await second.open();

    expect(second.methods.filter((m) => m.captureAlias).map((m) => m.name)).toEqual(['국민카드']);
  });

  it.failing('결제수단을 전부 지우면 다른 폰에서도 전부 사라진다 (#315)', async () => {
    const { person, first, second } = await twoPhones();
    for (const { id } of first.methods) methods(first).remove(id);
    await first.quiet();
    expect((await savedOn(person.account!)).methods).toEqual([]);
    await second.open();

    expect(second.methods).toEqual([]);
  });

  it('다른 폰에서 지운 결제수단으로 새로 적은 기록도 사라지지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    const method = methodOf(second, '국민카드').id;
    methods(first).remove(method);
    await first.quiet();
    await second.record({ amount: 1000, merchant: '점심', paymentMethodId: method });
    await second.open();
    await first.open();

    expect(first.merchants).toEqual(['점심']);
    expect(second.merchants).toEqual(['점심']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('다른 폰에서 지운 결제수단으로 새로 적은 기록은 저장된다', async () => {
    const mine = await livedIn();
    const me = new Person();
    await mine.login(me);
    const other = await signedInPhone(me);
    methods(other).remove(methodOf(other, '신한체크').id);
    await other.quiet();
    await mine.record({ amount: 6000, merchant: '새카페', paymentMethodId: methodOf(mine, '신한체크').id });
    await mine.open();

    expect(mine.merchants).toEqual(['새카페', '예전병원', '예전카페']);
    expect(methodOf(mine, '신한체크')).toBeUndefined();
    expect(mine.refused).toEqual([]);
  });

  it('두 폰이 같은 순간에 결제수단을 하나씩 더하면 둘 다 남고 두 폰의 순서가 같다', async () => {
    const { first, second } = await twoPhones();
    await Promise.all([addMethod(first, { name: '첫째카드' }), addMethod(second, { name: '둘째카드' })]);
    await Promise.all([first.open(), second.open()]);

    expect(names(first).slice(-2).sort()).toEqual(['둘째카드', '첫째카드']);
    expect(names(second)).toEqual(names(first));
  });

  it('한 폰에서 지운 결제수단을 다른 폰이 모르고 고쳐도 되살아나지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    methods(first).remove(methodOf(first, '국민카드').id);
    await first.quiet();
    methods(second).update(methodOf(second, '국민카드').id, { name: '되살린카드' });
    await second.quiet();
    await Promise.all([first.open(), second.open()]);

    for (const list of [names(first), names(second), (await savedOn(person.account!)).methods.map((m) => m.name)]) {
      expect(list.sort()).toEqual(['신한체크', '카카오뱅크', '현금'].sort());
    }
  });

  it('두 폰이 같은 순간에 같은 카드 표시를 서로 다른 카드에 이으면 한 카드에만 붙고 두 폰이 같다', async () => {
    const { first, second } = await twoPhones();
    methods(first).linkAlias(methodOf(first, '신한체크').id, '신한 1234');
    methods(second).linkAlias(methodOf(second, '국민카드').id, '신한 1234');
    await Promise.all([first.quiet(), second.quiet()]);
    await Promise.all([first.open(), second.open()]);
    const holders = (phone: Phone) => phone.methods.filter((m) => m.captureAlias).map((m) => m.name);

    expect(holders(first)).toHaveLength(1);
    expect(holders(second)).toEqual(holders(first));
  });

  it.failing('한 폰에서 바꾼 카드 이름은 다른 폰이 모르고 카드 표시를 이어도 옛 이름으로 돌아가지 않는다 (#325)', async () => {
    const { first, second } = await twoPhones();
    methods(first).update(methodOf(first, '국민카드').id, { name: '생활비카드' });
    await first.quiet();
    methods(second).linkAlias(methodOf(second, '국민카드').id, '국민 1234');
    await second.quiet();
    await first.open();

    expect(names(first)).toContain('생활비카드');
    expect(methodOf(first, '생활비카드').captureAlias).toBe('국민 1234');
  });
});
