import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { api, ApiError } from '@/shared/lib/api';
import { persistStorage } from '@/shared/lib/storage';

const KEY = 'moneyminder.guest.v1';
const LEGACY_KEY = 'moneyminder.device-account.v1';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** 로그인 없이 쓰는 기기의 계정. 서버에는 이 이메일 · 비밀번호로 가입돼 있다. */
export type GuestCredential = { email: string; password: string };

export type CredentialStore = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

export type LegacyStore = {
  read: () => Promise<unknown>;
  remove: () => Promise<void>;
};

export type RandomBytes = (length: number) => Uint8Array;

const secureStore: CredentialStore = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};

const legacyStore: LegacyStore = {
  read: async () => {
    try {
      return (await persistStorage?.getItem(LEGACY_KEY))?.state;
    } catch (error) {
      if (error instanceof SyntaxError) return undefined;

      throw error;
    }
  },
  remove: async () => void (await persistStorage?.removeItem(LEGACY_KEY)),
};

const secureRandom: RandomBytes = (length) => Crypto.getRandomBytes(length);

function credentialOf(value: unknown): GuestCredential | null {
  const a = value as { email?: unknown; password?: unknown } | null;

  return typeof a?.email === 'string' && typeof a.password === 'string' && a.email && a.password
    ? { email: a.email, password: a.password }
    : null;
}

function parse(raw: string | null): GuestCredential | null {
  if (!raw) return null;

  try {
    return credentialOf(JSON.parse(raw));
  } catch {
    return null;
  }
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

  const old = credentialOf(await legacy.read());
  if (!old) return null;

  await store.set(KEY, JSON.stringify(old));
  await legacy.remove();

  return old;
}

export async function forgetGuest(
  store: CredentialStore = secureStore,
  legacy: LegacyStore = legacyStore,
): Promise<void> {
  await store.remove(KEY);
  await legacy.remove();
}

/** 고르게 뽑으려고 36의 배수를 넘는 바이트는 버리고 다시 뽑는다. */
export function randomToken(length: number, random: RandomBytes = secureRandom): string {
  let out = '';

  while (out.length < length) {
    for (const byte of random(length)) {
      if (byte < 252 && out.length < length) out += ALPHABET[byte % ALPHABET.length];
    }
  }

  return out;
}

export function newGuest(random: RandomBytes = secureRandom): GuestCredential {
  return {
    email: `device-${randomToken(20, random)}@moneyminder.local`,
    password: randomToken(32, random),
  };
}

export type GuestServer = {
  signup: (email: string, name: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<{ accessToken: string }>;
};

const guestServer: GuestServer = {
  signup: api.signup,
  login: api.login,
};

export function guestToken(
  credential: GuestCredential,
  server: GuestServer = guestServer,
): Promise<{ accessToken: string }> {
  return server.login(credential.email, credential.password);
}

function isGone(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

/**
 * 저장해 둔 계정으로 들어가고, 없으면 만든다. 계정은 서버에 가입하기 전에 보안 저장소에 넣는다 —
 * 넣지 못한 계정으로 기록을 올리면 다음 실행에 그 기록에 다시 닿지 못한다.
 * 서버에서 사라진 계정은 같은 값으로 다시 가입한다. 연결이 끊긴 것은 사라진 것이 아니니 던진다.
 */
export async function enterAsGuest(
  server: GuestServer = guestServer,
  store: CredentialStore = secureStore,
  legacy: LegacyStore = legacyStore,
  random: RandomBytes = secureRandom,
): Promise<string> {
  const stored = await storedGuest(store, legacy);

  if (stored) {
    try {
      return (await guestToken(stored, server)).accessToken;
    } catch (error) {
      if (!isGone(error)) throw error;
    }
  }

  const guest = stored ?? newGuest(random);

  if (!stored) await store.set(KEY, JSON.stringify(guest));

  await server.signup(guest.email, '내 기기', guest.password);

  return (await guestToken(guest, server)).accessToken;
}
