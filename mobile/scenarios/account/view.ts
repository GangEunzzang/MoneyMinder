import { SEED_CATEGORIES } from '@/entities/category/model';
import { pendingAutoRecords, recordsLocally } from '@/features/recurring/model/auto-record';
import { toDateKey } from '@/shared/lib/format';

import { type Fault, Person, Phone } from '../phone';
import { type Credential, savedOn } from '../server';

export type View = {
  records: string[];
  autos: string[];
  methods: string[];
  recurrings: string[];
  missions: string[];
  categories: string[];
  budget: number | null;
  foodBudget: number | null;
};

export const FOOD_CODE = 'DC006';
export const seedLabels = new Set(SEED_CATEGORIES.map((c) => c.label));
export const today = () => toDateKey(new Date());
export const isWrite = (method: string, path: string) => method !== 'GET' && !path.startsWith('/api/v1/users/');

export function recordLine(r: { merchant: string | null; amount: number; needsReview: boolean }, method = '-', category = '기본') {
  return [r.merchant, r.amount, method, category, ...(r.needsReview ? ['확인 필요'] : [])].join('|');
}

export function onPhone(phone: Phone): View {
  const { category, ledger, mission, recurring } = phone.app;
  const { budget, categoryBudgets } = ledger.useLedger.getState();
  const custom = category.useCategoryStore.getState().categories.filter((c) => !seedLabels.has(c.label));

  return {
    records: phone.records
      .filter((t) => t.source !== 'recurring')
      .map((t) =>
        recordLine(
          t,
          phone.methods.find((m) => m.id === t.paymentMethodId)?.name,
          custom.find((c) => c.id === t.categoryId)?.label,
        ),
      )
      .sort(),
    autos: phone.records.filter((t) => t.source === 'recurring').map((t) => t.merchant).sort(),
    methods: phone.methods.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: recurring.useRecurring
      .getState()
      .items.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`)
      .sort(),
    missions: mission.useMissions.getState().active.map((m) => `${m.id}|${m.target}`).sort(),
    categories: custom.map((c) => c.label).sort(),
    budget,
    foodBudget: categoryBudgets.food ?? null,
  };
}

export async function onServer(account: Credential): Promise<View> {
  const saved = await savedOn(account);
  const methods = saved.methods as ((typeof saved.methods)[number] & { captureAlias: string | null })[];
  const recurrings = saved.recurrings as ((typeof saved.recurrings)[number] & { autoRecord: boolean })[];
  const missions = saved.missions as ((typeof saved.missions)[number] & { target: number })[];

  return {
    records: saved.records
      .map((r) =>
        recordLine(
          r,
          methods.find((m) => m.paymentMethodId === r.paymentMethodId)?.name,
          saved.categories.find((c) => c.categoryCode === r.categoryCode)?.categoryName,
        ),
      )
      .sort(),
    autos: saved.autoRecords.map((r) => r.merchant ?? '').sort(),
    methods: methods.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: recurrings.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`).sort(),
    missions: missions.filter((m) => m.status === 'ACTIVE').map((m) => `${m.missionCode}|${m.target}`).sort(),
    categories: saved.categories.map((c) => c.categoryName).sort(),
    budget: saved.budgets.find((b) => b.categoryCode == null)?.amount ?? null,
    foodBudget: saved.budgets.find((b) => b.categoryCode === FOOD_CODE)?.amount ?? null,
  };
}

export const methodId = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)!.id;
export const recordId = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!.id;
export const recurringId = (phone: Phone, name: string) =>
  phone.app.recurring.useRecurring.getState().items.find((r) => r.name === name)!.id;
export const categoryId = (phone: Phone, label: string) =>
  phone.app.category.useCategoryStore.getState().categories.find((c) => c.label === label)!.id;

export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const methods = (phone: Phone) => phone.app.method.usePaymentMethods.getState();
export const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
export const missions = (phone: Phone) => phone.app.mission.useMissions.getState();
export const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();

export const addRecord = (phone: Phone, merchant: string, amount = 8000, extra: { memo?: string } = {}) =>
  ledger(phone).add({ type: 'expense', categoryId: 'food', paymentMethodId: null, date: today(), merchant, amount, ...extra });
export const addMethod = (phone: Phone, name: string) =>
  methods(phone).add({ id: `local-${name}`, name, kind: 'card', color: 'violet', billingDay: null, captureAlias: null });
export const addCategory = (phone: Phone, label: string) =>
  categories(phone).add({ label, icon: 'film', tint: 'violet', tintSoft: 'violetSoft' });
export const addRecurring = (phone: Phone, name: string, autoRecord: boolean, paymentMethodId: string | null = null) =>
  recurring(phone).add({
    id: `local-${name}`,
    name,
    amount: 500_000,
    cycleDay: 1,
    categoryId: 'living',
    paymentMethodId,
    autoRecord,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  });
export const startMission = (phone: Phone, id: 'cafe-diet' | 'delivery-cut', target: number) =>
  missions(phone).start({ id, target, period: 'week', startedOn: today() });

