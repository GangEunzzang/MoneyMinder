import { type ActiveMission, findMission, withGoal } from '@/entities/mission/model';
import type { Transaction } from '@/entities/transaction/model';

import { completion, completionStreak, lastClosedDay, nextTarget, savedByMission } from './complete';

const cafe = findMission('cafe-diet')!;
const budget = findMission('budget-keep')!;

let seq = 0;

function txn(date: string, amount: number, categoryId = 'cafe'): Transaction {
  seq += 1;

  return {
    id: `t${seq}`,
    type: 'expense',
    amount,
    categoryId,
    paymentMethodId: null,
    merchant: '',
    memo: '',
    date,
    autoRecorded: false,
    source: 'manual',
    captureKey: null,
    occurredAt: null,
    needsReview: false,
    pendingShareGroupId: null,
  };
}

/** 2026-07-27(월) ~ 08-02(일) 이 "이번 주", 07-20~07-26 이 직전 회차. */
const TODAY = new Date(2026, 6, 29);

function active(patch: Partial<ActiveMission> = {}): ActiveMission {
  return { id: 'cafe-diet', target: 5, period: 'week', startedOn: '2026-07-01', ...patch };
}

describe('lastClosedDay', () => {
  it('주간 미션은 이번 주 월요일의 하루 전에서 끝난다', () => {
    expect(lastClosedDay('week', TODAY)?.getDate()).toBe(26);
  });

  it('월간 미션은 지난달 말일에서 끝난다', () => {
    const end = lastClosedDay('month', TODAY);

    expect(end?.getMonth()).toBe(5);
    expect(end?.getDate()).toBe(30);
  });

  it('기한 없는 미션은 닫히는 회차가 없다', () => {
    expect(lastClosedDay('forever', TODAY)).toBeNull();
  });
});

describe('completion', () => {
  it('목표 안에 들어온 지난주는 완주로 본다', () => {
    const txns = [txn('2026-07-21', 5000), txn('2026-07-23', 4000)];
    const result = completion(cafe, active(), txns, TODAY);

    expect(result?.done).toBe(2);
    expect(result?.target).toBe(5);
    expect(result?.periodKey).toBe('2026-07-20');
  });

  it('목표를 넘긴 회차는 축하하지 않는다', () => {
    const txns = Array.from({ length: 6 }, (_, i) => txn(`2026-07-2${i}`, 5000));

    expect(completion(cafe, active(), txns, TODAY)).toBeNull();
  });

  it('미션 시작 전에 열린 회차는 성적표로 치지 않는다', () => {
    expect(completion(cafe, active({ startedOn: '2026-07-27' }), [], TODAY)).toBeNull();
  });

  it('진행 중인 회차는 아직 성적표가 아니다 — 이번 주 지출은 세지 않는다', () => {
    const txns = [txn('2026-07-21', 5000, 'food'), txn('2026-07-28', 5000), txn('2026-07-29', 5000)];

    expect(completion(cafe, active(), txns, TODAY)?.done).toBe(0);
  });

  it('아무것도 적지 않은 주는 완주가 아니고, 무지출만 확인한 주는 완주다', () => {
    expect(completion(cafe, active(), [], TODAY)).toBeNull();
    expect(completion(cafe, active(), [], TODAY, ['2026-07-22'])?.done).toBe(0);
  });

  it('이번 달로 고른 횟수 미션과 이번 주로 고른 예산 미션도 고른 기간으로 완주한다', () => {
    const txns = [txn('2026-06-10', 5000), txn('2026-06-20', 5000), txn('2026-07-21', 80_000)];
    const monthly = active({ period: 'month', startedOn: '2026-06-01' });
    const weekly = active({ id: 'budget-keep', target: 100_000 });

    expect(completion(cafe, monthly, txns, TODAY)).toMatchObject({ period: 'month', periodKey: '2026-06', done: 2 });
    expect(completion(budget, weekly, txns, TODAY)).toMatchObject({ period: 'week', periodKey: '2026-07-20', done: 80_000 });
  });

  it('지난 회차는 끝날 때의 목표로 본다 — 뒤에 목표나 기간을 바꿔도 그대로다', () => {
    const six = Array.from({ length: 6 }, (_, i) => txn(`2026-07-2${i}`, 5000));
    const raised = withGoal(active(), { target: 7 }, '2026-07-27');
    const monthly = withGoal(active(), { period: 'month' }, '2026-07-27');

    expect(completion(cafe, raised, six, TODAY)).toBeNull();
    expect(completion(cafe, raised, six.slice(1), TODAY)).toMatchObject({ target: 5, done: 5 });
    expect(completion(cafe, monthly, six.slice(1), TODAY)).toMatchObject({ period: 'week', target: 5 });
  });

  it('회차 중간에 바꾼 목표는 그 회차부터 적용한다', () => {
    const six = Array.from({ length: 6 }, (_, i) => txn(`2026-07-2${i}`, 5000));

    expect(completion(cafe, withGoal(active(), { target: 7 }, '2026-07-24'), six, TODAY)?.target).toBe(7);
  });

  it('무지출처럼 상한이 없는 미션은 완주 성적표가 없다', () => {
    const noSpend = findMission('no-spend')!;

    expect(completion(noSpend, active({ id: 'no-spend', period: 'week' }), [], TODAY)).toBeNull();
  });

  it('직전 회차 실적을 함께 돌려준다', () => {
    const txns = [txn('2026-07-21', 5000), txn('2026-07-14', 5000), txn('2026-07-15', 5000)];
    const result = completion(cafe, active(), txns, TODAY);

    expect(result?.done).toBe(1);
    expect(result?.previousDone).toBe(2);
  });

  it('첫 회차는 비교 대상이 없다', () => {
    const result = completion(cafe, active({ startedOn: '2026-07-20' }), [txn('2026-07-21', 5000)], TODAY);

    expect(result?.done).toBe(1);
    expect(result?.previousDone).toBeNull();
  });
});

