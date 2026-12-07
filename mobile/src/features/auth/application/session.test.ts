import type {
  AuthGateway,
  BrowserResult,
  DeviceCredential,
  LinkOutcome,
  StoredSession,
} from '../port/AuthGateway';
import { type AuthDeps, connect, refreshAccess, RETURN_URL, signIn, signOut, withdrawSocial } from './session';

class Rejected extends Error {}

type World = {
  deps: AuthDeps;
  calls: string[];
  vault: { value: StoredSession | null };
  token: { value: string | null };
  device: { value: DeviceCredential | null };
  opened: string[];
};

function world(options: {
  link?: LinkOutcome;
  browser?: (url: string) => BrowserResult;
  stored?: StoredSession | null;
  device?: DeviceCredential | null;
  localRecords?: boolean;
  ticket?: string | null;
  reissue?: (refreshToken: string) => Promise<{ accessToken: string; refreshToken: string }>;
  exchange?: AuthGateway['exchange'];
} = {}): World {
  const calls: string[] = [];
  const vault = { value: options.stored ?? null };
  const token = { value: null as string | null };
  const device = { value: options.device ?? null };
  const opened: string[] = [];
  let reissued = 0;

  const gateway: AuthGateway = {
    startUrl: ({ provider, challenge, linkTicket }) =>
      `https://api.test/start/${provider}?c=${challenge}${linkTicket ? `&t=${linkTicket}` : ''}`,
    exchange:
      options.exchange ??
      (async (code, verifier) => {
        calls.push(`exchange:${code}:${verifier}`);

        return { accessToken: 'access-1', refreshToken: 'refresh-1', link: options.link ?? 'NONE' };
      }),
    reissue:
      options.reissue ??
      (async (refreshToken) => {
        calls.push(`reissue:${refreshToken}`);
        reissued += 1;

        return { accessToken: `access-r${reissued}`, refreshToken: `refresh-r${reissued}` };
      }),
    logout: async (accessToken, refreshToken) => void calls.push(`logout:${accessToken}:${refreshToken}`),
    linkTicket: async (credential) => {
      calls.push(`ticket:${credential.email}`);

      return options.ticket === undefined ? 'ticket-1' : options.ticket;
    },
    withdraw: async (accessToken) => void calls.push(`withdraw:${accessToken}`),
    withdrawDevice: async (credential) => void calls.push(`withdrawDevice:${credential.email}`),
  };

  const deps: AuthDeps = {
    gateway,
    browser: {
      open: async (url) => {
        opened.push(url);

        return (options.browser ?? (() => ({ type: 'returned', url: `${RETURN_URL}?code=code-1` })))(url);
      },
    },
    vault: {
      load: async () => vault.value,
      save: async (session) => void (vault.value = session),
      clear: async () => void (vault.value = null),
    },
    pkce: { verifier: async () => 'verifier-1', challenge: async (v) => `hash(${v})` },
    device: {
      stored: async () => device.value,
      forget: async () => {
        calls.push('forgetDevice');
        device.value = null;
      },
    },
    hasLocalRecords: () => options.localRecords ?? false,
    getAccessToken: () => token.value,
    setAccessToken: (next) => void (token.value = next),
    isRejected: (error) => error instanceof Rejected,
  };

  return { deps, calls, vault, token, device, opened };
}

const DEVICE = { email: 'device-a@moneyminder.local', password: 'pw' };

describe('signIn', () => {
  it('브라우저에서 돌아온 코드를 처음 만든 난수와 함께 바꾸고, 리프레시 토큰을 금고에 넣는다', async () => {
    const w = world();

    const result = await signIn('kakao', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'NONE' });
    expect(w.opened).toEqual(['https://api.test/start/kakao?c=hash(verifier-1)']);
    expect(w.calls).toEqual(['exchange:code-1:verifier-1']);
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-1', provider: 'kakao' });
    expect(w.token.value).toBe('access-1');
  });

  it('브라우저를 닫으면 아무것도 바뀌지 않는다', async () => {
    const w = world({ browser: () => ({ type: 'dismissed' }) });

    expect(await signIn('google', w.deps)).toEqual({ kind: 'cancelled' });
    expect(w.calls).toEqual([]);
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });

  it('서버가 오류를 실어 돌려보내면 그 코드를 이유로 실패한다', async () => {
    const w = world({
      browser: () => ({ type: 'returned', url: `${RETURN_URL}?error=OAUTH2_PROFILE_INCOMPLETE` }),
    });

    expect(await signIn('naver', w.deps)).toEqual({ kind: 'failed', reason: 'OAUTH2_PROFILE_INCOMPLETE' });
    expect(w.vault.value).toBeNull();
  });

  it('다른 주소로 돌아온 코드는 쓰지 않는다', async () => {
    const w = world({ browser: () => ({ type: 'returned', url: 'evilapp://oauth?code=stolen' }) });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'failed', reason: 'UNEXPECTED_RETURN' });
    expect(w.calls).toEqual([]);
  });

  it('교환이 실패하면 로그인되지 않는다', async () => {
    const w = world({
      exchange: async () => {
        throw new Error('401 로그인 코드가 틀렸어요');
      },
    });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'failed', reason: '401 로그인 코드가 틀렸어요' });
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });

  it('로그인 없이 쓰던 기기는 연결 티켓을 실어 보내고, 붙으면 기기 계정을 잊는다', async () => {
    const w = world({ device: DEVICE, link: 'LINKED', localRecords: true });

    const result = await signIn('kakao', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'LINKED' });
    expect(w.opened[0]).toContain('&t=ticket-1');
    expect(w.calls).toEqual([
      'ticket:device-a@moneyminder.local',
      'exchange:code-1:verifier-1',
      'forgetDevice',
    ]);
    expect(w.device.value).toBeNull();
  });

  it('소셜 계정에 이미 회원이 있고 이 기기에도 기록이 있으면 아무것도 바꾸지 않는다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: true });

    const result = await signIn('kakao', w.deps);

    expect(result).toEqual({ kind: 'conflict' });
    expect(w.calls).toEqual([
      'ticket:device-a@moneyminder.local',
      'exchange:code-1:verifier-1',
      'logout:access-1:refresh-1',
    ]);
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
    expect(w.device.value).toEqual(DEVICE);
  });

  it('소셜 계정에 이미 회원이 있어도 이 기기가 비어 있으면 그 계정으로 들어가고 빈 기기 계정을 지운다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: false });

    const result = await signIn('google', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'ACCOUNT_EXISTS' });
    expect(w.calls).toEqual([
      'ticket:device-a@moneyminder.local',
      'exchange:code-1:verifier-1',
      'withdrawDevice:device-a@moneyminder.local',
      'forgetDevice',
    ]);
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-1', provider: 'google' });
  });

  it('기기 계정이 서버에 없으면 티켓 없이 로그인한다', async () => {
    const w = world({ device: DEVICE, ticket: null });

    await signIn('kakao', w.deps);

    expect(w.opened).toEqual(['https://api.test/start/kakao?c=hash(verifier-1)']);
  });
});

