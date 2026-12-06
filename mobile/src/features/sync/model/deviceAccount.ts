import { persistStorage } from '@/shared/lib/storage';

const KEY = 'moneyminder.device-account.v1';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export type DeviceAccount = { email: string; name: string; password: string };

function randomToken(length: number): string {
  const bytes = new Uint8Array(length);
  const crypto = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => unknown } }).crypto;

  if (crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));

  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

function isAccount(value: unknown): value is DeviceAccount {
  const a = value as Partial<DeviceAccount> | null;

  return Boolean(a?.email && a.name && a.password);
}

/** 로그인이 붙기 전까지 기기마다 제 계정을 쓴다. 한 번 만들면 기기에 남겨 계속 그걸로 들어간다. */
export async function deviceAccount(token: (length: number) => string = randomToken): Promise<DeviceAccount> {
  const stored = await persistStorage?.getItem(KEY);

  if (isAccount(stored?.state)) return stored.state;

  const account: DeviceAccount = {
    email: `device-${token(20)}@moneyminder.local`,
    name: '내 기기',
    password: token(32),
  };

  await persistStorage?.setItem(KEY, { state: account, version: 0 });

  return account;
}

export async function storedDeviceAccount(): Promise<DeviceAccount | null> {
  const stored = await persistStorage?.getItem(KEY);

  return isAccount(stored?.state) ? stored.state : null;
}

export async function forgetDeviceAccount(): Promise<void> {
  await persistStorage?.removeItem(KEY);
}
