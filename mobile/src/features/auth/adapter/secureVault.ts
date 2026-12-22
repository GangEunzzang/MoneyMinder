import * as SecureStore from 'expo-secure-store';

import type { Provider, SessionVault, StoredSession } from '../port/AuthGateway';

const KEY = 'moneyminder.session.v1';
const PROVIDERS: Record<Provider, true> = { kakao: true, naver: true, google: true, apple: true };

function parse(raw: string | null): StoredSession | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Partial<StoredSession>;

    if (!Object.hasOwn(PROVIDERS, value.provider ?? '')) return null;
    if (value.refreshToken === null) return { refreshToken: null, provider: value.provider as Provider };

    return typeof value.refreshToken === 'string' && value.refreshToken !== ''
      ? { refreshToken: value.refreshToken, provider: value.provider as Provider }
      : null;
  } catch {
    return null;
  }
}

export const secureVault: SessionVault = {
  load: async () => parse(await SecureStore.getItemAsync(KEY)),
  save: (session) => SecureStore.setItemAsync(KEY, JSON.stringify(session)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
