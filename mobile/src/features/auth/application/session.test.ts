import type {
  AppleAnswer,
  AppleCredential,
  AuthGateway,
  BrowserResult,
  GuestCredential,
  LinkOutcome,
  StoredSession,
} from '../port/AuthGateway';
import {
  adoptAccount,
  type AuthDeps,
  connect,
  declineAccount,
  refreshAccess,
  RETURN_URL,
  signIn,
  signOut,
  startOverAsGuest,
  withdrawSocial,
} from './session';

class Rejected extends Error {}
class Withdrawn extends Rejected {}

function linkParam(link?: LinkOutcome): string {
  if (link === 'LINKED') return '&link=linked';
  if (link === 'ACCOUNT_EXISTS') return '&link=existing';

  return '';
}

type World = {
  deps: AuthDeps;
  calls: string[];
  vault: { value: StoredSession | null };
  token: { value: string | null };
  device: { value: GuestCredential | null };
  opened: string[];
  records: { carried: boolean; claimed: string[] };
};

function world(options: {
  link?: LinkOutcome;
  browser?: (url: string) => BrowserResult;
  stored?: StoredSession | null;
  device?: GuestCredential | null;
  localRecords?: number;
  guestAssets?: number;
  moveGroups?: AuthGateway['moveGroups'];
  /** 어느 계정에도 못 올린 기록 수. */
  unsent?: number;
  /** 로그인한 계정이 이 폰 기록의 주인이다. */
  mine?: boolean;
  withdraw?: AuthGateway['withdraw'];
  accountRecords?: number;
  offline?: boolean;
  ticket?: string | null;
  reissue?: (refreshToken: string) => Promise<{ accessToken: string; refreshToken: string }>;
  exchange?: AuthGateway['exchange'];
  appleCredential?: AppleCredential | null;
  appleAnswer?: AppleAnswer;
} = {}): World {
  const calls: string[] = [];
  const vault = { value: options.stored ?? null };
  const token = { value: null as string | null };
  const device = { value: options.device ?? null };
  const opened: string[] = [];
  const records = { carried: false, claimed: [] as string[] };
  let reissued = 0;

  const gateway: AuthGateway = {
    startUrl: ({ provider, challenge, linkTicket }) =>
      `https://api.test/start/${provider}?c=${challenge}${linkTicket ? `&t=${linkTicket}` : ''}`,
    exchange:
      options.exchange ??
      (async (code, verifier) => {
        calls.push(`exchange:${code}:${verifier}`);

        return { accessToken: 'access-1', refreshToken: 'refresh-1' };
      }),
    apple: async (request) => {
      calls.push(`apple:${request.identityToken}:${request.nonce}:${request.fullName}:${request.linkTicket ?? '-'}`);

      return (
        options.appleAnswer ?? {
          kind: 'tokens',
          tokens: { accessToken: 'access-a', refreshToken: 'refresh-a' },
          link: options.link === 'LINKED' ? 'linked' : options.link === 'ACCOUNT_EXISTS' ? 'existing' : null,
        }
      );
    },
    reissue:
      options.reissue ??
      (async (refreshToken) => {
        calls.push(`reissue:${refreshToken}`);
        reissued += 1;

        return { accessToken: `access-r${reissued}`, refreshToken: `refresh-r${reissued}` };
      }),
    logout: async (accessToken, refreshToken) => void calls.push(`logout:${accessToken}:${refreshToken}`),
    linkTicket: async (credential) => {
      calls.push(`ticket:${idOf(credential)}`);

      return options.ticket === undefined ? 'ticket-1' : options.ticket;
    },
    withdraw: options.withdraw ?? (async (accessToken) => void calls.push(`withdraw:${accessToken}`)),
    withdrawGuest: async (credential) => void calls.push(`withdrawGuest:${idOf(credential)}`),
    moveGroups: options.moveGroups ?? (async (credential, accessToken) => void calls.push(`move:${idOf(credential)}:${accessToken}`)),
    guestAssetCount: async () => options.guestAssets ?? 0,
    recordCount: async (accessToken) => {
      calls.push(`count:${accessToken}`);

      return options.accountRecords ?? 0;
    },
  };

  const deps: AuthDeps = {
    gateway,
    browser: {
      open: async (url) => {
        opened.push(url);

        return (options.browser ?? (() => ({ type: 'returned', url: `${RETURN_URL}?code=code-1${linkParam(options.link)}` })))(url);
      },
    },
    vault: {
      load: async () => vault.value,
      save: async (session) => void (vault.value = session),
      clear: async () => void (vault.value = null),
    },
    pkce: { verifier: async () => 'verifier-1', challenge: async (v) => `hash(${v})` },
    apple: {
      available: async () => true,
      signIn: async (hashedNonce) => {
        calls.push(`appleSheet:${hashedNonce}`);

        return options.appleCredential === undefined
          ? { identityToken: 'id-token', authorizationCode: 'auth-code', fullName: '홍길동' }
          : options.appleCredential;
      },
    },
    nonce: { raw: async () => 'nonce-1', hash: async (raw) => `sha256(${raw})` },
    guest: {
      stored: async () => device.value,
      forget: async () => {
        calls.push('forgetGuest');
        device.value = null;
      },
    },
    records: {
      count: () => options.localRecords ?? 0,
      unsentCount: () => options.unsent ?? 0,
      belongsTo: () => options.mine ?? false,
      carry: () => void (records.carried = true),
      claim: (accessToken) => void records.claimed.push(accessToken),
    },
    getAccessToken: () => token.value,
    setAccessToken: (next) => void (token.value = next),
    isRejected: (error) => error instanceof Rejected,
    isWithdrawn: (error) => error instanceof Withdrawn,
    isOffline: () => options.offline ?? false,
  };

  return { deps, calls, vault, token, device, opened, records };
}

