import { applyFilter, EMPTY } from '@/entities/filter/store';
import { calendarMonth, defaultPick } from '@/entities/transaction/calendarMonth';
import { type Transaction, transactionSchema } from '@/entities/transaction/model';
import { shopHistory } from '@/entities/transaction/shopHistory';
import { shiftMonth, toDateKey } from '@/shared/lib/format';

import { Person } from '../phone';
import { savedOn } from '../server';
import {
  daysAgo,
  expectRows,
  lastMonth,
  newPhone,
  openPage,
  record,
  recordOf,
  spent,
  thisMonth,
  today,
  totals,
  User,
  write,
} from './helpers';

const heading = (ym: string) => `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5))}월`;
const lastDayOf = (ym: string) => toDateKey(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0));

const row = (id: string, date: string, amount = 1000, over: Partial<Transaction> = {}): Transaction =>
  transactionSchema.parse({ id, type: 'expense', amount, categoryId: 'food', paymentMethodId: null, date, ...over });

describe('금액과 글자의 끝', () => {
  it('금액이 0이면 저장하기를 눌러도 닫히지 않고 안내가 뜨며, 폰에도 서버에도 남지 않는다', async () => {
    const phone = await newPhone();
    const page = await openPage(phone, '/add');
    await page.press('00', '0', '저장하기');

    expect(page.texts).toEqual(expect.arrayContaining(['0원', '금액을 입력해 주세요']));
    expect(page.left).toBeUndefined();
    await page.press('5');
    expect(page.texts).not.toContain('금액을 입력해 주세요');
    page.close();
    await expectRows(phone, []);
  });

  it('숫자판은 열두 자리까지만 받고, 그 끝 금액 두 건의 합계도 정확하다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 9_999_999_999_999, merchant: '하나' });
    await write(phone, { amount: 999_999_999_999, merchant: '둘' });

    expect(phone.records.map((t) => t.amount)).toEqual([999_999_999_999, 999_999_999_999]);
    expect((await totals(phone)).spend).toBe('1,999,999,999,998원');
    await phone.open();
    await expectRows(phone, [`하나|999999999999|${today}|`, `둘|999999999999|${today}|`]);
  });

  it('가게와 메모에 빈칸만 적으면 비운 것으로 저장하고, 목록에는 카테고리 이름이 선다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, category: '교통', merchant: '   ', memo: '  ' });
    const page = await openPage(phone, '/history');

    expect(page.texts).toContain('교통');
    page.close();
    await expectRows(phone, [`|4500|${today}|`]);
  });

  it.failing('서버가 담지 못하는 1,001자 메모를 붙여넣어도 기록이 폰에 갇혀 로그아웃이 막히지 않는다 (#302)', async () => {
    const phone = await newPhone();
    await phone.login(new Person());
    await write(phone, { amount: 4500, merchant: '점심', memo: '가'.repeat(1001) });
    await phone.open();

    expect(await phone.logout()).toBe(0);
  });

  it('검색어에 % · 괄호 · 별표가 들어가도 그 글자 그대로 찾는다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '(주)한식', memo: '할인 100%' });
    await phone.record({ amount: 2000, merchant: '분식', memo: '할인 100원' });
    const page = await openPage(phone, '/history/search');
    const count = async (word: string) => {
      await page.type('검색어', word);

      return page.texts.find((t) => t.startsWith('검색 결과'));
    };

    expect(await count('100%')).toBe('검색 결과 1건');
    expect(await count('(주)')).toBe('검색 결과 1건');
    expect(await count('.*')).toBe('검색 결과가 없어요');
    page.close();
  });
});

describe('빈 상태', () => {
  it('기록이 하나도 없으면 내역 · 검색 · 달력이 모두 빈 안내와 0원을 보인다', async () => {
    const phone = await newPhone();
    const history = await openPage(phone, '/history');
    expect(history.texts).toContain(`${heading(thisMonth)} 내역이 없어요`);
    expect(history.after('지출')).toBe('0원');
    history.close();

    const search = await openPage(phone, '/history/search');
    expect(search.texts).toContain('무엇을 찾고 계신가요?');
    await search.type('검색어', '점심');
    expect(search.texts).toContain('검색 결과가 없어요');
    search.close();

    const calendar = await openPage(phone, '/history/calendar');
    expect(calendar.after('지출')).toBe('0원');
    expect(calendar.texts).toContain('이 날은 한 푼도 쓰지 않았어요.');
    calendar.close();
  });

  it('조건에 맞는 기록이 없으면 필터 단추가 건수 대신 「맞는 내역이 없어요」라고 한다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '점심' });
    const page = await openPage(phone, '/history/filter');
    await page.press('교통');
    expect(page.texts).toContain('맞는 내역이 없어요');
    await page.press('교통');
    expect(page.texts).toContain('내역 1건 보기');
    page.close();
  });

  it('이미 지운 기록의 상세와 가게 목록을 열면 「삭제된 거래예요」가 나온다', async () => {
    const phone = await newPhone();
    const id = await phone.record({ amount: 1000, merchant: '점심' });
    const saved = recordOf(phone, '점심').id;
    phone.app.ledger.useLedger.getState().remove(saved);
    await phone.quiet();
    const detail = await openPage(phone, `/transaction/${saved}`);
    expect(detail.texts).toContain('삭제된 거래예요');
    detail.close();
    const list = await openPage(phone, '/transaction/history', { of: id });

    expect(list.texts).toContain('삭제된 거래예요');
    list.close();
  });
});

