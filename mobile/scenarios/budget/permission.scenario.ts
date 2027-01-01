import { call, type Credential, newAccount, signInTo } from '../server';
import { BUDGETS, CATEGORIES } from './helpers';

type Budget = { budgetId: number; year: number; month: number; amount: number; categoryCode: string | null };

const body = (over: object = {}) => ({ amount: 300_000, year: '2026', month: '12', categoryCode: null, ...over });

async function member() {
  const account: Credential = await newAccount();
  const { accessToken } = (await signInTo(account))!;
  const ask = <T = Budget>(method: string, path: string, data?: unknown) => call<T>(method, path, data, accessToken);

  return { ask, list: async (query = '') => (await ask<Budget[]>('GET', BUDGETS + query)).data };
}

const category = { categoryName: '취미', categoryType: 'EXPENSE', description: '취미', icon: 'book', color: 'mint' };

describe('예산 — 권한 · 잘못된 요청', () => {
  it('로그인하지 않으면 예산을 보거나 만들거나 고치거나 지울 수 없다', async () => {
    const got = await Promise.all([
      call('GET', BUDGETS),
      call('GET', `${BUDGETS}/1`),
      call('POST', BUDGETS, body()),
      call('PUT', `${BUDGETS}/1`, { amount: 1 }),
      call('DELETE', `${BUDGETS}/1`),
    ]);

    expect(got.map((a) => a.status)).toEqual([401, 401, 401, 401, 401]);
  });

  it('남의 예산은 보지도 고치지도 지우지도 못하고, 주인의 예산은 그대로다', async () => {
    const [owner, stranger] = await Promise.all([member(), member()]);
    const { budgetId } = (await owner.ask('POST', BUDGETS, body())).data;
    const got = [
      await stranger.ask('GET', `${BUDGETS}/${budgetId}`),
      await stranger.ask('PUT', `${BUDGETS}/${budgetId}`, { amount: 1 }),
      await stranger.ask('DELETE', `${BUDGETS}/${budgetId}`),
    ];

    expect(got.map((a) => a.status)).toEqual([403, 403, 403]);
    expect(await stranger.list()).toEqual([]);
    expect((await owner.list()).map((b) => b.amount)).toEqual([300_000]);
  });

  it('없는 예산 번호는 404, 숫자가 아닌 번호는 400 이다', async () => {
    const { ask } = await member();
    const statusesOf = async (id: string) => [
      (await ask('GET', `${BUDGETS}/${id}`)).status,
      (await ask('PUT', `${BUDGETS}/${id}`, { amount: 1 })).status,
      (await ask('DELETE', `${BUDGETS}/${id}`)).status,
    ];

    expect(await statusesOf('999999999')).toEqual([404, 404, 404]);
    expect(await statusesOf('abc')).toEqual([400, 400, 400]);
  });

  it('남의 카테고리 · 없는 카테고리 · 지운 카테고리로는 예산을 만들 수 없다', async () => {
    const [owner, stranger] = await Promise.all([member(), member()]);
    type Made = { categoryId: number; categoryCode: string };
    const theirs = (await owner.ask<Made>('POST', CATEGORIES, category)).data;
    const removed = (await stranger.ask<Made>('POST', CATEGORIES, category)).data;
    await stranger.ask('DELETE', `${CATEGORIES}/${removed.categoryId}`);

    for (const categoryCode of [theirs.categoryCode, removed.categoryCode, 'NOPE', '']) {
      expect((await stranger.ask('POST', BUDGETS, body({ categoryCode }))).status).toBe(404);
    }
    expect(await stranger.list()).toEqual([]);
  });

  it('같은 달 같은 자리의 예산을 또 만들면 그 예산의 금액만 바뀌고, 다른 달 · 다른 카테고리는 따로 만들어진다', async () => {
    const { ask, list } = await member();
    const post = async (over: object) => (await ask('POST', BUDGETS, body(over))).status;

    expect(await post({})).toBe(200);
    expect(await post({ amount: 1 })).toBe(200);
    expect(await post({ categoryCode: 'DC006' })).toBe(200);
    expect(await post({ categoryCode: 'DC006', amount: 2 })).toBe(200);
    expect(await post({ categoryCode: 'DC007' })).toBe(200);
    expect(await post({ month: '11' })).toBe(200);
    expect(await post({ year: '2025' })).toBe(200);
    expect((await list()).map((b) => b.amount).sort((a, b) => a - b)).toEqual([1, 2, 300_000, 300_000, 300_000]);
  });

  it('달 · 카테고리를 정해 물으면 그 예산만 준다', async () => {
    const { ask, list } = await member();
    await ask('POST', BUDGETS, body({ amount: 1000 }));
    await ask('POST', BUDGETS, body({ amount: 2000, categoryCode: 'DC006' }));
    await ask('POST', BUDGETS, body({ amount: 3000, month: '1', year: '2027' }));
    const amounts = async (query: string) => (await list(query)).map((b) => b.amount).sort();

    expect(await amounts('?year=2026&month=12')).toEqual([1000, 2000]);
    expect(await amounts('?year=2027&month=1')).toEqual([3000]);
    expect(await amounts('?year=2026&month=12&categoryCode=DC006')).toEqual([2000]);
    expect(await amounts('?year=2026&month=1')).toEqual([]);
  });

  it('카테고리를 지우면 그 예산은 목록에서 빠지고 총예산으로 읽히지 않는다', async () => {
    const { ask, list } = await member();
    const made = (await ask<{ categoryId: number; categoryCode: string }>('POST', CATEGORIES, category)).data;
    await ask('POST', BUDGETS, body());
    await ask('POST', BUDGETS, body({ categoryCode: made.categoryCode, amount: 50_000 }));
    await ask('DELETE', `${CATEGORIES}/${made.categoryId}`);

    expect((await list()).map((b) => [b.categoryCode, b.amount])).toEqual([[null, 300_000]]);
  });

  it('금액이 음수 · 빈 칸 · 글자이거나 달력에 없는 달이면 400 이고 아무것도 남지 않는다', async () => {
    const { ask, list } = await member();
    const wrong = [
      { amount: -1 }, { amount: null }, { amount: '많이' }, { amount: Number.MAX_VALUE },
      { month: '0' }, { month: '13' }, { month: null }, { month: '1.5' }, { month: '십이' },
      { year: '26' }, { year: '0026' }, { year: '20260' }, { year: null },
    ];
    const accepted: object[] = [];
    for (const over of wrong) if ((await ask('POST', BUDGETS, body(over))).status !== 400) accepted.push(over);

    expect(accepted).toEqual([]);
    expect(await list()).toEqual([]);
  });

  it('예산을 고칠 때 음수 · 빈 값은 400 이고 정해 둔 금액이 남는다', async () => {
    const { ask, list } = await member();
    const { budgetId } = (await ask('POST', BUDGETS, body())).data;

    for (const wrong of [{ amount: -1 }, { amount: null }, {}, { amount: '많이' }]) {
      expect((await ask('PUT', `${BUDGETS}/${budgetId}`, wrong)).status).toBe(400);
    }
    expect((await list()).map((b) => b.amount)).toEqual([300_000]);
  });
});