const DEVICE: GuestCredential = { email: 'g-1', password: 's-1' };
const LEGACY: GuestCredential = { email: 'device-a@moneyminder.local', password: 'pw' };

function idOf(credential: GuestCredential): string {
  return credential.email;
}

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

    expect(await signIn('naver', w.deps)).toEqual({ kind: 'failed', reason: 'OAUTH2_PROFILE_INCOMPLETE', offline: false });
    expect(w.vault.value).toBeNull();
  });

  it('다른 주소로 돌아온 코드는 쓰지 않는다', async () => {
    const w = world({ browser: () => ({ type: 'returned', url: 'evilapp://oauth?code=stolen' }) });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'failed', reason: 'UNEXPECTED_RETURN', offline: false });
    expect(w.calls).toEqual([]);
  });

  it('교환이 실패하면 로그인되지 않는다', async () => {
    const w = world({
      exchange: async () => {
        throw new Error('401 로그인 코드가 틀렸어요');
      },
    });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'failed', reason: '401 로그인 코드가 틀렸어요', offline: false });
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });

  it('로그인 없이 쓰던 기기는 연결 티켓을 실어 보내고, 붙으면 기기 계정을 잊는다', async () => {
    const w = world({ device: DEVICE, link: 'LINKED', localRecords: 3 });

    const result = await signIn('kakao', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'LINKED' });
    expect(w.opened[0]).toContain('&t=ticket-1');
    expect(w.calls).toEqual([
      'ticket:g-1',
      'exchange:code-1:verifier-1',
      'forgetGuest',
    ]);
    expect(w.device.value).toBeNull();
  });

  it('소셜 계정에도 이 기기에도 기록이 있으면 아무것도 바꾸지 않고 양쪽 건수와 함께 묻는다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: 48, accountRecords: 215 });

    const result = await signIn('kakao', w.deps);

    expect(result).toEqual({
      kind: 'conflict',
      accountRecords: 215,
      phoneRecords: 48,
      phoneAssets: 0,
      pending: { accessToken: 'access-1', refreshToken: 'refresh-1', provider: 'kakao' },
    });
    expect(w.calls).toEqual(['ticket:g-1', 'exchange:code-1:verifier-1', 'count:access-1']);
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
    expect(w.device.value).toEqual(DEVICE);
  });

  it('계정의 기록을 쓰기로 하면 그 계정으로 들어가고 게스트는 기기에서만 잊는다', async () => {
    const w = world({ device: DEVICE });

    await adoptAccount({ accessToken: 'access-1', refreshToken: 'refresh-1', provider: 'kakao' }, w.deps);

    expect(w.vault.value).toEqual({ refreshToken: 'refresh-1', provider: 'kakao' });
    expect(w.token.value).toBe('access-1');
    expect(w.calls).toEqual(['move:g-1:access-1', 'forgetGuest']);
  });

  it('게스트의 공유 그룹을 옮기지 못하면 로그인하지 않고 아무것도 바꾸지 않는다', async () => {
    const moveGroups = async () => {
      throw new Error('Network request failed');
    };
    const asked = world({ device: DEVICE, moveGroups });
    const empty = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', offline: true, moveGroups });

    await expect(
      adoptAccount({ accessToken: 'access-1', refreshToken: 'refresh-1', provider: 'kakao' }, asked.deps),
    ).rejects.toThrow('Network request failed');
    expect(await signIn('kakao', empty.deps)).toMatchObject({ kind: 'failed', offline: true });

    for (const w of [asked, empty]) {
      expect(w.vault.value).toBeNull();
      expect(w.token.value).toBeNull();
      expect(w.device.value).toEqual(DEVICE);
    }
  });

  it('기록 없이 자산만 적은 게스트도 이미 있는 계정으로 들어가기 전에 묻는다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', guestAssets: 2 });

    expect(await signIn('kakao', w.deps)).toMatchObject({ kind: 'conflict', phoneRecords: 0, phoneAssets: 2 });
    expect(w.device.value).toEqual(DEVICE);
  });

  it('취소하면 받아 둔 로그인만 버리고 게스트로 남는다', async () => {
    const w = world({ device: DEVICE });

    await declineAccount({ accessToken: 'access-1', refreshToken: 'refresh-1', provider: 'kakao' }, w.deps);

    expect(w.calls).toEqual(['logout:access-1:refresh-1']);
    expect(w.vault.value).toBeNull();
    expect(w.device.value).toEqual(DEVICE);
  });

  it('소셜 계정에 회원은 있지만 기록이 없어도 묻는다. 그냥 들어가면 이 폰의 기록이 빈 목록에 덮인다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: 48, accountRecords: 0 });

    const result = await signIn('kakao', w.deps);

    expect(result).toMatchObject({ kind: 'conflict', accountRecords: 0, phoneRecords: 48 });
    expect(w.vault.value).toBeNull();
    expect(w.device.value).toEqual(DEVICE);
  });

  it('연결 결과는 서버가 돌려보낸 주소의 link 값에서 읽는다', async () => {
    const w = world({
      device: DEVICE,
      browser: () => ({ type: 'returned', url: `${RETURN_URL}?code=code-1&link=linked` }),
    });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'signedIn', link: 'LINKED' });
  });

  it('게스트였는데 붙지 못하고 새 계정으로 들어왔으면(표 만료 등) 이 폰에 기록이 있을 때 묻는다', async () => {
    const w = world({ device: DEVICE, localRecords: 12, accountRecords: 0 });

    const result = await signIn('google', w.deps);

    expect(result).toMatchObject({ kind: 'conflict', accountRecords: 0, phoneRecords: 12 });
    expect(w.calls).not.toContain('withdrawGuest:g-1');
    expect(w.device.value).toEqual(DEVICE);
  });

  it('예전 방식의 기기 계정도 같은 길로 붙는다', async () => {
    const w = world({ device: LEGACY, link: 'LINKED' });

    await signIn('naver', w.deps);

    expect(w.calls).toEqual(['ticket:device-a@moneyminder.local', 'exchange:code-1:verifier-1', 'forgetGuest']);
  });

  it('서버에 닿지 못해 실패한 것은 따로 알린다', async () => {
    const w = world({
      offline: true,
      exchange: async () => {
        throw new Error('Network request failed');
      },
    });

    expect(await signIn('kakao', w.deps)).toEqual({
      kind: 'failed',
      reason: 'Network request failed',
      offline: true,
    });
  });

  it('소셜 계정에 이미 회원이 있어도 이 기기가 비어 있으면 그 계정으로 들어가고 빈 기기 계정을 지운다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: 0 });

    const result = await signIn('google', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'ACCOUNT_EXISTS' });
    expect(w.calls).toEqual([
      'ticket:g-1',
      'exchange:code-1:verifier-1',
      'move:g-1:access-1',
      'withdrawGuest:g-1',
      'forgetGuest',
    ]);
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-1', provider: 'google' });
  });

  it('응답만 잃은 로그인을 다시 하면 이미 이 폰의 주인이라 묻지 않는다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: 48, accountRecords: 48, mine: true });

    expect(await signIn('kakao', w.deps)).toEqual({ kind: 'signedIn', link: 'ACCOUNT_EXISTS' });
    expect(w.records.claimed).toEqual(['access-1']);
  });

  it('로그인이 풀린 폰에 다른 사람이 들어오면, 못 올린 앞사람 기록이 있을 때만 묻는다', async () => {
    const waiting = world({ localRecords: 30, unsent: 2, accountRecords: 7 });
    const sent = world({ localRecords: 30, unsent: 0 });

    expect(await signIn('kakao', waiting.deps)).toMatchObject({ kind: 'conflict', accountRecords: 7, phoneRecords: 2 });
    expect(waiting.records.claimed).toEqual([]);
    expect(await signIn('kakao', sent.deps)).toMatchObject({ kind: 'signedIn' });
    expect(sent.records.claimed).toEqual(['access-1']);
  });

  it('붙은 계정으로는 폰의 기록을 가져간다', async () => {
    const w = world({ device: DEVICE, link: 'LINKED', localRecords: 3 });

    await signIn('kakao', w.deps);

    expect(w.records.carried).toBe(true);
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
  it('서버의 리프레시 토큰을 버리고 토큰을 비운다. 금고에는 로그아웃했다는 표시만 남는다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });
    w.token.value = 'access-live';

    await signOut(w.deps);

    expect(w.calls).toEqual(['logout:access-live:refresh-0']);
    expect(w.vault.value).toEqual({ refreshToken: null, provider: 'kakao' });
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

    expect(w.vault.value).toEqual({ refreshToken: null, provider: 'kakao' });
    expect(w.token.value).toBeNull();
  });

  it('들고 있던 토큰이 만료됐으면 새로 받아 서버의 로그인까지 끝낸다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'kakao' } });
    w.token.value = 'access-old';
    const logout = w.deps.gateway.logout;
    w.deps.gateway.logout = async (access, refresh) => {
      if (access === 'access-old') throw new Rejected();

      return logout(access, refresh);
    };

    await signOut(w.deps);

    expect(w.calls).toEqual(['reissue:refresh-0', 'logout:access-r1:refresh-r1']);
    expect(w.vault.value).toEqual({ refreshToken: null, provider: 'kakao' });
  });

  it('로그아웃한 기기는 다시 켜도 게스트로 내려가지 않는다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'naver' } });
    w.token.value = 'access-live';

    await signOut(w.deps);

    expect(await connect(w.deps)).toEqual({ kind: 'signedOut', provider: 'naver' });
    expect(w.calls).toEqual(['logout:access-live:refresh-0']);
  });

  it('로그인 없이 쓰기를 직접 고르면 그때부터 게스트다', async () => {
    const w = world({ stored: { refreshToken: null, provider: 'naver' } });

    await startOverAsGuest(w.deps);

    expect(await connect(w.deps)).toEqual({ kind: 'guest' });
  });

  it('게스트는 로그아웃할 것이 없다', async () => {
    const w = world();

    await signOut(w.deps);

    expect(w.vault.value).toBeNull();
    expect(w.calls).toEqual([]);
  });
});

