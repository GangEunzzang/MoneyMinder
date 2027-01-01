import type * as AppStore from '@/entities/app/store';
import type * as CaptureStore from '@/entities/capture/store';
import type * as CategoryStore from '@/entities/category/store';
import type * as MissionStore from '@/entities/mission/store';
import type * as MethodStore from '@/entities/payment-method/store';
import type * as RecurringStore from '@/entities/recurring/store';
import type * as SessionStore from '@/entities/session/store';
import type { NewTransaction } from '@/entities/transaction/model';
import type * as LedgerStore from '@/entities/transaction/store';
import type * as Auth from '@/features/auth/application/live';
import type * as Ingest from '@/features/capture/lib/ingest';
import type * as Capturing from '@/features/capture/lib/use-capture';
import type * as Flush from '@/features/sync/model/flush';
import type * as Leave from '@/features/sync/model/leave';
import type * as Sync from '@/features/sync/model/useServerSync';
import type * as Api from '@/shared/lib/api';
import { toDateKey } from '@/shared/lib/format';

import { type Credential, newAccount, send, signInTo, type Tokens } from './server';

/**
 * 요청 하나를 어떻게 망가뜨릴지. drop: 서버에 닿지 않는다. lostReply: 서버는 처리했는데 응답이 사라진다. 숫자: 그 상태로 거절한다.
 */
export type Fault = 'drop' | 'lostReply' | number | null;
export type Network = 'on' | 'off' | ((method: string, path: string) => Fault);

type App = {
  app: typeof AppStore;
  capture: typeof CaptureStore;
  category: typeof CategoryStore;
  mission: typeof MissionStore;
  method: typeof MethodStore;
  recurring: typeof RecurringStore;
  session: typeof SessionStore;
  ledger: typeof LedgerStore;
  auth: typeof Auth;
  ingest: typeof Ingest;
  flush: typeof Flush;
  leave: typeof Leave;
  sync: typeof Sync;
  api: typeof Api;
  unmount: () => void;
};

/** 소셜 계정의 주인. 서버에 아직 회원이 없으면 account 가 null 이다. */
export class Person {
  account: Credential | null = null;

  /** 이미 다른 기기에서 가입해 둔 사람. */
  static async joined(): Promise<Person> {
    const person = new Person();
    person.account = await newAccount();

    return person;
  }
}

const phones = new Map<string, Phone>();
const converted = new Set<string>();

/** 소셜로 바뀐 게스트는 이메일이 바뀌고 비밀번호가 지워진다. 그 이메일은 서버에 없는 것이 되어 다시 가입할 수 있다. */
function emailOnServer(email: string): string {
  return converted.has(email) ? emailOnServer(`re-${email}`) : email;
}

function bodyOnServer(path: string, body: string): string {
  if (path !== '/api/v1/users/login' && path !== '/api/v1/users/signup') return body;

  const credential = JSON.parse(body) as Credential;

  return JSON.stringify({ ...credential, email: emailOnServer(credential.email) });
}

let serial = 0;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function until(check: () => boolean, what: string, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;

  while (!check()) {
    if (Date.now() > end) throw new Error(`기다려도 되지 않았다: ${what}`);
    await pause(20);
  }
}

globalThis.fetch = ((url: string, init?: RequestInit) => {
  const { host, pathname, search } = new URL(url);
  const phone = phones.get(host);
  if (!phone) throw new Error(`모르는 폰의 요청: ${url}`);

  return phone.request(init?.method ?? 'GET', pathname + search, init);
}) as typeof fetch;

export class Phone {
  readonly disk = new Map<string, string>();
  readonly keychain = new Map<string, string>();
  readonly requests: { method: string; path: string; status: number }[] = [];
  network: Network = 'on';
  /** 켤 때 같이 읽을 앱 모듈. 예: `phone.extras.invest = () => require('@/features/invest/application/live')` */
  readonly extras: Record<string, () => unknown> = {};

  private readonly host: string;
  private running: App | null = null;
  private loaded: Record<string, unknown> = {};
  private inFlight = 0;
  private person: Person | null = null;
  private answers = new Map<string, Tokens>();

  constructor() {
    serial += 1;
    this.host = `phone-${serial}.scenario`;
    phones.set(this.host, this);
  }

  get app(): App {
    if (!this.running) throw new Error('앱이 꺼져 있다');

    return this.running;
  }

  extra<T>(name: string): T {
    return this.loaded[name] as T;
  }

