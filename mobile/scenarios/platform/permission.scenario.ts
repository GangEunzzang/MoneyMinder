import { call, newAccount, signInTo } from '../server';
import { Handset, leaveBudget, sql, VERSION_CHECK } from './helpers';

const TOKENS = '/api/v1/device-tokens';
const deviceToken = () => `ExponentPushToken[${process.pid}-${Math.random().toString(36).slice(2)}]`;
const accessOf = async () => (await signInTo(await newAccount()))!.accessToken;

describe('알림 · 앱 버전 · 테마 · 약관 · 권한', () => {
  it('기기에서 알림을 막아 두면 예약도 즉시 알림도 하지 않고, 앱은 그대로 쓴다', async () => {
    const phone = await Handset.on({ granted: false, canAskAgain: false });
    await leaveBudget(phone, 1000);
    await phone.spend(5000);

    expect(phone.planned).toEqual([]);
    expect(phone.alerts).toEqual([]);
    expect(phone.records.some((t) => t.amount === 5000)).toBe(true);
  });

  it('한 번 거절한 뒤에는 권한 창을 다시 띄우지 않는다', async () => {
    const phone = await Handset.on({ granted: false, answer: false });
    expect(await phone.notifications.canAskPermission()).toBe(true);
    expect(await phone.notifications.requestPermission()).toBe(false);
    phone.system.answer = true;

    expect(await phone.notifications.canAskPermission()).toBe(false);
    expect(await phone.notifications.requestPermission()).toBe(false);
  });

  it('기기 설정에서 알림을 끈 뒤 앱을 켜면 예약해 둔 알림이 모두 사라진다', async () => {
    const phone = await Handset.on();
    expect(phone.planned).not.toEqual([]);
    phone.system.granted = false;
    await phone.open();

    expect(phone.planned).toEqual([]);
  });

  it.failing('「알림 허용하기」를 누르고 허용하면 앱을 다시 켜지 않아도 그날 리마인더가 예약된다 (#328)', async () => {
    const phone = await Handset.on({ granted: false });
    // permission.tsx 의 allow 와 같은 순서
    for (const key of ['noSpendRemind', 'missionDone', 'weekly'] as const) phone.settings.setNotify(key, true);
    await phone.quiet();
    expect(await phone.notifications.requestPermission()).toBe(true);
    await phone.quiet();

    expect(phone.planned.join()).toContain('오늘 기록을 남겨 주세요');
  });

  it.failing('기기 설정에서 알림을 켜고 돌아오면 앱을 다시 켜지 않아도 리마인더가 예약된다 (#328)', async () => {
    const phone = await Handset.on({ granted: false, canAskAgain: false });
    phone.system.granted = true;
    await phone.comeBack();

    expect(phone.planned.join()).toContain('오늘 기록을 남겨 주세요');
  });

  it('로그인하지 않으면 기기 알림 주소를 등록하거나 지울 수 없다', async () => {
    const token = deviceToken();
    const got = [
      await call('POST', TOKENS, { token, platform: 'IOS' }),
      await call('DELETE', `${TOKENS}/${encodeURIComponent(token)}`),
    ];

    expect(got.map((g) => g.status)).toEqual([401, 401]);
    expect(sql(`select id from device_token where token='${token}'`)).toEqual([]);
  });

  it('남의 기기 알림 주소를 지우려 해도 그대로 남는다', async () => {
    const token = deviceToken();
    const [owner, stranger] = [await accessOf(), await accessOf()];
    await call('POST', TOKENS, { token, platform: 'IOS' }, owner);
    const { status } = await call('DELETE', `${TOKENS}/${encodeURIComponent(token)}`, undefined, stranger);

    expect(status).toBeLessThan(500);
    expect(sql(`select id from device_token where token='${token}'`)).toHaveLength(1);
  });

  it('빈 주소 · 모르는 플랫폼 · 256자 주소는 400 으로 거절한다', async () => {
    const access = await accessOf();
    const bodies = [
      { token: '', platform: 'IOS' },
      { token: 't', platform: 'WINDOWS' },
      { token: 't' },
      { token: 'a'.repeat(256), platform: 'IOS' },
    ];
    const got = [];
    for (const body of bodies) got.push((await call('POST', TOKENS, body, access)).status);

    expect(got).toEqual([400, 400, 400, 400]);
  });

  it('버전 확인은 로그인 없이 되고, 모르는 플랫폼과 읽을 수 없는 버전은 400 이다', async () => {
    const check = async (query: string) => (await call('GET', `${VERSION_CHECK}${query}`)).status;

    expect(await check('?platform=android&version=1.0.0')).toBe(200);
    for (const query of ['', '?platform=ios', '?version=1.0.0', '?platform=web&version=1.0.0', '?platform=ios&version=v1', '?platform=ios&version=-1']) {
      expect([query, await check(query)]).toEqual([query, 400]);
    }
  });
});
