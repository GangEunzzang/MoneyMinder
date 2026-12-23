import type { Transaction } from '@/entities/transaction/model';

import {
  currentStreak,
  isNoSpendDay,
  longestStreak,
  noSpendDaysInMonth,
  noSpendKeysInMonth,
  noSpendSavings,
  pendingDay,
  savedAmount,
  startOfWeek,
  weekProgress,
} from './no-spend';

function txn(date: string, over: Partial<Transaction> = {}): Transaction {
  return {
    id: `${date}-${over.amount ?? 0}`,
    type: 'expense',
    amount: 1000,
    categoryId: 'food',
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
    ...over,
  };
}

describe('isNoSpendDay', () => {
  it('지출이 없으면 무지출이다', () => {
    expect(isNoSpendDay([], '2026-07-10')).toBe(true);
  });

  it('지출이 있으면 무지출이 아니다', () => {
    expect(isNoSpendDay([txn('2026-07-10')], '2026-07-10')).toBe(false);
  });

  it('수입만 있는 날은 무지출이다', () => {
    const income = [txn('2026-07-10', { type: 'income', amount: 2_600_000 })];

    expect(isNoSpendDay(income, '2026-07-10')).toBe(true);
  });

  it('다른 날 지출은 영향을 주지 않는다', () => {
    expect(isNoSpendDay([txn('2026-07-09')], '2026-07-10')).toBe(true);
  });
});

describe('noSpendDaysInMonth · 첫 기록 이전', () => {
  it('기록이 하나도 없으면 0 — 안 쓴 게 아니라 앱을 안 쓴 것이다', () => {
    expect(noSpendDaysInMonth([], '2026-06', new Date(2026, 5, 30))).toBe(0);
  });

  it('첫 기록 이전 날은 세지 않는다', () => {
    const today = new Date(2026, 6, 10);

    // 첫 기록이 7/8 → 7/1~7/7은 제외, 7/9·7/10만 무지출
    expect(noSpendDaysInMonth([txn('2026-07-08')], '2026-07', today)).toBe(2);
  });

  it('지난달에 기록이 있으면 이번 달은 1일부터 센다', () => {
    const today = new Date(2026, 6, 3);
    const txns = [txn('2026-06-15'), txn('2026-07-02')];

    expect(noSpendDaysInMonth(txns, '2026-07', today)).toBe(2);
  });
});

describe('currentStreak', () => {
  const today = new Date(2026, 6, 10);

  it('오늘 포함 연속 무지출을 센다', () => {
    expect(currentStreak([txn('2026-07-07')], today)).toBe(3);
  });

  it('기록이 없으면 0이다', () => {
    expect(currentStreak([], today)).toBe(0);
  });

  it('첫 기록 전의 날은 세지 않는다', () => {
    expect(currentStreak([txn('2026-07-09', { type: 'income' })], today)).toBe(2);
  });

  it('오늘 지출이 있어도 어제까지의 스트릭은 유지된다', () => {
    const txns = [txn('2026-07-10'), txn('2026-07-06')];

    expect(currentStreak(txns, today)).toBe(3);
  });

  it('어제 지출이 있으면 오늘 지출 시 0이다', () => {
    const txns = [txn('2026-07-10'), txn('2026-07-09')];

    expect(currentStreak(txns, today)).toBe(0);
  });
});

describe('noSpendDaysInMonth', () => {
  it('미래 날짜는 성공으로 세지 않는다', () => {
    const today = new Date(2026, 6, 3);

    // 첫 기록이 7/2 → 7/1은 앱을 쓰기 전. 7/3만 무지출. 남은 28일은 아직 오지 않았다.
    expect(noSpendDaysInMonth([txn('2026-07-02')], '2026-07', today)).toBe(1);
  });

  it('말일이 30일인 달의 경계를 정확히 센다', () => {
    const today = new Date(2026, 5, 30);

    expect(noSpendDaysInMonth([txn('2026-06-01')], '2026-06', today)).toBe(29);
  });
});

describe('weekProgress', () => {
  it('월요일 시작으로 주간 달성을 센다', () => {
    const today = new Date(2026, 6, 9); // 목요일
    const start = startOfWeek(today);
    const { done, achieved } = weekProgress([txn('2026-07-07')], start, today);

    expect(done).toHaveLength(7);
    expect(achieved).toBe(2); // 수·목 (화요일이 첫 기록, 월요일은 앱을 쓰기 전)
    expect(done.slice(4)).toEqual([false, false, false]); // 금·토·일은 미래
  });

  it('지출한 지난날과 앞으로 올 날을 나눈다', () => {
    const today = new Date(2026, 6, 9);
    const { spent } = weekProgress([txn('2026-07-07'), txn('2026-07-09')], startOfWeek(today), today, pendingDay([], today));

    expect(spent).toEqual([false, true, false, true, false, false, false]);
  });
});

describe('savedAmount', () => {
  it('평균 지출 × 무지출 일수', () => {
    expect(savedAmount(21_400, 12)).toBe(256_800);
  });

  it('음수는 0으로 막는다', () => {
    expect(savedAmount(-100, 3)).toBe(0);
  });
});

