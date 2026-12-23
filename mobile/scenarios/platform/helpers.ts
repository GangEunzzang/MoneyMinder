import { execFileSync } from 'node:child_process';

import type * as AppUpdate from '@/features/app-update/model/useAppUpdate';
import type * as UpdateStore from '@/features/app-update/model/store';
import type * as Awards from '@/features/mission/useAwards';
import type * as Inbox from '@/features/notification/inbox';
import type * as Instant from '@/features/notification/instant';
import type * as Hook from '@/features/notification/useNotifications';
import type * as Sync from '@/features/sync/model/useServerSync';
import type * as Notifications from '@/shared/lib/notifications';
import type { Recurring } from '@/entities/recurring/model';
import { filterMonth, monthKey, sumExpense } from '@/entities/transaction/model';

import { Phone, until } from '../phone';

type Content = { title: string; body: string; data: { route?: string } };
type Trigger = { type: string; hour?: number; minute?: number; weekday?: number; date?: Date } | null;
type Shown = { date: number; request: { identifier: string; content: Content } };

/** 앱 밖의 폰. 알림 권한 · 예약 · 알림 센터는 앱을 꺼도 남는다. */
type System = {
  version: string;
  granted: boolean;
  canAskAgain: boolean;
  /** 권한 창에서 누를 것. */
  answer: boolean;
  scheduled: { content: Content; trigger: Trigger }[];
  shown: Shown[];
  /** 지금까지 울린 즉시 알림. 알림 센터에서 치워도 남는다. */
  rang: Shown[];
  received: Set<(n: Shown) => void>;
  tapped: Set<(r: { notification: Shown }) => void>;
  state: Set<(state: string) => void>;
  routes: string[];
};

const mockSystems = new WeakMap<object, System>();
let mockSerial = 0;

export const mockSystemOf = (phone: object): System => {
  const found = mockSystems.get(phone) ?? {
    version: '1.0.0',
    granted: true,
    canAskAgain: true,
    answer: true,
    scheduled: [],
    shown: [],
    rang: [],
    received: new Set(),
    tapped: new Set(),
    state: new Set(),
    routes: [],
  };
  mockSystems.set(phone, found);

  return found;
};

const mockBootingSystem = (): System => mockSystemOf((globalThis as { __phone?: object }).__phone!);
const mockListen = <T>(listeners: Set<T>, listener: T) => {
  listeners.add(listener);

  return { remove: () => void listeners.delete(listener) };
};

jest.mock('expo-notifications', () => {
  const system = mockBootingSystem();
  const native = () => new Promise((resolve) => setTimeout(resolve, 1));

  return {
    SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', DATE: 'date' },
    setNotificationHandler: () => undefined,
    getPermissionsAsync: async () => {
      await native();

      return { granted: system.granted, canAskAgain: system.canAskAgain };
    },
    requestPermissionsAsync: async () => {
      await native();
      system.granted = system.answer;
      system.canAskAgain = false;

      return { granted: system.granted };
    },
    scheduleNotificationAsync: async ({ content, trigger }: { content: Content; trigger: Trigger }) => {
      await native();
      if (trigger) return void system.scheduled.push({ content, trigger });

      mockSerial += 1;
      const shown = { date: Date.now(), request: { identifier: `n-${mockSerial}`, content } };
      system.shown.push(shown);
      system.rang.push(shown);
      for (const listener of [...system.received]) listener(shown);
    },
    cancelAllScheduledNotificationsAsync: async () => {
      await native();
      system.scheduled.length = 0;
    },
    dismissAllNotificationsAsync: async () => {
      await native();
      system.shown.length = 0;
    },
    getPresentedNotificationsAsync: async () => [...system.shown],
    addNotificationReceivedListener: (listener: (n: Shown) => void) => mockListen(system.received, listener),
    addNotificationResponseReceivedListener: (listener: (r: { notification: Shown }) => void) =>
      mockListen(system.tapped, listener),
  };
});

jest.mock('expo-router', () => {
  const system = mockBootingSystem();

  return { router: { push: (route: string) => void system.routes.push(route) } };
});

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: mockBootingSystem().version } } }));

// _layout.tsx 처럼 버전 확인이 끝나야 서버와 맞추고, 알림도 함께 물린다.
jest.mock('@/features/sync/model/useServerSync', () => {
  const system = mockBootingSystem();
  const { AppState } = require('react-native') as { AppState: { addEventListener: unknown } };
  AppState.addEventListener = (_: string, listener: (state: string) => void) => mockListen(system.state, listener);

  const actual = jest.requireActual('@/features/sync/model/useServerSync') as typeof Sync;
  const { useAppUpdate, useSyncAllowed } = require('@/features/app-update/model/useAppUpdate') as typeof AppUpdate;
  const { useNotifications } = require('@/features/notification/useNotifications') as typeof Hook;
  const { useAwards } = require('@/features/mission/useAwards') as typeof Awards;
  const { notifyBadges, notifyMissionDone } = require('@/features/notification/instant') as typeof Instant;
  const awards = { missionDone: notifyMissionDone, badges: notifyBadges };

  return {
    ...actual,
    useServerSync: (hydrated: boolean, connect: Parameters<typeof Sync.useServerSync>[1]) => {
      const allowed = useSyncAllowed();
      useAppUpdate();
      useNotifications();
      useAwards(awards);
      actual.useServerSync(hydrated && allowed, connect);
    },
  };
});

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 알림과 버전 확인까지 실제 앱처럼 물린 폰. */
export class Handset extends Phone {
  readonly system = mockSystemOf(this);

