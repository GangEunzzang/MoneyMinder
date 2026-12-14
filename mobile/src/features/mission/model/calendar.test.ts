import type { Transaction } from '@/entities/transaction/model';

import { calendarCopy, noSpendCalendar } from './calendar';

function spend(date: string): Transaction {
  return {
    id: date,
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
  };
}

// 2026-12: 1일이 화요일. 첫 줄은 11/30(월)부터.
const TODAY = new Date(2026, 11, 10); // 목요일

function spendEveryDayExcept(from: string, to: string, quiet: string[]): Transaction[] {
  const out: Transaction[] = [];
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (d <= end) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!quiet.includes(key)) out.push(spend(key));
    d.setDate(d.getDate() + 1);
  }

  return out;
}

describe('noSpendCalendar', () => {
  const txns = spendEveryDayExcept('2026-11-01', '2026-12-10', [
    '2026-11-30',
    '2026-12-02',
    '2026-12-03',
    '2026-12-09',
  ]);

  it('줄은 월요일 시작이고 앞뒤 달 날을 outside 로 채운다', () => {
    const cal = noSpendCalendar(txns, '2026-12', TODAY, 2);
    expect(cal.weeks[0].days[0]).toMatchObject({ key: '2026-11-30', outside: true });
    expect(cal.weeks[0].days[1]).toMatchObject({ key: '2026-12-01', outside: false });
    expect(cal.weeks.every((w) => w.days.length === 7)).toBe(true);
    expect(cal.weeks[cal.weeks.length - 1].days[6].key >= '2026-12-31').toBe(true);
  });

  it('주 목표는 앞 달 날까지 센 한 주 전체로 판정한다', () => {
    const cal = noSpendCalendar(txns, '2026-12', TODAY, 2);
    // 11/30 · 12/2 · 12/3 = 3일
    expect(cal.weeks[0].goal).toMatchObject({ achieved: 3, state: 'met' });
  });

  it('이번 주는 채우기 전까지 running, 다음 주는 future', () => {
    const cal = noSpendCalendar(txns, '2026-12', TODAY, 2);
    expect(cal.weeks[1].goal).toMatchObject({ achieved: 1, state: 'running' });
    expect(cal.weeks[2].goal.state).toBe('future');
  });

  it('진행 중인 주는 세지 않는다', () => {
    const cal = noSpendCalendar(txns, '2026-12', TODAY, 2);
    expect(cal.weeksCounted).toBe(1);
    expect(cal.weeksMet).toBe(1);
  });

  it('미래 날과 첫 기록 전 날을 무지출로 치지 않는다', () => {
    const cal = noSpendCalendar(txns, '2026-12', TODAY, 2);
    const day31 = cal.weeks.flatMap((w) => w.days).find((d) => d.key === '2026-12-31');
    expect(day31).toMatchObject({ future: true, noSpend: false });

    const oct = noSpendCalendar(txns, '2026-10', TODAY, 2);
    expect(oct.weeks.flatMap((w) => w.days).some((d) => d.noSpend)).toBe(false);
    expect(oct.weeks[0].goal.state).toBe('none');
  });

  it('이번 달은 지금 이어지는 연속, 지난 달은 그 달 안의 가장 긴 연속', () => {
    expect(noSpendCalendar(txns, '2026-12', TODAY, 2)).toMatchObject({ current: true, streak: 1 });
    expect(noSpendCalendar(txns, '2026-11', TODAY, 2)).toMatchObject({ current: false, streak: 1 });
  });

  it('오늘 지출이 있으면 어제까지로 이어서 센다', () => {
    const noToday = txns.filter((t) => t.date !== '2026-12-10');
    // 12/9 · 12/10 무지출 → 2일
    expect(noSpendCalendar(noToday, '2026-12', TODAY, 2).streak).toBe(2);
  });
});

describe('calendarCopy', () => {
  const txns = spendEveryDayExcept('2026-11-01', '2026-12-10', ['2026-11-30', '2026-12-02', '2026-12-03']);

  it('끝난 주가 있으면 몇 주 중 몇 주를 채웠는지 먼저 말한다', () => {
    const copy = calendarCopy(noSpendCalendar(txns, '2026-12', TODAY, 2), 12);
    expect(copy.title).toBe('1주 중 1주 목표를 채웠어요');
    expect(copy.sub).toBe('한 주에 2일 목표 · 12월 무지출 2일 · 지금 0일 연속');
  });

  it('지난 달은 가장 긴 연속을 말한다', () => {
    const copy = calendarCopy(noSpendCalendar(txns, '2026-11', TODAY, 2), 11);
    expect(copy.sub).toContain('가장 길게 1일 연속');
  });

  it('끝난 주가 없으면 이번 주 남은 일수를 말한다', () => {
    const first = [spend('2026-12-08'), spend('2026-12-10')];
    const copy = calendarCopy(noSpendCalendar(first, '2026-12', TODAY, 2), 12);
    expect(copy.title).toBe('이번 주 무지출 1일, 목표까지 1일 남았어요');
  });
});