describe('withdrawSocial', () => {
  it('다른 폰에서 벌써 탈퇴한 계정이면 탈퇴가 끝난 것이다', async () => {
    const w = world({
      stored: { refreshToken: 'refresh-0', provider: 'kakao' },
      withdraw: async () => {
        throw new Withdrawn();
      },
    });
    w.token.value = 'access-0';

    expect(await withdrawSocial(w.deps)).toBe(true);
    expect(w.vault.value).toBeNull();
  });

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

  it('들고 있던 토큰이 만료됐으면 새로 받아 계정을 지운다', async () => {
    const w = world({ stored: { refreshToken: 'refresh-0', provider: 'google' } });
    w.token.value = 'access-old';
    const withdraw = w.deps.gateway.withdraw;
    w.deps.gateway.withdraw = async (access) => {
      if (access === 'access-old') throw new Rejected();

      return withdraw(access);
    };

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

describe('signIn with apple', () => {
  it('Apple 에는 nonce 의 해시를, 서버에는 원래 nonce 와 신원 토큰을 보내고 리프레시 토큰을 금고에 넣는다', async () => {
    const w = world();

    const result = await signIn('apple', w.deps);

    expect(result).toEqual({ kind: 'signedIn', link: 'NONE' });
    expect(w.opened).toEqual([]);
    expect(w.calls).toEqual(['appleSheet:sha256(nonce-1)', 'apple:id-token:nonce-1:홍길동:-']);
    expect(w.vault.value).toEqual({ refreshToken: 'refresh-a', provider: 'apple' });
    expect(w.token.value).toBe('access-a');
  });

  it('Apple 창을 닫으면 서버를 부르지 않고 아무것도 바뀌지 않는다', async () => {
    const w = world({ appleCredential: null });

    expect(await signIn('apple', w.deps)).toEqual({ kind: 'cancelled' });
    expect(w.calls).toEqual(['appleSheet:sha256(nonce-1)']);
    expect(w.vault.value).toBeNull();
  });

  it('서버가 거절하면 그 이유로 실패하고 로그인되지 않는다', async () => {
    const w = world({ appleAnswer: { kind: 'refused', reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN' } });

    expect(await signIn('apple', w.deps)).toEqual({
      kind: 'failed',
      reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN',
      offline: false,
    });
    expect(w.vault.value).toBeNull();
    expect(w.token.value).toBeNull();
  });

  it('로그인 없이 쓰던 기기는 연결 티켓을 본문에 실어 보내고, 붙으면 기기 계정을 잊는다', async () => {
    const w = world({ device: DEVICE, link: 'LINKED', localRecords: 3 });

    expect(await signIn('apple', w.deps)).toEqual({ kind: 'signedIn', link: 'LINKED' });
    expect(w.calls).toEqual([
      'ticket:g-1',
      'appleSheet:sha256(nonce-1)',
      'apple:id-token:nonce-1:홍길동:ticket-1',
      'forgetGuest',
    ]);
  });

  it('이미 있는 Apple 계정이고 이 기기에 기록이 있으면 묻는다', async () => {
    const w = world({ device: DEVICE, link: 'ACCOUNT_EXISTS', localRecords: 5, accountRecords: 9 });

    expect(await signIn('apple', w.deps)).toEqual({
      kind: 'conflict',
      accountRecords: 9,
      phoneRecords: 5,
      phoneAssets: 0,
      pending: { accessToken: 'access-a', refreshToken: 'refresh-a', provider: 'apple' },
    });
    expect(w.vault.value).toBeNull();
  });
});
