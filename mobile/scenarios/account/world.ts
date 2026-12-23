import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Answer, call, type Credential, newAccount, send, signInTo, type Tokens } from '../server';

export type Endpoint = `${string} /${string}`;
export type Body = Record<string, unknown>;
export type Fields = Record<string, unknown>;

export const V1 = '/api/v1';
export const MISSING = 999_999_999;

/** 소스에서 읽은 전체 엔드포인트. 새로 생긴 것도 저절로 권한 점검을 받는다. */
export const ENDPOINTS: Endpoint[] = (() => {
  const root = join(__dirname, '../../../backend/src/main/java');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('Controller.java'));

  return files.flatMap((file) => {
    const source = readFileSync(join(root, file), 'utf8');
    const base = /@RequestMapping\("([^"]*)"\)/.exec(source)?.[1] ?? '';

    return [...source.matchAll(/@(Get|Post|Put|Delete|Patch)Mapping(?:\("([^"]*)"\))?/g)].map(
      ([, method, path = '']) => `${method.toUpperCase()} ${base}${path}` as Endpoint,
    );
  });
})();

export const OPEN: Endpoint[] = [
  'GET /health',
  `GET ${V1}/auth/providers`,
  `GET ${V1}/app-versions/check`,
  `POST ${V1}/users/signup`,
  `POST ${V1}/users/login`,
  `POST ${V1}/auth/reissue`,
  `POST ${V1}/auth/exchange`,
  `POST ${V1}/auth/apple`,
];
export const GUARDED = ENDPOINTS.filter((e) => !OPEN.includes(e));

export class User {
  private constructor(
    readonly account: Credential,
    readonly tokens: Tokens,
  ) {}

  static async join(): Promise<User> {
    const account = await newAccount();

    return new User(account, (await signInTo(account))!);
  }

  ask<T = Fields>(method: string, path: string, body?: unknown) {
    return call<T>(method, V1 + path, body, this.tokens.accessToken);
  }

  raw(method: string, path: string, body?: string): Promise<Answer> {
    return send(method, V1 + path, body, this.tokens.accessToken);
  }

  async make(path: string, body: Body, id: string): Promise<number> {
    const { status, data } = await this.ask('POST', path, body);
    if (status !== 200) throw new Error(`준비하다 실패했다: ${path} (${status})`);

    return data[id] as number;
  }
}

export const record = (over: Body = {}): Body => ({
  amount: 4500,
  categoryCode: FOOD,
  transactionDate: '2026-12-01',
  memo: '',
  merchant: '카페',
  ...over,
});
export const method = (over: Body = {}): Body => ({ name: '내 카드', kind: 'CARD', color: 'blue', ...over });
export const recurring = (over: Body = {}): Body => ({
  name: '월세',
  amount: 500000,
  cycleDay: 1,
  categoryCode: FOOD,
  autoRecord: false,
  remindBeforeDays: 3,
  ...over,
});
export const category = (over: Body = {}): Body => ({
  categoryName: '강아지',
  categoryType: 'EXPENSE',
  description: '강아지',
  icon: 'dog',
  color: 'blue',
  ...over,
});
export const budget = (over: Body = {}): Body => ({ amount: 300000, year: '2026', month: '12', categoryCode: null, ...over });
export const mission = (over: Body = {}): Body => ({ missionCode: 'no-spend', target: 3, period: 'WEEK', ...over });
export const asset = (over: Body = {}): Body => ({ name: '통장', amount: 100, asOf: '2026-12-01', kind: 'BANK', ...over });
export const profile = (over: Body = {}): Body => ({
  birthYear: 1995,
  annualSalary: 40000000,
  workType: 'EMPLOYEE',
  homeless: true,
  ...over,
});
export const plan = (over: Body = {}): Body => ({
  emergencyMonths: 3,
  emergencySaved: 0,
  portfolioType: 'BALANCED',
  pensionPaid: 0,
  pensionYear: 2026,
  allocations: [],
  ...over,
});

export let FOOD = '';

beforeAll(async () => {
  const user = await User.join();
  const { data } = await user.ask<{ categoryCode: string; categoryType: string; isCustom: boolean }[]>('GET', '/categories');
  FOOD = data.find((c) => !c.isCustom && c.categoryType === 'EXPENSE')!.categoryCode;
});

export type World = Record<
  'accountId' | 'paymentMethodId' | 'categoryId' | 'recurringId' | 'missionId' | 'budgetId' | 'assetId' | 'groupId' | 'inviteId',
  number
> & { categoryCode: string; inviteToken: string; memberUserId: number };