describe('날짜의 끝', () => {
  it('날짜 달력에서 내일과 다음 달은 고를 수 없다', async () => {
    const phone = await newPhone();
    const page = await openPage(phone, '/add');
    await page.press('결제처 · 메모 · 날짜', '다른 날');
    const tomorrow = daysAgo(-1).split('-').map(Number);

    expect(page.can(`${Number(today.slice(5, 7))}월 ${Number(today.slice(8))}일`)).toBe(true);
    expect(page.can(`${tomorrow[1]}월 ${tomorrow[2]}일`)).toBe(false);
    expect(page.can('다음 달')).toBe(false);
    page.close();
  });

  it('지난달 말일과 이번 달 1일의 기록은 하루 차이여도 저마다 제 달에만 들어간다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '말일', date: lastDayOf(lastMonth) });
    await phone.record({ amount: 2000, merchant: '첫날', date: `${thisMonth}-01` });
    await phone.open();

    expect((await totals(phone)).spend).toBe('2,000원');
    expect((await totals(phone, lastMonth)).spend).toBe('1,000원');
  });

  it('작년 12월 31일과 올해 1월 1일의 기록은 해를 넘겨 섞이지 않는다', async () => {
    const phone = await newPhone();
    const year = Number(today.slice(0, 4));
    await phone.record({ amount: 1000, merchant: '묵은해', date: `${year - 1}-12-31` });
    await phone.record({ amount: 2000, merchant: '작년일월', date: `${year - 1}-01-01` });
    await phone.record({ amount: 4000, merchant: '새해', date: `${year}-01-01` });
    await phone.open();

    expect((await totals(phone, `${year - 1}-12`)).spend).toBe('1,000원');
    expect((await totals(phone, `${year - 1}-01`)).spend).toBe('2,000원');
    expect((await totals(phone, `${year}-01`)).spend).toBe('4,000원');
  });

  it('1월과 3월 31일에 「지난 달」 · 「최근 3개월」로 걸러도 달을 건너뛰지 않는다', () => {
    const rows = ['2025-10-31', '2025-11-01', '2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31'].map((d) => row(d, d));
    const pick = (range: 'prevMonth' | 'quarter', day: Date) =>
      applyFilter(rows, { ...EMPTY, range }, '2026-01', day).map((t) => t.date);

    expect(pick('prevMonth', new Date(2026, 0, 31))).toEqual(['2025-12-31']);
    expect(pick('quarter', new Date(2026, 0, 31)).slice(0, 3)).toEqual(['2025-11-01', '2025-12-31', '2026-01-31']);
    expect(pick('prevMonth', new Date(2026, 2, 31))).toEqual(['2026-02-28']);
    expect(pick('quarter', new Date(2026, 2, 31))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });

  it('달력은 윤년 2월 29일을 보여 주고, 앞뒤 달에서 끌어온 칸에는 금액을 싣지 않는다', () => {
    const rows = [row('1', '2028-01-31', 1), row('2', '2028-02-29', 2900), row('3', '2028-03-01', 3)];
    const leap = calendarMonth(rows, '2028-02');
    const inside = leap.days.filter((d) => !d.outside);

    expect(inside).toHaveLength(29);
    expect(inside[28]).toMatchObject({ key: '2028-02-29', spend: 2900 });
    expect(leap.days.filter((d) => d.outside && d.spend > 0)).toEqual([]);
    expect(leap.spend).toBe(2900);
    expect(calendarMonth([], '2026-02').days).toHaveLength(28);
    expect(defaultPick('2028-02', new Date(2028, 1, 29))).toBe('2028-02-29');
    expect(defaultPick(shiftMonth('2028-02', -1), new Date(2028, 1, 29))).toBeNull();
  });
});

