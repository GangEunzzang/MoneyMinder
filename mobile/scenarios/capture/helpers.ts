import type * as Keywords from '@/features/capture/lib/keywords';
import type * as Capturing from '@/features/capture/lib/use-capture';
import type { CapturedNotification, QueuedShortcut } from '@/features/capture/lib/native';
import { splitMessages } from '@/features/capture/model/parse';
import { toDateKey } from '@/shared/lib/format';

import { Person, Phone } from '../phone';

type Outside = {
  android: boolean;
  shortcuts: QueuedShortcut[];
  wake: Set<() => void>;
  /** Android 알림 읽기. 시스템이 앱 밖에서 돌린다. */
  listening: boolean;
  packages: string[];
  notifications: CapturedNotification[];
  notified: Set<() => void>;
};

// 단축어 동작과 알림 읽기가 쌓는 자리는 앱 밖이다. 앱을 껐다 켜도, 계정이 바뀌어도 남는다.
const mockOutsides = new WeakMap<object, Outside>();

export const mockOutsideOf = (phone: object): Outside => {
  const found = mockOutsides.get(phone) ?? {
    android: false,
    shortcuts: [],
    wake: new Set(),
    listening: false,
    packages: [],
    notifications: [],
    notified: new Set(),
  };
  mockOutsides.set(phone, found);

  return found;
};

jest.mock('expo', () => {
  const phone = (globalThis as { __phone?: object }).__phone;
  if (!phone) return { requireOptionalNativeModule: () => null };

  const outside = mockOutsideOf(phone);
  const { Platform } = require('react-native') as { Platform: { OS: string } };
  Platform.OS = outside.android ? 'android' : 'ios';
  const on = (listeners: Set<() => void>, listener: () => void) => {
    listeners.add(listener);

    return { remove: () => listeners.delete(listener) };
  };

  return {
    requireOptionalNativeModule: (name: string) => {
      if (name === 'ShortcutInbox') {
        return {
          drainQueue: () => outside.shortcuts.splice(0),
          addListener: (_: string, listener: () => void) => on(outside.wake, listener),
        };
      }
      if (name === 'PaymentCapture') {
        return {
          isAccessGranted: () => true,
          openAccessSettings: () => undefined,
          setEnabled: (enabled: boolean) => void (outside.listening = enabled),
          setAllowedPackages: (packages: string[]) => void (outside.packages = packages),
          drainQueue: () => outside.notifications.splice(0),
          addListener: (_: string, listener: () => void) => on(outside.notified, listener),
        };
      }

      return null;
    },
  };
});

// _layout.tsx 는 단축어와 함께 Android 알림 읽기 · 낱말표 받기도 켠다.
jest.mock('@/features/capture/lib/use-capture', () => {
  const actual = jest.requireActual('@/features/capture/lib/use-capture') as typeof Capturing;
  const { useKeywordSync } = require('@/features/capture/lib/keywords') as typeof Keywords;

  return {
    ...actual,
    useShortcutInbox: () => {
      actual.usePaymentCapture();
      actual.useShortcutInbox();
      useKeywordSync();
    },
  };
});

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const pad = (n: number) => String(n).padStart(2, '0');

type Payment = { amount?: number; shop?: string; ago?: number; card?: string; pay?: string; what?: string };

