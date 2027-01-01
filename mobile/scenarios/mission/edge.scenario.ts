import { findMission } from '@/entities/mission/model';
import { toDateKey } from '@/shared/lib/format';

import { call, signInTo } from '../server';
import {
  badges, begin, calendar, erase, goals, jar, missions, MISSIONS, openDetail, phoneWith, progress, report, streaks, write,
} from './helpers';

const NONE = { streak: 0, longest: 0, week: 0, month: 0 };

const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);

  return toDateKey(d);
};

describe('빈 상태', () => {
  it('기록이 하나도 없으면 연속 · 배지 · 저금통이 모두 비어 있고 끝난 주도 없다', async () => {
    const phone = await phoneWith();

    expect(streaks(phone, '2026-03-11')).toEqual(NONE);
    expect(badges(phone, '2026-03-11')).toEqual([]);
    expect(jar(phone, '2026-03-11')).toBeNull();
    expect(calendar(phone, '2026-03-11')).toMatchObject({ weeksCounted: 0, weeksMet: 0, noSpend: 0 });
  });

  it('기록이 하나도 없는 사람이 오늘 무지출을 확인하면 1일째다 (#319)', async () => {
    const phone = await phoneWith();
    missions(phone).confirmDay('2026-03-11');

    expect(streaks(phone, '2026-03-11')).toEqual({ streak: 1, longest: 1, week: 1, month: 1 });
  });

  it('처음 적은 날의 앞은 무지출로 치지 않아 첫날 지출을 적은 사람은 0일이다', async () => {
    const phone = await phoneWith('2026-03-11');

    expect(streaks(phone, '2026-03-11')).toEqual(NONE);
    expect(streaks(phone, '2026-03-12')).toEqual(NONE);
    expect(streaks(phone, '2026-03-13').streak).toBe(1);
  });

  it('첫 기록보다 앞선 날을 뒤늦게 적으면 그날부터 세고, 지우면 다시 원래 첫 기록부터 센다', async () => {
    const phone = await phoneWith('2026-03-09');
    expect(streaks(phone, '2026-03-11')).toEqual({ streak: 1, longest: 1, week: 1, month: 1 });

    await write(phone, '2026-03-02');
    expect(streaks(phone, '2026-03-11')).toEqual({ streak: 1, longest: 6, week: 1, month: 7 });

    await erase(phone, '2026-03-02');
    expect(streaks(phone, '2026-03-11')).toEqual({ streak: 1, longest: 1, week: 1, month: 1 });
  });

  it('기록을 전부 지우면 연속도 0일로 돌아간다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-04');
    await erase(phone, '2026-03-02', '2026-03-04');
    await phone.open();

    expect(streaks(phone, '2026-03-11')).toEqual(NONE);
  });
});

describe('날짜 경계', () => {
  it('해가 바뀌어도 연속과 이번 주는 이어지고 이번 달만 새로 센다', async () => {
    const phone = await phoneWith('2025-12-28');

    expect(streaks(phone, '2026-01-02')).toEqual({ streak: 4, longest: 4, week: 4, month: 1 });
  });

  it('두 달에 걸친 주는 어느 달 캘린더에서 봐도 달성 일수와 결과가 같다', async () => {
    const phone = await phoneWith('2025-12-28', '2026-01-03');
    const seen = (month: string) => calendar(phone, '2026-01-07', month).weeks.find((w) => w.days[0].key === '2025-12-29')!.goal;

    expect(seen('2025-12')).toEqual({ achieved: 6, target: 4, state: 'met' });
    expect(seen('2026-01')).toEqual(seen('2025-12'));
  });

  it('윤년 2월은 29일까지 세고 3월 1일에도 연속이 이어진다', async () => {
    const phone = await phoneWith('2024-02-01');

    expect(calendar(phone, '2024-03-01', '2024-02').noSpend).toBe(28);
    expect(streaks(phone, '2024-03-01')).toMatchObject({ streak: 28, month: 0 });
  });

  it('주 목표 7일은 일요일에 확인해야 채워지고 월요일에는 0일부터 다시 시작한다', async () => {
    const phone = await phoneWith('2026-03-01');
    missions(phone).configure({ weeklyGoal: 7 });
    expect(streaks(phone, '2026-03-08').week).toBe(6);

    missions(phone).confirmDay('2026-03-08');
    expect(streaks(phone, '2026-03-08').week).toBe(7);
    expect(calendar(phone, '2026-03-08')).toMatchObject({ weeksCounted: 2, weeksMet: 1 });
    expect(streaks(phone, '2026-03-09')).toMatchObject({ week: 0, streak: 7 });
  });

  it('해를 넘긴 주와 12월은 각각 한 회차로 완주한다', async () => {
    const phone = await phoneWith({ date: '2025-12-31', amount: 100_000 });
    await begin(phone, 'cafe-diet', { startedOn: '2025-12-29' });
    await begin(phone, 'budget-keep', { startedOn: '2025-12-01', period: 'month' });

    expect(openDetail(phone, 'budget-keep', '2026-01-01')).toBe('2025-12');
    expect(openDetail(phone, 'cafe-diet', '2026-01-04')).toBeNull();
    expect(openDetail(phone, 'cafe-diet', '2026-01-05')).toBe('2025-12-29');
  });

  it('주 중간에 시작한 미션은 첫 주를 완주로 치지 않고 다음 주부터 센다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-10');
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-04' });

    expect(report(phone, 'cafe-diet', '2026-03-09')).toBeNull();
    expect(report(phone, 'cafe-diet', '2026-03-16')).toMatchObject({ periodKey: '2026-03-09', previousDone: null, streak: 1 });
  });

  it('20일을 내리 확인하면 연속은 20일이고 확인한 날이 모두 남는다', async () => {
    const phone = await phoneWith('2026-03-02');
    for (let day = 3; day <= 22; day += 1) missions(phone).confirmDay(`2026-03-${String(day).padStart(2, '0')}`);

    expect(streaks(phone, '2026-03-22')).toEqual({ streak: 20, longest: 20, week: 7, month: 20 });
    expect(missions(phone).confirmedDays).toHaveLength(20);
  });
});