  /** 앱을 켜고 서버와 맞추기가 끝날 때까지 기다린다. 켜져 있으면 껐다 켠다. */
  async open(): Promise<void> {
    this.close();

    const boot = globalThis as { __phone?: Phone };
    boot.__phone = this;
    process.env.EXPO_PUBLIC_API_URL = `http://${this.host}`;

    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const React = require('react') as typeof import('react');
      const renderer = require('react-test-renderer') as { create: (e: unknown) => { unmount: () => void } };
      const sync = require('@/features/sync/model/useServerSync') as typeof Sync;
      const auth = require('@/features/auth/application/live') as typeof Auth;
      const capturing = require('@/features/capture/lib/use-capture') as typeof Capturing;

      this.running = {
        app: require('@/entities/app/store'),
        capture: require('@/entities/capture/store'),
        category: require('@/entities/category/store'),
        mission: require('@/entities/mission/store'),
        method: require('@/entities/payment-method/store'),
        recurring: require('@/entities/recurring/store'),
        session: require('@/entities/session/store'),
        ledger: require('@/entities/transaction/store'),
        ingest: require('@/features/capture/lib/ingest'),
        flush: require('@/features/sync/model/flush'),
        leave: require('@/features/sync/model/leave'),
        api: require('@/shared/lib/api'),
        sync,
        auth,
        unmount: () => undefined,
      };
      this.loaded = Object.fromEntries(Object.entries(this.extras).map(([name, load]) => [name, load()]));
      /* eslint-enable @typescript-eslint/no-require-imports */

      const Root = () => {
        const hydrated = this.app.app.useAppState((s) => s.hydrated);
        sync.useServerSync(hydrated, auth.connectAccount);
        capturing.useShortcutInbox();

        return null;
      };
      const tree = renderer.create(React.createElement(Root));

      this.app.unmount = () => tree.unmount();
    });
    boot.__phone = undefined;

    await this.settled();
  }

  close(): void {
    this.running?.unmount();
    this.running = null;
  }

  /** 앱을 지웠다 다시 깐다. iOS 는 앱을 지워도 키체인을 남긴다. */
  reinstall({ keepKeychain = true } = {}): void {
    this.close();
    this.disk.clear();
    if (!keepKeychain) this.keychain.clear();
  }

  /** 맞추기와 뒤에서 도는 요청이 모두 끝난 상태. */
  async settled(): Promise<void> {
    const { useSession } = this.app.session;

    await until(() => !['idle', 'connecting'].includes(useSession.getState().status), '서버와 맞추기');
    await this.quiet();
  }

  async quiet(): Promise<void> {
    for (let calm = 0; calm < 5; calm = this.inFlight === 0 ? calm + 1 : 0) await pause(15);
  }

  async request(method: string, path: string, init?: RequestInit): Promise<Response> {
    const fault = this.network === 'on' ? null : this.network === 'off' ? 'drop' : this.network(method, path);

    this.inFlight += 1;

    try {
      await pause(0);
      if (fault === 'drop') throw new TypeError('Network request failed');
      if (typeof fault === 'number') return this.answer(method, path, fault, JSON.stringify({ code: fault, message: '시나리오 거절' }));

      const token = (init?.headers as Record<string, string> | undefined)?.Authorization?.replace('Bearer ', '');
      const social = await this.socialAnswer(path, init?.body as string);
      const answer = social ?? (await send(method, path, bodyOnServer(path, init?.body as string), token));

      if (fault === 'lostReply') throw new TypeError('Network request failed');

      return this.answer(method, path, answer.status, answer.text);
    } finally {
      this.inFlight -= 1;
    }
  }

  private answer(method: string, path: string, status: number, text: string): Response {
    this.requests.push({ method, path, status });

    return { ok: status >= 200 && status < 300, status, statusText: String(status), text: async () => text } as Response;
  }

  /** 카카오 · Google · Apple 이 할 일을 대신한다. 회원 연결 규칙은 서버와 같다. */
  private async social(linkTicket: string | null): Promise<{ tokens: Tokens; link: string | null }> {
    const person = this.person;
    if (!person) throw new Error('누가 로그인하는지 정하지 않았다');

    const existing = person.account ? await signInTo(person.account) : null;
    if (existing) return { tokens: existing, link: linkTicket ? 'existing' : null };

    person.account = linkTicket ? this.guest() : await newAccount();
    if (linkTicket) converted.add(person.account!.email);

    return { tokens: (await signInTo(person.account!))!, link: linkTicket ? 'linked' : null };
  }

  private async socialAnswer(path: string, body: string): Promise<{ status: number; text: string } | null> {
    if (path === '/api/v1/auth/exchange') {
      const tokens = this.answers.get((JSON.parse(body) as { code: string }).code);

      return { status: 200, text: JSON.stringify({ data: tokens }) };
    }
    if (path === '/api/v1/auth/apple') {
      const { tokens, link } = await this.social((JSON.parse(body) as { linkTicket?: string }).linkTicket ?? null);

      return { status: 200, text: JSON.stringify({ data: { ...tokens, link } }) };
    }

    return null;
  }

  async openSocialLogin(url: string): Promise<{ type: string; url?: string }> {
    if (!this.person) return { type: 'cancel' };

    const { tokens, link } = await this.social(new URL(url).searchParams.get('link_ticket'));
    const code = `code-${this.answers.size}`;
    this.answers.set(code, tokens);

    return { type: 'success', url: `moneyminder://oauth?code=${code}${link ? `&link=${link}` : ''}` };
  }

  /** 이 폰의 게스트 계정. */
  guest(): Credential | null {
    const raw = this.keychain.get('moneyminder.guest.v1');

    if (!raw) return null;

    const credential = JSON.parse(raw) as Credential;

    return { ...credential, email: emailOnServer(credential.email) };
  }

  /** login.tsx 와 같은 순서. 기록이 부딪히면 choose 대로 고른다. */
  async login(person: Person, provider: 'kakao' | 'google' | 'apple' = 'kakao', choose: 'account' | 'phone' = 'account') {
    this.person = person;
    const { auth, leave, session } = this.app;
    const result = await auth.signInWith(provider);

    this.person = null;
    if (result.kind === 'conflict') {
      if (choose === 'phone') {
        await auth.stayGuest(result.pending);

        return result;
      }
      await auth.adoptAccountRecords(result.pending);
      leave.clearLocalRecords();
    } else if (result.kind !== 'signedIn') return result;

    session.useSession.getState().setAccount({ kind: 'unknown' });
    session.useSession.setState({ status: 'idle' });
    session.useSession.getState().resync();
    await this.settled();

    return result;
  }

  /** preferences.tsx 와 같은 순서. 올리지 못한 기록 수를 돌려준다. 0 이면 로그아웃됐다. */
  async logout(): Promise<number> {
    const { auth, flush, leave, session } = this.app;
    const { account } = session.useSession.getState();
    const left = await flush.flushLocalRecords();
    if (left > 0) return left;

    await auth.signOutAccount();
    leave.clearLocalRecords();
    session.useSession.getState().setAccount({ kind: 'signedOut', provider: account.provider });
    await this.quiet();

    return 0;
  }

  /** login.tsx 에서 로그아웃한 기기가 「로그인 없이 시작하기」를 고른 것. */
  async startOverAsGuest(): Promise<void> {
    await this.app.auth.continueWithoutLogin();
    this.app.session.useSession.setState({ status: 'idle' });
    this.app.session.useSession.getState().resync();
    await this.settled();
  }

  /** data.tsx 의 탈퇴와 같은 순서. */
  async withdraw(): Promise<void> {
    await this.app.auth.leaveSocialAccount();
    await this.app.leave.leaveAccount();
    await this.quiet();
  }

  async record(input: Partial<NewTransaction> & { amount: number }): Promise<string> {
    const id = this.app.ledger.useLedger.getState().add({
      type: 'expense',
      categoryId: 'food',
      paymentMethodId: null,
      date: toDateKey(new Date()),
      ...input,
    });
    await this.quiet();

    return id;
  }

  /** 화면에 보이는 기록. */
  get records() {
    return this.app.ledger.useLedger.getState().transactions;
  }

  /** 사용자가 적은 기록의 가게. 고정 지출 자동기록은 뺀다. */
  get merchants(): string[] {
    return this.records.filter((t) => t.source !== 'recurring').map((t) => t.merchant).sort();
  }

  get methods() {
    return this.app.method.usePaymentMethods.getState().methods;
  }

  get account() {
    return this.app.session.useSession.getState().account;
  }

  get connected(): boolean {
    return this.app.session.useSession.getState().status === 'connected';
  }

  /** 서버가 거절한 요청. 401 은 토큰을 새로 받는 정상 흐름이라 뺀다. */
  get refused() {
    return this.requests.filter((r) => r.status >= 400 && r.status !== 401);
  }
}
