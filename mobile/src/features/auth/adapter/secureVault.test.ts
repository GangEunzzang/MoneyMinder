import type { Provider } from '../port/AuthGateway';
import { secureVault } from './secureVault';

const mockValues = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockValues.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockValues.set(key, value),
  deleteItemAsync: async (key: string) => void mockValues.delete(key),
}));

const KEY = 'moneyminder.session.v1';

describe('secureVault', () => {
  beforeEach(() => mockValues.clear());

  it.each<Provider>(['kakao', 'naver', 'google', 'apple'])('%s 로그인을 저장하면 그대로 다시 읽는다', async (provider) => {
    await secureVault.save({ provider, refreshToken: 'refresh' });

    expect(await secureVault.load()).toEqual({ provider, refreshToken: 'refresh' });
  });

  it.each<Provider>(['kakao', 'naver', 'google', 'apple'])('%s 에서 로그아웃한 기기도 제공자를 기억한다', async (provider) => {
    await secureVault.save({ provider, refreshToken: null });

    expect(await secureVault.load()).toEqual({ provider, refreshToken: null });
  });

  it('모르는 제공자나 깨진 값은 로그인으로 보지 않는다', async () => {
    mockValues.set(KEY, JSON.stringify({ provider: 'toString', refreshToken: 'refresh' }));
    expect(await secureVault.load()).toBeNull();

    mockValues.set(KEY, '{');
    expect(await secureVault.load()).toBeNull();
  });
});
