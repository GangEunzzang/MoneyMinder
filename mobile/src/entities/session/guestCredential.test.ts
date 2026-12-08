import { ApiError } from '@/shared/lib/api';

import {
  type CredentialStore,
  enterAsGuest,
  forgetGuest,
  type GuestServer,
  type LegacyStore,
  newGuest,
  type RandomBytes,
  randomToken,
  storedGuest,
} from './guestCredential';

jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-crypto', () => ({}));
jest.mock('@/shared/lib/storage', () => ({ persistStorage: undefined }));

const KEY = 'moneyminder.guest.v1';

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

const none = () => legacyWith(undefined).legacy;

const counting: RandomBytes = (length) => Uint8Array.from({ length }, (_, i) => i);

function server(calls: string[], accounts = new Set<string>()): GuestServer {
  return {
    signup: async (email, name) => {
      calls.push(`signup:${name}`);
      accounts.add(email);
    },
    login: async (email) => {
      calls.push('login');
      if (!accounts.has(email)) throw new ApiError(401, '없음');

      return { accessToken: 'access' };
    },
  };
}

describe('storedGuest', () => {
  it('아무것도 없으면 null 이다', async () => {
    expect(await storedGuest(memory().store, none())).toBeNull();
  });

  it('일반 저장소에 있던 예전 계정을 보안 저장소로 한 번 옮기고 옛 사본을 지운다', async () => {
    const { store, values } = memory();
    const { legacy, box } = legacyWith({ email: 'device-a@moneyminder.local', name: '내 기기', password: 'p' });

    expect(await storedGuest(store, legacy)).toEqual({ email: 'device-a@moneyminder.local', password: 'p' });
    expect(JSON.parse(values.get(KEY) ?? '{}')).toEqual({ email: 'device-a@moneyminder.local', password: 'p' });
    expect(box.removed).toBe(1);

    await storedGuest(store, legacy);
    expect(box.removed).toBe(1);
  });

  it('보안 저장소에 옮겨 적지 못하면 옛 사본을 남긴다', async () => {
    const broken: CredentialStore = {
      get: async () => null,
      set: async () => {
        throw new Error('keychain');
      },
      remove: async () => undefined,
    };
    const { legacy, box } = legacyWith({ email: 'e', password: 'p' });

    await expect(storedGuest(broken, legacy)).rejects.toThrow('keychain');
    expect(box.removed).toBe(0);
  });

  it('깨진 값은 없는 것으로 본다', async () => {
    expect(await storedGuest(memory({ [KEY]: '{oops' }).store, none())).toBeNull();
  });
});

describe('randomToken · newGuest', () => {
  it('정해진 길이의 소문자 · 숫자만 쓴다', () => {
    const token = randomToken(32, counting);

    expect(token).toHaveLength(32);
    expect(token).toMatch(/^[a-z0-9]+$/);
  });

  it('36의 배수를 넘는 바이트는 버린다', () => {
    const high: RandomBytes = (length) => Uint8Array.from({ length }, (_, i) => (i === 0 ? 255 : 1));

    expect(randomToken(3, high)).toBe('bbb');
  });

  it('기기 계정은 지어낸 이메일과 32자 비밀번호다', () => {
    const guest = newGuest(counting);

    expect(guest.email).toMatch(/^device-[a-z0-9]{20}@moneyminder\.local$/);
    expect(guest.password).toHaveLength(32);
  });
});

describe('forgetGuest', () => {
  it('보안 저장소와 옛 사본을 모두 지운다', async () => {
    const { store, values } = memory({ [KEY]: '{"email":"e","password":"p"}' });
    const { legacy, box } = legacyWith({ email: 'e', password: 'p' });

    await forgetGuest(store, legacy);

    expect(values.has(KEY)).toBe(false);
    expect(box.removed).toBe(1);
  });
});

describe('enterAsGuest', () => {
  it('처음이면 계정을 보안 저장소에 먼저 넣고 가입한 뒤 들어간다', async () => {
    const calls: string[] = [];
    const { store, values } = memory();

    expect(await enterAsGuest(server(calls), store, none(), counting)).toBe('access');
    expect(calls).toEqual(['signup:내 기기', 'login']);
    expect(values.has(KEY)).toBe(true);
  });

  it('보안 저장소에 넣지 못하면 가입하지 않고 던진다', async () => {
    const calls: string[] = [];
    const broken: CredentialStore = {
      get: async () => null,
      set: async () => {
        throw new Error('keychain');
      },
      remove: async () => undefined,
    };

    await expect(enterAsGuest(server(calls), broken, none(), counting)).rejects.toThrow('keychain');
    expect(calls).toEqual([]);
  });

  it('다음부터는 저장해 둔 계정으로 바로 들어간다', async () => {
    const calls: string[] = [];
    const accounts = new Set<string>();
    const { store } = memory();

    await enterAsGuest(server(calls, accounts), store, none(), counting);
    calls.length = 0;

    expect(await enterAsGuest(server(calls, accounts), store, none(), counting)).toBe('access');
    expect(calls).toEqual(['login']);
  });

  it('서버에서 사라진 계정은 같은 값으로 다시 가입한다', async () => {
    const calls: string[] = [];
    const { store, values } = memory({ [KEY]: '{"email":"device-x@moneyminder.local","password":"p"}' });

    expect(await enterAsGuest(server(calls), store, none(), counting)).toBe('access');
    expect(calls).toEqual(['login', 'signup:내 기기', 'login']);
    expect(JSON.parse(values.get(KEY) ?? '{}').email).toBe('device-x@moneyminder.local');
  });

  it('연결이 끊긴 것은 사라진 것이 아니다. 다시 가입하지 않고 던진다', async () => {
    const calls: string[] = [];
    const { store } = memory({ [KEY]: '{"email":"e","password":"p"}' });
    const offline: GuestServer = {
      ...server(calls),
      login: async () => {
        throw new Error('Network request failed');
      },
    };

    await expect(enterAsGuest(offline, store, none(), counting)).rejects.toThrow('Network request failed');
    expect(calls).toEqual([]);
  });
});
