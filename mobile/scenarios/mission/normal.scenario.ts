import type { Phone } from '../phone';
import { savedOn } from '../server';
import {
  badges, begin, calendar, edit, erase, goals, jar, missions, openDetail, phoneWith, progress, report, streaks, write,
} from './helpers';

// 2026-03-02 는 월요일, 2026-03-11 은 그다음 주 수요일이다.
const TODAY = '2026-03-11';
const BEFORE = { streak: 8, longest: 8, week: 2, month: 8 };
const CONFIRMED = { streak: 9, longest: 9, week: 3, month: 9 };

const cafe = (date: string, merchant: string, amount = 5000) => ({ date, merchant, amount, categoryId: 'cafe' });

/** 지난주 월요일부터 카페 다이어트(5잔)를 하는 폰. */
async function cafePhone(...entries: Parameters<typeof write>[1][]): Promise<Phone> {
  const phone = await phoneWith(...entries);
  await begin(phone, 'cafe-diet', { startedOn: '2026-03-02' });

  return phone;
}

describe('무지출 연속', () => {
  it('오늘 무지출을 확인하면 연속 · 최장 · 이번 주 · 이번 달이 하루씩 늘고 되돌리면 돌아온다', async () => {
    const phone = await phoneWith('2026-03-02');
    expect(streaks(phone, TODAY)).toEqual(BEFORE);

    missions(phone).confirmDay(TODAY);
    expect(streaks(phone, TODAY)).toEqual(CONFIRMED);
    expect(calendar(phone, TODAY).noSpend).toBe(CONFIRMED.month);

    missions(phone).unconfirmDay(TODAY);
    expect(streaks(phone, TODAY)).toEqual(BEFORE);
  });

  it('확인한 뒤 오늘 지출을 적으면 확인 전 숫자로 돌아가고 그 지출을 지우면 다시 성공이다', async () => {
    const phone = await phoneWith('2026-03-02');
    missions(phone).confirmDay(TODAY);
    await write(phone, TODAY);
    expect(streaks(phone, TODAY)).toEqual(BEFORE);

    await erase(phone, TODAY);
    expect(streaks(phone, TODAY)).toEqual(CONFIRMED);
  });

  it('확인을 잊고 날이 넘어가도 지출이 없던 어제는 성공이고 새 오늘은 다시 확인을 기다린다', async () => {
    const phone = await phoneWith('2026-03-02');

    expect(streaks(phone, '2026-03-12')).toEqual(CONFIRMED);
    missions(phone).confirmDay('2026-03-12');
    expect(streaks(phone, '2026-03-12').streak).toBe(10);
  });

  it('오늘 지출이 있으면 어제까지의 연속이 남아 있다가 날이 넘어가면 끊기고 다음 무지출부터 1일째다', async () => {
    const phone = await phoneWith('2026-03-02', TODAY);
    expect(streaks(phone, TODAY).streak).toBe(8);
    expect(streaks(phone, '2026-03-12')).toEqual({ streak: 0, longest: 8, week: 2, month: 8 });

    missions(phone).confirmDay('2026-03-12');
    expect(streaks(phone, '2026-03-12')).toEqual({ streak: 1, longest: 8, week: 3, month: 9 });
  });

  it('무지출로 확인한 날의 지출을 다음 날 뒤늦게 적으면 확인했더라도 연속이 끊긴다', async () => {
    const phone = await phoneWith('2026-03-02');
    missions(phone).confirmDay(TODAY);
    await write(phone, TODAY);

    expect(streaks(phone, '2026-03-12')).toEqual({ streak: 0, longest: 8, week: 2, month: 8 });
  });

  it('지난 날짜로 뒤늦게 지출을 적으면 그날부터 연속을 다시 세고 지우면 원래대로다', async () => {
    const phone = await phoneWith('2026-03-02');
    await write(phone, '2026-03-07');
    expect(streaks(phone, TODAY)).toEqual({ streak: 3, longest: 4, week: 2, month: 7 });

    await erase(phone, '2026-03-07');
    expect(streaks(phone, TODAY)).toEqual(BEFORE);
  });

  it('같은 날 지출이 두 건이면 하나만 지워서는 무지출이 되지 않는다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-10', { date: '2026-03-10', merchant: '두 번째' });
    await erase(phone, '두 번째');
    expect(streaks(phone, TODAY).streak).toBe(0);

    await erase(phone, '2026-03-10');
    expect(streaks(phone, TODAY)).toEqual(BEFORE);
  });

  it('지출의 날짜를 옮기면 원래 날은 무지출이 되고 옮긴 날에서 끊긴다', async () => {
    const phone = await phoneWith('2026-03-02', { date: '2026-03-10', merchant: '옮길 것' });
    await edit(phone, '옮길 것', { date: '2026-03-09' });
    expect(streaks(phone, TODAY)).toEqual({ streak: 1, longest: 6, week: 1, month: 7 });
  });

  it('수입만 있는 날은 무지출이고 지출을 수입으로 고친 날도 무지출이 된다', async () => {
    const phone = await phoneWith('2026-03-02', { date: '2026-03-09', type: 'income', categoryId: 'salary', merchant: '월급' }, {
      date: '2026-03-10',
      merchant: '환불',
    });
    expect(streaks(phone, TODAY)).toEqual({ streak: 0, longest: 7, week: 1, month: 7 });

    await edit(phone, '환불', { type: 'income', categoryId: 'salary' });
    expect(streaks(phone, TODAY)).toEqual(BEFORE);
  });

  it('고정 지출이 자동으로 적힌 날은 무지출이 아니다', async () => {
    const phone = await phoneWith('2026-03-02', { date: '2026-03-10', source: 'recurring', autoRecorded: true, merchant: '통신비' });

    expect(streaks(phone, TODAY)).toMatchObject({ streak: 0, week: 1 });
  });

  it('껐다 켜도 오늘 확인과 연속 일수가 그대로다', async () => {
    const phone = await phoneWith('2026-03-02');
    missions(phone).confirmDay(TODAY);
    await phone.open();

    expect(streaks(phone, TODAY)).toEqual(CONFIRMED);
  });
});

