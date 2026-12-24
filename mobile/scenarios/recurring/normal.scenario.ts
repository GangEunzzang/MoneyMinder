import { daysUntilBilling, isSettledThisMonth, nextBillingDate } from '@/entities/recurring/model';
import { nextAutoCharge } from '@/features/recurring/model/upcoming';
import { toDateKey } from '@/shared/lib/format';

import { savedOn } from '../server';
import {
  addRecurring,
  addSamples,
  autosOf,
  board,
  change,
  drop,
  guestPhone,
  lastDay,
  methodOf,
  recurring,
  recurringBody,
  recurringOf,
  savedNamed,
  thisMonth,
  today,
  user,
} from './helpers';

const isLastDay = today.getDate() === lastDay;

describe('고정지출 · 기본 흐름', () => {
  it('고정지출을 더하면 목록과 매월 합계에 들어가고 껐다 켜도 적은 그대로다', async () => {
    const phone = await guestPhone();
    const before = board(recurring(phone).items, today).total;
    const paymentMethodId = methodOf(phone, '국민카드').id;
    await addRecurring(phone, { name: '정수기', amount: 32_000, cycleDay: 14, categoryId: 'health', paymentMethodId, autoRecord: false, remindBeforeDays: 0 });

    for (let time = 0; time < 2; time += 1) {
      expect(board(recurring(phone).items, today).total).toBe(before + 32_000);
      expect(recurringOf(phone, '정수기')).toMatchObject({
        amount: 32_000, cycleDay: 14, categoryId: 'health', paymentMethodId, autoRecord: false, remindBeforeDays: 0,
      });
      await phone.open();
    }
  });

  it('결제일이 된 고정지출은 결제일 날짜에 금액 · 카테고리 · 결제수단까지 자동기록되고 여러 번 켜도 한 건이다', async () => {
    const phone = await guestPhone();
    const paymentMethodId = methodOf(phone, '국민카드').id;
    await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1, paymentMethodId });
    await addRecurring(phone, { name: '오늘 결제', amount: 7000, cycleDay: today.getDate() });
    for (let time = 0; time < 3; time += 1) await phone.open();

    expect(autosOf(phone, '월세')).toEqual([
      expect.objectContaining({
        type: 'expense', amount: 500_000, categoryId: 'living', paymentMethodId, date: `${thisMonth}-01`, source: 'recurring', autoRecorded: true,
      }),
    ]);
    expect(autosOf(phone, '오늘 결제').map((t) => t.date)).toEqual([toDateKey(today)]);
  });

  it('결제일이 아직 오지 않은 것과 자동기록을 끈 것은 내역에 들어가지 않는다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '말일 결제', cycleDay: 31 });
    await addRecurring(phone, { name: '직접 적는 것', cycleDay: 1, autoRecord: false });
    await phone.open();

    expect(autosOf(phone, '말일 결제')).toHaveLength(isLastDay ? 1 : 0);
    expect(autosOf(phone, '직접 적는 것')).toEqual([]);
  });

  it('자동기록을 껐다가 다시 켜면 이번 달 것이 한 번만 들어간다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '월세', cycleDay: 1, autoRecord: false });
    await phone.open();
    expect(autosOf(phone, '월세')).toEqual([]);
    await change(phone, '월세', { autoRecord: true });
    await phone.open();
    await change(phone, '월세', { autoRecord: false });
    await phone.open();
    await change(phone, '월세', { autoRecord: true });
    await phone.open();

    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('이번 달이 기록된 뒤 금액 · 결제일 · 이름을 고쳐도 지난 내역은 그대로고 하나 더 생기지 않는다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1 });
    await phone.open();
    await change(phone, '월세', { name: '새 월세', amount: 550_000, cycleDay: today.getDate() });
    await phone.open();

    expect(recurringOf(phone, '새 월세')).toMatchObject({ amount: 550_000, cycleDay: today.getDate() });
    expect(autosOf(phone, '월세').map((t) => [t.amount, t.date])).toEqual([[500_000, `${thisMonth}-01`]]);
    expect(autosOf(phone, '새 월세')).toEqual([]);
  });

  it('고정지출을 지우면 목록과 합계에서 빠지고 이미 기록된 내역은 남는다', async () => {
    const phone = await guestPhone();
    const before = board(recurring(phone).items, today).total;
    await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1 });
    await phone.open();
    await drop(phone, '월세');
    await phone.open();

    expect(recurringOf(phone, '월세')).toBeUndefined();
    expect(board(recurring(phone).items, today).total).toBe(before);
    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('목록의 전체 스위치로 자동기록과 알림을 끄고 켜면 모든 고정지출에 저장된다', async () => {
    const phone = await guestPhone();
    await addSamples(phone);
    const each = () => recurring(phone).items.map((r) => [r.autoRecord, r.remindBeforeDays]);
    for (const [on, days] of [[false, 0], [true, 3]] as const) {
      recurring(phone).items.forEach((r) => recurring(phone).update(r.id, { autoRecord: on }));
      await phone.quiet();
      recurring(phone).items.forEach((r) => recurring(phone).update(r.id, { remindBeforeDays: days }));
      await phone.quiet();
      await phone.open();

      expect(each()).toEqual([[on, days], [on, days], [on, days]]);
    }
  });

  it('직접 만든 카테고리를 지운 뒤에도 그 카테고리의 고정지출과 다른 고정지출이 모두 자동기록된다', async () => {
    const phone = await guestPhone();
    const { add, remove } = phone.app.category.useCategoryStore.getState();
    add({ label: '반려동물', icon: 'book', tint: 'mint', tintSoft: 'mintSoft' });
    await phone.quiet();
    const pet = phone.app.category.useCategoryStore.getState().categories.find((c) => c.label === '반려동물')!.id;
    await addRecurring(phone, { name: '펫보험', cycleDay: 1, categoryId: pet });
    await addRecurring(phone, { name: '월세', cycleDay: 1 });
    remove(pet);
    await phone.quiet();
    await phone.open();

    expect(autosOf(phone, '펫보험')).toHaveLength(1);
    expect(autosOf(phone, '월세')).toHaveLength(1);
    expect(await savedNamed(phone.guest()!, '펫보험')).toMatchObject([{ categoryType: 'EXPENSE' }]);
  });

  it('1일부터 31일까지 어느 결제일이든 앱과 서버가 같은 다음 결제일 · 남은 날 · 완료를 말한다', async () => {
    const me = await user();
    for (let cycleDay = 1; cycleDay <= 31; cycleDay += 1) await me.make('/recurrings', recurringBody({ cycleDay }), 'recurringId');
    const { data } = await me.ask<{ cycleDay: number; nextBillingDate: string; daysUntilBilling: number; settledThisMonth: boolean }[]>('GET', '/recurrings');
    const now = new Date();

    expect(data.map((r) => [r.cycleDay, r.nextBillingDate, r.daysUntilBilling, r.settledThisMonth])).toEqual(
      Array.from({ length: 31 }, (_, i) => ({ cycleDay: i + 1 })).map((r) => [
        r.cycleDay, toDateKey(nextBillingDate(r, now)), daysUntilBilling(r, now), isSettledThisMonth(r, now),
      ]),
    );
  });

  it('곧 결제와 이번 달 완료를 결제일로 나누고, 남은 돈은 곧 결제의 합이며 가까운 순서로 보인다', async () => {
    const phone = await guestPhone();
    await addSamples(phone);
    await addRecurring(phone, { name: '보험', amount: 30_000, cycleDay: 15, autoRecord: false });
    const { items } = recurring(phone);

    expect(board(items, new Date(2026, 5, 15))).toEqual({
      upcoming: ['보험', 'SKT 통신비'], settled: ['헬스장', '넷플릭스'], total: 201_000, remaining: 85_000, dday: 0,
    });
    expect(board(items, new Date(2026, 5, 16))).toEqual({
      upcoming: ['SKT 통신비'], settled: ['헬스장', '넷플릭스', '보험'], total: 201_000, remaining: 55_000, dday: 9,
    });
  });

  it('홈의 다음 자동기록은 자동기록을 켠 것 가운데 가장 가까운 것이고, 모두 끄면 없다', async () => {
    const phone = await guestPhone();
    await addSamples(phone);
    const on = (month: number, day: number) => nextAutoCharge(recurring(phone).items, new Date(2026, month, day));

    expect(on(5, 30)).toMatchObject({ recurring: { name: '넷플릭스' }, date: '2026-07-05', daysLeft: 5 });
    expect(on(5, 5)).toMatchObject({ recurring: { name: '넷플릭스' }, date: '2026-06-05', daysLeft: 0 });
    expect(on(5, 6)).toMatchObject({ recurring: { name: 'SKT 통신비' }, date: '2026-06-25', daysLeft: 19 });
    for (const { id } of recurring(phone).items) recurring(phone).update(id, { autoRecord: false });
    expect(on(5, 6)).toBeNull();
  });

  it('자동기록된 내역의 금액을 고치면 고정지출 금액은 그대로고 다시 켜도 고친 값이 남는다', async () => {
    const phone = await guestPhone();
    await addRecurring(phone, { name: '전기요금', amount: 40_000, cycleDay: 1 });
    await phone.open();
    phone.app.ledger.useLedger.getState().update(autosOf(phone, '전기요금')[0].id, { amount: 43_210 });
    await phone.quiet();
    await phone.open();

    expect(autosOf(phone, '전기요금').map((t) => t.amount)).toEqual([43_210]);
    expect(recurringOf(phone, '전기요금').amount).toBe(40_000);
    expect(await savedNamed(phone.guest()!, '전기요금')).toHaveLength(1);
    expect((await savedOn(phone.guest()!)).recurrings.find((r) => r.name === '전기요금')!.amount).toBe(40_000);
  });
});
