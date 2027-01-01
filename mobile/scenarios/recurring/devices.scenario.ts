import { toDateKey } from '@/shared/lib/format';

import { Person, type Phone } from '../phone';
import { savedOn } from '../server';
import {
  addRecurring,
  addSamples,
  autosOf,
  change,
  drop,
  forgetStamp,
  lastDay,
  ledger,
  methodOf,
  methods,
  onDate,
  phoneWithTabs,
  recordOf,
  recurring,
  recurringBody,
  recurringOf,
  savedNamed,
  showTabs,
  signedInPhone,
  thisMonth,
  today,
  twoPhones,
  user,
} from './helpers';

async function twoPhonesWithSamples() {
  const both = await twoPhones();
  await addSamples(both.first);
  await both.second.open();

  return both;
}

const names = (phone: Phone) => recurring(phone).items.map((r) => r.name).sort();

describe('고정지출 · 여러 기기', () => {
  it('더하고 고치고 지운 것이 다른 폰에 그대로 보인다', async () => {
    const { first, second } = await twoPhonesWithSamples();
    await addRecurring(first, { name: '정수기', amount: 32_000, cycleDay: 31, autoRecord: false, paymentMethodId: methodOf(first, '국민카드').id });
    await second.open();
    expect(recurringOf(second, '정수기')).toMatchObject({
      amount: 32_000, cycleDay: 31, categoryId: 'living', autoRecord: false, paymentMethodId: methodOf(second, '국민카드').id,
    });

    recurring(first).update(recurringOf(first, '정수기').id, { amount: 29_000, remindBeforeDays: 0, categoryId: 'health' });
    recurring(first).remove(recurringOf(first, '헬스장').id);
    await first.quiet();
    await second.open();

    expect(names(second)).toEqual(['SKT 통신비', '넷플릭스', '정수기']);
    expect(recurringOf(second, '정수기')).toMatchObject({ amount: 29_000, remindBeforeDays: 0, categoryId: 'health' });
  });

  it('고정지출을 전부 지우면 다른 폰에서도 전부 사라진다 (#315)', async () => {
    const { person, first, second } = await twoPhonesWithSamples();
    for (const { id } of recurring(first).items) recurring(first).remove(id);
    await first.quiet();
    expect((await savedOn(person.account!)).recurrings).toEqual([]);
    await second.open();

    expect(recurring(second).items).toEqual([]);
  });

  it('고정지출과 결제수단을 전부 지운 계정으로 새 폰에서 로그인하면 예시가 내 것처럼 나타나지 않는다 (#315)', async () => {
    const person = new Person();
    const first = await signedInPhone(person);
    await addSamples(first);
    for (const { id } of recurring(first).items) recurring(first).remove(id);
    for (const { id } of first.methods) methods(first).remove(id);
    await first.quiet();
    const second = await signedInPhone(person);

    expect(names(second)).toEqual([]);
    expect(second.methods.map((m) => m.name)).toEqual([]);
  });

  it('두 폰을 동시에 여러 번 켜도 결제일이 된 것만 한 달에 한 번 기록된다', async () => {
    const { person, first, second } = await twoPhones();
    await addRecurring(first, { name: '지난 결제', cycleDay: 1 });
    await addRecurring(first, { name: '오늘 결제', cycleDay: today.getDate() });
    await addRecurring(first, { name: '말일 결제', cycleDay: 31 });
    await addRecurring(first, { name: '자동기록 끔', cycleDay: 1, autoRecord: false });
    await Promise.all([first.open(), second.open()]);
    await Promise.all([first.open(), second.open()]);
    const count = (name: string, rows: { merchant: string | null }[]) => rows.filter((r) => r.merchant === name).length;
    const { autoRecords } = await savedOn(person.account!);
    const due = { '지난 결제': 1, '오늘 결제': 1, '말일 결제': today.getDate() === lastDay ? 1 : 0, '자동기록 끔': 0 };

    for (const [name, times] of Object.entries(due)) {
      expect([name, count(name, autoRecords)]).toEqual([name, times]);
      expect([name, count(name, first.records)]).toEqual([name, times]);
      expect([name, count(name, second.records)]).toEqual([name, times]);
    }
    expect(recordOf(second, '오늘 결제').date).toBe(toDateKey(today));
    expect(recordOf(second, '지난 결제').date).toBe(`${thisMonth}-01`);
  });

  it('자동으로 적힌 고정지출 기록을 지우면 다른 폰을 켜도 다시 생기지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    await addRecurring(first, { name: '지난 결제', cycleDay: 1 });
    await first.open();
    await second.open();
    ledger(first).remove(recordOf(first, '지난 결제').id);
    await first.quiet();
    await second.open();
    await first.open();

    expect(recordOf(first, '지난 결제')).toBeUndefined();
    expect(recordOf(second, '지난 결제')).toBeUndefined();
    expect((await savedOn(person.account!)).autoRecords.filter((r) => r.merchant === '지난 결제')).toEqual([]);
  });

  it('이미 적은 거래를 고정지출로 등록하면 이번 달 기록이 하나 더 생기지 않는다 (#313)', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await phone.record({ amount: 32_000, merchant: '정수기' });
    await addRecurring(phone, { name: '정수기', amount: 32_000, cycleDay: today.getDate(), lastRecordedMonth: thisMonth });
    await phone.open();

    expect(phone.records.filter((t) => t.merchant === '정수기')).toHaveLength(1);
    const saved = await savedOn(person.account!);
    expect([...saved.records, ...saved.autoRecords].filter((r) => r.merchant === '정수기')).toHaveLength(1);
  });

  it('고정지출 자동기록이 동시에 돌아도 이번 달 한 건이다', async () => {
    const me = await user();
    await me.make('/recurrings', recurringBody({ autoRecord: true }), 'recurringId');
    await me.make('/recurrings', recurringBody({ autoRecord: true, name: '통신비' }), 'recurringId');
    const got = await Promise.all(Array.from({ length: 10 }, () => me.ask('POST', '/recurrings/auto-record')));

    expect(got.map((a) => a.status)).toEqual(Array(10).fill(200));
    expect((await savedOn(me.account)).autoRecords.map((r) => r.merchant).sort()).toEqual(['월세', '통신비']);
  });

  it('한 폰에서 지운 고정지출을 다른 폰이 모르고 고쳐도 되살아나거나 기록되지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    await addRecurring(first, { name: '월세', cycleDay: 1, autoRecord: false });
    await second.open();
    await drop(first, '월세');
    await change(second, '월세', { autoRecord: true });
    await Promise.all([first.open(), second.open()]);

    expect([names(first), names(second)].map((list) => list.includes('월세'))).toEqual([false, false]);
    expect(await savedNamed(person.account!, '월세')).toEqual([]);
  });

  it('한 폰에서 자동기록을 끄면 그 뒤에 켠 다른 폰도 이번 달 것을 기록하지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    await addRecurring(first, { name: '월세', cycleDay: 1 });
    await change(first, '월세', { autoRecord: false });
    await second.open();

    expect(recurringOf(second, '월세').autoRecord).toBe(false);
    expect(await savedNamed(person.account!, '월세')).toEqual([]);
  });

  it('한 폰에서 고친 금액은 다른 폰이 모르고 알림 스위치를 눌러도 옛 금액으로 돌아가지 않는다 (#325)', async () => {
    const { first, second } = await twoPhonesWithSamples();
    await change(first, '넷플릭스', { amount: 13_500 });
    await change(second, '넷플릭스', { remindBeforeDays: 0 });
    await first.open();

    expect(recurringOf(first, '넷플릭스')).toMatchObject({ amount: 13_500, remindBeforeDays: 0 });
  });

  it('연결 없이 대신 적은 자동기록을 달이 바뀐 뒤 올려도 다른 폰에서 이미 기록된 결제와 두 건이 되지 않는다 (#325)', async () => {
    const person = new Person();
    const first = phoneWithTabs();
    await first.open();
    await first.login(person);
    await addRecurring(first, { name: '월세', cycleDay: 1 });
    first.network = 'off';
    await first.open();
    forgetStamp(first, '월세');
    await showTabs(first);
    expect(autosOf(first, '월세')).toHaveLength(1);
    await signedInPhone(person);
    expect(await savedNamed(person.account!, '월세')).toHaveLength(1);

    first.network = 'on';
    await onDate(new Date(today.getFullYear(), today.getMonth() + 1, 10, 12), () => first.open());

    expect(first.connected).toBe(true);
    expect(await savedNamed(person.account!, '월세')).toHaveLength(1);
  });
});
