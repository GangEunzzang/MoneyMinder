import { toDateKey } from '@/shared/lib/format';

import { call, newAccount, savedOn, signInTo } from '../server';
import { MISSIONS } from './helpers';

type Mission = { missionId: number; missionCode: string; target: number; period: string; status: string };

async function user() {
  const account = await newAccount();
  const { accessToken } = (await signInTo(account))!;

  return { account, ask: (method: string, path = '', body?: unknown) => call<Mission>(method, MISSIONS + path, body, accessToken) };
}

const MARKS = '/api/v1/mission-marks';
const REMINDERS = '/api/v1/mission-reminders';
const CAFE = { missionCode: 'cafe-diet', target: 5, period: 'WEEK' };

describe('미션 권한과 잘못된 요청', () => {
  it('로그인하지 않으면 미션을 보거나 시작하거나 고치거나 그만둘 수 없다', async () => {
    const owner = await user();
    const { data } = await owner.ask('POST', '', CAFE);
    const asked = await Promise.all([
      call('GET', MISSIONS),
      call('GET', `${MISSIONS}/${data.missionId}`),
      call('POST', MISSIONS, CAFE),
      call('PUT', `${MISSIONS}/${data.missionId}`, { target: 1, period: 'WEEK' }),
      call('DELETE', `${MISSIONS}/${data.missionId}`),
    ]);

    expect(asked.map((a) => a.status)).toEqual([401, 401, 401, 401, 401]);
    expect((await savedOn(owner.account)).missions).toEqual([expect.objectContaining({ ...CAFE, status: 'ACTIVE' })]);
  });

  it('남의 미션은 번호를 알아도 보거나 고치거나 그만둘 수 없고 내 목록에도 없다', async () => {
    const [owner, stranger] = [await user(), await user()];
    const { data } = await owner.ask('POST', '', CAFE);
    const path = `/${data.missionId}`;
    const asked = [
      await stranger.ask('GET', path),
      await stranger.ask('PUT', path, { target: 99, period: 'MONTH' }),
      await stranger.ask('DELETE', path),
    ];

    expect(asked.map((a) => a.status)).toEqual([403, 403, 403]);
    expect((await savedOn(stranger.account)).missions).toEqual([]);
    expect((await savedOn(owner.account)).missions).toEqual([expect.objectContaining({ ...CAFE, status: 'ACTIVE' })]);
  });

  it('없는 미션 번호는 보든 고치든 그만두든 404 다', async () => {
    const { ask } = await user();
    const asked = [
      await ask('GET', '/999999999'),
      await ask('PUT', '/999999999', { target: 1, period: 'WEEK' }),
      await ask('DELETE', '/999999999'),
    ];

    expect(asked.map((a) => a.status)).toEqual([404, 404, 404]);
  });

  it('목표가 1보다 작거나 너무 크거나, 이름 · 기간이 빠지거나 모르는 값이면 400 이고 아무것도 생기지 않는다', async () => {
    const { account, ask } = await user();
    const bad = {
      '목표 0': { target: 0 },
      '목표 음수': { target: -1 },
      '목표 30억': { target: 3_000_000_000 },
      '이름 빈 칸': { missionCode: ' ' },
      '기간 없음': { period: null },
      '모르는 기간': { period: 'DAY' },
    };
    const got = await Promise.all(
      Object.entries(bad).map(async ([name, over]) => [name, (await ask('POST', '', { ...CAFE, ...over })).status]),
    );

    expect(got.filter(([, status]) => status !== 400)).toEqual([]);
    expect((await savedOn(account)).missions).toEqual([]);
  });

  it('잘못된 값으로 고치면 400 이고 원래 목표가 남는다', async () => {
    const { ask } = await user();
    const path = `/${(await ask('POST', '', CAFE)).data.missionId}`;
    const got = [
      await ask('PUT', path, { target: 0, period: 'WEEK' }),
      await ask('PUT', path, { target: 3, period: 'YEAR' }),
      await ask('PUT', path, { target: 3 }),
    ];

    expect(got.map((a) => a.status)).toEqual([400, 400, 400]);
    expect((await ask('GET', path)).data).toMatchObject(CAFE);
  });

  it('시작한 날은 지난날로 적을 수 있고 앞날이면 400 이며, 안 적던 앱은 오늘로 시작한다', async () => {
    const { account, ask } = await user();
    const day = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);

      return toDateKey(d);
    };
    expect((await ask('POST', '', { ...CAFE, startedOn: day(2) })).status).toBe(400);
    expect((await savedOn(account)).missions).toEqual([]);
    expect((await ask('POST', '', { ...CAFE, startedOn: day(-10) })).data).toMatchObject({ startedOn: day(-10) });
    expect((await ask('POST', '', { ...CAFE, missionCode: 'delivery-cut' })).data).toMatchObject({ startedOn: day(0) });
  });

  it('확인 · 축하 · 배지 · 리마인더 시간은 로그인해야 쓸 수 있고 남의 것은 보이지도 지워지지도 않는다', async () => {
    const mark = { kind: 'CELEBRATION', key: 'cafe-diet:2026-03-02' };
    const query = `?kind=${mark.kind}&key=${encodeURIComponent(mark.key)}`;
    const [owner, stranger] = await Promise.all([1, 2].map(async () => (await signInTo(await newAccount()))!.accessToken));
    const anonymous = await Promise.all([
      call('GET', MARKS),
      call('POST', MARKS, mark),
      call('DELETE', MARKS + query),
      call('GET', REMINDERS),
      call('PUT', REMINDERS, { remindHour: 7 }),
    ]);
    expect(anonymous.map((a) => a.status)).toEqual([401, 401, 401, 401, 401]);

    await call('POST', MARKS, mark, owner);
    await call('PUT', REMINDERS, { remindHour: 7 }, owner);
    await call('DELETE', MARKS + query, undefined, stranger);
    expect((await call('GET', MARKS, undefined, stranger)).data).toEqual([]);
    expect((await call('GET', REMINDERS, undefined, stranger)).data ?? null).toBeNull();
    expect((await call('GET', MARKS, undefined, owner)).data).toEqual([mark]);
    expect((await call('GET', REMINDERS, undefined, owner)).data).toEqual({ remindHour: 7 });
  });

  it('모르는 종류 · 없는 날짜 · 하루에 없는 시각은 400 이다', async () => {
    const { accessToken } = (await signInTo(await newAccount()))!;
    const got = await Promise.all([
      call('POST', MARKS, { kind: 'TROPHY', key: 'a' }, accessToken),
      call('POST', MARKS, { kind: 'CONFIRMED_DAY', key: '2026-02-30' }, accessToken),
      call('POST', MARKS, { kind: 'BADGE', key: '' }, accessToken),
      call('PUT', REMINDERS, { remindHour: 24 }, accessToken),
    ]);

    expect(got.map((g) => g.status)).toEqual([400, 400, 400, 400]);
  });

  it('진행 중인 미션을 또 시작하면 409 고 처음 목표가 남는다', async () => {
    const { ask } = await user();
    const { data } = await ask('POST', '', CAFE);

    expect((await ask('POST', '', { ...CAFE, target: 9 })).status).toBe(409);
    expect((await ask('GET', `/${data.missionId}`)).data.target).toBe(5);
  });

  it('그만둔 미션을 또 그만둬도 되고, 목표를 고쳐도 되살아나지 않으며, 다시 시작해야 켜진다', async () => {
    const { ask } = await user();
    const { missionId } = (await ask('POST', '', CAFE)).data;
    const stops = [await ask('DELETE', `/${missionId}`), await ask('DELETE', `/${missionId}`)];
    expect(stops.map((a) => a.status)).toEqual([200, 200]);

    await ask('PUT', `/${missionId}`, { target: 2, period: 'WEEK' });
    expect((await ask('GET', `/${missionId}`)).data.status).toBe('STOPPED');

    expect((await ask('POST', '', { ...CAFE, target: 7 })).data).toMatchObject({ missionId, target: 7, status: 'ACTIVE' });
  });
});
