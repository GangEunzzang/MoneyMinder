import { type Category, expenseCategories, findCategory, SEED_CATEGORIES } from '@/entities/category/model';
import type { NewTransaction } from '@/entities/transaction/model';
import {
  allowanceLine,
  headlineText,
  paceLine,
  pastMonthLine,
  rowRight,
  rowSub,
  STATUS_LABEL,
  urgentText,
  weekLine,
} from '@/features/budget/model/budgetCopy';
import {
  burnDown,
  categoryBudgetRows,
  dailySpend,
  daysInMonth,
  daysPassed,
  pace,
  thisWeekSpend,
  urgentCategory,
  weeklyBudget,
} from '@/features/budget/model/budgetView';
import { allowanceAhead, daysLeftInMonth } from '@/features/report/model/allowance';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { type Fault, Person, Phone, until } from '../phone';
import { call, type Credential, savedOn, signInTo } from '../server';

export const BUDGETS = '/api/v1/budgets';
export const CATEGORIES = '/api/v1/categories';
export const LEDGER_KEY = 'moneyminder.ledger.v2';
export const CATEGORY_KEY = 'moneyminder.categories.v1';
export const FOOD_CODE = 'DC006';
export const DEFAULT_BUDGET = 1_200_000;

export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();
export const labelOf = (phone: Phone, id: string) => findCategory(categories(phone).categories, id).label;
export const categoryOf = (phone: Phone, label: string): Category =>
  categories(phone).categories.find((c) => c.label === label)!;
export const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!;

const seedLabels = new Set(SEED_CATEGORIES.map((c) => c.label));
/** 처음부터 있던 것을 뺀, 내가 만든 카테고리 이름. 목록 순서 그대로다. */
export const myCategories = (phone: Phone) =>
  categories(phone)
    .categories.map((c) => c.label)
    .filter((label) => !seedLabels.has(label));

export async function newPhone(): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  if (!phone.connected) throw new Error(`준비 실패: ${JSON.stringify(phone.requests)}`);

  return phone;
}