/** 문자에 적히는 `월/일 시:분`. */
export const stampOf = (at: Date) =>
  `${pad(at.getMonth() + 1)}/${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
export const minutesAgo = (ago: number) => new Date(Date.now() - ago * 60_000);
export const dayOf = (ago: number) => toDateKey(minutesAgo(ago));

/** ago 는 몇 분 전 결제인지. */
export function sms({ amount = 12_000, shop = '스타벅스', ago = 5, card = '신한카드(1234)', pay = '', what = '승인' }: Payment = {}) {
  return `[Web발신]\n${card}${what} 홍*동 ${amount.toLocaleString('en-US')}원${pay} ${stampOf(minutesAgo(ago))} ${shop}`;
}

export const foreignSms = (shop = 'AMAZON MKTPLACE', ago = 5) =>
  `신한카드(1234)해외승인\nUSD 42.50\n${stampOf(minutesAgo(ago))}\n${shop}`;

export async function paste(phone: Phone, body: string, receivedAt = new Date()) {
  const reading = phone.app.ingest.ingest({ body, receivedAt }, 'paste');
  await phone.quiet();

  return reading;
}

/** paste.tsx 의 저장과 같은 순서. 여러 건을 한꺼번에 붙인다. */
export async function pasteAll(phone: Phone, text: string) {
  const readings = splitMessages(text).map((body) => phone.app.ingest.ingest({ body, receivedAt: new Date() }, 'paste'));
  await phone.quiet();

  return readings;
}

export async function notify(phone: Phone, text: string) {
  phone.app.ingest.ingestNotification({
    packageName: 'com.shcard.smartpay',
    title: '신한카드',
    text: text.replace('[Web발신]\n', ''),
    postedAt: Date.now(),
    redacted: false,
  });
  await phone.quiet();
}

export async function shortcut(phone: Phone, text: string, app?: string) {
  const { shortcuts, wake } = mockOutsideOf(phone);
  shortcuts.push({ text, at: Date.now(), ...(app ? { app } : {}) });
  for (const listener of [...wake]) listener();
  await pause(0);
  if (wake.size > 0) await phone.quiet();
}

/** Android 에 알림이 뜬다. 읽기를 켰고 정해 둔 앱일 때만 시스템이 넘겨준다. */
export async function appears(phone: Phone, text: string, over: Partial<CapturedNotification> = {}) {
  const outside = mockOutsideOf(phone);
  const notification = {
    packageName: 'com.shcard.smartpay',
    title: '신한카드',
    text: text.replace('[Web발신]\n', ''),
    postedAt: Date.now(),
    redacted: false,
    ...over,
  };
  if (!outside.listening || !outside.packages.includes(notification.packageName)) return;

  outside.notifications.push(notification);
  for (const listener of [...outside.notified]) listener();
  await pause(0);
  if (outside.notified.size > 0) await phone.quiet();
}

export async function opened(): Promise<Phone> {
  const phone = new Phone();
  await phone.open();

  return phone;
}

export async function androidOpened(): Promise<Phone> {
  const phone = new Phone();
  mockOutsideOf(phone).android = true;
  await phone.open();

  return phone;
}

/** 자동기록 화면의 「동의하고 켜기」. */
export async function turnOnNotifications(phone: Phone): Promise<void> {
  capture(phone).agree();
  capture(phone).setEnabled(true);
  await phone.quiet();
}

/** 카카오로 로그인해 둔 폰. */
export async function signedIn(person: Person): Promise<Phone> {
  const phone = await opened();
  await phone.login(person);

  return phone;
}

export async function reopened(phone: Phone): Promise<void> {
  phone.network = 'on';
  await phone.open();
}

export const capture = (phone: Phone) => phone.app.capture.useCapture.getState();
export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const pendings = (phone: Phone) => capture(phone).pending;
export const spent = (phone: Phone) => phone.records.filter((t) => t.source !== 'recurring');
export const only = (phone: Phone) => {
  const rows = spent(phone);
  if (rows.length !== 1) throw new Error(`기록이 ${rows.length}건이다`);

  return rows[0];
};
export const methodNamed = (phone: Phone, name: string) => {
  const method = phone.methods.find((m) => m.name === name);
  if (!method) throw new Error(`결제수단이 없다: ${name}`);

  return method;
};

/** 응답을 붙잡아 둘 수 있는 폰. 요청은 서버에 닿는다. */
export class SlowPhone extends Phone {
  hold: (method: string, path: string) => boolean = () => false;
  readonly waiting: { what: string; release: () => void }[] = [];

  override async request(method: string, path: string, init?: RequestInit): Promise<Response> {
    const held = this.hold(method, path);
    const response = await super.request(method, path, init);
    if (held) await new Promise<void>((release) => this.waiting.push({ what: `${method} ${path}`, release }));

    return response;
  }

  release(): void {
    this.hold = () => false;
    for (const { release } of this.waiting.splice(0)) release();
  }
}
