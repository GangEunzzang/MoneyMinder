import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { ApiError } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

/** 순서가 곧 올리는 순서다. 뒤엣것이 앞엣것의 서버 번호를 물고 간다. */
const KINDS = [
  'category',
  'method',
  'transaction',
  'review',
  'recurring',
  'mission',
  'budget',
  'mark',
  'profile',
] as const;

export type Kind = (typeof KINDS)[number];

type Edit = {
  rev: number;
  /** 고친 칸. 없으면 전부다. */
  fields?: string[];
  /** 보냈는데 답을 못 받았다. 서버에 이미 있을 수 있어 다시 만들기 전에 찾아본다. */
  tried?: boolean;
  /** 답을 못 받은 뒤 고쳤다. 서버에 있는 것은 고치기 전 것일 수 있다. */
  dirty?: boolean;
  /** 서버가 받지 않았거나 일부만 받았다. 다시 보내 보되 로그아웃을 막지는 않는다. */
  soft?: boolean;
};

/** 이 기기의 기록이 올라간 서버 계정. carry: 기록을 다음 계정으로 가져가기로 했다. */
export type Owner = { id: number; guest: boolean; carry?: boolean };

type State = {
  edits: Record<string, Edit>;
  /** 기기에서 지웠지만 서버 삭제를 확인하지 못한 것(`kind:서버 id`). 번호를 모르면 `kind:key:앱이 만든 키`. */
  removals: string[];
  owner: Owner | null;
};

export type SendContext = {
  tried: boolean;
  /** 고친 칸. 없으면 전부 보낸다. */
  fields?: readonly string[];
  /** 처음 보낸 뒤로 또 고쳤다. */
  changed: () => boolean;
  /** 못 올린 카테고리 · 결제수단을 빼고 만든다. 답을 잃으면 다음에 만든 뒤 고쳐 보내야 한다. */
  incomplete: () => void;
  /** 보내는 사이 기기를 비웠거나 계정이 바뀌었다. 그 뒤에는 아무것도 하지 않는다. */
  stale: () => boolean;
};

/** partial: 아직 못 올린 카테고리 · 결제수단을 빼고 보냈다. again: 빼고 보낸 사이 그 번호가 생겼다. */
export type Sent = { partial?: boolean; again?: boolean } | void;

type Sender = {
  send: (id: string, context: SendContext) => Promise<Sent>;
  remove?: (serverId: number) => Promise<unknown>;
  /** 번호를 모르는 채 지운 것을 키로 찾아 지운다. 있으면 만들기를 겹쳐 보내도 하나만 남는다. */
  removeByKey?: (clientKey: string) => Promise<unknown>;
  /** 이미 서버에 있는 것인가. 없으면 id 가 서버 번호인지로 가른다. */
  exists?: (id: string) => boolean;
  /** 밀린 것을 보낼 순서. 없으면 고친 순서다. */
  order?: (ids: string[]) => string[];
};

type Outcome = 'done' | 'refused' | 'offline';

const senders = new Map<Kind, Sender>();
type Turn = { dropped: boolean };

const flying = new Map<string, Promise<Outcome>>();
const turns = new WeakMap<Promise<Outcome>, Turn>();
const deleting = new Map<string, Promise<Outcome>>();
const renamedTo = new Map<string, string>();
const touched = new Map<string, number>();
const removedNow = new Set<string>();
const renameListeners: ((kind: Kind, from: string, to: string) => void)[] = [];

let clock = 0;
let generation = 0;
let stalled = false;
let flushing = 0;
/** 못 보낸 것이 있은 뒤에 다른 것이 갔다. 연결이 돌아왔으니 한 번 더 보낼 만하다. */
let recovered = false;

export const useUnsent = create<State>()(
  persist((): State => ({ edits: {}, removals: [], owner: null }), {
    name: 'moneyminder.unsent.v1',
    storage: persistStorage,
  }),
);

const keyOf = (kind: Kind, id: string) => `${kind}:${id}`;

const BY_KEY = 'key:';

function split(key: string): { kind: Kind; id: string } {
  const at = key.indexOf(':');

  return { kind: key.slice(0, at) as Kind, id: key.slice(at + 1) };
}

/** 서버가 내용을 보고 받지 않은 것. 로그인 문제나 과부하는 다시 보내면 된다. */
export function isRefused(error: unknown): boolean {
  return (
    error instanceof ApiError && error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status)
  );
}

