import type { PaymentMethod } from '@/entities/payment-method/model';
import { cardSpend, isCard } from '@/entities/payment-method/model';
import type { Recurring } from '@/entities/recurring/model';
import type { Transaction } from '@/entities/transaction/model';
import { filterMonth, sumByPaymentMethod, sumExpense } from '@/entities/transaction/model';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { type Fault, Person, Phone, until } from '../phone';
import { call, type Credential, newAccount, savedOn, signInTo } from '../server';

export const today = new Date();
export const thisMonth = monthKey(today);
export const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

export const METHODS = 'moneyminder.payment-methods.v1';
export const PENDING = 'moneyminder.upload-pending.v1';
const SESSION = 'moneyminder.session.v1';

export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const methods = (phone: Phone) => phone.app.method.usePaymentMethods.getState();
export const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
export const methodOf = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)!;
export const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!;
export const recurringOf = (phone: Phone, name: string) => recurring(phone).items.find((r) => r.name === name)!;

export async function guestPhone(): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  expect(phone.connected).toBe(true);

  return phone;
}

export async function signedInPhone(person: Person): Promise<Phone> {
  const phone = await guestPhone();
  await phone.login(person);
  expect(phone.connected).toBe(true);

  return phone;
}

export async function twoPhones() {
  const person = new Person();
  const first = await signedInPhone(person);
  const second = await signedInPhone(person);

  return { person, first, second };
}

export async function addMethod(phone: Phone, input: Partial<PaymentMethod> & { name: string }): Promise<string> {
  methods(phone).add({ id: `pm-${input.name}`, kind: 'card', color: 'violet', billingDay: null, ...input });
  await phone.quiet();

  return methodOf(phone, input.name).id;
}

export async function addRecurring(phone: Phone, input: Partial<Recurring> & { name: string }): Promise<void> {
  recurring(phone).add({
    id: `rec-${input.name}`,
    amount: 10_000,
    cycleDay: lastDay,
    categoryId: 'living',
    paymentMethodId: null,
    autoRecord: true,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
    ...input,
  });
  await phone.quiet();
}

/** 결제일이 이른 것 · 늦은 것 · 손으로 적는 것. */
export async function addSamples(phone: Phone): Promise<void> {
  const of = (name: string) => methodOf(phone, name).id;
  await addRecurring(phone, { name: '넷플릭스', amount: 17_000, cycleDay: 5, categoryId: 'subscription', paymentMethodId: of('신한체크') });
  await addRecurring(phone, { name: 'SKT 통신비', amount: 55_000, cycleDay: 25, categoryId: 'telecom', paymentMethodId: of('국민카드') });
  await addRecurring(phone, { name: '헬스장', amount: 99_000, cycleDay: 1, categoryId: 'etc', paymentMethodId: of('카카오뱅크'), autoRecord: false });
}

export async function edit(phone: Phone, merchant: string, patch: Partial<Omit<Transaction, 'id'>>): Promise<void> {
  ledger(phone).update(recordOf(phone, merchant).id, patch);
  await phone.quiet();
}

/** 결제수단 화면이 보여 주는 숫자. */
export function spending(phone: Phone) {
  const month = filterMonth(phone.records, thisMonth);
  const spendById = sumByPaymentMethod(month);
  const by = Object.fromEntries(phone.methods.map((m) => [m.name, spendById.get(m.id) ?? 0]));
  const others = phone.methods.filter((m) => !isCard(m)).reduce((sum, m) => sum + (spendById.get(m.id) ?? 0), 0);

  return { by, cards: cardSpend(phone.methods, spendById), others, total: sumExpense(month), spendById };
}

/** 예시 고정지출의 자동기록이 합계에 섞이지 않게 비운다. */
export async function withoutSeedRecurring(phone: Phone): Promise<void> {
  for (const { id } of recurring(phone).items) recurring(phone).remove(id);
  for (const { id } of phone.records) ledger(phone).remove(id);
  await phone.quiet();
}

