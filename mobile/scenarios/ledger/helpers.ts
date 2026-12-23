import type * as ReactModule from 'react';

import type { NewTransaction } from '@/entities/transaction/model';
import { monthKey, shiftMonth, toDateKey, won } from '@/shared/lib/format';

import { Person, Phone, until } from '../phone';
import { type Answer, call, type Credential, newAccount, savedOn, send, signInTo, type Tokens } from '../server';

type Params = Record<string, string | undefined>;
type Nav = { params: Params; went: { pathname: string; params: Params }[] };
type Json = { props: Record<string, unknown>; children: (Json | string)[] | null };
type Node = { props: Record<string, unknown>; children: (Node | string)[]; findAll: (test: (n: Node) => boolean) => Node[] };
type Tree = { root: Node; toJSON: () => Json | Json[] | null; unmount: () => void };
type Screens = {
  React: typeof ReactModule;
  renderer: { create: (e: unknown) => Tree };
  pages: Record<string, ReactModule.ComponentType>;
};

const nav: Nav = { params: {}, went: [] };
(globalThis as { __nav?: Nav }).__nav = nav;

// react-native 는 부품을 처음 쓸 때 읽는다. 폰 밖에서 읽혀도 같은 React 를 쓰게 한다.
jest.mock('react', () => ((globalThis as { __react?: unknown }).__react ??= jest.requireActual('react')));

jest.mock('expo-router', () => {
  const state = () => (globalThis as unknown as { __nav: Nav }).__nav;
  const go = (to: string | { pathname: string; params?: Params }) => {
    const [pathname, query = ''] = typeof to === 'string' ? to.split('?') : [to.pathname];
    const params = typeof to === 'string' ? Object.fromEntries(new URLSearchParams(query)) : (to.params ?? {});
    state().went.push({ pathname, params });
  };

  return {
    router: { push: go, replace: go, back: () => go('back'), canGoBack: () => true },
    useLocalSearchParams: () => state().params,
    useFocusEffect: () => undefined,
  };
});

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual('react-native-reanimated/mock');

  return {
    ...mock,
    __esModule: true,
    default: mock.default,
    useReducedMotion: () => true,
    useSharedValue: (value: unknown) => ({ value, get: () => value, set: () => undefined }),
  };
});

jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => undefined,
  getPermissionsAsync: async () => ({ granted: false, status: 'undetermined' }),
  requestPermissionsAsync: async () => ({ granted: false, status: 'denied' }),
  getAllScheduledNotificationsAsync: async () => [],
  AndroidImportance: {},
  SchedulableTriggerInputTypes: {},
}));

const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));

/** 켜진 폰에서 연 화면 하나. 누르고, 적고, 보이는 글자를 읽는다. */
export class Page {
  constructor(
    readonly phone: Phone,
    private readonly tree: Tree,
  ) {}

  /** 보이는 글자. 위에서 아래로. */
  get texts(): string[] {
    const out: string[] = [];
    const walk = (node: Json | string): void => {
      if (typeof node === 'string') return;
      const words = (node.children ?? []).filter((c) => typeof c === 'string').join('');
      if (words.trim()) out.push(words);
      node.children?.forEach(walk);
    };
    const json = this.tree.toJSON();
    (Array.isArray(json) ? json : json ? [json] : []).forEach(walk);

    return out;
  }

  /** 이름표 바로 뒤에 오는 글자. 「지출」 → 「21,500원」 */
  after(label: string): string | undefined {
    return this.texts[this.texts.indexOf(label) + 1];
  }

  can(name: string): boolean {
    return this.find(name, 'onPress') != null;
  }

  private find(name: string, prop: string): Node | undefined {
    const usable = this.tree.root.findAll((n) => typeof n.props[prop] === 'function' && n.props.disabled !== true);
    const named = (n: Node) => [n.props.accessibilityLabel, n.props.label, n.props.title].includes(name);

    return usable.find(named) ?? usable.find((n) => textOf(n) === name);
  }

  private async use(name: string, prop: string, ...args: unknown[]): Promise<void> {
    await until(() => this.find(name, prop) != null, `화면의 「${name}」 · 보이는 것: ${this.texts.join(' / ')}`, 3000);
    (this.find(name, prop)!.props[prop] as (...a: unknown[]) => void)(...args);
    await this.phone.quiet();
  }

  async press(...names: string[]): Promise<void> {
    for (const name of names) await this.use(name, 'onPress');
  }