function put(key: string, patch: Partial<Edit>): void {
  useUnsent.setState((s) => ({ edits: { ...s.edits, [key]: { ...(s.edits[key] ?? { rev: 0 }), ...patch } } }));
}

function drop(key: string): void {
  if (!(key in useUnsent.getState().edits)) return;

  useUnsent.setState((s) => {
    const { [key]: _gone, ...edits } = s.edits;

    return { edits };
  });
}

function touch(key: string): void {
  clock += 1;
  touched.set(key, clock);
}

export function registerSender(kind: Kind, sender: Sender): void {
  senders.set(kind, sender);
}

export function onRenamed(listener: (kind: Kind, from: string, to: string) => void): void {
  renameListeners.push(listener);
}

export function hasEdit(kind: Kind, id: string): boolean {
  return keyOf(kind, id) in useUnsent.getState().edits;
}

/** 보냈는데 답을 못 받아 서버에 있을지 모르는 것. */
export function wasTried(kind: Kind, id: string): boolean {
  return useUnsent.getState().edits[keyOf(kind, id)]?.tried === true;
}

/** 고친 것을 적어 두고 바로 보낸다. 못 보내면 남아 있다가 다음에 간다. */
export function edited(kind: Kind, id: string, fields?: readonly string[]): Promise<Outcome> {
  mark(kind, id, undefined, fields);

  return push(kind, id);
}

/** 적어만 둔다. */
export function mark(kind: Kind, id: string, tried?: boolean, fields?: readonly string[]): void {
  const key = keyOf(kind, id);
  const before = useUnsent.getState().edits[key];

  const changed = before
    ? before.fields && fields && [...new Set([...before.fields, ...fields])]
    : fields && [...fields];

  put(key, {
    rev: (before?.rev ?? 0) + 1,
    soft: false,
    fields: changed,
    ...(before?.tried ? { dirty: true } : {}),
    ...(tried ? { tried } : {}),
  });
  touch(key);
}

export function forget(kind: Kind, id: string): void {
  const key = keyOf(kind, id);

  drop(key);
  touch(key);
}

function addRemoval(key: string): void {
  removedNow.add(key);
  useUnsent.setState((s) => ({ removals: s.removals.includes(key) ? s.removals : [...s.removals, key] }));
}

/** 번호를 알게 됐다. 키로 지우던 것은 번호로 지운다. */
export function forgetByKey(kind: Kind, clientKey: string | null | undefined): void {
  const key = keyOf(kind, `${BY_KEY}${clientKey}`);

  if (!useUnsent.getState().removals.includes(key)) return;

  useUnsent.setState((s) => ({ removals: s.removals.filter((k) => k !== key) }));
}

/** 서버에 올라간 것을 지운다. */
export function removed(
  kind: Kind,
  serverId: number,
  localId = String(serverId),
  clientKey?: string | null,
): Promise<Outcome> {
  const key = keyOf(kind, String(serverId));

  forget(kind, localId);
  forgetByKey(kind, clientKey);
  addRemoval(key);

  return sendRemoval(key);
}

/** 서버 번호를 받기 전에 지운다. 보낸 적이 있으면 서버에 들어갔을 수 있어 키로 찾아 지운다. */
export function removedUnsaved(kind: Kind, id: string, clientKey: string | null | undefined): void {
  const running = flying.get(keyOf(kind, id));
  const sent = running != null || wasTried(kind, id);

  forget(kind, id);
  if (!sent || !clientKey) return;

  const key = keyOf(kind, BY_KEY + clientKey);
  const born = generation;

  addRemoval(key);
  void Promise.resolve(running).then(() => {
    if (born === generation && useUnsent.getState().removals.includes(key)) void sendRemoval(key);
  });
}

function sendRemoval(key: string): Promise<Outcome> {
  const running = deleting.get(key);
  if (running) return running;

  const born = generation;
  const { kind, id } = split(key);
  const settle = () => {
    if (born === generation) useUnsent.setState((s) => ({ removals: s.removals.filter((k) => k !== key) }));
  };

  const job = (async (): Promise<Outcome> => {
    try {
      const sender = senders.get(kind);

      if (id.startsWith(BY_KEY)) await sender?.removeByKey?.(id.slice(BY_KEY.length));
      else await sender?.remove?.(Number(id));
    } catch (error) {
      if (!isRefused(error)) {
        stalled = true;

        return 'offline';
      }

      settle();
      if (error instanceof ApiError && (error.status === 404 || error.status === 410)) return 'done';
      // 서버가 지우지 않겠다고 했다. 다음 맞추기 때 다시 보이게 둔다.
      removedNow.delete(key);

      return 'refused';
    }

    settle();

    return 'done';
  })().finally(() => deleting.delete(key));

  deleting.set(key, job);

  return job;
}

