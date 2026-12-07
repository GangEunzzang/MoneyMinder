import * as SecureStore from 'expo-secure-store';

import { api, ApiError } from '@/shared/lib/api';
import { persistStorage } from '@/shared/lib/storage';

const KEY = 'moneyminder.guest.v1';
const LEGACY_KEY = 'moneyminder.device-account.v1';

/** legacy: 서버가 게스트 계정을 따로 두기 전에 앱이 지어낸 이메일로 가입해 둔 계정. */
export type GuestCredential =
  | { kind: 'guest'; guestId: string; secret: string }
  | { kind: 'legacy'; email: string; password: string };

export type CredentialStore = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

export type LegacyStore = {
  read: () => Promise<unknown>;
  remove: () => Promise<void>;
};

const secureStore: CredentialStore = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};

const legacyStore: LegacyStore = {
  read: async () => (await persistStorage?.getItem(LEGACY_KEY))?.state,
  remove: async () => void (await persistStorage?.removeItem(LEGACY_KEY)),
};

function parse(raw: string | null): GuestCredential | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Record<string, unknown>;

    if (value.kind === 'guest' && typeof value.guestId === 'string' && typeof value.secret === 'string') {
      return value.guestId && value.secret
        ? { kind: 'guest', guestId: value.guestId, secret: value.secret }
        : null;
    }

    return legacyOf(value);
  } catch {
    return null;
  }
}

function legacyOf(value: unknown): GuestCredential | null {
  const a = value as { email?: unknown; password?: unknown } | null;

  return typeof a?.email === 'string' && typeof a.password === 'string' && a.email && a.password
    ? { kind: 'legacy', email: a.email, password: a.password }
    : null;
}

/**
 * 예전 앱은 계정을 일반 저장소에 뒀다. 처음 읽을 때 보안 저장소로 옮기고 옛 사본을 지운다.
 * 옮겨 적는 데 실패하면 옛 사본을 남긴다 — 지우면 그 계정으로 다시는 못 들어간다.
 */
export async function storedGuest(
  store: CredentialStore = secureStore,
  legacy: LegacyStore = legacyStore,
): Promise<GuestCredential | null> {
  const current = parse(await store.get(KEY));
  if (current) return current;

  const old = legacyOf(await legacy.read());
  if (!old) return null;

  await store.set(KEY, JSON.stringify(old));
  await legacy.remove();

  return old;
}

export async function rememberGuest(
  credential: GuestCredential,
  store: CredentialStore = secureStore,
): Promise<void> {
  await store.set(KEY, JSON.stringify(credential));
}

export async function forgetGuest(
  store: CredentialStore = secureStore,
  legacy: LegacyStore = legacyStore,
): Promise<void> {
  await store.remove(KEY);
  await legacy.remove();
}

export type GuestServer = {
  start: () => Promise<{ guestId: string; secret: string; accessToken: string }>;
  loginGuest: (guestId: string, secret: string) => Promise<{ accessToken: string }>;
  loginLegacy: (email: string, password: string) => Promise<{ accessToken: string }>;
};

const guestServer: GuestServer = {
  start: api.auth.guestStart,
  loginGuest: api.auth.guestLogin,
  loginLegacy: api.login,
};

export function guestToken(
  credential: GuestCredential,
  server: GuestServer = guestServer,
): Promise<{ accessToken: string }> {
  return credential.kind === 'guest'
    ? server.loginGuest(credential.guestId, credential.secret)
    : server.loginLegacy(credential.email, credential.password);
}

/**
 * 게스트의 비밀값은 서버가 만든다. 기기는 받아서 보안 저장소에 넣기만 한다.
 * 넣지 못하면 던진다 — 저장 안 된 계정으로 기록을 올리면 다음 실행에 그 기록을 잃는다.
 */
export async function startGuest(
  server: GuestServer = guestServer,
  store: CredentialStore = secureStore,
): Promise<{ accessToken: string }> {
  const { guestId, secret, accessToken } = await server.start();

  await rememberGuest({ kind: 'guest', guestId, secret }, store);

  return { accessToken };
}

function isGone(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

/**
 * 있던 게스트로 들어가고, 없으면 새로 시작한다. 서버에서 사라진 게스트는 되살리지 못하므로 새로 시작한다 —
 * 기기에 남은 기록은 새 계정으로 올라간다. 연결이 끊긴 것은 사라진 것이 아니니 던진다.
 */
export async function enterAsGuest(
  server: GuestServer = guestServer,
  store: CredentialStore = secureStore,
  legacy: LegacyStore = legacyStore,
): Promise<string> {
  const guest = await storedGuest(store, legacy);

  if (guest) {
    try {
      return (await guestToken(guest, server)).accessToken;
    } catch (error) {
      if (!isGone(error)) throw error;
    }
  }

  return (await startGuest(server, store)).accessToken;
}
