import { call, newAccount, savedOn, signInTo } from '../server';
import { BUDGETS, CATEGORIES, KEYWORDS } from './helpers';

type Made = { categoryId: number; categoryCode: string; categoryName: string; categoryType: string; isCustom: boolean };

const RECORDS = '/api/v1/account-books';
const RECURRINGS = '/api/v1/recurrings';
const FOOD = 'DC006';

const category = (over: object = {}) => ({
  categoryName: '강아지',
  categoryType: 'EXPENSE',
  description: '강아지',
  icon: 'book',
  color: 'mint',
  ...over,
});
const record = (over: object = {}) => ({ amount: 4500, categoryCode: FOOD, transactionDate: '2026-12-01', memo: '', merchant: '카페', ...over });
const recurring = (over: object = {}) => ({
  name: '월세',
  amount: 500_000,
  cycleDay: 1,
  categoryCode: FOOD,
  autoRecord: false,
  remindBeforeDays: 3,
  ...over,
});

async function member() {
  const account = await newAccount();
  const { accessToken } = (await signInTo(account))!;
  const ask = <T = Made>(method: string, path: string, body?: unknown) => call<T>(method, path, body, accessToken);

  return {
    account,
    ask,
    status: async (method: string, path: string, body?: unknown) => (await ask(method, path, body)).status,
    make: async (over: object = {}) => (await ask('POST', CATEGORIES, category(over))).data,
    list: async () => (await ask<Made[]>('GET', CATEGORIES)).data,
  };
}

