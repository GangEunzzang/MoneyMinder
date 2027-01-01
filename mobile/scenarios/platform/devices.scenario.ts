import { Person } from '../phone';
import { call, newAccount, signInTo } from '../server';
import { billIn, Handset, leaveBudget, sql } from './helpers';

const token = () => `ExponentPushToken[${process.pid}-${Math.random().toString(36).slice(2)}]`;
const rowsOf = (value: string) => sql(`select platform from device_token where token='${value}'`);

async function twoPhones() {
  const person = await Person.joined();
  const [one, two] = [await Handset.on(), await Handset.on()];
  await one.login(person);
  await two.login(person);

  return { one, two };
}

describe('알림 · 앱 버전 · 테마 · 약관 · 여러 폰', () => {
  it('한 폰에서 바꾼 알림 스위치와 테마는 다른 폰을 바꾸지 않는다', async () => {
    const { one, two } = await twoPhones();
    one.settings.setNotify('noSpendRemind', false);
    one.settings.setAccent('ink');
    await one.quiet();
    await two.open();

    expect(two.settings.accent).toBe('violet');
    expect(two.planned.join()).toContain('오늘 기록을 남겨 주세요');
    expect(one.planned.join()).not.toContain('오늘 기록을 남겨 주세요');
  });

  it('한 폰에서 등록하고 지운 고정지출의 결제 알림이 다른 폰을 켜면 따라 바뀐다', async () => {
    const { one, two } = await twoPhones();
    const store = () => one.app.recurring.useRecurring.getState();
    store().add(billIn(20, { id: 'keep', name: '보험료' }));
    store().add(billIn(10));
    await one.quiet();
    await two.open();
    expect(two.planned.join()).toContain('월세 결제가 다가와요');

    store().remove(store().items.find((r) => r.name === '월세')!.id);
    await one.quiet();
    await two.open();
    expect(two.planned.join()).not.toContain('월세');
    expect(two.planned.join()).toContain('보험료');
  });

  it('두 폰을 함께 쓰면 예산 초과는 넘긴 것을 안 폰마다 한 번씩 알린다', async () => {
    const { one, two } = await twoPhones();
    await leaveBudget(one, 10_000);
    await one.spend(20_000);
    await two.open();
    await two.spend(1000);
    await two.spend(1000);

    expect(one.alerts).toEqual(['이번 달 예산을 넘었어요']);
    expect(two.alerts).toEqual(['이번 달 예산을 넘었어요']);
  });

  it('같은 폰을 여러 번 등록해도 알림 주소는 하나이고, 폰이 두 대면 둘이다', async () => {
    const { one, two } = await twoPhones();
    const [first, second] = [token(), token()];
    await one.app.api.api.deviceTokens.register(first, 'IOS');
    await one.app.api.api.deviceTokens.register(first, 'ANDROID');
    await two.app.api.api.deviceTokens.register(second, 'IOS');

    expect(rowsOf(first)).toEqual(['ANDROID']);
    expect(rowsOf(second)).toEqual(['IOS']);
    await one.app.api.api.deviceTokens.unregister(first);
    expect([rowsOf(first), rowsOf(second)]).toEqual([[], ['IOS']]);
  });

  it('같은 알림 주소를 두 계정이 같은 순간에 등록해도 서버 오류 없이 하나만 남는다', async () => {
    const value = token();
    const tokens = await Promise.all([1, 2, 3, 4].map(async () => (await signInTo(await newAccount()))!.accessToken));
    const got = await Promise.all(
      tokens.map((access) => call('POST', '/api/v1/device-tokens', { token: value, platform: 'IOS' }, access)),
    );

    expect(got.map((g) => g.status).filter((s) => s >= 500)).toEqual([]);
    expect(got.map((g) => g.status)).toContain(200);
    expect(rowsOf(value)).toEqual(['IOS']);
  });
});