describe('completionStreak', () => {
  it('연속 완주한 회차를 거슬러 센다', () => {
    const end = lastClosedDay('week', TODAY)!;

    const weekly = ['2026-07-07', '2026-07-14', '2026-07-21'].map((day) => txn(day, 5000));

    expect(completionStreak(cafe, active(), weekly, 'week', end)).toBe(3);
    expect(completionStreak(cafe, active(), weekly.slice(2), 'week', end)).toBe(1);
  });

  it('실패한 회차에서 멈춘다', () => {
    // 07-13(월)~07-18(토) 한 주에 6잔 — 목표 5잔을 넘긴 회차.
    const failed = Array.from({ length: 6 }, (_, i) => txn(`2026-07-1${3 + i}`, 5000));
    const end = lastClosedDay('week', TODAY)!;

    expect(completionStreak(cafe, active(), [...failed, txn('2026-07-21', 5000)], 'week', end)).toBe(1);
  });
});

describe('savedByMission', () => {
  it('금액 미션은 차액이 곧 아낀 돈이다', () => {
    expect(savedByMission(budget, 1_000_000, 900_000, [], TODAY)).toBe(100_000);
  });

  it('횟수 미션은 평균 단가를 곱한다', () => {
    const txns = [txn('2026-07-01', 4000), txn('2026-07-02', 5000), txn('2026-07-03', 6000)];

    expect(savedByMission(cafe, 5, 3, txns, TODAY)).toBe(10_000);
  });

  it('표본이 모자라면 금액을 말하지 않는다', () => {
    expect(savedByMission(cafe, 5, 3, [txn('2026-07-01', 4000)], TODAY)).toBeNull();
  });

  it('목표를 못 지켰으면 아낀 돈이 없다', () => {
    expect(savedByMission(budget, 1_000_000, 1_200_000, [], TODAY)).toBeNull();
  });
});

describe('nextTarget', () => {
  it('한 칸 조인 목표를 고른다', () => {
    expect(nextTarget(cafe, 5)).toBe(4);
  });

  it('더 낮출 곳이 없으면 지금 목표를 지킨다', () => {
    expect(nextTarget(cafe, 2)).toBe(2);
  });
});