describe('순서와 개수', () => {
  it('나중에 적었어도 지난 날짜의 기록은 아래로 가고, 같은 날은 나중에 적은 것이 위다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1, merchant: '먼저' });
    await phone.record({ amount: 2, merchant: '나중' });
    await phone.record({ amount: 3, merchant: '옛날', date: `${lastMonth}-01` });
    await phone.open();
    const page = await openPage(phone, '/history/search', { q: '식비' });

    expect(page.texts.filter((t) => ['먼저', '나중', '옛날'].includes(t))).toEqual(['나중', '먼저', '옛날']);
    page.close();
  });

  it('수입보다 더 쓴 달은 얼마나 더 썼는지 말하고, 거르는 동안에는 그 말을 내린다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 10_000, merchant: '용돈', type: 'income', categoryId: 'salary' });
    await phone.record({ amount: 15_000, merchant: '외식' });
    const whole = await openPage(phone, '/history');
    expect(whole.texts).toEqual(expect.arrayContaining(['수입보다 5,000원 더 썼어요', spent(15_000)]));
    whole.close();
    const filter = await openPage(phone, '/history/filter');
    await filter.press('식비', '내역 1건 보기');
    filter.close();
    const page = await openPage(phone, '/history');

    expect(page.texts).not.toContain('수입보다 5,000원 더 썼어요');
    page.close();
  });

  it.failing('같은 날 같은 가게에 두 번 갔을 때 기록 번호가 99에서 100으로 넘어가도 나중 것을 이번으로 본다 (#324)', () => {
    const [before, now] = [row('99', '2026-03-02', 4000, { merchant: '김밥집' }), row('100', '2026-03-02', 9000, { merchant: '김밥집' })];

    expect(shopHistory([now, before], now)).toMatchObject({ usual: 4000, daysSinceLast: 0 });
  });
});

describe('서버의 끝 값', () => {
  it('이모지가 반쪽으로 잘려 와도 서버 오류가 나지 않고 내역이 계속 열린다', async () => {
    const user = await User.join();
    const made = await user.ask('POST', '/account-books', record({ merchant: '카페\ud83d' }));
    const list = await user.ask('GET', '/account-books');

    expect([200, 400]).toContain(made.status);
    expect(list.status).toBe(200);
  });

  it('내역을 끝까지 넘기면 빠짐도 겹침도 없고, 커서 끝 값에서도 내 것만 나온다', async () => {
    const [user, other] = await Promise.all([User.join(), User.join()]);
    const ids: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      ids.push(await user.write({ merchant: `가게${i}` }));
      if (i % 10 === 0) await other.write();
    }
    const page = async (cursor?: number | string) =>
      (await user.ask<{ accountId: number }[]>('GET', `/account-books${cursor == null ? '' : `?cursorId=${cursor}`}`)).data.map((r) => r.accountId);
    const newest = [...ids].reverse();
    const first = await page();
    const second = await page(first[19]);

    expect([...first, ...second]).toEqual(newest);
    expect(await page(second[19])).toEqual([]);
    expect(await page(ids[0])).toEqual([]);
    expect(await page(ids[1])).toEqual([ids[0]]);
    expect(await page(0)).toEqual([]);
    expect(await page(-1)).toEqual([]);
    expect(await page('9223372036854775807')).toEqual(first);
    expect((await savedOn(user.account)).records).toHaveLength(40);
  });

  it('기간으로 걸러 넘겨도 스무 건마다 빠짐없이 이어진다', async () => {
    const user = await User.join();
    const ids: number[] = [];
    for (let i = 0; i < 23; i += 1) {
      ids.push(await user.write({ transactionDate: '2026-02-10' }));
      await user.write({ transactionDate: '2026-03-10' });
    }
    const page = async (cursor = '') =>
      (await user.ask<{ accountId: number }[]>('GET', `/account-books?startDate=2026-02-01&endDate=2026-02-28${cursor}`)).data.map((r) => r.accountId);
    const first = await page();

    expect(first).toHaveLength(20);
    expect([...first, ...(await page(`&cursorId=${first[19]}`))]).toEqual([...ids].reverse());
  });

  it('윤년 2월의 서버 합계는 29일까지 세고, 기록이 없는 달과 해는 0이다', async () => {
    const user = await User.join();
    await user.write({ amount: 2900, transactionDate: '2024-02-29' });
    await user.write({ amount: 100, transactionDate: '2024-03-01' });
    const month = (ym: string) => user.ask('GET', `/account-books/summaries/monthly?${ym}`).then((r) => r.data);

    expect(await month('year=2024&month=2')).toMatchObject({ monthTotalExpense: 2900 });
    expect(await month('year=2024&month=4')).toMatchObject({ monthTotalIncome: 0, monthTotalExpense: 0 });
    expect((await user.ask('GET', '/account-books/summaries/yearly?year=2023')).data).toMatchObject({ yearTotalIncome: 0, yearTotalExpense: 0 });
  });
});
