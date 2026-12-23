import { execFileSync } from 'node:child_process';

import { monthKey, toDateKey } from '@/shared/lib/format';

import { type Person, Phone } from '../phone';
import { call, type Credential, newAccount, signInTo, type Tokens } from '../server';

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const pad = (n: number) => String(n).padStart(2, '0');

export const now = new Date();
export const YEAR = now.getFullYear();
export const MONTH = now.getMonth() + 1;
export const YM = monthKey(now);
export const TODAY = toDateKey(now);
/** 지난달 10일. */
export const LAST = new Date(YEAR, MONTH - 2, 10);
export const LAST_YM = monthKey(LAST);

/** ago 는 몇 분 전 결제인지. */
export function sms({ amount = 12_000, shop = '스타벅스', ago = 5, what = '승인' } = {}) {
  const at = new Date(Date.now() - ago * 60_000);
  const when = `${pad(at.getMonth() + 1)}/${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;

  return `[Web발신]\n신한카드(1234)${what} 홍*동 ${amount.toLocaleString('en-US')}원 ${when} ${shop}`;
}

export async function paste(phone: Phone, body: string) {
  const reading = phone.app.ingest.ingest({ body, receivedAt: new Date() }, 'paste');
  await phone.quiet();

  return reading;
}

export async function opened(phone = new Phone()): Promise<Phone> {
  await phone.open();

  return phone;
}

/** 카카오로 로그인해 둔 폰. */
export async function signedIn(person: Person, phone = new Phone()): Promise<Phone> {
  await opened(phone);
  await phone.login(person);

  return phone;
}

export async function reopened(phone: Phone): Promise<void> {
  phone.network = 'on';
  await phone.open();
}

export const only = (phone: Phone) => {
  const rows = phone.records.filter((t) => t.source !== 'recurring');
  if (rows.length !== 1) throw new Error(`기록이 ${rows.length}건이다`);

  return rows[0];
};

export const methodNamed = (phone: Phone, name: string) => {
  const method = phone.methods.find((m) => m.name === name);
  if (!method) throw new Error(`결제수단이 없다: ${name}`);

  return method;
};

const CONFLICT = 409;

/**
 * 나가기 · 내보내기는 서버가 바쁘면 남의 요청과 엇갈려 409 가 난다. 그 문제는 devices 의 한 시나리오가 따로 보고, 나머지는 사람처럼 다시 누른다.
 */
async function pressAgain<T>(ask: () => Promise<T>, refused: (answer: T) => boolean): Promise<T> {
  let answer = await ask();
  for (let more = 0; more < 9 && refused(answer); more += 1) answer = await ask();

  return answer;
}

/** 거절되면 던지는 앱의 요청을 위와 같이 다시 누른다. */
async function untilAccepted(ask: () => Promise<void>): Promise<void> {
  const last = await pressAgain(
    () => ask().then(() => null, (error: { status?: number }) => error),
    (error) => error?.status === CONFLICT,
  );
  if (last) throw last;
}

export const sharing = (phone: Phone) => {
  const api = phone.app.api.api.sharing;

  return {
    ...api,
    leave: (groupId: number) => untilAccepted(() => api.leave(groupId)),
    kick: (groupId: number, userId: number) => untilAccepted(() => api.kick(groupId, userId)),
  };
};
export const assetsOf = (phone: Phone) => phone.app.api.api.assets;
export const myId = (phone: Phone) => phone.app.api.tokenUserId()!;
export const recordId = (phone: Phone, merchant: string) => {
  const row = phone.records.find((t) => t.merchant === merchant);
  if (!row) throw new Error(`기록이 없다: ${merchant}`);

  return Number(row.id);
};

export async function groupOf(admin: Phone, ...others: Phone[]): Promise<number> {
  const { groupId } = await sharing(admin).create('우리집');
  if (others.length === 0) return groupId;

  const { token } = await sharing(admin).invite(groupId);
  for (const other of others) await sharing(other).acceptInvite(token);

  return groupId;
}

export async function groupShops(phone: Phone, groupId: number, year = YEAR, month = MONTH): Promise<string[]> {
  return (await sharing(phone).records(groupId, year, month)).map((r) => r.merchant ?? '').sort();
}

export const roles = async (phone: Phone, groupId: number) =>
  (await sharing(phone).members(groupId)).map((m) => [m.userId, m.role]);

/** 카드 자동 공유 · 삭제 · 나가기는 서버가 응답한 뒤 따로 처리한다. */
export async function eventually(read: () => Promise<unknown>, expected: unknown, ms = 5000): Promise<void> {
  const end = Date.now() + ms;

  for (;;) {
    const got = await read();
    if (JSON.stringify(got) === JSON.stringify(expected) || Date.now() > end) {
      expect(got).toEqual(expected);

      return;
    }
    await pause(50);
  }
}

/** 따로 도는 처리가 다 끝날 만큼 기다린다. 일어나지 않아야 할 일을 볼 때 쓴다. */
export const serverCalm = () => pause(500);

export async function statusOf(request: Promise<unknown>): Promise<number> {
  try {
    await request;

    return 200;
  } catch (error) {
    return (error as { status?: number }).status ?? 0;
  }
}

export function expireInvite(inviteId: number): void {
  execFileSync('docker', [
    'exec',
    process.env.SCENARIO_MYSQL ?? 'mm-scenario-mysql-0',
    'sh',
    '-c',
    `MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot moneyminder -e "update share_group_invite set expires_at = date_sub(expires_at, interval 5 day) where id = ${Number(inviteId)}"`,
  ]);
}

type Fields = Record<string, unknown>;

/** 폰 없이 서버에 바로 묻는 사람. 여럿이 한꺼번에 누르는 일에 쓴다. */
export class User {
  id = 0;

  private constructor(
    readonly account: Credential,
    readonly tokens: Tokens,
  ) {}

  static async join(): Promise<User> {
    const account = await newAccount();
    const user = new User(account, (await signInTo(account))!);
    const payload = user.tokens.accessToken.split('.')[1];
    user.id = Number((JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string }).sub);

    return user;
  }

  ask<T = Fields>(method: string, path: string, body?: unknown) {
    const once = () => call<T>(method, `/api/v1${path}`, body, this.tokens.accessToken);

    return method === 'DELETE' && path.includes('/members/') ? pressAgain(once, (a) => a.status === CONFLICT) : once();
  }

  async make(path: string, body: Fields, id: string): Promise<number> {
    const { status, data } = await this.ask('POST', path, body);
    if (status !== 200) throw new Error(`준비하다 실패했다: ${path} (${status})`);

    return data[id] as number;
  }
}

let food = '';

/** 서버에 바로 적을 때 쓰는 식비 코드를 받아 둔다. */
export async function readFood(): Promise<void> {
  const user = await User.join();
  const { data } = await user.ask<{ categoryCode: string; categoryType: string; isCustom: boolean }[]>('GET', '/categories');
  food = data.find((c) => !c.isCustom && c.categoryType === 'EXPENSE')!.categoryCode;
}

export const record = (over: Fields = {}): Fields => ({
  amount: 4500,
  categoryCode: food,
  transactionDate: '2026-12-01',
  memo: '',
  merchant: '카페',
  ...over,
});
export const asset = (over: Fields = {}): Fields => ({ name: '통장', amount: 100, asOf: '2026-12-01', kind: 'BANK', ...over });

export type World = Record<'accountId' | 'paymentMethodId' | 'assetId' | 'groupId' | 'inviteId' | 'memberUserId', number> & {
  inviteToken: string;
};

/** 그룹을 만들고 기록 · 자산 · 카드를 하나씩 공유해 둔 사람. */
export async function worldOf(user: User): Promise<World> {
  const paymentMethodId = await user.make('/payment-methods', { name: '내 카드', kind: 'CARD', color: 'blue' }, 'paymentMethodId');
  const groupId = await user.make('/share-groups', { name: '우리집' }, 'groupId');
  const { data: invite } = await user.ask('POST', `/share-groups/${groupId}/invites`);
  const accountId = await user.make('/account-books', record({ paymentMethodId }), 'accountId');
  const assetId = await user.make('/assets', asset(), 'assetId');

  await user.ask('PUT', `/account-books/${accountId}/share`, { groupId });
  await user.ask('PUT', `/assets/${assetId}/shares/${groupId}`);
  await user.ask('PUT', `/payment-methods/${paymentMethodId}/auto-share`, { groupId, includeThisMonth: false });
  await user.ask('PUT', `/share-groups/${groupId}/budgets/2026-12`, { amount: 100000 });

  return {
    paymentMethodId,
    groupId,
    accountId,
    assetId,
    inviteId: invite.inviteId as number,
    inviteToken: invite.token as string,
    memberUserId: user.id,
  };
}

/** 주인 눈에 보이는 그룹의 전부. */
export function everythingOf(user: User, world: World) {
  const paths = [
    '/account-books',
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

/** 물어본 것마다 응답 코드를 모은다. 기대와 다른 것만 이름째 보인다. */
export async function answers(asks: Record<string, () => Promise<{ status: number }>>): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, ask] of Object.entries(asks)) out[name] = (await ask()).status;

  return out;
}

export const unlike = (got: Record<string, number>, ...expected: number[]) =>
  Object.fromEntries(Object.entries(got).filter(([, status]) => !expected.includes(status)));

export const together = <T>(times: number, ask: (i: number) => Promise<T>) =>
  Promise.all(Array.from({ length: times }, (_, i) => ask(i)));
export const statuses = (list: { status: number }[]) => list.map((a) => a.status).sort();

export async function userGroup(admin: User, ...others: User[]): Promise<{ groupId: number; token: string; inviteId: number }> {
  const groupId = await admin.make('/share-groups', { name: '우리집' }, 'groupId');
  const { data } = await admin.ask<{ token: string; inviteId: number }>('POST', `/share-groups/${groupId}/invites`);
  for (const other of others) await other.ask('POST', '/share-invites/acceptances', { token: data.token });

  return { groupId, ...data };
}

export const membersSeenBy = async (user: User, groupId: number) =>
  (await user.ask<{ userId: number; role: string }[]>('GET', `/share-groups/${groupId}/members`)).data;
