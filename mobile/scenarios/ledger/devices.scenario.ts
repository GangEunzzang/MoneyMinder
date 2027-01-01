import type { NewTransaction } from '@/entities/transaction/model';
import { toDateKey } from '@/shared/lib/format';

import { Person } from '../phone';
import { savedOn } from '../server';
import {
  edit,
  erase,
  eraseOnScreen,
  expectRows,
  ledger,
  methodId,
  recordOf,
  signedInPhone,
  thisMonth,
  today,
  totals,
  twoPhones,
  undo,
} from './helpers';

const now = new Date();
const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

describe('여러 기기의 기록', () => {
  it('한 폰에서 적고 고치고 지운 것이 다른 폰을 다시 켜면 그대로 보인다', async () => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '남길 것' });
    await first.record({ amount: 2000, merchant: '고칠 것' });
    await first.record({ amount: 3000, merchant: '지울 것' });
    await second.open();
    expect(second.merchants).toEqual(['고칠 것', '남길 것', '지울 것']);

    await edit(first, '고칠 것', { amount: 2500, memo: '고쳤다', categoryId: 'travel', date: `${thisMonth}-01` });
    await erase(first, '지울 것');
    await second.open();

    expect(second.merchants).toEqual(['고칠 것', '남길 것']);
    expect(recordOf(second, '고칠 것')).toMatchObject({
      amount: 2500, memo: '고쳤다', categoryId: 'travel', date: `${thisMonth}-01`,
    });
    expect((await savedOn(person.account!)).records).toHaveLength(2);
  });

  it('한 폰에서 기록을 전부 지우면 다른 폰에서도 전부 사라진다', async () => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '하나' });
    await first.record({ amount: 2000, merchant: '둘' });
    await second.open();
    for (const { id } of first.records) ledger(first).remove(id);
    await first.quiet();
    await second.open();
    await first.open();

    expect(second.records).toEqual([]);
    expect(first.records).toEqual([]);
    const saved = await savedOn(person.account!);
    expect([...saved.records, ...saved.autoRecords]).toEqual([]);
  });

  it('같은 기록을 두 폰이 따로 고치면 나중에 고친 값 하나로 모인다', async () => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '점심' });
    await second.open();
    await edit(first, '점심', { amount: 1500 });
    await edit(second, '점심', { amount: 1800 });
    await first.open();
    await second.open();

    expect(first.records.filter((t) => t.merchant === '점심').map((t) => t.amount)).toEqual([1800]);
    expect(second.records.filter((t) => t.merchant === '점심').map((t) => t.amount)).toEqual([1800]);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it.each(['지운 뒤 고치면', '고친 뒤 지우면'])('한 폰은 지우고 다른 폰은 고칠 때, %s 지운 것이 되살아나지 않는다', async (order) => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '점심' });
    await second.open();
    if (order === '지운 뒤 고치면') {
      await erase(first, '점심');
      await edit(second, '점심', { amount: 1800 });
    } else {
      await edit(second, '점심', { amount: 1800 });
      await erase(first, '점심');
    }
    await first.open();
    await second.open();

    expect(first.merchants).toEqual([]);
    expect(second.merchants).toEqual([]);
    expect((await savedOn(person.account!)).records).toEqual([]);
  });

  it('두 폰이 같은 순간에 똑같은 금액을 각각 적으면 둘 다 남는다', async () => {
    const { person, first, second } = await twoPhones();
    await Promise.all([
      first.record({ amount: 4500, merchant: '카페' }),
      second.record({ amount: 4500, merchant: '카페' }),
    ]);
    await Promise.all([first.open(), second.open()]);

    expect(first.merchants).toEqual(['카페', '카페']);
    expect(second.merchants).toEqual(['카페', '카페']);
    expect((await savedOn(person.account!)).records).toHaveLength(2);
  });

  it.each([20, 21, 45])('서버에 기록이 딱 %i건이어도 새 폰에서 빠짐없이 한 번씩 보인다', async (count) => {
    const person = new Person();
    const first = await signedInPhone(person);
    for (const { id } of first.records) ledger(first).remove(id);
    await first.quiet();
    for (let n = 1; n <= count; n += 1) {
      ledger(first).add({
        type: 'expense', amount: n, categoryId: 'food', paymentMethodId: null, merchant: `가게 ${n}`, date: today,
      });
    }
    await first.quiet();
    const second = await signedInPhone(person);
    await first.open();
    const all = Array.from({ length: count }, (_, i) => i + 1);

    for (const phone of [first, second]) {
      expect(phone.records.map((t) => t.amount).sort((a, b) => a - b)).toEqual(all);
    }
  });

  const rows: (Partial<NewTransaction> & { amount: number; merchant: string })[] = [
    { merchant: '1원', amount: 1 },
    { merchant: '아주 큰 금액', amount: Number.MAX_SAFE_INTEGER },
    { merchant: '월급', amount: 3_000_000, type: 'income', categoryId: 'salary' },
    { merchant: '기타 수입', amount: 5000, type: 'income', categoryId: 'etc' },
    { merchant: '기타 지출', amount: 5000, categoryId: 'etc' },
    { merchant: '👨‍👩‍👧‍👦 가족식당 🍜', amount: 100, memo: '🎉 생일 👍🏽' },
    { merchant: `"따옴표" 'x' <b>&amp;</b> %_\\`, amount: 100, memo: `'); DROP TABLE account_book;-- {"a":1}\n둘째 줄\t탭` },
    { merchant: '', amount: 777, memo: '가게 이름 없음' },
    { merchant: '긴 메모', amount: 100, memo: '가'.repeat(255) },
    { merchant: '오래된 날', amount: 100, date: '1999-12-31' },
    { merchant: '윤일', amount: 100, date: '2024-02-29' },
    { merchant: '먼 앞날', amount: 100, date: '2099-01-01' },
    { merchant: '이달 첫날', amount: 100, date: `${thisMonth}-01` },
    { merchant: '이달 말일', amount: 100, date: `${thisMonth}-${lastDay}` },
    { merchant: '지난달 말일', amount: 100, date: toDateKey(new Date(now.getFullYear(), now.getMonth(), 0)) },
  ];

  it('큰 금액 · 이모지 · 특수문자 · 긴 메모 · 과거와 미래 날짜 · 기타 수입이 다른 폰에서 한 글자도 바뀌지 않는다', async () => {
    const { first, second } = await twoPhones();
    for (const row of rows) await first.record(row);
    await second.open();
    await first.open();
    const wanted = rows
      .map((r) => ({ type: 'expense', categoryId: 'food', memo: '', date: today, ...r }))
      .sort((a, b) => a.merchant.localeCompare(b.merchant));

    for (const phone of [first, second]) {
      const seen = phone.records
        .filter((t) => t.source !== 'recurring')
        .map(({ merchant, amount, type, categoryId, memo, date }) => ({ merchant, amount, type, categoryId, memo, date }))
        .sort((a, b) => a.merchant.localeCompare(b.merchant));
      expect(seen).toEqual(wanted);
    }
    expect(first.refused).toEqual([]);
  });

  it('기타 지출을 수입으로, 다시 지출로 바꿔도 다른 폰에 바꾼 대로 보인다', async () => {
    const { first, second } = await twoPhones();
    await first.record({ amount: 5000, merchant: '중고거래', categoryId: 'etc' });
    await edit(first, '중고거래', { type: 'income' });
    await second.open();
    expect(recordOf(second, '중고거래')).toMatchObject({ type: 'income', categoryId: 'etc' });
    await edit(second, '중고거래', { type: 'expense' });
    await first.open();

    expect(recordOf(first, '중고거래')).toMatchObject({ type: 'expense', categoryId: 'etc' });
  });

  it('메모를 256자 넘게 적어도 다른 폰에 보이고 로그아웃할 수 있다', async () => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '긴 메모', memo: '가'.repeat(256) });
    await second.open();

    expect((await savedOn(person.account!)).records).toHaveLength(1);
    expect(second.merchants).toEqual(['긴 메모']);
    expect(await first.logout()).toBe(0);
  });

  /** 고정지출 예시(#301)의 자동기록까지 지운, 같은 계정의 두 폰. */
  async function twoEmptyPhones() {
    const { person, first, second } = await twoPhones();
    for (const { id } of first.records) ledger(first).remove(id);
    await first.quiet();
    await second.open();

    return { account: person.account!, first, second };
  }

  it('한 폰에서 지웠다 되돌린 기록은 다른 폰에서도 한 건이다', async () => {
    const { account, first, second } = await twoEmptyPhones();
    await first.record({ amount: 4500, merchant: '점심', memo: '김밥' });
    await second.open();
    await eraseOnScreen(first, '점심');
    await undo(first);
    await second.open();
    await first.open();

    await expectRows(second, [`점심|4500|${today}|김밥`], account);
    await expectRows(first, [`점심|4500|${today}|김밥`], account);
  });

  it('두 폰이 같은 기록을 같은 순간에 지워도 두 폰과 서버에서 모두 사라진다', async () => {
    const { account, first, second } = await twoEmptyPhones();
    await first.record({ amount: 4500, merchant: '점심' });
    await second.open();
    await Promise.all([erase(first, '점심'), erase(second, '점심')]);
    await Promise.all([first.open(), second.open()]);

    await expectRows(first, [], account);
    await expectRows(second, [], account);
    expect(ledger(second).removedIds).toEqual([]);
  });

  it('두 폰이 끊긴 채 각자 적은 기록은 같은 순간에 다시 켜도 모두 한 건씩 모인다', async () => {
    const { account, first, second } = await twoEmptyPhones();
    first.network = 'off';
    second.network = 'off';
    await first.record({ amount: 1000, merchant: '아침' });
    await first.record({ amount: 2000, merchant: '점심' });
    await second.record({ amount: 3000, merchant: '저녁' });
    first.network = 'on';
    second.network = 'on';
    await Promise.all([first.open(), second.open()]);
    await Promise.all([first.open(), second.open()]);
    const all = [`아침|1000|${today}|`, `점심|2000|${today}|`, `저녁|3000|${today}|`];

    await expectRows(first, all, account);
    await expectRows(second, all, account);
  });

  it('끊긴 폰에서 지운 기록을 그사이 다른 폰이 고쳤어도, 연결되면 지워진다', async () => {
    const { account, first, second } = await twoEmptyPhones();
    await first.record({ amount: 4500, merchant: '점심' });
    await second.open();
    first.network = 'off';
    await erase(first, '점심');
    await edit(second, '점심', { amount: 5000 });
    first.network = 'on';
    await first.open();
    await second.open();

    await expectRows(first, [], account);
    await expectRows(second, [], account);
  });

  it('한 폰에서 적은 수입과 지출이 다른 폰의 내역 합계에도 똑같이 들어간다', async () => {
    const { first, second } = await twoEmptyPhones();
    await first.record({ amount: 12_000, merchant: '점심', paymentMethodId: methodId(first, '국민카드') });
    await first.record({ amount: 300_000, merchant: '월급', type: 'income', categoryId: 'salary' });
    await second.open();

    expect(await totals(second)).toEqual({ spend: '12,000원', income: '300,000원' });
    expect(await totals(second)).toEqual(await totals(first));
  });
});