/** 지우는 중인 것이 끝나기를 기다린다. 지우고 바로 다시 만들면 서버가 겹쳤다고 거절한다. */
export function removalsOf(kind: Kind): Promise<unknown> | null {
  const waiting = [...deleting].filter(([key]) => split(key).kind === kind).map(([, job]) => job);

  return waiting.length > 0 ? Promise.all(waiting) : null;
}

/** 지우려던 서버 행을 다시 쓰기로 했다. */
export function keepRemoved(kind: Kind, serverId: number): void {
  const key = keyOf(kind, String(serverId));

  removedNow.delete(key);
  useUnsent.setState((s) => ({ removals: s.removals.filter((k) => k !== key) }));
}

export function isRemoved(kind: Kind, id: string): boolean {
  const key = keyOf(kind, id);

  return removedNow.has(key) || useUnsent.getState().removals.includes(key);
}

export function isRemovedByKey(kind: Kind, clientKey: string | null | undefined): boolean {
  return clientKey != null && isRemoved(kind, BY_KEY + clientKey);
}

function latestId(kind: Kind, id: string): string {
  let key = keyOf(kind, id);

  for (let next = renamedTo.get(key); next != null; next = renamedTo.get(key)) key = next;

  return split(key).id;
}

/** 보던 화면이 쥔 id 를 지금 id 로 바꾼다. 저장 답이 오면 기기 id 가 서버 번호로 바뀐다. */
export function useLatestId<T extends string | null | undefined>(kind: Kind, id: T): T | string {
  return useUnsent(() => (id ? latestId(kind, id) : id));
}

/** 서버가 준 id 로 바꾼 뒤에 부른다. 보내던 것 · 적어 둔 것이 새 id 를 따라간다. */
export function renamed(kind: Kind, from: string, to: string): void {
  const [was, now] = [keyOf(kind, from), keyOf(kind, to)];
  const edit = useUnsent.getState().edits[was];
  const running = flying.get(was);

  renamedTo.set(was, now);
  if (running) {
    flying.delete(was);
    flying.set(now, running);
  }
  if (edit) {
    drop(was);
    put(now, edit);
  }
  touch(was);
  touch(now);
  renameListeners.forEach((listener) => listener(kind, from, to));
}

/** 하나를 보낸다. 보내는 사이 고치면 끝난 뒤 이어서 다시 보낸다. */
export function push(kind: Kind, id: string): Promise<Outcome> {
  const key = keyOf(kind, id);
  const running = flying.get(key);
  if (running) return running;

  const turn: Turn = { dropped: false };
  const job: Promise<Outcome> = drain(key, turn).finally(() => {
    for (const [k, value] of flying) if (value === job) flying.delete(k);
  });

  flying.set(key, job);
  turns.set(job, turn);

  return job;
}

/**
 * 답이 늦는 만들기를 더 기다리지 않는다. 다음에 다시 보내고, 늦게 온 앞 답은 버린다.
 * 키로 가리는 것만 그렇게 한다. 나머지는 다시 보내면 두 건이 된다.
 */
export async function stopWaitingForCreates(ms: number): Promise<void> {
  const waiting = () =>
    [...flying].filter(([key]) => wasTried(split(key).kind, split(key).id) && senders.get(split(key).kind)?.removeByKey);
  if (waiting().length === 0) return;

  let timer: ReturnType<typeof setTimeout> | undefined;

  await Promise.race([
    Promise.all(waiting().map(([, job]) => job)),
    new Promise((resolve) => (timer = setTimeout(resolve, ms))),
  ]);
  clearTimeout(timer);

  for (const [key, job] of waiting()) {
    const turn = turns.get(job);

    if (turn) turn.dropped = true;
    flying.delete(key);
  }
}

