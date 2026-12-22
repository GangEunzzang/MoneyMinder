import type { Provider } from '@/features/auth/port/AuthGateway';
import type { Transaction } from '@/entities/transaction/model';

import { type Fault, type Network, Person, Phone } from '../phone';
import { call, type Credential, savedOn, signInTo } from '../server';

export const LOGIN = '/api/v1/users/login';
export const LINK_TICKET = '/api/v1/auth/link-ticket';
export const EXCHANGE = '/api/v1/auth/exchange';
export const APPLE = '/api/v1/auth/apple';
export const REISSUE = '/api/v1/auth/reissue';
export const ME = '/api/v1/users/me';

export const broken =
  (path: string, fault: Fault, method?: string): Network =>
  (m, p) =>
    p.startsWith(path) && (!method || m === method) ? fault : null;

export async function newPhone(...merchants: string[]): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  for (const merchant of merchants) await phone.record({ amount: 1000, merchant });

  return phone;
}

/** 다른 폰에서 가입하고 기록까지 남겨 둔 사람. */
export async function personWith(...merchants: string[]): Promise<Person> {
  const person = await Person.joined();
  const other = new Phone();
  await other.open();
  await other.login(person);
  for (const merchant of merchants) await other.record({ amount: 2000, merchant });
  other.close();

  return person;
}

/** 이 폰에서 가계부를 이루는 것을 한 가지씩 모두 만든다. */
export async function furnish(phone: Phone, tag: string): Promise<void> {
  const { category, ledger, method, mission, recurring } = phone.app;

  category.useCategoryStore.getState().add({ label: `${tag}취미`, icon: 'book', tint: 'mint', tintSoft: 'mintSoft' });
  method.usePaymentMethods
    .getState()
    .add({ id: `${tag}-card`, name: `${tag}카드`, kind: 'card', color: 'mint', billingDay: 14 });
  await phone.quiet();

  const categoryId = category.useCategoryStore.getState().categories.find((c) => c.label === `${tag}취미`)!.id;
  const paymentMethodId = phone.methods.find((m) => m.name === `${tag}카드`)!.id;

  recurring.useRecurring.getState().add({
    id: `${tag}-rent`,
    name: `${tag}월세`,
    amount: 400_000,
    cycleDay: 28,
    categoryId,
    paymentMethodId,
    autoRecord: false,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  });
  mission.useMissions.getState().start({ id: 'cafe-diet', target: 3, period: 'forever', startedOn: '2026-12-01' });
  ledger.useLedger.getState().setBudget(777_000);
  await phone.record({ amount: 12_000, merchant: `${tag}책방`, categoryId, paymentMethodId });
}

/** 화면에 보이는 가계부를 id 없이 이름으로 옮긴 것. */
export function book(phone: Phone) {
  const { category, ledger, mission, recurring } = phone.app;
  const { categories } = category.useCategoryStore.getState();
  const categoryOf = (id: string) => categories.find((c) => c.id === id)?.label ?? null;
  const methodOf = (id: string | null) => phone.methods.find((m) => m.id === id)?.name ?? null;

  return {
    records: phone.records
      .filter((t) => t.source !== 'recurring')
      .map((t) => [t.merchant, t.amount, categoryOf(t.categoryId), methodOf(t.paymentMethodId)].join('|'))
      .sort(),
    methods: phone.methods.map((m) => m.name).sort(),
    recurrings: recurring.useRecurring
      .getState()
      .items.map((r) => [r.name, r.amount, categoryOf(r.categoryId), methodOf(r.paymentMethodId)].join('|'))
      .sort(),
    missions: mission.useMissions
      .getState()
      .active.map((m) => `${m.id}|${m.target}`)
      .sort(),
    budget: ledger.useLedger.getState().budget,
    customCategories: categories.filter((c) => /^[cs]\d|^c[a-z0-9]+-/.test(c.id)).map((c) => c.label).sort(),
  };
}

export async function merchantsOn(account: Credential): Promise<(string | null)[]> {
  return (await savedOn(account)).records.map((r) => r.merchant).sort();
}

/** 화면과 서버가 같은 것을 같은 번호로 갖고 있다. 남의 번호가 섞이면 여기서 걸린다. */
export async function expectSameAsServer(phone: Phone, account: Credential): Promise<void> {
  const saved = await savedOn(account);
  const ids = (list: { id: string }[]) => list.map((x) => x.id).sort();
  const numbers = (list: number[]) => list.map(String).sort();

  expect(ids(phone.records)).toEqual(numbers([...saved.records, ...saved.autoRecords].map((r) => r.accountId)));
  expect(ids(phone.methods)).toEqual(numbers(saved.methods.map((m) => m.paymentMethodId)));
  expect(ids(phone.app.recurring.useRecurring.getState().items)).toEqual(
    numbers(saved.recurrings.map((r) => r.recurringId)),
  );
  expect(phone.app.ledger.useLedger.getState().budget).toBe(saved.budgets.find((b) => b.categoryCode == null)?.amount);
}

/** 서버에서 이 폰의 세션만 끊는다. */
export async function expireSession(phone: Phone, person: Person): Promise<void> {
  const { refreshToken } = JSON.parse(phone.keychain.get('moneyminder.session.v1')!) as { refreshToken: string };
  const { accessToken } = (await signInTo(person.account!))!;
  const { status } = await call('POST', '/api/v1/auth/logout', { refreshToken }, accessToken);
  if (status !== 200) throw new Error(`세션을 끊지 못했다 (${status})`);
}