/** 모든 종류의 것을 하나씩 가진 사람. */
export async function worldOf(user: User): Promise<World> {
  const paymentMethodId = await user.make('/payment-methods', method(), 'paymentMethodId');
  const { data: made } = await user.ask<{ categoryId: number; categoryCode: string }>('POST', '/categories', category());
  const groupId = await user.make('/share-groups', { name: '우리집' }, 'groupId');
  const { data: invite } = await user.ask('POST', `/share-groups/${groupId}/invites`);
  const { data: members } = await user.ask<{ userId: number }[]>('GET', `/share-groups/${groupId}/members`);
  const accountId = await user.make('/account-books', record({ paymentMethodId, categoryCode: made.categoryCode }), 'accountId');
  const assetId = await user.make('/assets', asset(), 'assetId');

  await user.ask('PUT', `/account-books/${accountId}/share`, { groupId });
  await user.ask('PUT', `/assets/${assetId}/shares/${groupId}`);
  await user.ask('PUT', `/payment-methods/${paymentMethodId}/auto-share`, { groupId, includeThisMonth: false });
  await user.ask('PUT', `/share-groups/${groupId}/budgets/2026-12`, { amount: 100000 });

  return {
    paymentMethodId,
    categoryId: made.categoryId,
    categoryCode: made.categoryCode,
    groupId,
    inviteId: invite.inviteId as number,
    inviteToken: invite.token as string,
    memberUserId: members[0].userId,
    accountId,
    assetId,
    recurringId: await user.make('/recurrings', recurring({ paymentMethodId }), 'recurringId'),
    missionId: await user.make('/missions', mission(), 'missionId'),
    budgetId: await user.make('/budgets', budget(), 'budgetId'),
  };
}

/** 주인 눈에 보이는 전부. */
export async function everythingOf(user: User, world: World) {
  const paths = [
    '/account-books',
    '/payment-methods',
    '/categories',
    '/recurrings',
    '/missions',
    '/budgets',
    '/assets',
    '/asset-shares',
    '/share-groups',
    `/account-books/${world.accountId}/share`,
    `/payment-methods/${world.paymentMethodId}/auto-share`,
    `/share-groups/${world.groupId}/members`,
    `/share-groups/${world.groupId}/budgets/2026-12`,
    `/share-groups/${world.groupId}/home?year=2026&month=12`,
  ];

  return Promise.all(paths.map(async (path) => [path, await user.ask('GET', path)]));
}

/** 번호를 받는 엔드포인트의 멀쩡한 본문. mine 은 부르는 사람 자신의 것. */
export function bodyFor(endpoint: Endpoint, mine: World): Body | undefined {
  if (!/^(PUT|POST|PATCH) /.test(endpoint)) return undefined;
  if (endpoint.endsWith('/share')) return { groupId: mine.groupId };
  if (endpoint.endsWith('/auto-share')) return { groupId: mine.groupId, includeThisMonth: true };
  if (endpoint.endsWith('{accountId}')) return record({ merchant: '훔친 가게' });
  if (endpoint.endsWith('{paymentMethodId}')) return method({ name: '훔친 카드' });
  if (endpoint.endsWith('{categoryId}')) return category({ categoryName: '훔친 이름' });
  if (endpoint.endsWith('{recurringId}')) return recurring({ name: '훔친 월세' });
  if (endpoint.endsWith('{missionId}')) return { target: 99, period: 'MONTH' };
  if (endpoint.endsWith('{budgetId}')) return { amount: 1 };
  if (endpoint.endsWith('{assetId}')) return asset({ name: '훔친 통장' });
  if (endpoint.endsWith('{yearMonth}')) return { amount: 1 };

  return undefined;
}

export function fill(endpoint: Endpoint, ids: Partial<Record<keyof World, number | string>>): [string, string] {
  const [verb, path] = endpoint.split(' ');
  const url = path
    .replace(V1, '')
    .replace('{yearMonth}', '2026-12')
    .replace(/\{(\w+)\}/g, (_, name: keyof World) => String(ids[name]));
  const query = /\/(home|records)$/.test(path) ? '?year=2026&month=12' : path.endsWith('/previews') ? `?groupId=${ids.groupId}` : '';

  return [verb, url + query];
}

export const NUMBERED = GUARDED.filter((e) => /\{\w+Id\}/.test(e));

/** 물어본 것마다 응답 코드를 모은다. 기대와 다른 것만 이름째 보인다. */
export async function answers(asks: Record<string, () => Promise<{ status: number }>>): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, ask] of Object.entries(asks)) out[name] = (await ask()).status;

  return out;
}

export const unlike = (got: Record<string, number>, ...expected: number[]) =>
  Object.fromEntries(Object.entries(got).filter(([, status]) => !expected.includes(status)));

export const together = <T>(times: number, ask: (i: number) => Promise<T>) => Promise.all(Array.from({ length: times }, (_, i) => ask(i)));
export const statuses = (list: { status: number }[]) => list.map((a) => a.status).sort();

/** 본문 하나에서 칸 하나씩만 망가뜨려 보낸다. */
export const spoiled = (user: User, verb: string, path: string, valid: (over: Body) => Body, cases: Record<string, Body>) =>
  answers(
    Object.fromEntries(
      Object.entries(cases).map(([name, over]) => [name, () => user.ask(verb, path, valid(over))]),
    ),
  );

export const long = (n: number) => '가'.repeat(n);
export const HUGE = `1${'0'.repeat(39)}`;
