import * as SecureStore from 'expo-secure-store';

import type { Provider, SessionVault, StoredSession } from '../port/AuthGateway';

const KEY = 'moneyminder.session.v1';
const PROVIDERS: Provider[] = ['kakao', 'naver', 'google'];

function parse(raw: string | null): StoredSession | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Partial<StoredSession>;

    return typeof value.refreshToken === 'string' &&
      value.refreshToken !== '' &&
      PROVIDERS.includes(value.provider as Provider)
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