/** 어느 기록을 쓸지 묻는 창까지만 간다. */
export async function loginUntilAsked(phone: Phone, person: Person, provider: Provider = 'kakao') {
  const held = phone as unknown as { person: Person | null };

  held.person = person;
  const result = await phone.app.auth.signInWith(provider);
  held.person = null;

  return result;
}

export const signups = (phone: Phone) => phone.requests.filter((r) => r.path === '/api/v1/users/signup').length;

export const LEDGER = 'moneyminder.ledger.v2';
export const METHODS = 'moneyminder.payment-methods.v1';
export const RECURRING = 'moneyminder.recurring.v1';
export const MISSIONS = 'moneyminder.missions.v1';
export const CATEGORIES = 'moneyminder.categories.v1';
export const CAPTURE = 'moneyminder.capture.v1';
export const APP = 'moneyminder.app.v1';
export const PENDING = 'moneyminder.upload-pending.v1';
export const LEGACY_GUEST = 'moneyminder.device-account.v1';
export const SESSION = 'moneyminder.session.v1';

export type LedgerState = {
  transactions: Partial<Transaction>[];
  budget?: number;
  budgetIds?: Record<string, unknown>;
};

export const now = new Date();
export const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const THIS_MONTH = monthOf(now);

export function rewrite<S>(phone: Phone, key: string, change: (state: S) => object, version = 0): void {
  const raw = phone.disk.get(key);
  const state = (raw ? (JSON.parse(raw) as { state: S }).state : {}) as S;

  phone.disk.set(key, JSON.stringify({ state: change(state), version }));
}

export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
export const missions = (phone: Phone) => phone.app.mission.useMissions.getState();
export const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();
export const methodId = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)?.id ?? null;
export const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant);
export const petId = (phone: Phone) => categories(phone).categories.find((c) => c.label === '반려동물')?.id ?? null;

export async function addPet(phone: Phone): Promise<string> {
  const { id: _id, ...food } = categories(phone).categories.find((c) => c.id === 'food')!;
  categories(phone).add({ ...food, label: '반려동물' });
  await phone.quiet();

  return petId(phone)!;
}

/** 한동안 쓴 게스트 폰. 모든 것이 이 폰의 계정 번호를 달고 있다. */
export async function livedIn(): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  await phone.record({ amount: 4500, merchant: '예전카페', paymentMethodId: methodId(phone, '신한체크') });
  await phone.record({ amount: 30_000, merchant: '예전병원', categoryId: await addPet(phone) });
  ledger(phone).setBudget(800_000);
  await phone.quiet();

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

export async function asOwner<T>(person: Person, method: string, path: string, body?: unknown): Promise<T> {
  const { accessToken } = (await signInTo(person.account!))!;
  const { status, data } = await call<T>(method, path, body, accessToken);
  if (status !== 200) throw new Error(`${method} ${path} ${status}`);

  return data;
}

export const writeOnServer = (person: Person, merchant: string) =>
  asOwner(person, 'POST', '/api/v1/account-books', {
    amount: 7000,
    categoryCode: 'DC006',
    transactionDate: `${THIS_MONTH}-01`,
    memo: '',
    merchant,
    paymentMethodId: null,
  });

/** #302. 폰에는 남의 번호가 남아 있고, 지금 계정에는 기록만 있고 결제수단 · 고정지출 · 예산은 없다. */
export async function mixedUp(): Promise<{ phone: Phone; me: Person; before: Phone }> {
  const before = await livedIn();
  const phone = diskOf(before);
  const me = await Person.joined();
  await writeOnServer(me, '내기록');
  await signedInAs(phone, me);
  await phone.open();

  return { phone, me, before };
}

/** 풀린 폰에 다른 사람이 로그인한다. */
export async function takeOverExpired(other: Person, expected: string[]): Promise<void> {
  const phone = await newPhone();
  const mine = new Person();
  await phone.login(mine);
  await furnish(phone, '나');
  await expireSession(phone, mine);
  await phone.open();
  await phone.record({ amount: 100, merchant: '풀린사이' });
  await phone.login(other);

  expect(await merchantsOn(other.account!)).toEqual(expected);
  expect(phone.merchants).toEqual(expected);
  expect(book(phone).methods).not.toContain('나카드');
  expect(book(phone).customCategories).toEqual([]);
  await expectSameAsServer(phone, other.account!);
}

export async function withdrawTwice(phone: Phone): Promise<void> {
  phone.network = broken(ME, 'lostReply', 'DELETE');
  await expect(phone.withdraw()).rejects.toThrow();
  phone.network = 'on';
  await phone.withdraw();
  await phone.open();

  expect(phone.account.kind).toBe('guest');
  expect(phone.merchants).toEqual([]);
}

const api = async <T>(phone: Phone, method: string, path: string, body?: unknown): Promise<T> => {
  const { data } = await call<T>(method, `/api/v1${path}`, body, phone.app.api.getAccessToken());

  return data;
};

/** 이 폰의 계정으로 만든 공유 그룹. */
export const joinedGroup = async (phone: Phone): Promise<number> =>
  (await api<{ groupId: number }>(phone, 'POST', '/share-groups', { name: '우리집' })).groupId;

/** 그룹 멤버에게 보이는 이름. */
export const nicknameIn = async (phone: Phone, groupId: number): Promise<string> =>
  (await api<{ nickname: string }[]>(phone, 'GET', `/share-groups/${groupId}/members`))[0].nickname;