describe('connect', () => {
  it('로그인한 적 없으면 손님이다', async () => {
    const w = world();

    expect(await connect(w.deps)).toEqual({ kind: 'guest' });
    expect(w.calls).toEqual([]);
  });

  it('앱을 다시 켜면 금고의 리프레시 토큰으로 세션을 되살리고 바뀐 토큰을 다시 넣는다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'naver' } });

    expect(await connect(w.deps)).toEqual({ kind: 'social', provider: 'naver' });
    expect(w.calls).toEqual(['reissue:refresh-0']);
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-r1', provider: 'naver' });
    expect(w.token.value).toBe('access-r1');
  });

  it('방금 로그인해 토큰이 있으면 다시 받지 않는다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });
    w.token.value = 'access-live';

    expect(await connect(w.deps)).toEqual({ kind: 'social', provider: 'kakao' });
    expect(w.calls).toEqual([]);
  });

  it('서버가 리프레시 토큰을 거절하면 손님으로 내려가지 않고 끝난 세션이라고 알린다', async () => {
    const w = world({
      stored: { refreshToken: 'refresh-old', provider: 'kakao' },
      reissue: async () => {
        throw new Rejected();
      },
    });

    expect(await connect(w.deps)).toEqual({ kind: 'expired', provider: 'kakao' });
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-old', provider: 'kakao' });
  });

  it('연결이 끊긴 것은 세션이 끝난 것이 아니다', async () => {
    const w = world({
      stored: { refreshToken: 'refresh-0', provider: 'kakao' },
      reissue: async () => {
        throw new Error('서버 응답이 늦어요');
      },
    });

    await expect(connect(w.deps)).rejects.toThrow('서버 응답이 늦어요');
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-0', provider: 'kakao' });
  });
});

describe('refreshAccess', () => {
  it('동시에 여러 번 불러도 리프레시 토큰은 한 번만 쓴다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });

    const tokens = await Promise.all([refreshAccess(w.deps), refreshAccess(w.deps), refreshAccess(w.deps)]);

    expect(tokens).toEqual(['access-r1', 'access-r1', 'access-r1']);
    expect(w.calls).toEqual(['reissue:refresh-0']);
  });

  it('끝난 뒤에 다시 부르면 바뀐 토큰으로 간다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });

    await refreshAccess(w.deps);
    await refreshAccess(w.deps);

    expect(w.calls).toEqual(['reissue:refresh-0', 'reissue:refresh-r1']);
  });
});

describe('signOut', () => {
  it('서버의 리프레시 토큰을 버리고 금고와 토큰을 비운다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });
    w.token.value = 'access-live';

    await signOut(w.deps);

    expect(w.calls).toEqual(['logout:access-live:refresh-0']);
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });

  it('서버에 닿지 못해도 기기에서는 로그아웃된다', async () => {
    const w = world({
      stored: { refreshToken: 'refresh-0', provider: 'kakao' },
      reissue: async () => {
        throw new Error('offline');
      },
    });

    await signOut(w.deps);

    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });
});

describe('withdrawSocial', () => {
  it('로그인한 적 없으면 서버를 부르지 않는다', async () => {
    const w = world();

    expect(await withdrawSocial(w.deps)).toBe(false);
    expect(w.calls).toEqual([]);
  });

  it('세션을 되살려 계정을 지우고 금고를 비운다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'google' } });

    expect(await withdrawSocial(w.deps)).toBe(true);
    expect(w.calls).toEqual(['reissue:refresh-0', 'withdraw:access-r1']);
    expect(w.vault.value).toBeNull();
  });

  it('세션이 끝나 지우지 못하면 던지고 금고를 남긴다', async () => {
    const w = world({
      stored: { refreshToken: 'refresh-old', provider: 'google' },
      reissue: async () => {
        throw new Rejected();
      },
    });

    await expect(withdrawSocial(w.deps)).rejects.toThrow('SESSION_EXPIRED');
    expect(w.vault.value).not.toBeNull();
  });
});
