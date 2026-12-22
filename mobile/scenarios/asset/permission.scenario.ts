import { call, type Credential, newAccount, signInTo } from '../server';
import { asset, assetsOn, PATH } from './helpers';

const MISSING = 999_999_999;

async function user(): Promise<{ account: Credential; ask: <T>(method: string, path: string, body?: unknown) => Promise<{ status: number; data: T }> }> {
  const account = await newAccount();
  const { accessToken } = (await signInTo(account))!;

  return { account, ask: (method, path, body) => call(method, path, body, accessToken) };
}

it('로그인하지 않으면 자산을 보거나 적거나 고치거나 지울 수 없다', async () => {
  const owner = await user();
  const { data } = await owner.ask<{ assetId: number }>('POST', PATH, asset());
  const one = `${PATH}/${data.assetId}`;

  for (const [method, path, body] of [
    ['GET', PATH], ['GET', one], ['POST', PATH, asset()], ['PUT', one, asset({ amount: 1 })], ['DELETE', one],
  ] as const) {
    expect([method, path, (await call(method, path, body)).status]).toEqual([method, path, 401]);
  }
  expect(await assetsOn(owner.account)).toEqual(['비상금 1000000']);
});

it('남의 자산 번호로는 보거나 고치거나 지울 수 없고, 내 목록 · 합계에도 남의 것이 없다', async () => {
  const [owner, stranger] = [await user(), await user()];
  const { data } = await owner.ask<{ assetId: number }>('POST', PATH, asset());
  await stranger.ask('POST', PATH, asset({ name: '내통장', amount: 10 }));
  const one = `${PATH}/${data.assetId}`;

  expect((await stranger.ask('GET', one)).status).toBe(403);
  expect((await stranger.ask('PUT', one, asset({ name: '훔침', amount: 0 }))).status).toBe(403);
  expect((await stranger.ask('DELETE', one)).status).toBe(403);
  expect((await stranger.ask('GET', PATH)).data).toMatchObject({ total: 10, assets: [{ name: '내통장' }] });
  expect(await assetsOn(owner.account)).toEqual(['비상금 1000000']);
});

it('요청에 남의 회원 번호나 자산 번호를 끼워 넣어도 내 새 자산으로만 저장된다', async () => {
  const [owner, stranger] = [await user(), await user()];
  const { data } = await owner.ask<{ assetId: number }>('POST', PATH, asset());
  const made = await stranger.ask<{ assetId: number }>('POST', PATH, { ...asset({ name: '끼움' }), assetId: data.assetId, id: data.assetId, userId: 1 });

  expect(made.status).toBe(200);
  expect(made.data.assetId).not.toBe(data.assetId);
  expect(await assetsOn(owner.account)).toEqual(['비상금 1000000']);
  expect(await assetsOn(stranger.account)).toEqual(['끼움 1000000']);
});

it('없는 자산 번호와 이미 지운 자산은 404 다', async () => {
  const me = await user();
  const { data } = await me.ask<{ assetId: number }>('POST', PATH, asset());
  expect((await me.ask('DELETE', `${PATH}/${data.assetId}`)).status).toBe(200);

  for (const id of [MISSING, data.assetId]) {
    expect((await me.ask('GET', `${PATH}/${id}`)).status).toBe(404);
    expect((await me.ask('PUT', `${PATH}/${id}`, asset())).status).toBe(404);
    expect((await me.ask('DELETE', `${PATH}/${id}`)).status).toBe(404);
  }
});

it('고칠 때 음수 · 빈 이름 · 모르는 종류 · 없는 날짜 · 빠진 값은 400 이고 원래 자산이 그대로다', async () => {
  const me = await user();
  const { data } = await me.ask<{ assetId: number }>('POST', PATH, asset());
  const bad = [
    { amount: -1 }, { amount: null }, { amount: '백원' }, { name: '' }, { name: ' ' }, { name: null },
    { name: '가'.repeat(21) }, { kind: 'STOCK' }, { kind: null }, { asOf: '2026-02-30' }, { asOf: null }, { asOf: '어제' },
  ];

  for (const over of bad) {
    expect([over, (await me.ask('PUT', `${PATH}/${data.assetId}`, { ...asset(), ...over })).status]).toEqual([over, 400]);
  }
  expect((await me.ask('GET', `${PATH}/${data.assetId}`)).data).toEqual({ assetId: data.assetId, ...asset() });
});

it.failing('소수 금액의 자산은 말없이 잘라 저장하지 않고 400 으로 거절한다 (#307)', async () => {
  const me = await user();

  expect((await me.ask('POST', PATH, asset({ amount: 4500.9 }))).status).toBe(400);
  expect(await assetsOn(me.account)).toEqual([]);
});