describe('카테고리 — 권한 · 잘못된 요청', () => {
  it('로그인하지 않으면 카테고리도 가게 낱말표도 볼 수 없고 바꿀 수 없다', async () => {
    const got = await Promise.all([
      call('GET', CATEGORIES),
      call('GET', `${CATEGORIES}/1`),
      call('POST', CATEGORIES, category()),
      call('PUT', `${CATEGORIES}/1`, category()),
      call('DELETE', `${CATEGORIES}/1`),
      call('GET', KEYWORDS),
      call('GET', `${KEYWORDS}/version`),
    ]);

    expect(got.map((a) => a.status)).toEqual(Array(7).fill(401));
  });

  it('남이 만든 카테고리는 목록에 없고, 보지도 고치지도 지우지도 못한다', async () => {
    const [owner, stranger] = await Promise.all([member(), member()]);
    const { categoryId } = await owner.make();
    const path = `${CATEGORIES}/${categoryId}`;

    expect(await stranger.status('GET', path)).toBe(403);
    expect(await stranger.status('PUT', path, category({ categoryName: '훔친 이름' }))).toBe(403);
    expect(await stranger.status('DELETE', path)).toBe(403);
    expect((await stranger.list()).filter((c) => c.isCustom)).toEqual([]);
    expect((await owner.list()).filter((c) => c.isCustom).map((c) => c.categoryName)).toEqual(['강아지']);
  });

  it('남의 카테고리는 어디에도 쓰지 못한다', async () => {
    const [owner, stranger] = await Promise.all([member(), member()]);
    const theirs = await owner.make();
    await owner.ask('POST', RECORDS, record({ categoryCode: theirs.categoryCode }));
    const foreign = { categoryCode: theirs.categoryCode };
    const { accountId } = (await stranger.ask<{ accountId: number }>('POST', RECORDS, record())).data;
    const { recurringId } = (await stranger.ask<{ recurringId: number }>('POST', RECURRINGS, recurring())).data;
    const got = {
      '새 기록': await stranger.status('POST', RECORDS, record(foreign)),
      '기록 고치기': await stranger.status('PUT', `${RECORDS}/${accountId}`, record(foreign)),
      '새 고정지출': await stranger.status('POST', RECURRINGS, recurring(foreign)),
      '고정지출 고치기': await stranger.status('PUT', `${RECURRINGS}/${recurringId}`, recurring(foreign)),
      '새 예산': await stranger.status('POST', BUDGETS, { amount: 1, year: '2026', month: '12', ...foreign }),
      '없는 카테고리': await stranger.status('POST', RECORDS, record({ categoryCode: 'NOPE' })),
    };

    expect(Object.entries(got).filter(([, status]) => status !== 404)).toEqual([]);
    expect((await stranger.ask('GET', `${RECORDS}?categoryCode=${theirs.categoryCode}`)).data).toEqual([]);
    expect((await savedOn(stranger.account)).records.map((r) => r.categoryCode)).toEqual([FOOD]);
  });

  it('기본 카테고리는 누구도 고치거나 지우지 못한다', async () => {
    const user = await member();
    const { categoryId } = (await user.list()).find((c) => c.categoryCode === FOOD)!;
    const path = `${CATEGORIES}/${categoryId}`;

    expect(await user.status('GET', path)).toBe(200);
    expect(await user.status('PUT', path, category())).toBe(403);
    expect(await user.status('DELETE', path)).toBe(403);
    expect((await user.list()).find((c) => c.categoryCode === FOOD)?.categoryName).toBe('식비');
  });

  it('이미 만든 카테고리의 수입 · 지출은 바꿀 수 없다', async () => {
    const user = await member();
    const { categoryId } = await user.make();

    expect(await user.status('PUT', `${CATEGORIES}/${categoryId}`, category({ categoryType: 'INCOME' }))).toBe(400);
    expect((await user.ask('GET', `${CATEGORIES}/${categoryId}`)).data.categoryType).toBe('EXPENSE');
  });

  it('이름이 비었거나 너무 길고, 종류가 이상한 카테고리는 400 이고 아무것도 남지 않는다', async () => {
    const user = await member();
    const { categoryId } = await user.make();
    const wrong = [
      { categoryName: '' }, { categoryName: '  ' }, { categoryName: null }, { categoryName: '가'.repeat(256) },
      { categoryType: 'X' }, { categoryType: null }, { icon: '가'.repeat(31) }, { color: '가'.repeat(31) },
    ];
    const accepted: string[] = [];
    for (const over of wrong) {
      if ((await user.status('POST', CATEGORIES, category(over))) !== 400) accepted.push(`만들기 ${JSON.stringify(over)}`);
      if ((await user.status('PUT', `${CATEGORIES}/${categoryId}`, category(over))) !== 400) accepted.push(`고치기 ${JSON.stringify(over)}`);
    }

    expect(accepted).toEqual([]);
    expect((await savedOn(user.account)).categories.map((c) => c.categoryName)).toEqual(['강아지']);
  });

  it('없는 번호 · 이미 지운 번호는 404, 숫자가 아닌 번호는 400 이다', async () => {
    const user = await member();
    const { categoryId } = await user.make();
    expect(await user.status('DELETE', `${CATEGORIES}/${categoryId}`)).toBe(200);

    for (const [id, want] of [[categoryId, 404], [999_999_999, 404], ['abc', 400]] as const) {
      expect(await user.status('GET', `${CATEGORIES}/${id}`)).toBe(want);
      expect(await user.status('PUT', `${CATEGORIES}/${id}`, category())).toBe(want);
      expect(await user.status('DELETE', `${CATEGORIES}/${id}`)).toBe(want);
    }
  });

  it('가게 낱말표의 판 번호는 표에 적힌 것과 같고 누가 물어도 같다', async () => {
    const [one, other] = await Promise.all([member(), member()]);
    const table = (await one.ask<{ version: string; groups: { words: string[] }[] }>('GET', KEYWORDS)).data;

    expect((await one.ask<{ version: string }>('GET', `${KEYWORDS}/version`)).data.version).toBe(table.version);
    expect((await other.ask<{ version: string }>('GET', KEYWORDS)).data.version).toBe(table.version);
    expect(table.groups.filter((g) => g.words.length === 0)).toEqual([]);
  });
});
