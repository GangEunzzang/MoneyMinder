import { Phone, until } from '../phone';

type Drawn = {
  props: Record<string, unknown>;
  findAll: (matches: (n: Drawn) => boolean) => Drawn[];
};
type Tree = { root: Drawn; toJSON: () => unknown; update: (element: unknown) => void; unmount: () => void };
type Route = { params: Record<string, string>; moved: string[]; copied: string };

const mockRoutes = new WeakMap<object, Route>();
const mockRouteOf = (phone: object): Route => {
  const route = mockRoutes.get(phone) ?? { params: {}, moved: [], copied: '' };
  mockRoutes.set(phone, route);

  return route;
};

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  const phone = (globalThis as { __phone?: object }).__phone!;
  const move = (to: unknown) => void mockRouteOf(phone).moved.push(typeof to === 'string' ? to : JSON.stringify(to));

  return {
    useLocalSearchParams: () => mockRouteOf(phone).params,
    useFocusEffect: (run: () => void) => useEffect(run, [run]),
    router: { push: move, replace: move, dismissTo: move, back: () => move('back'), canGoBack: () => true },
  };
});
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-clipboard', () => {
  const phone = (globalThis as { __phone?: object }).__phone!;

  return {
    setStringAsync: async (text: string) => {
      mockRouteOf(phone).copied = text;

      return true;
    },
  };
});
jest.mock('expo-linking', () => ({
  createURL: (path: string, { queryParams }: { queryParams: { token: string } }) =>
    `moneyminder://${path}?token=${queryParams.token}`,
}));

const NATIVE_PARTS = [
  'Pressable',
  'ScrollView',
  'Text',
  'View',
  'TextInput',
  'Modal',
  'Animated',
  'Platform',
  'StyleSheet',
  'Share',
  'Keyboard',
  'KeyboardAvoidingView',
  'ActivityIndicator',
  'FlatList',
  'SectionList',
  'Image',
  'useWindowDimensions',
  'useColorScheme',
  'PanResponder',
  'AccessibilityInfo',
  'BackHandler',
  'Dimensions',
  'Appearance',
  'Easing',
  'PixelRatio',
  'Linking',
];

type Kit = {
  React: typeof import('react');
  renderer: { create: (element: unknown) => Tree };
  screens: Record<ScreenName, { default: React.ComponentType }>;
};
type ScreenName = 'join' | 'new' | 'groups' | 'members' | 'invite' | 'home' | 'budget' | 'entries' | 'entry' | 'transaction' | 'card';

const open = new Set<Tree>();

afterEach(() => {
  for (const tree of open) tree.unmount();
  open.clear();
});

/** 화면까지 그려 볼 폰. 실제 화면 코드를 서버에 붙여 누른다. */
export function withScreens(phone: Phone): Phone {
  phone.extras.kit = (): Kit => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const React = require('react') as typeof import('react');
    const renderer = require('react-test-renderer') as Kit['renderer'];
    // react-native 는 부품을 쓸 때마다 새로 읽는다. 켤 때 읽은 것으로 굳히지 않으면 다른 React 를 물고 온다.
    const native = require('react-native') as Record<string, unknown>;
    for (const part of NATIVE_PARTS) Object.defineProperty(native, part, { value: native[part] });
    const animated = native.Animated as Record<string, unknown>;
    for (const part of ['View', 'Text', 'Image', 'ScrollView', 'FlatList']) Object.defineProperty(animated, part, { value: animated[part] });
    const { useShareGroupsSync } = require('@/features/together') as typeof import('@/features/together');
    const kit: Kit = {
      React,
      renderer,
      screens: {
        join: require('@/app/together/join'),
        new: require('@/app/together/new'),
        groups: require('@/app/together/index'),
        members: require('@/app/together/[id]/members'),
        invite: require('@/app/together/[id]/invite'),
        home: require('@/app/together/[id]/index'),
        budget: require('@/app/together/[id]/budget'),
        entries: require('@/app/together/[id]/entries'),
        entry: require('@/app/together/[id]/entry/[entryId]'),
        transaction: require('@/app/transaction/[id]'),
        card: require('@/app/payment-method/[id]'),
      },
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
    const Tabs = () => {
      useShareGroupsSync();

      return null;
    };
    open.add(renderer.create(React.createElement(Tabs)));

    return kit;
  };

  return phone;
}

export type Shown = {
  text: () => string;
  press: (label: string) => Promise<void>;
  type: (label: string, words: string) => Promise<void>;
  see: (words: string) => Promise<void>;
  /** 떠 있는 화면에 새 주소가 온다. */
  relink: (params: Record<string, string>) => Promise<void>;
  close: () => void;
};

const wordsIn = (node: unknown): string => {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(wordsIn).join('\n');
  const { children } = (node ?? {}) as { children?: unknown[] };

  return children ? children.map(wordsIn).join(children.every((c) => typeof c === 'string') ? '' : '\n') : '';
};

export async function show(phone: Phone, name: ScreenName, params: Record<string, string> = {}): Promise<Shown> {
  const { React, renderer, screens } = phone.extra<Kit>('kit');
  mockRouteOf(phone).params = params;
  const tree = renderer.create(React.createElement(screens[name].default));
  open.add(tree);
  await phone.quiet();
  const text = () => wordsIn(tree.toJSON());
  const labelled = (label: string) => (n: Drawn) =>
    typeof n.props.onPress === 'function' &&
    ([n.props.accessibilityLabel, n.props.label, n.props.title].some((name) => name === label) ||
      n.findAll((inner) => inner.props.children === label).length > 0);

  return {
    text,
    press: async (label) => {
      const targets = tree.root.findAll(labelled(label));
      if (targets.length === 0) throw new Error(`누를 것이 없다: ${label}\n${text()}`);
      (targets[0].props.onPress as () => void)();
      await phone.quiet();
    },
    type: async (label, words) => {
      const [field] = tree.root.findAll((n) => typeof n.props.onChangeText === 'function' && n.props.accessibilityLabel === label);
      (field.props.onChangeText as (text: string) => void)(words);
      await phone.quiet();
    },
    see: (words) => until(() => text().includes(words), `「${words}」가 보인다\n${text()}`),
    relink: async (next) => {
      mockRouteOf(phone).params = next;
      tree.update(React.createElement(screens[name].default));
      await phone.quiet();
    },
    close: () => {
      open.delete(tree);
      tree.unmount();
    },
  };
}

export const movedTo = (phone: Phone) => mockRouteOf(phone).moved;
export const copiedOn = (phone: Phone) => mockRouteOf(phone).copied;