async function drain(start: string, turn: Turn): Promise<Outcome> {
  const born = generation;
  const stale = () => born !== generation || turn.dropped;
  let key = start;
  const current = () => useUnsent.getState().edits[key];
  const follow = () => {
    key = renamedTo.get(key) ?? key;
  };

  for (;;) {
    const edit = current();
    if (!edit) return 'done';

    const { kind, id } = split(key);
    const sender = senders.get(kind);
    if (!sender) return 'refused';

    const exists = () => sender.exists?.(split(key).id) ?? toServerId(split(key).id) != null;
    if (!exists() && !edit.tried) put(key, { tried: true });

    let sent: Sent;

    try {
      sent = await sender.send(id, {
        tried: edit.tried ?? false,
        fields: edit.fields,
        changed: () => {
          follow();

          return current()?.rev !== edit.rev || edit.dirty === true;
        },
        incomplete: () => {
          if (current()) put(key, { dirty: true });
        },
        stale,
      });
    } catch (error) {
      if (stale()) return 'done';
      follow();
      // 서버가 답했으면 만들어지지 않은 것이 분명하다.
      if (error instanceof ApiError && error.status < 500 && current()) {
        put(key, { tried: edit.tried ?? false, dirty: edit.dirty ?? false });
      }
      if (!isRefused(error)) {
        stalled = true;

        return 'offline';
      }
      if (current()?.rev !== edit.rev) continue;
      if (exists()) drop(key);
      else if (kind !== 'transaction') put(key, { soft: true });

      return 'refused';
    }

    if (stale()) return 'done';
    follow();
    if (current() && (current()!.rev !== edit.rev || edit.dirty || sent?.again)) {
      put(key, { tried: false, dirty: false });
      continue;
    }

    if (sent?.partial) {
      if (current()) put(key, { soft: true, tried: false, dirty: false });
    } else drop(key);
    touch(key);

    if (stalled && !sent?.partial) {
      stalled = false;
      recovered = true;
      if (flushing === 0) {
        setTimeout(() => {
          if (born === generation) void flushUnsent();
        }, 0);
      }
    }

    return 'done';
  }
}

/** 카테고리 · 결제수단 번호가 생겼다. 그것을 빼고 올라간 것을 다시 올린다. */
export function retryPartial(): void {
  for (const [key, edit] of Object.entries(useUnsent.getState().edits)) {
    const { kind, id } = split(key);

    if (edit.soft && ['transaction', 'recurring', 'budget'].includes(kind) && !flying.has(key)) void push(kind, id);
  }
}

export function hasUnsent(): boolean {
  const { edits, removals } = useUnsent.getState();

  return removals.length > 0 || Object.keys(edits).length > 0;
}

/** 로그아웃하면 사라지는 것의 수. */
export function unsentCount(): number {
  const { edits, removals } = useUnsent.getState();
  const rows = Object.entries(edits)
    // 닉네임은 기록이 아니다.
    .filter(([key, edit]) => !edit.soft && split(key).kind !== 'profile')
    .map(([key]) => key.replace(/^review:/, 'transaction:'));

  return new Set([...removals, ...rows]).size;
}

/** 연결이 끊겼으면 줄 선 것마다 끝까지 기다리지 않는다. */
const GIVE_UP_AFTER = 3;

async function inOrder<T>(items: readonly T[], run: (item: T) => Promise<Outcome>): Promise<void> {
  let failures = 0;

  for (const item of items) {
    failures = (await run(item)) === 'offline' ? failures + 1 : 0;
    if (failures >= GIVE_UP_AFTER) return;
  }
}

/** 밀린 것을 모두 보낸다. 못 보낸 것은 그대로 남는다. */
export async function flushUnsent(): Promise<void> {
  flushing += 1;
  recovered = false;

  try {
    await sendAll();
    if (recovered && hasUnsent()) await sendAll();
  } finally {
    flushing -= 1;
  }
}

async function sendAll(): Promise<void> {
  const born = generation;
  const idsOf = (kind: Kind) => {
    const ids = Object.keys(useUnsent.getState().edits).map(split).filter((k) => k.kind === kind).map((k) => k.id);

    return senders.get(kind)?.order?.(ids) ?? ids;
  };

  await inOrder(useUnsent.getState().removals, sendRemoval);

  for (const group of [['category'], ['method'], KINDS.slice(2)] as Kind[][]) {
    if (born !== generation) return;
    await Promise.all(group.map((kind) => inOrder(idsOf(kind), (id) => push(kind, id))));
  }
}

/** 목록을 받기 직전의 시각. 이 뒤에 고친 것은 그 목록보다 새것이다. */
export function moment(): number {
  return clock;
}

/** 기기 것이 서버 목록보다 새것인가. */
export function keepsMine(kind: Kind, id: string, since: number): boolean {
  return hasEdit(kind, id) || (touched.get(keyOf(kind, id)) ?? 0) > since;
}