describe('noSpendSavings', () => {
  const spend = (date: string, amount: number): Transaction => ({
    id: date,
    type: 'expense',
    amount,
    categoryId: 'cafe',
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
  });

  it('쓴 날이 5일 미만이면 아낀 돈을 계산하지 않는다', () => {
    const txns = [spend('2026-07-05', 17_000), spend('2026-07-25', 55_000)];

    expect(noSpendSavings(txns, 26)).toBeNull();
  });

  it('쓴 날이 5일 이상이면 평균 × 무지출일로 계산한다', () => {
    const txns = [1, 2, 3, 4, 5].map((d) => spend(`2026-07-0${d}`, 10_000));

    expect(noSpendSavings(txns, 3)).toEqual({ amount: 30_000, spendingDays: 5 });
  });

  it('기록이 없으면 null', () => {
    expect(noSpendSavings([], 30)).toBeNull();
  });

  it('같은 날 여러 건은 하루로 센다', () => {
    const txns = [
      spend('2026-07-01', 1_000),
      { ...spend('2026-07-01', 2_000), id: 'b' },
      spend('2026-07-02', 3_000),
      spend('2026-07-03', 3_000),
      spend('2026-07-04', 3_000),
    ];

    expect(noSpendSavings(txns, 1)).toBeNull();
  });
});

describe('longestStreak', () => {
  const today = new Date(2026, 6, 20);

  it('첫 기록부터 오늘까지 가장 길었던 연속 무지출을 센다', () => {
    const txns = [txn('2026-07-01'), txn('2026-07-10'), txn('2026-07-18')];

    expect(currentStreak(txns, today)).toBe(2);
    expect(longestStreak(txns, today)).toBe(8);
  });

  it('지금 이어지는 스트릭이 가장 길면 그 값이다', () => {
    const txns = [txn('2026-07-01'), txn('2026-07-03')];

    expect(longestStreak(txns, today)).toBe(currentStreak(txns, today));
    expect(longestStreak(txns, today)).toBe(17);
  });

  it('첫 기록 전의 날은 세지 않는다', () => {
    expect(longestStreak([txn('2026-07-19')], today)).toBe(1);
  });
});

describe('noSpendKeysInMonth', () => {
  const today = new Date(2026, 11, 15);

  it('수입만 있는 날은 무지출이다', () => {
    const txns = [txn('2026-12-01'), txn('2026-12-10', { type: 'income', amount: 3_200_000 })];

    expect(noSpendKeysInMonth(txns, '2026-12', today).has('2026-12-10')).toBe(true);
  });

  it('수입과 지출이 같이 있는 날은 무지출이 아니다', () => {
    const txns = [
      txn('2026-12-01'),
      txn('2026-12-10', { type: 'income', amount: 50_000 }),
      txn('2026-12-10', { amount: 4_500 }),
    ];

    expect(noSpendKeysInMonth(txns, '2026-12', today).has('2026-12-10')).toBe(false);
  });

  it('오지 않은 날과 첫 기록 전은 넣지 않는다', () => {
    const keys = noSpendKeysInMonth([txn('2026-12-05')], '2026-12', today);

    expect(keys.has('2026-12-04')).toBe(false);
    expect(keys.has('2026-12-05')).toBe(false);
    expect(keys.has('2026-12-06')).toBe(true);
    expect(keys.has('2026-12-15')).toBe(true);
    expect(keys.has('2026-12-16')).toBe(false);
  });

  it('날 수는 noSpendDaysInMonth 와 같다', () => {
    const txns = [txn('2026-11-20'), txn('2026-12-03'), txn('2026-12-09', { type: 'income' })];

    expect(noSpendKeysInMonth(txns, '2026-12', today).size).toBe(
      noSpendDaysInMonth(txns, '2026-12', today),
    );
    expect(noSpendDaysInMonth(txns, '2026-12', today)).toBe(14);
  });

  it('기록이 하나도 없으면 비어 있다', () => {
    expect(noSpendKeysInMonth([], '2026-12', today).size).toBe(0);
  });
});

describe('오늘 확인 (pending)', () => {
  const today = new Date('2026-07-10T12:00:00');
  const history = [txn('2026-07-06'), txn('2026-07-07', { type: 'income' })];

  it('확인하지 않은 오늘은 지출이 없어도 무지출로 세지 않는다', () => {
    const pending = pendingDay([], today);

    expect(pending).toEqual({ key: '2026-07-10', since: null });
    expect(isNoSpendDay(history, '2026-07-10', pending)).toBe(false);
    expect(currentStreak(history, today, pending)).toBe(3);
    expect(weekProgress(history, startOfWeek(today), today, pending).achieved).toBe(3);
  });

  it('확인한 오늘은 무지출로 센다', () => {
    const pending = pendingDay(['2026-07-10'], today);

    expect(pending).toEqual({ key: null, since: '2026-07-10' });
    expect(isNoSpendDay(history, '2026-07-10', pending)).toBe(true);
    expect(currentStreak(history, today, pending)).toBe(4);
    expect(noSpendDaysInMonth(history, '2026-07', today, pending)).toBe(4);
  });

  it('확인한 뒤 지출을 기록하면 오늘은 다시 무지출이 아니다', () => {
    const pending = pendingDay(['2026-07-10'], today);
    const spent = [...history, txn('2026-07-10')];

    expect(isNoSpendDay(spent, '2026-07-10', pending)).toBe(false);
    expect(currentStreak(spent, today, pending)).toBe(3);
  });

  it('기록이 없으면 처음 확인한 날부터 센다', () => {
    const pending = pendingDay(['2026-07-09'], today);

    expect(currentStreak([], today, pending)).toBe(1);
    expect(weekProgress([], startOfWeek(today), today, pending).achieved).toBe(1);
    expect(currentStreak([], today, pendingDay(['2026-07-09', '2026-07-10'], today))).toBe(2);
  });

  it('어제 이전 날은 확인과 상관없다', () => {
    expect(isNoSpendDay(history, '2026-07-09', pendingDay([], today))).toBe(true);
  });
});