describe('주 목표와 캘린더', () => {
  it('주 목표일과 무지출 미션의 목표는 어느 쪽을 바꿔도 같고 껐다 켜도 남는다', async () => {
    const phone = await phoneWith('2026-03-02');
    missions(phone).configure({ weeklyGoal: 6 });
    await phone.quiet();
    expect(goals(phone)).toEqual({ 'no-spend': '6/forever' });

    missions(phone).update('no-spend', { target: 3 });
    await phone.quiet();
    await phone.open();
    expect(missions(phone).weeklyGoal).toBe(3);
    expect(goals(phone)).toEqual({ 'no-spend': '3/forever' });
  });

  it('끝난 주에 뒤늦게 지출을 적으면 주 목표가 실패로 바뀌고 지우면 다시 달성이다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-03', '2026-03-04');
    const lastWeek = () => calendar(phone, TODAY).weeks.find((w) => w.days[0].key === '2026-03-02')!.goal;
    expect(lastWeek()).toEqual({ achieved: 4, target: 4, state: 'met' });
    expect(calendar(phone, TODAY)).toMatchObject({ weeksCounted: 1, weeksMet: 1 });

    await write(phone, '2026-03-07');
    expect(lastWeek()).toEqual({ achieved: 3, target: 4, state: 'missed' });
    expect(calendar(phone, TODAY)).toMatchObject({ weeksCounted: 1, weeksMet: 0 });

    await erase(phone, '2026-03-07');
    expect(lastWeek().state).toBe('met');
  });

  it('이번 주는 목표를 채우기 전까지 실패가 아니고 채우는 날 바로 달성이다', async () => {
    const phone = await phoneWith('2026-03-02');
    const thisWeek = (day: string) => calendar(phone, day).weeks.find((w) => w.days[0].key === '2026-03-09')!.goal.state;
    expect(thisWeek('2026-03-12')).toBe('running');

    missions(phone).confirmDay('2026-03-12');
    expect(thisWeek('2026-03-12')).toBe('met');
  });

  it('무지출 미션을 그만둔 뒤 바꾼 주 목표일도 껐다 켜면 남아 있다', async () => {
    const phone = await phoneWith('2026-03-02');
    missions(phone).stop('no-spend');
    await phone.quiet();
    missions(phone).configure({ weeklyGoal: 2 });
    await phone.open();

    expect(goals(phone)).toEqual({});
    expect(missions(phone).weeklyGoal).toBe(2);
  });
});

describe('저금통', () => {
  it('아낀 돈은 쓴 날 평균 × 무지출 일수고, 확인하거나 뒤늦게 적거나 지우면 다시 계산된다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06');
    expect(jar(phone, TODAY)).toBe(40_000);

    missions(phone).confirmDay(TODAY);
    expect(jar(phone, TODAY)).toBe(50_000);
    missions(phone).unconfirmDay(TODAY);

    await write(phone, { date: '2026-03-08', amount: 40_000 });
    expect(jar(phone, TODAY)).toBe(45_000);

    await erase(phone, '2026-03-08');
    expect(jar(phone, TODAY)).toBe(40_000);
  });

  it('쓴 날이 5일이 되기 전과 달이 바뀐 직후에는 아낀 돈을 지어내지 않는다', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05');
    expect(jar(phone, TODAY)).toBeNull();

    await write(phone, '2026-03-06');
    expect(jar(phone, TODAY)).toBe(40_000);
    expect(jar(phone, '2026-04-01')).toBeNull();
  });
});