export async function signedInPhone(person: Person): Promise<Phone> {
  const phone = await newPhone();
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

export async function setBudget(phone: Phone, amount: number): Promise<void> {
  ledger(phone).setBudget(amount);
  await phone.quiet();
}

export async function setCategoryBudget(phone: Phone, categoryId: string, amount: number): Promise<void> {
  ledger(phone).setCategoryBudget(categoryId, amount);
  await phone.quiet();
}

export async function addCategory(phone: Phone, label: string, income = false): Promise<string> {
  categories(phone).add({ label, icon: 'book', tint: 'mint', tintSoft: 'mintSoft', ...(income ? { income } : {}) });
  await phone.quiet();

  return categoryOf(phone, label).id;
}

export async function removeCategory(phone: Phone, id: string): Promise<void> {
  categories(phone).remove(id);
  await phone.quiet();
}

export async function edit(phone: Phone, merchant: string, patch: Partial<NewTransaction>): Promise<void> {
  ledger(phone).update(recordOf(phone, merchant).id, patch);
  await phone.quiet();
}

/** 서버에 남은 이번 달 예산. 카테고리 코드로 묶는다. */
export const budgetsOn = async (account: Credential): Promise<Record<string, number>> =>
  Object.fromEntries((await savedOn(account)).budgets.map((b) => [b.categoryCode ?? '총액', b.amount]));

export async function asOwner<T>(person: Person, method: string, path: string, body?: unknown): Promise<T> {
  const { accessToken } = (await signInTo(person.account!))!;
  const { status, data } = await call<T>(method, path, body, accessToken);
  if (status !== 200) throw new Error(`${method} ${path} ${status}`);

  return data;
}

/** 기기 달력만 그날이다. 서버 시계는 그대로고, 예산은 기기가 말한 달로 저장된다. */
export async function onDay(day: Date, run: () => Promise<void>): Promise<void> {
  jest.useFakeTimers({
    now: day,
    advanceTimers: true,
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

export async function inNextMonth(run: () => Promise<void>): Promise<void> {
  const today = new Date();

  await onDay(new Date(today.getFullYear(), today.getMonth() + 1, 10, 12), run);
}

/** budget.tsx 가 화면에 쓰는 말. */
export function budgetScreen(phone: Phone, ym = monthKey(new Date())) {
  const today = new Date(`${toDateKey(new Date())}T00:00:00`);
  const past = ym < monthKey(today);
  const { budget, categoryBudgets, transactions } = ledger(phone);
  const cats = expenseCategories(categories(phone).categories);
  const days = daysInMonth(ym);
  const passed = daysPassed(ym, today);
  const daily = dailySpend(transactions, ym);
  const spent = daily.reduce((a, b) => a + b, 0);
  const speed = pace(budget, spent, passed, days);
  const { rows, unbudgeted } = categoryBudgetRows(cats.map((c) => c.id), categoryBudgets, transactions, ym);
  const spentToday = daily[today.getDate() - 1] ?? 0;
  const daysLeft = daysLeftInMonth(today);
  const month = Number(ym.slice(5));
  const urgent = urgentCategory(rows);
  const perDay = allowanceAhead({ budget, spent, spentToday, today }) ?? 0;

  return {
    headline: headlineText(budget, spent, past ? month : undefined),
    status: STATUS_LABEL[speed.status],
    pace: past ? pastMonthLine(budget, spent) : paceLine(speed, passed, false),
    allowance: allowanceLine(perDay, daysLeft),
    perDay,
    week: weekLine(thisWeekSpend(daily, today), weeklyBudget(budget, days)),
    points: burnDown(budget, daily, passed),
    rows: rows.map((row) => {
      const each = past ? null : Math.max(0, Math.floor((row.limit - row.used) / daysLeft / 100) * 100);
      const { main, sub } = rowRight(row);

      return `${labelOf(phone, row.id)} · ${main} · ${sub} · ${rowSub(row, each, past ? month : undefined)}`;
    }),
    unbudgeted: unbudgeted.map((id) => labelOf(phone, id)),
    urgent: urgent ? urgentText(labelOf(phone, urgent.id), urgent) : null,
  };
}

export type View = { records: string[]; categories: string[]; budget: number | null; foodBudget: number | null };

const recordLine = (merchant: string | null, amount: number, category = '기본') => [merchant, amount, category].join('|');

export function onPhone(phone: Phone): View {
  const mine = myCategories(phone);
  const { budget, categoryBudgets } = ledger(phone);

  return {
    records: phone.records
      .filter((t) => t.source !== 'recurring')
      .map((t) => recordLine(t.merchant, t.amount, mine.find((label) => categoryOf(phone, label).id === t.categoryId)))
      .sort(),
    categories: mine.sort(),
    budget,
    foodBudget: categoryBudgets.food ?? null,
  };
}

export async function onServer(account: Credential): Promise<View> {
  const saved = await savedOn(account);
  const amountOf = (code: string | null) => saved.budgets.find((b) => b.categoryCode === code)?.amount ?? null;

  return {
    records: saved.records
      .map((r) => recordLine(r.merchant, r.amount, saved.categories.find((c) => c.categoryCode === r.categoryCode)?.categoryName))
      .sort(),
    categories: saved.categories.map((c) => c.categoryName).sort(),
    budget: amountOf(null),
    foodBudget: amountOf(FOOD_CODE),
  };
}

export async function expectSame(phone: Phone, want: Partial<View> = {}, account = phone.guest()!): Promise<void> {
  const [screen, server] = [onPhone(phone), await onServer(account)];

  expect(screen).toMatchObject(want);
  expect(server).toMatchObject(want);
  expect(screen).toEqual(server);
}

/** 이미 쓰고 있던 폰. 고치고 지울 카테고리와 그것으로 적은 기록이 서버에 올라가 있다. */
export async function usedPhone<T extends Phone>(phone: T): Promise<T> {
  await phone.open();
  if (!phone.connected) throw new Error(`준비 실패: ${JSON.stringify(phone.requests)}`);
  const hobby = await addCategory(phone, '취미');
  await phone.record({ amount: 30_000, merchant: '학원', categoryId: hobby });

  return phone;
}

const isWrite = (method: string, path: string) => method !== 'GET' && !path.startsWith('/api/v1/users/');

export type Change = {
  act: (phone: Phone) => void;
  look: keyof View;
  want: unknown;
  /** 새로 만드는 일은 서버가 거절해도 되돌아가면 안 된다. */
  adds?: boolean;
};

/** 그 일을 하는 동안만 서버가 망가졌다가 돌아온 폰을 껐다 켠다. 폰과 서버가 모두 바라는 모습이어야 한다. */
export async function survives({ act, look, want, adds }: Change, faults: NonNullable<Fault>[]): Promise<void> {
  await Promise.all(
    faults.map(async (fault) => {
      const phone = await usedPhone(new Phone());
      const before = onPhone(phone)[look];

      phone.network = (method, path) => (isWrite(method, path) ? fault : null);
      act(phone);
      await phone.quiet();
      phone.network = 'on';
      await phone.open();

      // 서버가 403 · 404 로 거절한 수정 · 삭제는 되돌아가도 된다. 화면과 서버가 갈리는 것만 막는다.
      const mayRevert = !adds && (fault === 403 || fault === 404);
      expect(mayRevert ? [before, want] : [want]).toContainEqual(onPhone(phone)[look]);
      await expectSame(phone);
    }),
  );
}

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
    await until(() => this.waiting.some((w) => w.key.startsWith(key)), `${key} 의 답을 붙잡기`);
  }

  async release(): Promise<void> {
    this.hold = () => false;
    for (const w of this.waiting) w.go();
    this.waiting = [];
    await this.quiet();
  }
}

/** 답이 오기 전에 이어서 손댄다. 답이 온 뒤에도, 껐다 켠 뒤에도 마지막 모습이어야 한다. */
export async function beforeReply(
  key: string,
  act: (phone: SlowPhone) => void,
  then: (phone: SlowPhone) => void,
  want: Partial<View>,
): Promise<void> {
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
export async function duringSync(key: string, act: (phone: SlowPhone) => void, want: Partial<View>): Promise<void> {
  const phone = await usedPhone(new SlowPhone());
  phone.hold = (method, path) => `${method} ${path}`.startsWith(key);
  const opening = phone.open();
  await phone.held(key);
  act(phone);
  await phone.quiet();
  await phone.release();
  await opening;
  await expectSame(phone, want);
}
