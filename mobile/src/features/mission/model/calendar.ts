import { toDateKey, type Transaction } from '@/entities/transaction/model';

import { firstDay, isNoSpendDay, noSpendDaysInMonth, type PendingDay } from './no-spend';

export type CalendarDay = {
  /** YYYY-MM-DD */
  key: string;
  day: number;
  /** 앞뒤 달의 날. 주 목표 계산에는 들어가지만 칠하지 않는다. */
  outside: boolean;
  /** 아직 오지 않은 날. */
  future: boolean;
  /** 첫 기록 전 — 「안 쓴 날」이 아니라 「앱을 안 쓴 날」. */
  beforeRecords: boolean;
  noSpend: boolean;
  today: boolean;
};

export type WeekGoal = {
  /** 그 주(월~일)의 무지출 일수. 앞뒤 달 날도 센다 — 미션의 한 주와 같게. */
  achieved: number;
  target: number;
  /** met: 목표를 채움 · missed: 끝난 주인데 못 채움 · running: 이번 주 · future · none: 첫 기록 전 주 */
  state: 'met' | 'missed' | 'running' | 'future' | 'none';
};

export type NoSpendCalendar = {
  weeks: { days: CalendarDay[]; goal: WeekGoal }[];
  /** 끝났거나 이미 목표를 채운 주. 진행 중이라 아직 못 채운 주는 빼고 센다. */
  weeksCounted: number;
  weeksMet: number;
  noSpend: number;
  /** 이번 달이면 지금 이어지는 일수, 지난 달이면 그 달 안의 가장 긴 연속. */
  streak: number;
  current: boolean;
};

function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);

  return copy;
}

/** 무지출 캘린더 한 달. 줄은 미션의 한 주와 같은 월요일 시작이다. */
export function noSpendCalendar(
  txns: readonly Transaction[],
  ym: string,
  today: Date,
  weeklyGoal: number,
  pending?: PendingDay,
): NoSpendCalendar {
  const [y, m] = ym.split('-').map(Number);
  const firstOfMonth = new Date(y, m - 1, 1);
  const lastOfMonth = new Date(y, m, 0);
  const todayKey = toDateKey(today);
  const first = firstDay(txns, pending);

  const start = addDays(firstOfMonth, -((firstOfMonth.getDay() + 6) % 7));
  const weeks: NoSpendCalendar['weeks'] = [];

  for (let cursor = start; cursor <= lastOfMonth; cursor = addDays(cursor, 7)) {
    const days: CalendarDay[] = [];
    let achieved = 0;

    for (let i = 0; i < 7; i += 1) {
      const d = addDays(cursor, i);
      const key = toDateKey(d);
      const future = key > todayKey;
      const beforeRecords = first == null || key < first;
      const noSpend = !future && !beforeRecords && isNoSpendDay(txns, key, pending);
      if (noSpend) achieved += 1;

      days.push({
        key,
        day: d.getDate(),
        outside: d.getMonth() !== m - 1,
        future,
        beforeRecords,
        noSpend,
        today: key === todayKey,
      });
    }

    const weekStartKey = days[0].key;
    const weekEndKey = days[6].key;
    let state: WeekGoal['state'];
    if (first == null || weekEndKey < first) state = 'none';
    else if (weekStartKey > todayKey) state = 'future';
    else if (achieved >= weeklyGoal) state = 'met';
    else if (weekEndKey >= todayKey) state = 'running';
    else state = 'missed';

    weeks.push({ days, goal: { achieved, target: weeklyGoal, state } });
  }

  const counted = weeks.filter((w) => w.goal.state === 'met' || w.goal.state === 'missed');
  const current = ym === todayKey.slice(0, 7);

  return {
    weeks,
    weeksCounted: counted.length,
    weeksMet: counted.filter((w) => w.goal.state === 'met').length,
    noSpend: noSpendDaysInMonth(txns, ym, today, pending),
    streak: current ? runningStreak(weeks, todayKey) : longestInMonth(weeks),
    current,
  };
}

function monthDays(weeks: NoSpendCalendar['weeks']): CalendarDay[] {
  return weeks.flatMap((w) => w.days).filter((d) => !d.outside);
}

function longestInMonth(weeks: NoSpendCalendar['weeks']): number {
  let longest = 0;
  let run = 0;
  for (const d of monthDays(weeks)) {
    run = d.noSpend ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  return longest;
}

/** 오늘 지출이 있으면 어제까지로 본다 — currentStreak 와 같은 규칙을 이 달 안에서. */
function runningStreak(weeks: NoSpendCalendar['weeks'], todayKey: string): number {
  const days = weeks.flatMap((w) => w.days).filter((d) => d.key <= todayKey);
  let i = days.length - 1;
  if (i >= 0 && days[i].today && !days[i].noSpend) i -= 1;
  let run = 0;
  while (i >= 0 && days[i].noSpend) {
    run += 1;
    i -= 1;
  }

  return run;
}

/** 맨 위 두 줄. 결론(주 목표를 몇 번 채웠나)을 먼저, 기준과 숫자는 둘째 줄에. */
export function calendarCopy(cal: NoSpendCalendar, month: number): { title: string; sub: string } {
  const goal = cal.weeks[0]?.goal.target ?? 0;
  const streak = cal.current ? `지금 ${cal.streak}일 연속` : `가장 길게 ${cal.streak}일 연속`;
  const sub = `한 주에 ${goal}일 목표 · ${month}월 무지출 ${cal.noSpend}일 · ${streak}`;

  if (cal.weeksCounted === 0) {
    const running = cal.weeks.find((w) => w.goal.state === 'running');
    if (running) {
      return { title: `이번 주 무지출 ${running.goal.achieved}일, 목표까지 ${goal - running.goal.achieved}일 남았어요`, sub };
    }

    return { title: `${month}월에는 끝난 주가 없어요`, sub };
  }

  return { title: `${cal.weeksCounted}주 중 ${cal.weeksMet}주 목표를 채웠어요`, sub };
}
