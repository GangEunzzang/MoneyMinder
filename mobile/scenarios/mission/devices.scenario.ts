import type { ActiveMission } from '@/entities/mission/model';
import { toDateKey } from '@/shared/lib/format';

import { Person, type Phone } from '../phone';
import { savedOn } from '../server';
import { erase, goals, missions, openDetail, plainPhone, streaks, write } from './helpers';

const today = toDateKey(new Date());

async function signedInPhone(person: Person): Promise<Phone> {
  const phone = plainPhone();
  await phone.open();
  await phone.login(person);
  expect(phone.connected).toBe(true);

  return phone;
}

async function twoPhones() {
  const person = new Person();
  const first = await signedInPhone(person);
  const second = await signedInPhone(person);

  return { person, first, second };
}

const mission = (id: ActiveMission['id'], target: number, period: ActiveMission['period'] = 'week'): ActiveMission => ({
  id,
  target,
  period,
  startedOn: today,
});

describe('여러 폰의 미션', () => {
  it('시작하고 목표를 바꾸고 멈춘 것이 다른 폰에 그대로 보인다', async () => {
    const { first, second } = await twoPhones();
    missions(first).start(mission('cafe-diet', 5));
    missions(first).start(mission('daily-budget', 20_000, 'month'));
    await first.quiet();
    await second.open();
    expect(goals(second)).toEqual({ 'no-spend': '4/forever', 'cafe-diet': '5/week', 'daily-budget': '20000/month' });

    missions(first).update('cafe-diet', { target: 3, period: 'month' });
    missions(first).configure({ weeklyGoal: 6 });
    missions(first).stop('daily-budget');
    await first.quiet();
    await second.open();

    expect(goals(second)).toEqual({ 'no-spend': '6/forever', 'cafe-diet': '3/month' });
    expect(missions(second).weeklyGoal).toBe(6);
  });

  it('미션을 전부 멈추면 다른 폰에서도 멈춰 있고, 거기서 다시 시작하면 첫 폰에도 보인다', async () => {
    const { first, second } = await twoPhones();
    missions(first).stop('no-spend');
    await first.quiet();
    await second.open();
    expect(goals(second)).toEqual({});

    missions(second).start(mission('no-spend', 2, 'forever'));
    await second.quiet();
    await first.open();

    expect(goals(first)).toEqual({ 'no-spend': '2/forever' });
  });

  it('다른 폰에서 이미 시작한 미션을 모르고 시작해도 방금 고른 목표가 남는다 (#315)', async () => {
    const { first, second } = await twoPhones();
    missions(first).start(mission('cafe-diet', 5));
    await first.quiet();
    missions(second).start(mission('cafe-diet', 3));
    await second.quiet();
    await second.open();
    await first.open();

    expect(goals(second)['cafe-diet']).toBe('3/week');
    expect(goals(first)['cafe-diet']).toBe('3/week');
  });

  it('두 폰에서 같은 순간에 같은 미션을 시작해도 하나만 생기고 다시 켜면 두 폰이 같다', async () => {
    const { person, first, second } = await twoPhones();
    missions(first).start(mission('cafe-diet', 5));
    missions(second).start(mission('cafe-diet', 3));
    await Promise.all([first.quiet(), second.quiet()]);
    await first.open();
    await second.open();

    expect((await savedOn(person.account!)).missions.filter((m) => m.missionCode === 'cafe-diet')).toHaveLength(1);
    expect(['5/week', '3/week']).toContain(goals(first)['cafe-diet']);
    expect(goals(second)).toEqual(goals(first));
  });

  it('두 폰에서 같은 순간에 주 목표를 다르게 바꾸면 하나로 정해지고 다시 켜면 두 폰이 같다', async () => {
    const { first, second } = await twoPhones();
    missions(first).configure({ weeklyGoal: 2 });
    missions(second).configure({ weeklyGoal: 6 });
    await Promise.all([first.quiet(), second.quiet()]);
    await first.open();
    await second.open();

    expect([2, 6]).toContain(missions(first).weeklyGoal);
    expect(missions(second).weeklyGoal).toBe(missions(first).weeklyGoal);
    expect(goals(second)).toEqual(goals(first));
  });

  it('다른 폰에서 그만둔 미션의 목표를 모르고 바꿔도 되살아나지 않는다', async () => {
    const { first, second } = await twoPhones();
    missions(first).start(mission('cafe-diet', 5));
    await first.quiet();
    await second.open();
    missions(first).stop('cafe-diet');
    await first.quiet();
    missions(second).update('cafe-diet', { target: 3 });
    await second.quiet();
    await second.open();

    expect(goals(second)).toEqual({ 'no-spend': '4/forever' });
  });

  it('다른 폰에서 지난 날짜로 적은 지출은 다시 켜면 이 폰의 연속도 끊고, 거기서 지우면 되돌아온다', async () => {
    const { first, second } = await twoPhones();
    await write(first, '2026-03-02');
    await second.open();
    const whole = { streak: 8, longest: 8, week: 2, month: 8 };
    expect([streaks(first, '2026-03-11'), streaks(second, '2026-03-11')]).toEqual([whole, whole]);

    await write(second, '2026-03-07');
    await first.open();
    expect(streaks(first, '2026-03-11')).toEqual({ streak: 3, longest: 4, week: 2, month: 7 });

    await erase(second, '2026-03-07');
    await first.open();
    expect(streaks(first, '2026-03-11')).toEqual(whole);
  });

  it('첫 연결 전에 기본 미션을 그만둔 사람의 다른 폰에도 그 미션이 없다 (#315)', async () => {
    const first = plainPhone();
    first.network = 'off';
    await first.open();
    missions(first).stop('no-spend');
    first.network = 'on';
    await first.open();
    const person = new Person();
    await first.login(person);
    expect(goals(first)).toEqual({});

    expect(goals(await signedInPhone(person))).toEqual({});
  });

  it('한 폰에서 오늘 무지출을 확인하면 다른 폰의 연속 일수도 같다 (#320)', async () => {
    const { first, second } = await twoPhones();
    await write(first, '2026-03-02');
    missions(first).confirmDay('2026-03-11');
    await second.open();

    expect(streaks(first, '2026-03-11').streak).toBe(9);
    expect(streaks(second, '2026-03-11')).toEqual(streaks(first, '2026-03-11'));
  });

  it('한 폰에서 축하한 회차는 다른 폰에서 다시 축하하지 않는다 (#320)', async () => {
    const { first, second } = await twoPhones();
    missions(first).start(mission('cafe-diet', 5));
    const between = new Date();
    between.setDate(between.getDate() + 7);
    await write(first, toDateKey(between));
    await second.open();
    const later = new Date();
    later.setDate(later.getDate() + 14);
    const day = toDateKey(later);
    expect(openDetail(first, 'cafe-diet', day)).not.toBeNull();
    await second.open();

    expect(openDetail(second, 'cafe-diet', day)).toBeNull();
  });

  it('두 폰에서 따로 남긴 확인 · 축하 · 배지는 합쳐지고, 되돌린 확인은 다른 폰에서도 사라진다 (#320)', async () => {
    const { first, second } = await twoPhones();
    missions(first).confirmDay('2026-03-10');
    missions(first).celebrate('cafe-diet', '2026-03-02');
    missions(first).seeBadges(['first']);
    second.network = 'off';
    missions(second).confirmDay('2026-03-11');
    missions(second).celebrate('delivery-cut', '2026-03-02');
    missions(second).seeBadges(['cafe']);
    await Promise.all([first.quiet(), second.quiet()]);
    second.network = 'on';
    await second.open();
    await first.open();

    for (const phone of [first, second]) {
      const { confirmedDays, celebrated, badges } = missions(phone);
      expect(confirmedDays).toEqual(['2026-03-10', '2026-03-11']);
      expect([...celebrated].sort()).toEqual(['cafe-diet:2026-03-02', 'delivery-cut:2026-03-02']);
      expect([...badges].sort()).toEqual(['cafe', 'first']);
    }

    missions(second).unconfirmDay('2026-03-10');
    missions(second).resetStreak();
    await second.quiet();
    await first.open();
    expect(missions(first)).toMatchObject({ confirmedDays: ['2026-03-11'], celebrated: [] });
  });

  it('한 폰에서 바꾼 리마인더 시간은 다른 폰도 따라간다 (#320)', async () => {
    const { first, second } = await twoPhones();
    missions(first).configure({ remindHour: 7 });
    await first.quiet();
    await second.open();

    expect(missions(second).remindHour).toBe(7);
  });
});