  /** 떠 있는 확인 창의 단추. 같은 이름의 줄이 화면에 있어도 창의 것을 누른다. */
  async answer(label: string): Promise<void> {
    const [dialog] = this.tree.root.findAll((n) => n.props.visible === true && n.props.confirmLabel === label);
    (dialog.props.onConfirm as () => void)();
    await this.phone.quiet();
  }

  type(name: string, text: string): Promise<void> {
    return this.use(name, 'onChangeText', text);
  }

  /** 누른 것이 데려간 화면. */
  async follow(): Promise<Page> {
    const { pathname, params } = nav.went[nav.went.length - 1];
    this.close();

    return openPage(this.phone, pathname, params);
  }

  /** 눌러서 닫혔거나 다른 화면으로 갔는가. */
  get left(): string | undefined {
    return nav.went[nav.went.length - 1]?.pathname;
  }

  close(): void {
    this.tree.unmount();
  }
}

export async function openPage(phone: Phone, path: string, params: Params = {}): Promise<Page> {
  const { React, renderer, pages } = phone.extra<Screens>('screens');
  const id = /^\/transaction\/(?!history$)([^/]+)$/.exec(path)?.[1];
  nav.params = id ? { ...params, id } : params;
  nav.went = [];
  const page = new Page(phone, renderer.create(React.createElement(pages[id ? '/transaction/:id' : path])));
  await phone.quiet();

  return page;
}

/** 내역 · 기록하기 · 거래 상세의 진짜 화면을 열 수 있는 폰. */
export function withScreens<T extends Phone>(phone: T): T {
  /* eslint-disable @typescript-eslint/no-require-imports */
  phone.extras.filter = () => require('@/entities/filter/store');
  phone.extras.screens = (): Screens => ({
    React: require('react'),
    renderer: require('react-test-renderer'),
    pages: {
      '/history': require('@/app/(tabs)/history').default,
      '/history/search': require('@/app/history/search').default,
      '/history/filter': require('@/app/history/filter').default,
      '/history/calendar': require('@/app/history/calendar').default,
      '/add': require('@/app/add').default,
      '/transaction/:id': require('@/app/transaction/[id]').default,
      '/transaction/history': require('@/app/transaction/history').default,
      '/preferences': require('@/app/preferences').default,
    },
  });
  /* eslint-enable @typescript-eslint/no-require-imports */

  return phone;
}

const now = new Date();
export const today = toDateKey(now);
export const thisMonth = monthKey(now);
export const lastMonth = shiftMonth(thisMonth, -1);
export const daysAgo = (n: number) => toDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));

export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!;
export const methodId = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)!.id;

export async function edit(phone: Phone, merchant: string, patch: Partial<NewTransaction>): Promise<void> {
  ledger(phone).update(recordOf(phone, merchant).id, patch);
  await phone.quiet();
}

export async function erase(phone: Phone, merchant: string): Promise<void> {
  ledger(phone).remove(recordOf(phone, merchant).id);
  await phone.quiet();
}

/** 예시 고정지출(#301)과 그 자동기록을 치운, 기록이 하나도 없는 폰. */
export async function clean<T extends Phone>(phone: T): Promise<T> {
  const { useRecurring } = phone.app.recurring;
  for (const { id } of useRecurring.getState().items) useRecurring.getState().remove(id);
  for (const { id } of phone.records) ledger(phone).remove(id);
  await phone.quiet();
  expect(phone.records).toEqual([]);

  return phone;
}

export async function newPhone<T extends Phone>(phone: T = new Phone() as T): Promise<T> {
  await withScreens(phone).open();
  expect(phone.connected).toBe(true);

  return clean(phone);
}