/** 이미 쓰고 있던 폰. 고치고 지울 것이 종류마다 하나씩 서버에 올라가 있다. */
export async function usedPhone<T extends Phone>(phone: T): Promise<T> {
  await phone.open();
  if (!phone.connected) throw new Error(`준비 실패: ${JSON.stringify(phone.requests)}`);
  addCategory(phone, '취미');
  addMethod(phone, '우리카드');
  await phone.quiet();

  const { add } = ledger(phone);
  const paymentMethodId = methodId(phone, '우리카드');
  add({ type: 'expense', amount: 30_000, merchant: '학원', categoryId: categoryId(phone, '취미'), paymentMethodId, date: today() });
  add({
    type: 'expense',
    amount: 5000,
    merchant: '편의점',
    categoryId: 'food',
    paymentMethodId: null,
    date: today(),
    source: 'shortcut',
    captureKey: `key-${Math.random()}`,
    needsReview: true,
  });
  addRecurring(phone, '월세', false, paymentMethodId);
  startMission(phone, 'cafe-diet', 5);
  await phone.quiet();

  return phone;
}

/** 서버에 한 번도 닿지 못한 채 쓴 폰. */
export async function phoneUsedOffline(): Promise<Phone> {
  const phone = new Phone();
  phone.network = 'off';
  await phone.open();
  addCategory(phone, '취미');
  addMethod(phone, '우리카드');
  addRecord(phone, '점심');
  ledger(phone).add({
    type: 'expense',
    amount: 30_000,
    merchant: '학원',
    categoryId: categoryId(phone, '취미'),
    paymentMethodId: methodId(phone, '우리카드'),
    date: today(),
  });
  addRecurring(phone, '월세', true, methodId(phone, '우리카드'));
  startMission(phone, 'cafe-diet', 5);
  ledger(phone).setBudget(900_000);
  ledger(phone).setCategoryBudget('food', 300_000);
  await phone.quiet();

  return phone;
}

/** useAutoRecord 와 같은 일. Phone 은 화면을 켜지 않아 이 훅이 돌지 않는다. */
export function recordDueOnPhone(phone: Phone): void {
  if (!recordsLocally(phone.app.session.useSession.getState().status)) return;

  for (const due of pendingAutoRecords(recurring(phone).items, new Date())) {
    ledger(phone).add(due.transaction, { leaveToServer: true });
    recurring(phone).markRecorded(due.recurringId, due.month);
  }
}

export async function expectSame(phone: Phone, want: Partial<View> = {}, account = phone.guest()!): Promise<void> {
  const [screen, server] = [onPhone(phone), await onServer(account)];

  expect(screen).toMatchObject(want);
  expect(server).toMatchObject(want);
  expect(screen).toEqual(server);
}

export async function loggedIn(phone = new Phone()): Promise<{ phone: Phone; account: Credential }> {
  const person = new Person();
  if (!phone.disk.size) await usedPhone(phone);
  await phone.login(person);

  return { phone, account: person.account! };
}

export const on = (fault: Fault, hits: (method: string, path: string) => boolean) => (method: string, path: string) =>
  hits(method, path) ? fault : null;

export type Sweep = (n: number, count: number) => Fault;
export const cutFrom: Sweep = (n, count) => (count >= n ? 'drop' : null);
export const loseAndCut: Sweep = (n, count) => (count === n ? 'lostReply' : count > n ? 'drop' : null);
export const loseOne: Sweep = (n, count) => (count === n ? 'lostReply' : null);
export const failOne: Sweep = (n, count) => (count === n ? 500 : null);

export const FIRST_UPLOAD_REQUESTS = 40;

/** 첫 올리기의 몇 번째 요청이 망가지는지를 하나씩 옮겨 가며, 다시 켰을 때 어긋난 자리를 모은다. */
export async function brokenPlaces(at: Sweep): Promise<string[]> {
  const broken: string[] = [];

  const run = async (n: number) => {
    const phone = await phoneUsedOffline();
    const { autos: _, ...want } = onPhone(phone);
    let count = 0;
    let hit = '';
    phone.network = (method, path) => {
      count += 1;
      if (count === n) hit = `${method} ${path}`;

      return at(n, count);
    };
    await phone.open();
    phone.network = 'on';
    await phone.open();

    const [screen, server] = [onPhone(phone), await onServer(phone.guest()!)];
    const keys = Object.keys(want) as (keyof typeof want)[];
    const same = [screen, server].every((view) => keys.every((key) => JSON.stringify(view[key]) === JSON.stringify(want[key])));
    const rent = [screen, server].every(({ autos }) => autos.filter((name) => name === '월세').length === 1);

    if (!same || !rent) broken.push(hit);
  };

  for (let from = 1; from <= FIRST_UPLOAD_REQUESTS; from += 10) {
    await Promise.all(Array.from({ length: 10 }, (_, i) => run(from + i)));
  }

  return [...new Set(broken)].sort();
}

/** 첫 올리기에서 그 요청의 첫 번째만 망가뜨린다. */
export async function firstUploadWith(fault: Fault, key: string): Promise<{ phone: Phone; want: Partial<View> }> {
  const phone = await phoneUsedOffline();
  const { autos: _, ...want } = onPhone(phone);
  let done = false;
  phone.network = (method, path) => {
    if (done || `${method} ${path}` !== key) return null;
    done = true;

    return fault;
  };
  await phone.open();
  phone.network = 'on';
  await phone.open();
  expect(done).toBe(true);

  return { phone, want };
}

export const RECORDS = '/api/v1/account-books';
export const HOBBY_RECORD = '학원|30000|우리카드|취미';
export const TO_REVIEW = '편의점|5000|-|기본|확인 필요';

/** 액세스 토큰이 끝난 서버. renew 로 새 토큰을 받을 때까지 모두 401 이다. */
export function expired(phone: Phone, renew: string): void {
  let over = true;
  phone.network = (_, path) => {
    if (path === renew) over = false;

    return over ? 401 : null;
  };
}
