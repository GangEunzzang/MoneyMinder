import { ApiError } from '@/shared/lib/api';

import {
  type CredentialStore,
  enterAsGuest,
  forgetGuest,
  type GuestServer,
  guestToken,
  type LegacyStore,
  startGuest,
  storedGuest,
} from './guestCredential';

jest.mock('expo-secure-store', () => ({}));
jest.mock('@/shared/lib/storage', () => ({ persistStorage: undefined }));

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const store: CredentialStore = {
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => void values.set(key, value),
    remove: async (key) => void values.delete(key),
  };

  return { store, values };
}

function legacyWith(state: unknown) {
  const box = { state, removed: 0 };
  const legacy: LegacyStore = {
    read: async () => box.state,
    remove: async () => {
      box.state = undefined;
      box.removed += 1;
    },
  };

  return { legacy, box };
}

const server = (calls: string[]): GuestServer => ({
  start: async () => {
    calls.push('start');

    return { guestId: 'g-1', secret: 's-1', accessToken: 'access-new' };
  },
  loginGuest: async (guestId, secret) => {
    calls.push(`guest:${guestId}:${secret}`);

    return { accessToken: 'access-guest' };
  },
  loginLegacy: async (email, password) => {
    calls.push(`legacy:${email}:${password}`);

    return { accessToken: 'access-legacy' };
  },
});

describe('storedGuest', () => {
  it('아무것도 없으면 null 이다', async () => {
    expect(await storedGuest(memory().store, legacyWith(undefined).legacy)).toBeNull();
  });

  it('일반 저장소에 있던 예전 계정을 보안 저장소로 한 번 옮기고 옛 사본을 지운다', async () => {
    const { store, values } = memory();
    const { legacy, box } = legacyWith({ email: 'device-a@moneyminder.local', name: '내 기기', password: 'pw' });

    const first = await storedGuest(store, legacy);
    const second = await storedGuest(store, legacy);

    expect(first).toEqual({ kind: 'legacy', email: 'device-a@moneyminder.local', password: 'pw' });
    expect(second).toEqual(first);
    expect(box.state).toBeUndefined();
    expect(box.removed).toBe(1);
    expect([...values.values()].join()).toContain('device-a@moneyminder.local');
  });

  it('보안 저장소에 옮겨 적지 못하면 옛 사본을 남긴다', async () => {
    const { legacy, box } = legacyWith({ email: 'device-a@moneyminder.local', password: 'pw' });
    const broken: CredentialStore = {
      get: async () => null,
      set: async () => {
        throw new Error('keystore');
      },
      remove: async () => undefined,
    };

    await expect(storedGuest(broken, legacy)).rejects.toThrow('keystore');
    expect(box.state).toBeDefined();
  });

  it('깨진 값은 없는 것으로 본다', async () => {
    const { store } = memory({ 'moneyminder.guest.v1': '{"kind":"guest","guestId":"","secret":"x"}' });

    expect(await storedGuest(store, legacyWith(undefined).legacy)).toBeNull();
  });
});

describe('startGuest', () => {
  it('서버가 준 식별자와 비밀값을 보안 저장소에 넣고 토큰을 돌려준다', async () => {
    const { store } = memory();
    const calls: string[] = [];

    const { accessToken } = await startGuest(server(calls), store);

    expect(accessToken).toBe('access-new');
    expect(await storedGuest(store, legacyWith(undefined).legacy)).toEqual({
      kind: 'guest',
      guestId: 'g-1',
      secret: 's-1',
    });
  });

  it('보안 저장소에 넣지 못하면 던진다. 기기는 비밀값을 제 손으로 지어내지 않는다', async () => {
    const broken: CredentialStore = {
      get: async () => null,
      set: async () => {
        throw new Error('keystore');
      },
      remove: async () => undefined,
    };

    await expect(startGuest(server([]), broken)).rejects.toThrow('keystore');
  });
});

describe('guestToken', () => {
  it('게스트는 게스트 길로, 예전 계정은 이메일 길로 들어간다', async () => {
    const calls: string[] = [];

    await guestToken({ kind: 'guest', guestId: 'g-1', secret: 's-1' }, server(calls));
    await guestToken({ kind: 'legacy', email: 'device-a@moneyminder.local', password: 'pw' }, server(calls));

    expect(calls).toEqual(['guest:g-1:s-1', 'legacy:device-a@moneyminder.local:pw']);
  });
});

describe('forgetGuest', () => {
  it('보안 저장소와 옛 사본을 모두 지운다', async () => {
    const { store, values } = memory({ 'moneyminder.guest.v1': '{"kind":"guest","guestId":"g","secret":"s"}' });
    const { legacy, box } = legacyWith({ email: 'device-a@moneyminder.local', password: 'pw' });

    await forgetGuest(store, legacy);

    expect(values.size).toBe(0);
    expect(box.state).toBeUndefined();
  });
});

describe('enterAsGuest', () => {
  const none = () => legacyWith(undefined).legacy;

  it('처음이면 서버에서 게스트를 받아 시작한다', async () => {
    const calls: string[] = [];

    expect(await enterAsGuest(server(calls), memory().store, none())).toBe('access-new');
    expect(calls).toEqual(['start']);
  });

  it('다음부터는 저장해 둔 게스트로 들어간다', async () => {
    const calls: string[] = [];
    const { store } = memory();

    await enterAsGuest(server(calls), store, none());

    expect(await enterAsGuest(server(calls), store, none())).toBe('access-guest');
    expect(calls).toEqual(['start', 'guest:g-1:s-1']);
  });

  it('서버에서 사라진 게스트면 새로 시작한다', async () => {
    const calls: string[] = [];
    const { store } = memory({ 'moneyminder.guest.v1': '{"kind":"guest","guestId":"old","secret":"s"}' });
    const gone: GuestServer = {
      ...server(calls),
      loginGuest: async () => {
        throw new ApiError(401, '없음');
      },
    };

    expect(await enterAsGuest(gone, store, none())).toBe('access-new');
    expect(await storedGuest(store, none())).toEqual({ kind: 'guest', guestId: 'g-1', secret: 's-1' });
  });

  it('연결이 끊긴 것은 사라진 것이 아니다. 새 게스트를 만들지 않고 던진다', async () => {
    const calls: string[] = [];
    const { store } = memory({ 'moneyminder.guest.v1': '{"kind":"guest","guestId":"old","secret":"s"}' });
    const offline: GuestServer = {
      ...server(calls),
      loginGuest: async () => {
        throw new Error('Network request failed');
      },
    };

    await expect(enterAsGuest(offline, store, none())).rejects.toThrow('Network request failed');
    expect(calls).toEqual([]);
  });
});
