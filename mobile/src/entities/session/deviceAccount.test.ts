import { deviceAccount } from './deviceAccount';

jest.mock('@/shared/lib/storage', () => {
  const { createJSONStorage } = jest.requireActual('zustand/middleware');
  const memory = new Map<string, string>();

  return {
    persistStorage: createJSONStorage(() => ({
      getItem: async (k: string) => memory.get(k) ?? null,
      setItem: async (k: string, v: string) => void memory.set(k, v),
      removeItem: async (k: string) => void memory.delete(k),
    })),
  };
});

describe('deviceAccount', () => {
  it('처음에 한 번 만들고 다음부터는 같은 계정을 돌려준다', async () => {
    const first = await deviceAccount();
    const second = await deviceAccount(() => 'other');

    expect(first.email).toMatch(/^device-[a-z0-9]{20}@moneyminder\.local$/);
    expect(first.password).toMatch(/^[a-z0-9]{32}$/);
    expect(first.password).not.toContain(first.email.slice(7, 27));
    expect(second).toEqual(first);
  });
});
