import { toDateKey } from '@/shared/lib/format';

import { Person, Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import { begin, goals, ledger, missions, MISSIONS, phoneWith, plainPhone } from './helpers';

const STORE = 'moneyminder.missions.v1';
const today = toDateKey(new Date());
const DEFAULT = { 'no-spend': '4/forever' };

const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();
const methodId = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)?.id ?? null;
const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant);
const petId = (phone: Phone) => categories(phone).categories.find((c) => c.label === '반려동물')?.id ?? null;

/** 한동안 쓴 게스트 폰. 모든 것이 이 폰의 계정 번호를 달고 있다. */
async function livedIn(): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  const { id: _id, ...food } = categories(phone).categories.find((c) => c.id === 'food')!;
  categories(phone).add({ ...food, label: '반려동물' });
  await phone.quiet();
  await phone.record({ amount: 4500, merchant: '예전카페', paymentMethodId: methodId(phone, '신한체크') });
  await phone.record({ amount: 30_000, merchant: '예전병원', categoryId: petId(phone)! });
  ledger(phone).setBudget(800_000);
  await phone.quiet();

  return phone;
}

/** 남의 번호가 남은 폰에, 기록과 무지출 미션이 있는 내 계정이 로그인돼 있다. */
async function mixedUp(): Promise<{ phone: Phone; me: Person }> {
  const before = await livedIn();
  before.close();
  const phone = new Phone();
  before.disk.forEach((value, key) => phone.disk.set(key, value));
  const me = await Person.joined();
  const { accessToken, refreshToken } = (await signInTo(me.account!))!;
  await call(
    'POST',
    '/api/v1/account-books',
    { amount: 7000, categoryCode: 'DC006', transactionDate: `${today.slice(0, 7)}-01`, memo: '', merchant: '내기록', paymentMethodId: null },
    accessToken,
  );
  await call('POST', MISSIONS, { missionCode: 'no-spend', target: 4, period: 'FOREVER' }, accessToken);
  phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken, provider: 'kakao' }));
  await phone.open();

  return { phone, me };
}

/** 미션 두 개를 하고, 오늘을 확인하고, 지난 회차를 축하받은 사람의 폰. */
async function playing(): Promise<{ phone: Phone; person: Person }> {
  const phone = await phoneWith(today);
  const person = new Person();
  await phone.login(person);
  await begin(phone, 'cafe-diet', { startedOn: today, target: 3 });
  missions(phone).configure({ weeklyGoal: 6, remindHour: 19 });
  missions(phone).confirmDay(today);
  missions(phone).celebrate('cafe-diet', '2026-03-02');
  missions(phone).seeBadges(['cafe']);
  await phone.quiet();

  return { phone, person };
}

const PLAYING = { 'no-spend': '6/forever', 'cafe-diet': '3/week' };

describe('미션과 계정', () => {
  it('게스트로 하던 미션 · 오늘 확인 · 받은 축하는 가입해도 그대로 이어진다', async () => {
    const phone = await phoneWith(today);
    await begin(phone, 'cafe-diet', { startedOn: today, target: 3 });
    missions(phone).confirmDay(today);
    missions(phone).celebrate('cafe-diet', '2026-03-02');
    const person = new Person();
    await phone.login(person);

    expect(goals(phone)).toEqual({ ...DEFAULT, 'cafe-diet': '3/week' });
    expect(missions(phone)).toMatchObject({ confirmedDays: [today], celebrated: ['cafe-diet:2026-03-02'] });
    expect((await savedOn(person.account!)).missions).toHaveLength(2);
  });

  it('이미 미션을 하던 계정으로 들어가면 이 폰의 게스트 미션 대신 그 계정의 미션만 보인다', async () => {
    const { person } = await playing();
    const phone = await phoneWith(today);
    await begin(phone, 'delivery-cut', { startedOn: today });
    missions(phone).confirmDay('2026-03-04');
    await phone.login(person);

    expect(goals(phone)).toEqual(PLAYING);
    expect(missions(phone)).toMatchObject({ weeklyGoal: 6, confirmedDays: [today] });
  });

  it('로그아웃했다가 같은 계정으로 다시 들어오면 미션과 목표가 돌아온다', async () => {
    const { phone, person } = await playing();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(goals(phone)).toEqual(PLAYING);
    expect(missions(phone).weeklyGoal).toBe(6);
  });

  it('로그아웃한 뒤 다른 사람이 들어오면 앞사람의 미션 · 확인한 날 · 축하 · 배지가 보이지 않는다', async () => {
    const { phone, person } = await playing();
    expect(await phone.logout()).toBe(0);
    const next = new Person();
    await phone.login(next);

    expect(goals(phone)).toEqual(DEFAULT);
    expect(missions(phone)).toMatchObject({ weeklyGoal: 4, confirmedDays: [], celebrated: [], seenBadges: [] });
    expect((await savedOn(next.account!)).missions.map((m) => m.missionCode)).toEqual(['no-spend']);
    expect((await savedOn(person.account!)).missions).toHaveLength(2);
  });

  it('탈퇴하면 미션이 폰에서 지워지고, 다시 시작한 게스트는 기본 미션만 갖는다', async () => {
    const { phone, person } = await playing();
    const gone = person.account!;
    await phone.withdraw();
    expect(await signInTo(gone)).toBeNull();
    await phone.open();

    expect(goals(phone)).toEqual(DEFAULT);
    expect(missions(phone)).toMatchObject({ confirmedDays: [], celebrated: [] });
    expect((await savedOn(phone.guest()!)).missions.map((m) => m.missionCode)).toEqual(['no-spend']);
  });

  it('오늘 무지출을 확인하고 로그아웃했다 다시 들어와도 확인이 남아 있다 (#320)', async () => {
    const { phone, person } = await playing();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(missions(phone).confirmedDays).toContain(today);
  });

  it('로그아웃했다 다시 들어와도 이미 축하한 회차와 완주 배지가 남아 있다 (#320)', async () => {
    const { phone, person } = await playing();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(missions(phone).celebrated).toEqual(['cafe-diet:2026-03-02']);
    expect(missions(phone).badges).toEqual(['cafe']);
  });

  it('로그아웃했다 다시 들어와도 리마인더 시간은 정해 둔 그대로다 (#320)', async () => {
    const { phone, person } = await playing();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(missions(phone).remindHour).toBe(19);
  });
});