/**
 * 서버 목록으로 바꾸되 아직 못 올린 것은 기기 것을 지킨다.
 * extra 는 서버에 없는 기기 행이다. 부르는 쪽이 정한 순서로 붙인다.
 * 답만 잃은 행은 서버에도 있다. 다음에 보낼 때 이을 수 있게 서버 것을 잠시 감춘다.
 */
export function reconcile<T extends { id: string; clientKey?: string | null; captureKey?: string | null }>(
  kind: Kind,
  server: readonly T[],
  local: readonly T[],
  since: number,
  keepLocal: (row: T) => boolean,
  same: (a: T, b: T) => boolean,
): { rows: T[]; extra: T[] } {
  const keyIn = (row: T) => row.captureKey ?? row.clientKey ?? null;
  const mine = new Map(local.map((row) => [row.id, row]));
  const listed = new Set(server.map((row) => row.id));

  const rows = server.flatMap((row) => {
    if (isRemoved(kind, row.id) || isRemovedByKey(kind, keyIn(row))) return [];
    if (!keepsMine(kind, row.id, since)) return [row];

    return mine.has(row.id) ? [mine.get(row.id)!] : [];
  });

  const extra = local.filter((row) => {
    if (listed.has(row.id)) return false;
    if (toServerId(row.id) == null) return keepLocal(row);
    if ((touched.get(keyOf(kind, row.id)) ?? 0) > since) return true;
    // 다른 기기에서 지운 행이다.
    drop(keyOf(kind, row.id));

    return false;
  });

  const keys = new Set(extra.map(keyIn).filter((key) => key != null));
  const unanswered = extra.filter((row) => keyIn(row) == null && wasTried(kind, row.id));
  const shown = rows.filter((row) => {
    if (mine.has(row.id)) return true;
    if (keys.has(keyIn(row) ?? '')) return false;

    const at = unanswered.findIndex((sent) => same(sent, row));
    if (at >= 0) unanswered.splice(at, 1);

    return at < 0;
  });

  return { rows: shown, extra };
}

/** 기기를 비울 때 부른다. 가던 요청은 답이 와도 아무것도 바꾸지 않는다. 주인은 남긴다. */
export function resetUnsent(): void {
  generation += 1;
  stalled = false;
  flying.clear();
  deleting.clear();
  renamedTo.clear();
  touched.clear();
  removedNow.clear();
  useUnsent.setState({ edits: {}, removals: [] });
}

export function setOwner(owner: Owner | null): void {
  useUnsent.setState({ owner });
}

/** 지금 기록을 다음에 들어가는 계정으로 가져간다. */
export function carryToNext(): void {
  useUnsent.setState((s) => ({ owner: s.owner && { ...s.owner, carry: true } }));
}

/** 기기를 비울 때마다 바뀐다. 오래 걸리는 일은 시작할 때 값과 견줘 멈춘다. */
export function era(): number {
  return generation;
}

type Resettable = {
  getInitialState: () => unknown;
  setState: (state: never, replace: true) => void;
  persist: { hasHydrated: () => boolean; onFinishHydration: (done: () => void) => () => void };
};

const replaceListeners: (() => void)[] = [];

/** 다른 사람의 계정으로 바뀌면 이 저장소를 비운다. */
export function resetWithAccount(store: Resettable): void {
  const reset = () => store.setState(store.getInitialState() as never, true);

  replaceListeners.push(() => {
    if (store.persist.hasHydrated()) return reset();

    const stop = store.persist.onFinishHydration(() => {
      stop();
      reset();
    });
  });
}

const emptyListeners: (() => void)[] = [];

/** 로그아웃 · 탈퇴처럼 이 폰의 기록을 비울 때 부른다. */
export function onRecordsCleared(listener: () => void): void {
  emptyListeners.push(listener);
}

export function recordsCleared(): void {
  emptyListeners.forEach((listener) => listener());
}

export function accountReplaced(): void {
  replaceListeners.forEach((listener) => listener());
}

type Outbox = { count: () => number; send: () => Promise<unknown> };

const outboxes: Outbox[] = [];

/** 이 목록을 쓰지 않고 스스로 올리는 저장소. 로그아웃 전에 함께 세고 보낸다. */
export function registerOutbox(outbox: Outbox): void {
  outboxes.push(outbox);
}

export function outboxCount(): number {
  return outboxes.reduce((sum, outbox) => sum + outbox.count(), 0);
}

export async function sendOutboxes(): Promise<void> {
  await Promise.all(outboxes.map((outbox) => outbox.send()));
}