describe('미션 진행', () => {
  it('시작한 미션은 서버에 남고 그만두면 목록에서만 빠지며 기록은 그대로다', async () => {
    const phone = await phoneWith('2026-03-02');
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-02', target: 3 });
    await write(phone, cafe('2026-03-10', '카페'));
    missions(phone).stop('cafe-diet');
    await phone.quiet();
    await phone.open();
    const saved = await savedOn(phone.guest()!);

    expect(goals(phone)).toEqual({ 'no-spend': '4/forever' });
    expect(phone.merchants).toEqual(['2026-03-02', '카페']);
    expect(saved.missions.map((m) => [m.missionCode, m.status])).toEqual([['no-spend', 'ACTIVE'], ['cafe-diet', 'STOPPED']]);
  });

  it('그만둔 미션을 다시 시작하면 두 벌이 되지 않고 새로 고른 목표로 이어진다', async () => {
    const phone = await phoneWith();
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-02', target: 3 });
    missions(phone).stop('cafe-diet');
    await phone.quiet();
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-09', target: 7, period: 'month' });
    await phone.open();

    expect(goals(phone)).toEqual({ 'no-spend': '4/forever', 'cafe-diet': '7/month' });
    expect((await savedOn(phone.guest()!)).missions).toHaveLength(2);
  });

  it('카페 다이어트는 이번 주 카페 결제만 세고, 지우거나 분류를 바꾸거나 주가 바뀌면 줄어든다', async () => {
    const phone = await cafePhone(cafe('2026-03-08', '지난주'), cafe('2026-03-09', '첫 잔'), cafe(TODAY, '둘째 잔'), TODAY);
    missions(phone).update('cafe-diet', { target: 2 });
    expect(progress(phone, 'cafe-diet', TODAY)).toEqual({ done: 2, achieved: true, label: '딱 목표까지 왔어요' });

    await write(phone, cafe('2026-03-10', '뒤늦게 적은 잔'));
    expect(progress(phone, 'cafe-diet', TODAY)).toEqual({ done: 3, achieved: false, label: '목표를 넘었어요' });

    await erase(phone, '첫 잔');
    await edit(phone, '둘째 잔', { categoryId: 'food' });
    expect(progress(phone, 'cafe-diet', TODAY)).toEqual({ done: 1, achieved: true, label: '1잔 남았어요' });
    expect(progress(phone, 'cafe-diet', '2026-03-16')).toEqual({ done: 0, achieved: true, label: '2잔 남았어요' });
  });

  it('배달 줄이기는 배달 앱 결제만 세고 다른 식비는 세지 않는다', async () => {
    const phone = await phoneWith(
      { date: TODAY, merchant: '배달의민족' },
      { date: TODAY, merchant: '쿠팡이츠 강남' },
      { date: TODAY, merchant: '쿠팡' },
      { date: TODAY, merchant: '김밥집' },
    );
    await begin(phone, 'delivery-cut', { startedOn: '2026-03-09' });

    expect(progress(phone, 'delivery-cut', TODAY).done).toBe(2);
  });

  it('이번 달 금액 미션은 이번 달 지출만 더하고 고정비 다이어트는 구독만 더한다', async () => {
    const phone = await phoneWith(
      { date: '2026-02-28', amount: 500_000 },
      { date: '2026-03-01', amount: 30_000, categoryId: 'subscription' },
      { date: TODAY, amount: 70_000 },
      { date: TODAY, amount: 900_000, type: 'income', categoryId: 'salary', merchant: '월급' },
    );
    await begin(phone, 'budget-keep', { startedOn: '2026-03-01', period: 'month', target: 90_000 });
    await begin(phone, 'fixed-cost', { startedOn: '2026-03-01', period: 'month' });

    expect(progress(phone, 'budget-keep', TODAY)).toEqual({ done: 100_000, achieved: false, label: '목표를 넘었어요' });
    expect(progress(phone, 'fixed-cost', TODAY)).toEqual({ done: 30_000, achieved: true, label: '70,000원 남았어요' });
    expect(progress(phone, 'budget-keep', '2026-04-01').done).toBe(0);
  });

  it('하루 예산은 날마다 0원에서 시작하고 어제 것을 뒤늦게 적어도 오늘은 그대로다', async () => {
    const phone = await phoneWith({ date: '2026-03-10', amount: 12_000 });
    await begin(phone, 'daily-budget', { startedOn: '2026-03-09', period: 'forever' });
    expect(progress(phone, 'daily-budget', '2026-03-10').achieved).toBe(false);

    await write(phone, { date: '2026-03-10', merchant: '뒤늦게', amount: 5000 }, { date: TODAY, amount: 4000 });
    expect(progress(phone, 'daily-budget', TODAY)).toEqual({ done: 4000, achieved: true, label: '6,000원 남았어요' });
  });

  it('금액 미션의 기간을 「이번 주」로 고르면 지난주에 쓴 돈은 세지 않는다 (#319)', async () => {
    const phone = await phoneWith({ date: '2026-03-03', amount: 80_000 }, { date: '2026-03-10', amount: 30_000 });
    await begin(phone, 'budget-keep', { startedOn: '2026-03-02', target: 100_000, period: 'week' });

    expect(progress(phone, 'budget-keep', TODAY)).toMatchObject({ done: 30_000, achieved: true });
  });

  it('횟수 미션의 기간을 「이번 달」로 고르면 지난주에 마신 잔도 센다 (#319)', async () => {
    const phone = await phoneWith(cafe('2026-03-03', '지난주'), cafe('2026-03-10', '이번 주'));
    await begin(phone, 'cafe-diet', { startedOn: '2026-03-01', period: 'month' });

    expect(progress(phone, 'cafe-diet', TODAY).done).toBe(2);
  });
});