describe('미션 경계', () => {
  it('더 낮출 목표가 없으면 다음 목표는 지금 그대로고, 결제가 두 건뿐이면 아낀 돈을 말하지 않는다', async () => {
    const coffee = { categoryId: 'cafe', amount: 5000 };
    const phone = await phoneWith({ date: '2026-03-03', ...coffee }, { date: '2026-03-04', ...coffee });
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-02', target: 2 });
    expect(report(phone, 'cafe-diet', '2026-03-09')).toMatchObject({ done: 2, saved: null, nextTarget: 2 });

    missions(phone).update('cafe-diet', { target: 5 });
    expect(report(phone, 'cafe-diet', '2026-03-09')?.saved).toBeNull();
  });

  it('기록이 한 건도 없어도 여섯 미션을 모두 시작할 수 있고 모두 0에서 시작한다', async () => {
    const phone = await phoneWith();
    const others = ['cafe-diet', 'budget-keep', 'delivery-cut', 'fixed-cost', 'daily-budget'] as const;
    for (const id of others) await begin(phone, id, { startedOn: '2026-03-11' });
    await phone.open();

    expect(Object.keys(goals(phone)).sort()).toEqual(['no-spend', ...others].sort());
    expect(others.map((id) => progress(phone, id, '2026-03-11').done)).toEqual([0, 0, 0, 0, 0]);
  });

  it('앱이 모르는 미션이 서버에 있어도 켜지고 아는 미션은 그대로 쓴다', async () => {
    const phone = await phoneWith('2026-03-02');
    const { accessToken } = (await signInTo(phone.guest()!))!;
    await call('POST', MISSIONS, { missionCode: 'from-the-future', target: 1, period: 'WEEK' }, accessToken);
    await phone.open();

    expect(phone.connected).toBe(true);
    expect(missions(phone).active.filter((m) => findMission(m.id)).map((m) => m.id)).toEqual(['no-spend']);
    expect(progress(phone, 'no-spend', '2026-03-11').done).toBe(2);
  });

  it('그만뒀다가 몇 주 뒤 다시 시작한 날, 쉬던 지난주를 완주로 축하하지 않는다 (#319)', async () => {
    const phone = await phoneWith(daysFromNow(-35), daysFromNow(-7));
    await begin(phone, 'cafe-diet', { startedOn: daysFromNow(-35) });
    expect(report(phone, 'cafe-diet', daysFromNow(0))).not.toBeNull();
    missions(phone).stop('cafe-diet');
    await phone.quiet();
    await begin(phone, 'cafe-diet', { startedOn: daysFromNow(0) });
    await phone.open();

    expect(missions(phone).active.find((m) => m.id === 'cafe-diet')?.startedOn).toBe(daysFromNow(0));
    expect(openDetail(phone, 'cafe-diet', daysFromNow(0))).toBeNull();
  });

  it('아무것도 적지 않은 주는 완주로 축하하지 않고, 무지출만 확인한 주는 축하한다 (#319)', async () => {
    const phone = await phoneWith();
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-02' });
    expect(openDetail(phone, 'cafe-diet', '2026-03-09')).toBeNull();

    missions(phone).confirmDay('2026-03-04');
    expect(openDetail(phone, 'cafe-diet', '2026-03-09')).toBe('2026-03-02');
  });

  it('목표를 여러 번 바꿔도 다시 켜면 지난 회차의 목표가 그대로라 실패한 주가 완주가 되지 않는다 (#319)', async () => {
    const cups = [0, 1, 2].map((i) => ({ date: daysFromNow(-7), merchant: `잔${i}`, categoryId: 'cafe' }));
    const phone = await phoneWith(...cups);
    await begin(phone, 'cafe-diet', { startedOn: daysFromNow(-35), target: 2 });
    phone.network = 'off';
    missions(phone).update('cafe-diet', { target: 10 });
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    expect(goals(phone)['cafe-diet']).toBe('10/week');
    expect(openDetail(phone, 'cafe-diet', daysFromNow(0))).toBeNull();
  });
});
