import { Person, Phone } from '../phone';
import { savedOn } from '../server';
import {
  addMethod,
  addRecurring,
  autosOf,
  change,
  diskOf,
  drop,
  guestPhone,
  livedIn,
  methodOf,
  mixedUp,
  recurring,
  recurringOf,
  savedNamed,
  signedInAs,
  signedInPhone,
  writeOnServer,
} from './helpers';

const names = (phone: Phone) => recurring(phone).items.map((r) => r.name).sort();
const SEEDS = ['SKT 통신비', '넷플릭스', '헬스장'];

describe('고정지출 · 계정', () => {
  it('게스트의 고정지출은 새 소셜 계정으로 가입해도 결제수단까지 이어지고 이번 달 자동기록은 한 건이다', async () => {
    const phone = await guestPhone();
    const paymentMethodId = await addMethod(phone, { name: '여행카드' });
    await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1, paymentMethodId });
    await phone.open();
    const person = new Person();
    await phone.login(person);
    const other = await signedInPhone(person);

    for (const each of [phone, other]) {
      expect(recurringOf(each, '월세')).toMatchObject({ amount: 500_000, paymentMethodId: methodOf(each, '여행카드').id });
      expect(autosOf(each, '월세')).toHaveLength(1);
    }
    expect(await savedNamed(person.account!, '월세')).toHaveLength(1);
  });

  it('이미 가입한 계정으로 로그인하면 그 계정의 고정지출과 자동기록만 보이고 폰의 것은 섞이지 않는다', async () => {
    const person = new Person();
    await addRecurring(await signedInPhone(person), { name: '계정 월세', cycleDay: 1 });
    const phone = await guestPhone();
    await addRecurring(phone, { name: '폰 월세', cycleDay: 1 });
    await phone.record({ amount: 1000, merchant: '폰 기록' });
    await phone.open();
    await phone.login(person);

    expect(names(phone)).toEqual([...SEEDS, '계정 월세'].sort());
    expect(autosOf(phone, '계정 월세')).toHaveLength(1);
    expect(autosOf(phone, '폰 월세')).toEqual([]);
    expect(await savedNamed(person.account!, '폰 월세')).toEqual([]);
  });

  it('로그아웃했다 같은 계정으로 돌아오면 고정지출이 돌아오고 이번 달 자동기록이 다시 생기지 않는다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await addRecurring(phone, { name: '월세', cycleDay: 1 });
    await phone.open();
    expect(await phone.logout()).toBe(0);
    expect(names(phone)).toEqual(SEEDS);
    await phone.login(person);

    expect(recurringOf(phone, '월세').autoRecord).toBe(true);
    expect(autosOf(phone, '월세')).toHaveLength(1);
    expect(await savedNamed(person.account!, '월세')).toHaveLength(1);
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 앞사람의 고정지출이 보이지도 기록되지도 않는다', async () => {
    const [before, after] = [new Person(), new Person()];
    const phone = await signedInPhone(before);
    await addRecurring(phone, { name: '앞사람 월세', cycleDay: 1 });
    await phone.logout();
    await phone.login(after);
    await phone.open();
    const saved = await savedOn(after.account!);

    expect(names(phone)).toEqual(SEEDS);
    expect(autosOf(phone, '앞사람 월세')).toEqual([]);
    expect(saved.recurrings.map((r) => r.name)).not.toContain('앞사람 월세');
    expect(await savedNamed(after.account!, '앞사람 월세')).toEqual([]);
  });

  it('탈퇴하고 다시 시작하면 만든 고정지출이 남아 있지 않고 자동기록도 하지 않는다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '월세', cycleDay: 1 });
    await phone.open();
    await phone.withdraw();
    await phone.open();
    await phone.open();

    expect(names(phone)).toEqual(SEEDS);
    expect(autosOf(phone, '월세')).toEqual([]);
    expect((await savedOn(phone.guest()!)).recurrings.map((r) => r.name).sort()).toEqual(SEEDS);
  });

  it.failing('처음 설치한 폰은 적지 않은 고정지출과 그 자동기록 없이 시작한다 (#301)', async () => {
    const phone = await guestPhone();
    const saved = await savedOn(phone.guest()!);

    expect(names(phone)).toEqual([]);
    expect([saved.recurrings, saved.autoRecords]).toEqual([[], []]);
  });

  it('다른 계정의 번호가 남은 폰에서 새로 만든 고정지출은 저장된다', async () => {
    const { phone, me } = await mixedUp();
    await addRecurring(phone, { id: 'new-rent', name: '월세', amount: 500_000, cycleDay: 28, paymentMethodId: methodOf(phone, '국민카드').id, autoRecord: false });

    expect((await savedOn(me.account!)).recurrings.map((r) => r.name)).toContain('월세');
  });

  it.failing('다른 계정의 번호가 남은 폰에서 고친 고정지출이 내 계정에 저장된다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    await change(phone, '넷플릭스', { amount: 13_500 });

    expect((await savedOn(me.account!)).recurrings).toContainEqual(expect.objectContaining({ name: '넷플릭스', amount: 13_500 }));
  });

  it.failing('올리다 만 표시가 남은 채 다른 계정으로 바뀌면 폰에 있던 고정지출이 그 계정에 섞이지 않는다 (#310)', async () => {
    const old = new Phone();
    old.network = (method, path) => (method === 'POST' && path === '/api/v1/recurrings' ? 'drop' : null);
    await old.open();
    recurring(old).update('gym', { name: '남의 헬스장' });
    const phone = diskOf(old);
    const me = await Person.joined();
    await writeOnServer(me, '내기록');
    await signedInAs(phone, me);
    await phone.open();

    expect((await savedOn(me.account!)).recurrings.map((r) => r.name)).not.toContain('남의 헬스장');
  });

  it.failing('고정지출을 모두 지운 뒤 앱을 지웠다 깔아도 지운 고정지출이 되살아나지 않는다 (#315)', async () => {
    const phone = await livedIn();
    for (const name of names(phone)) await drop(phone, name);
    phone.reinstall();
    await phone.open();

    expect((await savedOn(phone.guest()!)).recurrings).toEqual([]);
    expect(recurring(phone).items).toEqual([]);
  });
});