describe('회차 완주', () => {
  const THREE = [cafe('2026-03-03', '가', 4000), cafe('2026-03-05', '나', 5000), cafe('2026-03-08', '다', 6000)];

  it('한 주를 목표 안에서 끝내면 월요일에 한 번 축하하고 아낀 돈과 다음 목표를 보여 준다', async () => {
    const phone = await cafePhone(...THREE);
    expect(openDetail(phone, 'cafe-diet', '2026-03-08')).toBeNull();

    expect(openDetail(phone, 'cafe-diet', '2026-03-09')).toBe('2026-03-02');
    expect(report(phone, 'cafe-diet', '2026-03-09')).toEqual({
      period: 'week', periodKey: '2026-03-02', done: 3, target: 5, previousDone: null, saved: 10_000, streak: 1, nextTarget: 4,
    });
    expect(openDetail(phone, 'cafe-diet', TODAY)).toBeNull();

    expect(openDetail(phone, 'cafe-diet', '2026-03-16')).toBeNull();
    await write(phone, '2026-03-10');
    expect(openDetail(phone, 'cafe-diet', '2026-03-16')).toBe('2026-03-09');
    expect(report(phone, 'cafe-diet', '2026-03-16')).toMatchObject({ done: 0, previousDone: 3, streak: 2 });
  });

  it('축하한 회차는 껐다 켜도 다시 축하하지 않는다', async () => {
    const phone = await cafePhone(...THREE);
    openDetail(phone, 'cafe-diet', TODAY);
    const { active } = missions(phone);
    await phone.open();
    phone.app.mission.useMissions.setState({ active });

    expect(openDetail(phone, 'cafe-diet', TODAY)).toBeNull();
  });

  it('목표를 넘긴 주는 축하하지 않고, 잘못 적은 기록을 지워 목표 안이 되면 축하한다', async () => {
    const phone = await cafePhone(...THREE, cafe('2026-03-06', '라'), cafe('2026-03-06', '마'), cafe('2026-03-06', '바'));
    expect(openDetail(phone, 'cafe-diet', TODAY)).toBeNull();

    await erase(phone, '바');
    expect(openDetail(phone, 'cafe-diet', TODAY)).toBe('2026-03-02');
  });

  it('축하한 주에 뒤늦게 적어 목표를 넘기면 성적표가 닫히고, 지우면 돌아오되 다시 축하하지 않는다', async () => {
    const phone = await cafePhone(...THREE);
    openDetail(phone, 'cafe-diet', TODAY);
    await write(phone, cafe('2026-03-07', '라'), cafe('2026-03-07', '마'), cafe('2026-03-07', '바'));
    expect(report(phone, 'cafe-diet', TODAY)).toBeNull();

    await erase(phone, '바');
    expect(report(phone, 'cafe-diet', TODAY)?.done).toBe(5);
    expect(openDetail(phone, 'cafe-diet', TODAY)).toBeNull();
  });

  it('지지난주에 뒤늦게 적어 목표를 넘기면 연속 완주는 지난주부터 다시 센다', async () => {
    const phone = await cafePhone(...THREE, '2026-03-10');
    expect(report(phone, 'cafe-diet', '2026-03-16')?.streak).toBe(2);

    await write(phone, cafe('2026-03-07', '라'), cafe('2026-03-07', '마'), cafe('2026-03-07', '바'));
    expect(report(phone, 'cafe-diet', '2026-03-16')).toMatchObject({ streak: 1, previousDone: 6 });
  });

  it('이번 달 예산 미션은 다음 달 1일에 남긴 돈으로 완주를 알린다', async () => {
    const phone = await phoneWith({ date: '2026-03-31', amount: 700_000 });
    await begin(phone, 'budget-keep', { startedOn: '2026-03-01', period: 'month', target: 1_000_000 });

    expect(report(phone, 'budget-keep', '2026-03-31')).toBeNull();
    expect(report(phone, 'budget-keep', '2026-04-01')).toMatchObject({
      periodKey: '2026-03', done: 700_000, saved: 300_000, nextTarget: 800_000,
    });
  });

  it('처음 골라져 있는 기간 그대로 시작한 예산 미션도 회차가 끝나면 축하한다 (#319)', async () => {
    const phone = await phoneWith({ date: '2026-03-03', amount: 80_000 });
    await begin(phone, 'budget-keep', { startedOn: '2026-03-02', period: 'week' });

    expect([openDetail(phone, 'budget-keep', TODAY), openDetail(phone, 'budget-keep', '2026-04-01')]).not.toEqual([null, null]);
  });

  it('목표를 넘겨 실패한 지난주는 이번 주에 목표를 올려도 완주가 되지 않는다 (#319)', async () => {
    const phone = await cafePhone(...THREE, cafe('2026-03-06', '라'), cafe('2026-03-06', '마'), cafe('2026-03-06', '바'));
    expect(report(phone, 'cafe-diet', TODAY)).toBeNull();
    missions(phone).update('cafe-diet', { target: 7 });

    expect(openDetail(phone, 'cafe-diet', TODAY)).toBeNull();
  });
});