/** 기기 달력만 옮긴다. 서버 시계는 그대로다. */
export async function onDate(now: Date, run: () => Promise<void>): Promise<void> {
  jest.useFakeTimers({
    now,
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
      'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
  try {
    await run();
  } finally {
    jest.useRealTimers();
  }
}

/** 한동안 쓴 게스트 폰. 모든 것이 이 폰의 계정 번호를 달고 있다. */
export async function livedIn(): Promise<Phone> {
  const phone = await guestPhone();
  await phone.record({ amount: 4500, merchant: '예전카페', paymentMethodId: methodOf(phone, '신한체크').id });
  await phone.record({ amount: 30_000, merchant: '예전병원' });

  return phone;
}

/** 저장소만 옮긴 다른 폰. 키체인은 비어 있다. */
export function diskOf(old: Phone): Phone {
  old.close();
  const phone = new Phone();
  old.disk.forEach((value, key) => phone.disk.set(key, value));

  return phone;
}

export async function signedInAs(phone: Phone, person: Person): Promise<void> {
  const { refreshToken } = (await signInTo(person.account!))!;
  phone.keychain.set(SESSION, JSON.stringify({ refreshToken, provider: 'kakao' }));
}

export async function writeOnServer(person: Person, merchant: string): Promise<void> {
  const { accessToken } = (await signInTo(person.account!))!;
  const { status } = await call(
    'POST',
    '/api/v1/account-books',
    { amount: 7000, categoryCode: 'DC006', transactionDate: `${thisMonth}-01`, memo: '', merchant, paymentMethodId: null },
    accessToken,
  );
  if (status !== 200) throw new Error(`기록을 준비하지 못했다 (${status})`);
}

/** #302. 폰에는 남의 번호가 남아 있고, 지금 계정에는 이름이 같은 내 결제수단 · 고정지출이 있다. */
export async function mixedUp(): Promise<{ phone: Phone; me: Person }> {
  const phone = diskOf(await livedIn());
  const me = await Person.joined();
  await writeOnServer(me, '내기록');
  const { accessToken } = (await signInTo(me.account!))!;
  for (const name of ['신한체크', '국민카드']) {
    await call('POST', '/api/v1/payment-methods', { name, kind: 'CARD', color: 'violet', billingDay: null, captureAlias: null }, accessToken);
  }
  await call(
    'POST',
    '/api/v1/recurrings',
    { name: '넷플릭스', amount: 17_000, cycleDay: 5, categoryCode: 'DC022', paymentMethodId: null, autoRecord: false, remindBeforeDays: 3 },
    accessToken,
  );
  await signedInAs(phone, me);
  await phone.open();

  return { phone, me };
}

export type View = { records: string[]; autos: string[]; methods: string[]; recurrings: string[] };

export function onPhone(phone: Phone): View {
  return {
    records: phone.records
      .filter((t) => t.source !== 'recurring')
      .map((t) => `${t.merchant}|${t.amount}|${phone.methods.find((m) => m.id === t.paymentMethodId)?.name ?? '-'}`)
      .sort(),
    autos: phone.records.filter((t) => t.source === 'recurring').map((t) => t.merchant).sort(),
    methods: phone.methods.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: recurring(phone)
      .items.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`)
      .sort(),
  };
}

export async function onServer(account: Credential): Promise<View> {
  const saved = await savedOn(account);
  const mine = saved.methods as ((typeof saved.methods)[number] & { captureAlias: string | null })[];
  const monthly = saved.recurrings as ((typeof saved.recurrings)[number] & { autoRecord: boolean })[];

  return {
    records: saved.records
      .map((r) => `${r.merchant}|${r.amount}|${mine.find((m) => m.paymentMethodId === r.paymentMethodId)?.name ?? '-'}`)
      .sort(),
    autos: saved.autoRecords.map((r) => r.merchant ?? '').sort(),
    methods: mine.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: monthly.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`).sort(),
  };
}

export async function expectSame(phone: Phone, want: Partial<View> = {}, account = phone.guest()!): Promise<void> {
  const [screen, server] = [onPhone(phone), await onServer(account)];

  expect(screen).toMatchObject(want);
  expect(server).toMatchObject(want);
  expect(screen).toEqual(server);
}

export const isWrite = (method: string, path: string) => method !== 'GET' && !path.startsWith('/api/v1/users/');

export const on = (fault: Fault, hits: (method: string, path: string) => boolean) => (method: string, path: string) =>
  hits(method, path) ? fault : null;

/** 서버가 답을 못 한 자리. 한 번만 망가뜨린다. */
export function once(fault: Fault, key: string) {
  let done = false;

  return (method: string, path: string) => {
    if (done || `${method} ${path}` !== key) return null;
    done = true;

    return fault;
  };
}

/** 이미 쓰고 있던 폰. 고치고 지울 것이 종류마다 하나씩 서버에 올라가 있다. */
export async function usedPhone<T extends Phone>(phone: T): Promise<T> {
  await phone.open();
  if (!phone.connected) throw new Error(`준비 실패: ${JSON.stringify(phone.requests)}`);
  const paymentMethodId = await addMethod(phone, { name: '우리카드' });
  await phone.record({ amount: 30_000, merchant: '학원', paymentMethodId });
  await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1, autoRecord: false, paymentMethodId });

  return phone;
}

export type Change = {
  act: (phone: Phone) => void;
  look: 'methods' | 'recurrings';
  want: (before: string[]) => string[];
  adds?: boolean;
};

export const without = (word: string) => (rows: string[]) => rows.filter((r) => !r.startsWith(word));
export const replaced = (word: string, next: string) => (rows: string[]) => [...without(word)(rows), next].sort();
export const plus = (next: string) => (rows: string[]) => [...rows, next].sort();