export async function signedInPhone(person: Person): Promise<Phone> {
  const phone = withScreens(new Phone());
  await phone.open();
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

type Entry = { amount: number; type?: '지출' | '수입'; category?: string; method?: string; merchant?: string; memo?: string; date?: string };

/** 기록하기 화면을 채운다. 고치기 화면이면 준 것만 바꾼다. */
export async function fillIn(page: Page, entry: Partial<Entry>): Promise<void> {
  if (entry.type) await page.press(entry.type);
  if (entry.amount) await page.press(...String(entry.amount));
  if (entry.category) await page.press(entry.category);
  if (entry.method) {
    const { methods } = page.phone;
    await page.press(methods.find((m) => page.can(m.name))!.name, entry.method);
  }
  if (entry.merchant == null && entry.memo == null && !entry.date) return;

  await openDetails(page);
  if (entry.merchant != null) await page.type('결제처', entry.merchant);
  if (entry.memo != null) await page.type('메모', entry.memo);
  if (entry.date) await pickDate(page, entry.date);
  await page.press('확인');
}

/** 「결제처 · 메모 · 날짜」 칸. 이미 적은 것이 있으면 그것이 이름이 된다. */
async function openDetails(page: Page): Promise<void> {
  const at = page.texts.indexOf('1');
  await page.press(page.texts[at - 1]);
}

export async function pickDate(page: Page, date: string): Promise<void> {
  const [y, m, d] = date.split('-').map(Number);
  await page.press(page.can('다른 날') ? '다른 날' : page.texts.find((t) => /^\d+월 \d+일$/.test(t))!);
  for (let guard = 0; guard < 40 && !page.texts.includes(`${y}년 ${m}월`); guard += 1) await page.press('이전 달');
  await page.press(`${m}월 ${d}일`);
}

/** 기록하기 화면으로 한 건을 적는다. */
export async function write(phone: Phone, entry: Entry): Promise<void> {
  const page = await openPage(phone, '/add');
  await fillIn(page, entry);
  await page.press('저장하기');
  expect(page.left).toBe('back');
  page.close();
}

/** 거래 상세에서 「삭제」. */
export async function eraseOnScreen(phone: Phone, merchant: string): Promise<void> {
  const page = await openPage(phone, `/transaction/${recordOf(phone, merchant).id}`);
  await page.press('삭제');
  page.close();
}

/** 지운 뒤 뜨는 토스트의 「되돌리기」. */
export async function undo(phone: Phone): Promise<void> {
  const { flash } = phone.app.session.useSession.getState();
  expect(flash).toMatchObject({ message: '기록을 지웠어요', action: { label: '되돌리기' } });
  flash!.action!.onPress();
  await phone.quiet();
}

/** 내역 화면이 보여 주는 달의 합계. */
export async function totals(phone: Phone, ym?: string): Promise<{ spend: string; income: string }> {
  const page = await openPage(phone, '/history', { ym });
  const seen = { spend: page.after('지출')!, income: page.after('수입')! };
  page.close();

  return seen;
}

export const spent = (n: number) => `-${won(n)}원`;

const line = (r: { merchant: string | null; amount: number; memo: string | null }, date: string) =>
  [r.merchant ?? '', r.amount, date, r.memo ?? ''].join('|');

/** 폰에 보이는 것과 서버에 남은 것이 모두 이것뿐이어야 한다. 고정지출 자동기록까지 센다. */
export async function expectRows(phone: Phone, want: string[], account: Credential = phone.guest()!): Promise<void> {
  const { records, autoRecords } = await savedOn(account);

  expect(phone.records.map((t) => line(t, t.date)).sort()).toEqual([...want].sort());
  expect([...records, ...autoRecords].map((r) => line(r, r.transactionDate)).sort()).toEqual([...want].sort());
}

/** 앱을 거치지 않고 서버에 묻는 사람. */
export class User {
  private constructor(
    readonly account: Credential,
    readonly tokens: Tokens,
  ) {}

  static async join(): Promise<User> {
    const account = await newAccount();

    return new User(account, (await signInTo(account))!);
  }

  ask<T = Record<string, unknown>>(method: string, path: string, body?: unknown) {
    return call<T>(method, `/api/v1${path}`, body, this.tokens.accessToken);
  }

  raw(method: string, path: string, body?: string): Promise<Answer> {
    return send(method, `/api/v1${path}`, body, this.tokens.accessToken);
  }

  async write(over: Record<string, unknown> = {}): Promise<number> {
    const { status, data } = await this.ask<{ accountId: number }>('POST', '/account-books', record(over));
    if (status !== 200) throw new Error(`준비하다 실패했다 (${status})`);

    return data.accountId;
  }
}

export const FOOD = 'DC006';
export const CAFE = 'DC018';
export const SALARY = 'DC001';

export const record = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  amount: 4500,
  categoryCode: FOOD,
  transactionDate: '2026-12-01',
  memo: '',
  merchant: '카페',
  ...over,
});

/** 물어본 것마다 응답 코드를 모은다. */
export async function answers(asks: Record<string, () => Promise<{ status: number }>>): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, ask] of Object.entries(asks)) out[name] = (await ask()).status;

  return out;
}

export const unlike = (got: Record<string, number>, ...expected: number[]) =>
  Object.fromEntries(Object.entries(got).filter(([, status]) => !expected.includes(status)));
