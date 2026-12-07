import { ApiError } from '@/shared/lib/api';

import { deleteServerAccount, type LeaveServer } from './leave';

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

jest.mock('expo-secure-store', () => ({}));

const account = { kind: 'guest' as const, guestId: 'g-1', secret: 's-1' };

function fakeServer(login: LeaveServer['login']) {
  const calls: string[] = [];
  const server: LeaveServer = {
    login,
    withdraw: async () => void calls.push('withdraw'),
    setToken: (token) => void calls.push(`token:${token}`),
  };

  return { server, calls };
}

describe('deleteServerAccount', () => {
  it('새 토큰으로 로그인한 뒤 서버 계정을 지운다', async () => {
    const { server, calls } = fakeServer(async () => ({ accessToken: 'fresh' }));

    await deleteServerAccount(account, server);

    expect(calls).toEqual(['token:fresh', 'withdraw']);
  });

  it('기기 계정이 없으면 서버를 부르지 않는다', async () => {
    const { server, calls } = fakeServer(async () => {
      throw new Error('불려서는 안 된다');
    });

    await deleteServerAccount(null, server);

    expect(calls).toEqual([]);
  });

  it.each([401, 404])('서버에 계정이 없으면(%i) 지울 것이 없으니 넘어간다', async (status) => {
    const { server, calls } = fakeServer(async () => {
      throw new ApiError(status, '없음');
    });

    await deleteServerAccount(account, server);

    expect(calls).toEqual([]);
  });

  it('서버에 닿지 못하면 던져서 기기를 비우지 못하게 한다', async () => {
    const { server } = fakeServer(async () => {
      throw new Error('Network request failed');
    });

    await expect(deleteServerAccount(account, server)).rejects.toThrow('Network request failed');
  });

  it('서버가 삭제에 실패하면 던진다', async () => {
    const { server } = fakeServer(async () => ({ accessToken: 'fresh' }));
    server.withdraw = async () => {
      throw new ApiError(500, '실패');
    };

    await expect(deleteServerAccount(account, server)).rejects.toThrow('실패');
  });
});