/** 그 일을 하는 동안만 서버가 망가졌다가 돌아온 폰을 껐다 켠다. 폰과 서버가 모두 바라는 모습이어야 한다. */
export async function survives({ act, look, want, adds }: Change, faults: NonNullable<Fault>[]): Promise<void> {
  await Promise.all(
    faults.map(async (fault) => {
      const phone = await usedPhone(new Phone());
      const before = onPhone(phone)[look];
      const after = want(before);

      phone.network = on(fault, isWrite);
      act(phone);
      await phone.quiet();
      phone.network = 'on';
      await phone.open();

      // 서버가 403 · 404 로 거절한 수정 · 삭제는 되돌아가도 된다. 화면과 서버가 갈리는 것만 막는다.
      const mayRevert = !adds && (fault === 403 || fault === 404);
      expect(mayRevert ? [before, after] : [after]).toContainEqual(onPhone(phone)[look]);
      await expectSame(phone);
    }),
  );
}

export const FAULT_NAME: Record<string, string> = { drop: '끊김', lostReply: '응답 유실' };

/** 서버는 처리했지만 답이 늦는 폰. */
export class SlowPhone extends Phone {
  hold: (method: string, path: string) => boolean = () => false;
  private waiting: { key: string; go: () => void }[] = [];

  override async request(method: string, path: string, init?: RequestInit): Promise<Response> {
    const held = this.hold(method, path);
    const reply = await super.request(method, path, init);
    if (held) await new Promise<void>((go) => this.waiting.push({ key: `${method} ${path}`, go }));

    return reply;
  }

  async held(key: string): Promise<void> {
    await until(() => this.waiting.some((w) => w.key === key), `${key} 의 답을 붙잡기`);
  }

  async release(): Promise<void> {
    this.hold = () => false;
    this.waiting.forEach((w) => w.go());
    this.waiting = [];
    await this.quiet();
  }
}

/** 답이 오기 전에 이어서 손댄다. 답이 온 뒤에도, 껐다 켠 뒤에도 마지막 모습이어야 한다. */
export async function beforeReply(key: string, act: (phone: Phone) => void, then: (phone: Phone) => void, want: Partial<View>) {
  const phone = await usedPhone(new SlowPhone());
  phone.hold = (method, path) => `${method} ${path}` === key;
  act(phone);
  await phone.held(key);
  then(phone);
  await phone.release();
  expect(onPhone(phone)).toMatchObject(want);
  await phone.open();
  await expectSame(phone, want);
}

/** 서버가 낡은 목록을 이미 내보낸 뒤, 그 답이 폰에 닿기 전에 손댄다. */
export async function duringSync(key: string, act: (phone: Phone) => void, want: Partial<View>) {
  const phone = await usedPhone(new SlowPhone());
  phone.hold = (method, path) => `${method} ${path}` === key;
  const opening = phone.open();
  await phone.held(key);
  act(phone);
  await phone.quiet();
  await phone.release();
  await opening;
  await expectSame(phone, want);
}

export type Body = Record<string, unknown>;

/** 앱 없이 서버에 바로 묻는 사람. */
export async function user() {
  const account = await newAccount();
  const { accessToken } = (await signInTo(account))!;
  const ask = <T = Body>(method: string, path: string, body?: unknown) =>
    call<T>(method, `/api/v1${path}`, body, accessToken);
  const make = async (path: string, body: Body, id: string): Promise<number> => {
    const { status, data } = await ask('POST', path, body);
    if (status !== 200) throw new Error(`준비하다 실패했다: ${path} (${status})`);

    return data[id] as number;
  };

  return { account, ask, make };
}

export type User = Awaited<ReturnType<typeof user>>;

export const FOOD = 'DC006';
export const MISSING = 999_999_999;
export const long = (n: number) => '가'.repeat(n);
export const recordBody = (over: Body = {}): Body => ({
  amount: 4500, categoryCode: FOOD, transactionDate: toDateKey(today), memo: '', merchant: '카페', ...over,
});
export const methodBody = (over: Body = {}): Body => ({ name: '내 카드', kind: 'CARD', color: 'violet', ...over });
export const recurringBody = (over: Body = {}): Body => ({
  name: '월세', amount: 500_000, cycleDay: 1, categoryCode: FOOD, autoRecord: false, remindBeforeDays: 3, ...over,
});

/** 물어본 것마다 응답 코드를 모은다. 기대와 다른 것만 이름째 보인다. */
export async function answers(asks: Record<string, () => Promise<{ status: number }>>): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, ask] of Object.entries(asks)) out[name] = (await ask()).status;

  return out;
}

export const unlike = (got: Record<string, number>, ...expected: number[]) =>
  Object.fromEntries(Object.entries(got).filter(([, status]) => !expected.includes(status)));

/** 본문에서 칸 하나씩만 망가뜨려 보낸다. */
export const broken = (who: User, verb: string, path: string, valid: (over: Body) => Body, cases: Record<string, Body>) =>
  answers(Object.fromEntries(Object.entries(cases).map(([name, over]) => [name, () => who.ask(verb, path, valid(over))])));
