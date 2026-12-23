import { dueForReminder, nextBillingDate, paidFor, type Recurring } from '@/entities/recurring/model';
import { pendingAutoRecords } from '@/features/recurring/model/auto-record';
import { nextAutoCharge } from '@/features/recurring/model/upcoming';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { Phone } from '../phone';
import {
  addRecurring,
  autosOf,
  board,
  guestPhone,
  lastDay,
  long,
  onDate,
  phoneWithTabs,
  recurring,
  recurringOf,
  showTabs,
  thisMonth,
  today,
} from './helpers';

const item = (over: Partial<Recurring>): Recurring => ({
  id: '1', name: '월세', amount: 10_000, cycleDay: 31, categoryId: 'living', paymentMethodId: null,
  autoRecord: true, remindBeforeDays: 3, lastRecordedMonth: null, ...over,
});
const on = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);

  return new Date(y, m - 1, d, 12);
};
const next = (cycleDay: number, key: string) => toDateKey(nextBillingDate({ cycleDay }, on(key)));

describe('고정지출 · 날짜와 값의 경계', () => {
  it('29 · 30 · 31일 결제는 그 날이 없는 달에 말일로 당겨지고 다음 달에는 제 날짜로 돌아온다', () => {
    expect([29, 30, 31].map((day) => next(day, '2027-02-01'))).toEqual(['2027-02-28', '2027-02-28', '2027-02-28']);
    expect([28, 29, 30, 31].map((day) => next(day, '2028-02-01'))).toEqual(['2028-02-28', '2028-02-29', '2028-02-29', '2028-02-29']);
    expect(next(31, '2027-04-30')).toBe('2027-04-30');
    expect(next(31, '2027-03-01')).toBe('2027-03-31');
    expect(next(30, '2027-01-31')).toBe('2027-02-28');
  });

  it('12월 결제일이 지나면 다음 결제는 해를 넘긴 1월이고 D-day 도 그날까지 센다', () => {
    expect(next(5, '2026-12-05')).toBe('2026-12-05');
    expect(next(5, '2026-12-06')).toBe('2027-01-05');
    expect(nextAutoCharge([item({ cycleDay: 1 })], on('2026-12-31'))).toMatchObject({ date: '2027-01-01', daysLeft: 1 });
  });

  it('결제일 전날에는 기록하지 않고, 당일부터 기록하며, 말일로 당겨진 달에도 그 말일 날짜로 한 번이다', () => {
    const dates = (key: string, over: Partial<Recurring> = {}) => pendingAutoRecords([item(over)], on(key)).map((p) => p.transaction.date);

    expect(dates('2027-02-27')).toEqual([]);
    expect(dates('2027-02-28')).toEqual(['2027-02-28']);
    expect(dates('2027-02-28', { lastRecordedMonth: '2027-02' })).toEqual([]);
    expect(dates('2027-03-01', { lastRecordedMonth: '2027-02' })).toEqual([]);
    expect(dates('2027-01-01', { cycleDay: 1, lastRecordedMonth: '2026-12' })).toEqual(['2027-01-01']);
  });

  it('결제일 당일은 아직 곧 결제이고 다음 날 이번 달 완료로 옮겨 가며, 달이 바뀌면 다시 곧 결제다', () => {
    const place = (key: string) => board([item({ cycleDay: 31 })], on(key));

    expect(place('2027-02-28')).toMatchObject({ upcoming: ['월세'], settled: [], remaining: 10_000, dday: 0 });
    expect(place('2027-03-01')).toMatchObject({ upcoming: ['월세'], settled: [], dday: 30 });
    expect(board([item({ cycleDay: 5 })], on('2026-12-06'))).toMatchObject({ upcoming: [], settled: ['월세'], remaining: 0 });
    expect(board([item({ cycleDay: 5 })], on('2027-01-01'))).toMatchObject({ upcoming: ['월세'], settled: [], dday: 4 });
  });

  it('결제 전 알림은 정한 날부터 전날까지만 해당되고, 해를 넘겨도 맞고, 0일이면 없다', () => {
    const due = (key: string, over: Partial<Recurring> = {}) => dueForReminder(item({ cycleDay: 2, ...over }), on(key));

    expect(['2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02'].map((key) => due(key))).toEqual([false, true, true, false]);
    expect(due('2027-01-01', { remindBeforeDays: 0 })).toBe(false);
  });

  it('말일 결제인 고정지출은 이번 달 말일에 앱과 서버 모두 31일로 저장된 채 말일로 계산된다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '말일', cycleDay: 31 });
    await phone.open();

    expect(recurringOf(phone, '말일').cycleDay).toBe(31);
    expect(toDateKey(nextBillingDate(recurringOf(phone, '말일'), today))).toBe(`${thisMonth}-${lastDay}`);
  });

  it('255자 · 이모지 이름과 1원 · 아주 큰 금액도 고정지출과 자동기록에 그대로 남는다', async () => {
    const phone = await guestPhone();
    const rows = [[long(255), 1], ['👨‍👩‍👧‍👦 보험 💊', 999_999_999_999], [`"관리비" <b>&amp;</b> %_\\`, 12_345]] as const;
    for (const [name, amount] of rows) await addRecurring(phone, { name, amount, cycleDay: 1 });
    await phone.open();

    for (const [name, amount] of rows) {
      expect(recurringOf(phone, name).amount).toBe(amount);
      expect(autosOf(phone, name).map((t) => t.amount)).toEqual([amount]);
    }
  });

  it('이름 · 금액 · 결제일이 똑같은 고정지출 두 개를 서버에 닿기 전에 만들어도 둘 다 올라가고 따로 기록된다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    for (const id of ['twin-a', 'twin-b']) await addRecurring(phone, { id, name: '가족 구독', cycleDay: 1 });
    phone.network = 'on';
    await phone.open();
    await phone.open();

    expect(recurring(phone).items.filter((r) => r.name === '가족 구독')).toHaveLength(2);
    expect(autosOf(phone, '가족 구독')).toHaveLength(2);
  });

  it('고정지출을 모두 지운 폰은 껐다 켜도 빈 채고 합계 · 남은 돈 · 다음 자동기록이 비어 있다', async () => {
    const phone = await guestPhone();
    for (const { id } of recurring(phone).items) recurring(phone).remove(id);
    await phone.quiet();
    await phone.open();
    const { items } = recurring(phone);

    expect(board(items, today)).toEqual({ upcoming: [], settled: [], total: 0, remaining: 0, dday: null });
    expect(nextAutoCharge(items, today)).toBeNull();
  });

  it('연결 없이 달이 바뀌어도 새 달 결제일이 지난 것만 새 달 날짜로 한 번 기록된다', async () => {
    const phone = phoneWithTabs();
    await phone.open();
    await addRecurring(phone, { name: '월세', cycleDay: 5 });
    await addRecurring(phone, { name: '보험', cycleDay: 20 });
    await phone.open();
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 10, 12);
    const key = toDateKey(nextMonth).slice(0, 7);
    phone.network = 'off';
    await onDate(nextMonth, async () => {
      for (let time = 0; time < 2; time += 1) {
        await phone.open();
        await showTabs(phone);
      }
    });
    const inNextMonth = (name: string) => autosOf(phone, name).map((t) => t.date).filter((date) => date.startsWith(key));

    expect(inNextMonth('월세')).toEqual([`${key}-05`]);
    expect(inNextMonth('보험')).toEqual([]);
  });

  it('결제일 뒤로 앱을 켜지 않고 달을 넘겨도 지난달 결제가 내역에서 빠지지 않는다 (#325)', async () => {
    const phone = phoneWithTabs();
    await phone.open();
    await addRecurring(phone, { name: '보험', cycleDay: 20 });
    phone.app.recurring.useRecurring.setState((s) => ({
      items: s.items.map((r) => (r.name === '보험' ? { ...r, lastRecordedMonth: thisMonth } : r)),
    }));
    phone.network = 'off';
    const missed = toDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 20));
    await onDate(new Date(today.getFullYear(), today.getMonth() + 2, 3, 12), async () => {
      await phone.open();
      await showTabs(phone);
    });

    expect(autosOf(phone, '보험').map((t) => t.date)).toContain(missed);
  });

  it('지난달부터 있던 고정지출은 앱을 켜지 않은 지난달 것까지 서버가 채우고, 그 회차를 지우면 다시 켜도 생기지 않는다', async () => {
    const phone = await guestPhone();
    const month = monthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
    await addRecurring(phone, { name: '보험', cycleDay: 1, recordFrom: month });
    await phone.open();
    expect(autosOf(phone, '보험').map((t) => t.date).sort()).toEqual([`${month}-01`, `${thisMonth}-01`]);

    const past = autosOf(phone, '보험').find((t) => t.date.startsWith(month))!;
    phone.app.ledger.useLedger.getState().remove(past.id);
    await phone.quiet();
    await phone.open();
    expect(autosOf(phone, '보험').map((t) => t.date)).toEqual([`${thisMonth}-01`]);
  });

  it('끊긴 채 기기가 적은 회차를 지우고 연결하면 서버가 그 회차를 다시 적지 않는다', async () => {
    const phone = phoneWithTabs();
    phone.network = 'off';
    await phone.open();
    await addRecurring(phone, { name: '보험', cycleDay: 1 });
    await phone.open();
    await showTabs(phone);
    phone.app.ledger.useLedger.getState().remove(autosOf(phone, '보험')[0].id);
    phone.network = 'on';
    await phone.open();

    expect(autosOf(phone, '보험')).toEqual([]);
  });

  it('이름을 고쳐도 그 전에 자동기록된 결제가 이 고정지출의 것으로 이어진다 (#325)', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '보험', cycleDay: 1 });
    await phone.open();
    recurring(phone).update(recurringOf(phone, '보험').id, { name: '새 보험' });
    await phone.quiet();
    await phone.open();

    expect(phone.records.filter((t) => paidFor(recurringOf(phone, '새 보험'), t)).map((t) => t.merchant)).toEqual(['보험']);
  });
});
