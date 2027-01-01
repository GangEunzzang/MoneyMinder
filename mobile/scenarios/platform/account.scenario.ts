import { Person } from '../phone';
import { billIn, Handset, leaveBudget, sql } from './helpers';

const missions = (phone: Handset) => phone.app.mission.useMissions.getState();

async function signedIn(person = new Person()): Promise<Handset> {
  const phone = await Handset.on();
  await phone.login(person);

  return phone;
}

const ownersOf = (token: string) => sql(`select user_id from device_token where token='${token}'`).map(Number);
const deviceToken = () => `ExponentPushToken[${process.pid}-${Math.random().toString(36).slice(2)}]`;

describe('알림 · 앱 버전 · 테마 · 약관 · 계정', () => {
  it('게스트가 새 소셜 계정을 연결해도 알림 스위치 · 리마인더 시간 · 테마가 그대로다', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    phone.settings.setAccent('blue');
    missions(phone).configure({ remindHour: 20 });
    await phone.login(new Person());
    await phone.open();

    expect(phone.settings.notify.bigSpend).toBe(true);
    expect(phone.settings.accent).toBe('blue');
    expect(missions(phone).remindHour).toBe(20);
  });

  it('로그아웃했다 돌아와도 알림 스위치와 테마는 이 폰의 설정이라 그대로다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    phone.settings.setNotify('weekly', true);
    phone.settings.setScheme('dark');
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(phone.settings.notify.weekly).toBe(true);
    expect(phone.settings.scheme).toBe('dark');
  });

  it('로그아웃했다 돌아와도 고른 리마인더 시간에 알림이 울린다 (#328)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    missions(phone).configure({ remindHour: 7 });
    await phone.quiet();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(phone.planned).toContain('오늘 기록을 남겨 주세요 | 매일 7시');
  });

  it('로그아웃하고 다른 사람이 로그인하면 앞사람의 고정지출 알림은 울리지 않는다', async () => {
    const phone = await signedIn();
    phone.app.recurring.useRecurring.getState().add(billIn(10));
    await phone.quiet();
    expect(phone.planned.join()).toContain('월세');
    expect(await phone.logout()).toBe(0);
    expect(phone.planned.join()).not.toContain('월세');
    await phone.login(new Person());

    expect(phone.planned.join()).not.toContain('월세');
  });

  it('로그아웃하고 다른 사람이 로그인하면 앞사람이 받은 알림이 목록에 보이지 않는다 (#328)', async () => {
    const phone = await signedIn();
    phone.settings.setNotify('bigSpend', true);
    await phone.spend(300_000);
    phone.system.shown.length = 0;
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());

    expect(phone.inbox.items).toEqual([]);
  });

  it('로그아웃하면 알림 목록과 알림 센터가 비고, 다시 켜도 앞의 알림이 돌아오지 않는다 (#328)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    phone.settings.setNotify('bigSpend', true);
    await phone.spend(300_000);
    expect(phone.inbox.items).toHaveLength(1);
    expect(await phone.logout()).toBe(0);
    expect(phone.system.shown).toEqual([]);
    await phone.login(person);
    await phone.open();

    expect(phone.inbox.items).toEqual([]);
  });

  it('앞사람이 이번 달 예산 초과 알림을 받았어도 다음 사람이 예산을 넘으면 알린다 (#328)', async () => {
    const phone = await signedIn();
    await leaveBudget(phone, 1000);
    await phone.spend(2000);
    expect(phone.alerts).toHaveLength(1);
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());
    await leaveBudget(phone, 1000);
    await phone.spend(2000);

    expect(phone.alerts).toHaveLength(2);
  });

  it('탈퇴하면 알림 스위치 · 테마 · 예산 알림 기록이 처음 상태로 돌아간다', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    phone.settings.setAccent('ink');
    phone.settings.alertBudget('2026-12');
    await phone.withdraw();
    await phone.open();

    expect(phone.settings).toMatchObject({ accent: 'violet', scheme: 'system', budgetAlerted: [], onboarded: false });
    expect(phone.settings.notify.bigSpend).toBe(false);
  });

  it('탈퇴하면 받은 알림 목록도 폰에서 지워진다 (#328)', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    await phone.spend(300_000);
    phone.system.shown.length = 0;
    await phone.withdraw();
    await phone.open();

    expect(phone.inbox.items).toEqual([]);
  });

  it('새로 깐 폰은 등록한 적 없는 고정지출의 결제 알림을 예약하지 않는다 (#301)', async () => {
    const phone = await Handset.on();

    expect(phone.planned.filter((p) => p.includes('결제가 다가와요'))).toEqual([]);
  });

  it('한 폰을 다른 사람이 쓰면 그 폰의 알림 주소는 새 사람 것 하나만 남는다', async () => {
    const phone = await signedIn();
    const token = deviceToken();
    await phone.app.api.api.deviceTokens.register(token, 'IOS');
    const first = phone.app.api.tokenUserId()!;
    expect(ownersOf(token)).toEqual([first]);
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());
    await phone.app.api.api.deviceTokens.register(token, 'IOS');

    expect(phone.app.api.tokenUserId()).not.toBe(first);
    expect(ownersOf(token)).toEqual([phone.app.api.tokenUserId()]);
  });

  it('탈퇴하면 그 사람의 기기 알림 주소가 서버에서 모두 지워지고 남의 것은 그대로다', async () => {
    const [mine, tablet, others] = [deviceToken(), deviceToken(), deviceToken()];
    const [phone, other] = [await Handset.on(), await Handset.on()];
    await phone.app.api.api.deviceTokens.register(mine, 'IOS');
    await phone.app.api.api.deviceTokens.register(tablet, 'ANDROID');
    await other.app.api.api.deviceTokens.register(others, 'IOS');
    await phone.withdraw();

    expect([ownersOf(mine), ownersOf(tablet)]).toEqual([[], []]);
    expect(ownersOf(others)).toEqual([other.app.api.tokenUserId()]);
  });

  it('게스트가 소셜 계정을 연결해도 등록해 둔 기기 알림 주소가 그대로 그 사람 것이다', async () => {
    const phone = await Handset.on();
    const token = deviceToken();
    await phone.app.api.api.deviceTokens.register(token, 'IOS');
    await phone.login(new Person());

    expect(ownersOf(token)).toEqual([phone.app.api.tokenUserId()]);
  });
});