describe('폰에 남은 예전 미션 데이터', () => {
  it('오늘 확인 · 배지 칸이 없던 옛 버전의 저장분으로도 켜지고 미션과 확인을 쓸 수 있다', async () => {
    const phone = plainPhone();
    const active = [{ id: 'no-spend', target: 5, period: 'forever', startedOn: '2026-07-01' }];
    phone.disk.set(STORE, JSON.stringify({ state: { active, weeklyGoal: 5 }, version: 0 }));
    await phone.open();
    missions(phone).confirmDay(today);
    missions(phone).seeBadges(['first']);
    await phone.open();

    expect(goals(phone)).toEqual({ 'no-spend': '5/forever' });
    expect(missions(phone)).toMatchObject({ confirmedDays: [today], seenBadges: ['first'], celebrated: [], remindHour: 21 });
  });

  it('서버에 두지 않던 앱을 쓰던 폰의 확인 · 축하 · 배지 · 리마인더 시간은 처음 연결될 때 계정에 올라간다 (#320)', async () => {
    const person = new Person();
    const phone = await phoneWith(today);
    await phone.login(person);
    phone.close();
    const saved = JSON.parse(phone.disk.get(STORE)!) as { state: Record<string, unknown> };
    const { marksSynced: _synced, badges: _badges, ...state } = saved.state;
    const old = { confirmedDays: ['2026-03-11'], celebrated: ['cafe-diet:2026-03-02'], seenBadges: ['cafe'], remindHour: 6 };
    phone.disk.set(STORE, JSON.stringify({ ...saved, state: { ...state, ...old } }));
    await phone.open();
    const other = plainPhone();
    await other.open();
    await other.login(person);

    expect(missions(other)).toMatchObject({ ...old, badges: ['cafe'] });
    expect(missions(phone)).toMatchObject(old);
  });

  it('미션 저장분이 깨져도 앱이 켜지고 서버의 기록을 되찾으며 로그아웃할 수 있다', async () => {
    const phone = await livedIn();
    await phone.login(new Person());
    phone.close();
    phone.disk.set(STORE, '{"state":{"tran');
    await phone.open();

    expect(phone.app.app.useAppState.getState().hydrated).toBe(true);
    expect(ledger(phone).hydrated).toBe(true);
    expect(phone.connected).toBe(true);
    expect(phone.merchants).toEqual(['예전병원', '예전카페']);
    expect(methodId(phone, '신한체크')).toBe(recordOf(phone, '예전카페')!.paymentMethodId);
    expect(recordOf(phone, '예전병원')!.categoryId).toBe(petId(phone));
    expect(await phone.logout()).toBe(0);
  });

  it('다른 계정의 번호가 남은 폰에서 고친 미션 목표가 내 계정에 저장된다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    missions(phone).update('no-spend', { target: 2 });
    await phone.quiet();
    const { accessToken } = (await signInTo(me.account!))!;
    const { status, data } = await call<{ missionCode: string; target: number }[]>('GET', MISSIONS, undefined, accessToken);
    if (status !== 200) throw new Error(`GET ${MISSIONS} ${status}`);

    expect(data).toContainEqual(expect.objectContaining({ missionCode: 'no-spend', target: 2 }));
  });
});
