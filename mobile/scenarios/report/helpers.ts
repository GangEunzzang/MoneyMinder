import type * as React from 'react';
import type { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';

import type { NewTransaction } from '@/entities/transaction/model';

import { Phone, until } from '../phone';

type Route = { params: Record<string, string>; went: unknown[]; backs: number };
const route = ((globalThis as { __route?: Route }).__route = { params: {}, went: [], backs: 0 } as Route);

// react-native 는 부품을 처음 쓸 때 읽는다. 폰마다 모듈을 새로 읽어도 React 는 하나여야 그 부품이 그려진다.
jest.mock('react', () => {
  const shared = globalThis as { __react?: unknown };

  return (shared.__react ??= jest.requireActual('react'));
});
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireMock<typeof React>('react');
  const now = () => (globalThis as unknown as { __route: Route }).__route;
  const go = (to: unknown) => void now().went.push(to);

  return {
    router: { push: go, replace: go, navigate: go, back: () => void (now().backs += 1), canGoBack: () => true },
    useLocalSearchParams: () => now().params,
    useFocusEffect: (run: () => void) => useEffect(run, [run]),
    usePathname: () => '/',
    Redirect: () => null,
    Link: () => null,
  };
});
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  __esModule: true,
  useReducedMotion: () => true,
}));
jest.mock('expo-notifications', () => ({ setNotificationHandler: () => undefined }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

/* eslint-disable @typescript-eslint/no-require-imports */
const SCREENS = {
  home: () => require('@/app/(tabs)/index'),
  report: () => require('@/app/stats'),
  monthly: () => require('@/app/monthly'),
  share: () => require('@/app/share'),
  search: () => require('@/app/history/search'),
  settings: () => require('@/app/(tabs)/settings'),
  assets: () => require('@/app/assets/index'),
  asset: () => require('@/app/assets/[id]'),
  newAsset: () => require('@/app/assets/new'),
};
type Name = keyof typeof SCREENS;

const loadView = () => ({
  react: require('react') as typeof React,
  renderer: require('react-test-renderer') as typeof import('react-test-renderer'),
  screens: Object.fromEntries(Object.entries(SCREENS).map(([name, load]) => [name, load().default])),
});
/* eslint-enable @typescript-eslint/no-require-imports */

type View = { react: typeof React; renderer: { create: (e: unknown) => ReactTestRenderer }; screens: Record<string, React.FC> };

const textOf = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

/** 앱의 실제 화면을 그 폰의 저장소로 그린 것. */
export class Screen {
  constructor(
    private readonly phone: Phone,
    private readonly tree: ReactTestRenderer,
  ) {}

  /** 화면에 보이는 글. 한 줄에 글 하나. */
  get lines(): string[] {
    return this.tree.root
      .findAll((n) => (n.type as unknown) === 'Text' && !insideText(n))
      .map(textOf)
      .filter((t) => t !== '');
  }

  get went(): unknown[] {
    return route.went;
  }

  get backs(): number {
    return route.backs;
  }

  async settle(): Promise<void> {
    await this.phone.quiet();
  }

  async press(label: string): Promise<void> {
    const hit = this.tree.root
      .findAll((n) => typeof n.props.onPress === 'function' && (n.props.accessibilityLabel === label || textOf(n) === label))
      .at(-1);
    if (!hit) throw new Error(`누를 것이 없다: ${label}\n${this.lines.join('\n')}`);

    (hit.props.onPress as () => void)();
    await this.settle();
  }

  /** 제목이 이것인 줄을 누른다. */
  async pressRow(title: string): Promise<void> {
    await this.pressAround(title, (n) => typeof n.props.onPress === 'function');
  }

  async pressSwitch(label: string): Promise<void> {
    await this.pressAround(label, (n) => typeof n.props.onChange === 'function', (n) => (n.props.onChange as (v: boolean) => void)(!n.props.on));
  }

  private async pressAround(
    text: string,
    fits: (n: ReactTestInstance) => boolean,
    act = (n: ReactTestInstance) => (n.props.onPress as () => void)(),
  ): Promise<void> {
    let up: ReactTestInstance | null = this.tree.root.findAll((n) => (n.type as unknown) === 'Text' && textOf(n) === text).at(-1) ?? null;
    while (up && !fits(up)) up = up.parent;
    if (!up) throw new Error(`누를 줄이 없다: ${text}\n${this.lines.join('\n')}`);

    act(up);
    await this.settle();
  }

  async type(label: string, value: string): Promise<void> {
    const field = this.tree.root.findAll((n) => typeof n.props.onChangeText === 'function' && n.props.accessibilityLabel === label).at(-1);
    if (!field) throw new Error(`적을 칸이 없다: ${label}`);

    (field.props.onChangeText as (v: string) => void)(value);
    await this.settle();
  }

  close(): void {
    this.tree.unmount();
  }
}

function insideText(node: ReactTestInstance): boolean {
  for (let up = node.parent; up; up = up.parent) if ((up.type as unknown) === 'Text') return true;

  return false;
}

export function withScreens(phone: Phone): Phone {
  phone.extras.view = loadView;

  return phone;
}

export async function show(phone: Phone, name: Name, params: Record<string, string> = {}): Promise<Screen> {
  const { react, renderer, screens } = phone.extra<View>('view');
  Object.assign(route, { params, went: [], backs: 0 });

  const screen = new Screen(phone, renderer.create(react.createElement(screens[name])));
  await screen.settle();

  return screen;
}

/** 화면에서 이름표 바로 다음에 나오는 글. */
export function after(lines: readonly string[], label: string): string | undefined {
  return lines[lines.indexOf(label) + 1];
}

export async function linesOf(phone: Phone, name: Name, params: Record<string, string> = {}): Promise<string[]> {
  const screen = await show(phone, name, params);
  const { lines } = screen;
  screen.close();

  return lines;
}

/** 기기 달력만 그 날로 둔다. 서버 시계는 그대로다. */
export function on(date: string): void {
  jest.useFakeTimers({
    now: new Date(`${date}T12:00:00`),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
      'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
      'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback',
    ],
  });
}

/** 예시 고정지출이 합계에 끼지 않는 빈 가계부. */
export async function emptyBook(): Promise<Phone> {
  const phone = withScreens(new Phone());
  await phone.open();
  await clearExamples(phone);

  return phone;
}

export async function clearExamples(phone: Phone): Promise<void> {
  const recurring = () => phone.app.recurring.useRecurring.getState();
  for (const r of [...recurring().items]) recurring().remove(r.id);
  for (const t of [...phone.records]) phone.app.ledger.useLedger.getState().remove(t.id);
  await phone.quiet();
  await until(() => phone.records.length === 0, '빈 가계부');
}

export function spend(phone: Phone, date: string, amount: number, over: Partial<NewTransaction> = {}): Promise<string> {
  return phone.record({ date, amount, ...over });
}

export type Row = readonly [date: string, amount: number, merchant?: string, categoryId?: string];

export async function fill(phone: Phone, rows: readonly Row[]): Promise<void> {
  for (const [date, amount, merchant = '', categoryId = 'food'] of rows) await spend(phone, date, amount, { merchant, categoryId });
}

/** 홈 · 리포트 · 월 결산에 보이는 모든 글. */
export async function allPages(phone: Phone): Promise<Record<string, string[]>> {
  return {
    home: (await linesOf(phone, 'home')).filter((t) => t !== '서버 연결됨'),
    report: await linesOf(phone, 'report'),
    monthly: await linesOf(phone, 'monthly'),
  };
}
