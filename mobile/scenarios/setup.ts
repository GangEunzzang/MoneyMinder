import { webcrypto as mockCrypto } from 'node:crypto';

import type { Phone } from './phone';

type Booting = { __phone?: Phone };

// 모듈을 새로 읽을 때마다 공장 함수가 다시 돈다. 그때 켜지는 중인 폰의 저장소를 붙잡는다.
const mockBooting = (): Phone => {
  const phone = (globalThis as Booting).__phone;
  if (!phone) throw new Error('폰 밖에서 앱 모듈을 읽었다');

  return phone;
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const { disk } = mockBooting();

  return {
    __esModule: true,
    default: {
      getItem: async (key: string) => disk.get(key) ?? null,
      setItem: async (key: string, value: string) => void disk.set(key, value),
      removeItem: async (key: string) => void disk.delete(key),
    },
  };
});

jest.mock('expo-secure-store', () => {
  const { keychain } = mockBooting();

  return {
    getItemAsync: async (key: string) => keychain.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void keychain.set(key, value),
    deleteItemAsync: async (key: string) => void keychain.delete(key),
  };
});

jest.mock('expo-crypto', () => ({
  getRandomBytes: (length: number) => mockCrypto.getRandomValues(new Uint8Array(length)),
  getRandomBytesAsync: async (length: number) => mockCrypto.getRandomValues(new Uint8Array(length)),
  digestStringAsync: async (_: string, value: string) => value,
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { HEX: 'hex', BASE64: 'base64' },
}));

// 진짜 expo 는 읽히는 순간 globalThis.fetch 를 바꿔 폰의 네트워크를 가로챈다.
jest.mock('expo', () => ({ requireOptionalNativeModule: () => null }));

jest.mock('expo-web-browser', () => {
  const phone = mockBooting();

  return { openAuthSessionAsync: (url: string) => phone.openSocialLogin(url) };
});

jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: async () => true,
  signInAsync: async () => ({ identityToken: 'scenario', authorizationCode: null, fullName: null }),
  formatFullName: () => '',
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