  constructor(over: Partial<System> = {}) {
    super();
    Object.assign(this.system, over);
    this.extras.inbox = () => require('@/features/notification/inbox');
    this.extras.instant = () => require('@/features/notification/instant');
    this.extras.notifications = () => require('@/shared/lib/notifications');
    this.extras.update = () => require('@/features/app-update/model/store');
  }

  static async on(over: Partial<System> = {}): Promise<Handset> {
    const phone = new Handset(over);
    await phone.open();

    return phone;
  }

  override async quiet(): Promise<void> {
    await super.quiet();
    await pause(40);
    await super.quiet();
  }

  get inbox() {
    return this.extra<typeof Inbox>('inbox').useInbox.getState();
  }

  get update() {
    return this.extra<typeof UpdateStore>('update').useAppUpdateState.getState();
  }

  get settings() {
    return this.app.app.useAppState.getState();
  }

  get notifications() {
    return this.extra<typeof Notifications>('notifications');
  }

  /** 다른 앱에 갔다가 돌아온다. */
  async comeBack(): Promise<void> {
    for (const listener of [...this.system.state]) listener('active');
    await this.quiet();
  }

  /** 예약된 알림. 겹쳐 걸린 것은 한 번만 센다. */
  get planned(): string[] {
    return [...new Set(this.system.scheduled.map(describePlan))].sort();
  }

  get alerts(): string[] {
    return this.system.rang.map((n) => n.request.content.title);
  }

  /** 예약해 둔 알림이 울린다. 앱이 꺼져 있으면 알림 센터에만 남는다. */
  async ring(title: string, route?: string): Promise<Shown> {
    mockSerial += 1;
    const shown = { date: Date.now(), request: { identifier: `n-${mockSerial}`, content: { title, body: '', data: { route } } } };
    this.system.shown.push(shown);
    for (const listener of [...this.system.received]) listener(shown);
    await pause(0);

    return shown;
  }

  /** add.tsx 의 저장과 같은 순서. */
  async spend(amount: number, over: { type?: 'expense' | 'income'; date?: string } = {}): Promise<void> {
    const type = over.type ?? 'expense';
    await this.record({ amount, merchant: `가게${amount}`, ...over, type, categoryId: type === 'income' ? 'salary' : 'food' });
    await this.extra<typeof Instant>('instant').notifyAfterRecord({ type, amount });
    await this.quiet();
  }

  /** 버전에 막혀 서버와 맞추기가 시작되지 않는 폰을 켠다. 돌려준 함수는 막힘이 풀려 맞출 때까지 기다린다. */
  async openBlocked(): Promise<() => Promise<void>> {
    const opening = this.open();
    opening.catch(() => undefined);
    await until(() => this.requests.some((r) => r.path.startsWith(VERSION_CHECK)), '버전 확인');
    await this.quiet();

    return () => opening;
  }
}

export const VERSION_CHECK = '/api/v1/app-versions/check';

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

function describePlan({ content, trigger }: System['scheduled'][number]): string {
  const when =
    trigger?.type === 'daily'
      ? `매일 ${trigger.hour}시`
      : trigger?.type === 'weekly'
        ? `매주 ${trigger.weekday} ${trigger.hour}시`
        : stamp(trigger!.date!);

  return `${content.title} | ${when}`;
}

/** 앞으로 `days` 일 뒤가 결제일인 고정지출. */
export function billIn(days: number, over: Partial<Recurring> = {}): Recurring {
  const at = new Date();
  at.setDate(at.getDate() + days);

  return {
    id: 'rent',
    name: '월세',
    amount: 500_000,
    cycleDay: at.getDate(),
    categoryId: 'living',
    paymentMethodId: null,
    autoRecord: false,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
    ...over,
  };
}

export const monthSpent = (phone: Phone) => sumExpense(filterMonth(phone.records, monthKey(new Date())));

/** 이미 자동으로 적힌 고정지출 말고 `left` 원을 더 쓸 수 있게 예산을 정한다. */
export async function leaveBudget(phone: Phone, left: number): Promise<void> {
  phone.app.ledger.useLedger.getState().setBudget(monthSpent(phone) + left);
  await phone.quiet();
}

export function sql(query: string): string[] {
  const out = execFileSync(
    'docker',
    [
      'exec',
      process.env.SCENARIO_MYSQL ?? 'mm-scenario-mysql-0',
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 -uroot -N moneyminder -e "$1"',
      'sh',
      query,
    ],
    { encoding: 'utf8' },
  );

  return out.split('\n').filter(Boolean);
}