describe('배지', () => {
  it('7일 연속이 되는 날 배지를 받고, 본 배지는 껐다 켜도 새 배지로 뜨지 않는다', async () => {
    const phone = await phoneWith('2026-03-02');
    expect(badges(phone, '2026-03-09')).toEqual(['first', 'week']);

    missions(phone).confirmDay('2026-03-09');
    expect(badges(phone, '2026-03-09')).toEqual(['first', 'streak7', 'week']);
    missions(phone).seeBadges(badges(phone, '2026-03-09'));
    await phone.open();

    expect(missions(phone).seenBadges).toEqual(['first', 'streak7', 'week']);
  });

  it('스트릭 기록을 초기화하면 축하 기록만 지워지고 연속 일수 · 거래 · 오늘 확인은 그대로다', async () => {
    const phone = await cafePhone('2026-03-02');
    missions(phone).confirmDay(TODAY);
    openDetail(phone, 'cafe-diet', TODAY);
    missions(phone).resetStreak();

    expect(missions(phone).celebrated).toEqual([]);
    expect(streaks(phone, TODAY)).toEqual(CONFIRMED);
    expect(phone.merchants).toEqual(['2026-03-02']);
  });

  it('한 번 받은 7일 연속 배지는 스트릭이 끊겨도 남는다 (#319)', async () => {
    const phone = await phoneWith('2026-03-02');
    expect(badges(phone, TODAY)).toContain('streak7');
    await write(phone, TODAY);

    expect(badges(phone, '2026-03-12')).toContain('streak7');
  });

  it('지난달에 받은 첫걸음 · 주간달성 배지는 달이 바뀌어도 남는다 (#319)', async () => {
    const phone = await phoneWith('2026-03-02', '2026-03-31');
    expect(badges(phone, '2026-03-31')).toEqual(expect.arrayContaining(['first', 'week']));

    expect(badges(phone, '2026-04-01')).toEqual(expect.arrayContaining(['first', 'week']));
  });

  it('배달 줄이기만 완주한 사람은 카페 다이어트 완주 배지를 받지 않는다 (#319)', async () => {
    const phone = await phoneWith('2026-03-02');
    await begin(phone, 'delivery-cut', { startedOn: '2026-03-02' });
    expect(openDetail(phone, 'delivery-cut', TODAY)).toBe('2026-03-02');

    expect(badges(phone, TODAY)).not.toContain('cafe');
  });
});
