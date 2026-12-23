import type {
  AppleAuthenticator,
  AuthBrowser,
  AuthGateway,
  BrowserProvider,
  GuestBook,
  LinkOutcome,
  Nonce,
  Pkce,
  Provider,
  RecordBook,
  SessionVault,
  Tokens,
} from '../port/AuthGateway';

export const RETURN_URL = 'moneyminder://oauth';

export type AuthDeps = {
  gateway: AuthGateway;
  browser: AuthBrowser;
  vault: SessionVault;
  pkce: Pkce;
  apple: AppleAuthenticator;
  nonce: Nonce;
  guest: GuestBook;
  records: RecordBook;
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  /** 서버가 토큰을 거절한 것인가. 연결이 끊긴 것과 구별한다. */
  isRejected: (error: unknown) => boolean;
  /** 서버가 벌써 탈퇴한 회원이라고 했다. */
  isWithdrawn: (error: unknown) => boolean;
  /** 서버에 닿지 못한 것인가. 사용자에게 할 말이 다르다. */
  isOffline: (error: unknown) => boolean;
};

/** 아직 받아들이지 않은 로그인. 어느 기록을 쓸지 정해지면 금고에 넣거나 버린다. */
export type PendingSession = Tokens & { provider: Provider };

export type SignInResult =
  | { kind: 'signedIn'; link: LinkOutcome }
  | { kind: 'cancelled' }
  /** 소셜 계정에도 기기에도 기록이 있다. 어느 쪽을 남길지 정해지기 전에는 아무것도 바꾸지 않는다. */
  | { kind: 'conflict'; accountRecords: number; phoneRecords: number; phoneAssets: number; pending: PendingSession }
  | { kind: 'failed'; reason: string; offline: boolean };

export type Connection =
  | { kind: 'guest' }
  | { kind: 'social'; provider: Provider }
  /** 로그인했던 기기인데 세션이 끝났다. 게스트로 내려가면 기록이 둘로 갈린다. */
  | { kind: 'expired'; provider: Provider }
  | { kind: 'signedOut'; provider: Provider };

function paramOf(url: string, name: string): string | null {
  const query = url.split('#')[0].split('?')[1] ?? '';

  for (const pair of query.split('&')) {
    const cut = pair.indexOf('=');

    if (cut > 0 && pair.slice(0, cut) === name) return decodeURIComponent(pair.slice(cut + 1));
  }

  return null;
}

function linkOf(value: string | null): LinkOutcome {
  if (value === 'linked') return 'LINKED';
  if (value === 'existing') return 'ACCOUNT_EXISTS';

  return 'NONE';
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : 'UNKNOWN';
}

type Answer = { kind: 'tokens'; tokens: Tokens; link: LinkOutcome } | Exclude<SignInResult, { kind: 'signedIn' }>;

async function viaBrowser(provider: BrowserProvider, linkTicket: string | null, deps: AuthDeps): Promise<Answer> {
  const { gateway, browser, pkce } = deps;
  const verifier = await pkce.verifier();
  const challenge = await pkce.challenge(verifier);

  const answer = await browser.open(
    gateway.startUrl({ provider, challenge, returnUrl: RETURN_URL, linkTicket: linkTicket ?? undefined }),
    RETURN_URL,
  );
  if (answer.type === 'dismissed') return { kind: 'cancelled' };
  if (!answer.url.startsWith(RETURN_URL)) {
    return { kind: 'failed', reason: 'UNEXPECTED_RETURN', offline: false };
  }

  const code = paramOf(answer.url, 'code');
  if (!code) {
    return { kind: 'failed', reason: paramOf(answer.url, 'error') ?? 'OAUTH2_LOGIN_FAILED', offline: false };
  }

  return { kind: 'tokens', link: linkOf(paramOf(answer.url, 'link')), tokens: await deps.gateway.exchange(code, verifier) };
}

async function viaApple(linkTicket: string | null, deps: AuthDeps): Promise<Answer> {
  const nonce = await deps.nonce.raw();
  const credential = await deps.apple.signIn(await deps.nonce.hash(nonce));
  if (!credential) return { kind: 'cancelled' };

  const answer = await deps.gateway.apple({ ...credential, nonce, linkTicket: linkTicket ?? undefined });
  if (answer.kind === 'refused') return { kind: 'failed', reason: answer.reason, offline: false };

  return { kind: 'tokens', tokens: answer.tokens, link: linkOf(answer.link) };
}

export async function signIn(provider: Provider, deps: AuthDeps): Promise<SignInResult> {
  const { gateway, vault } = deps;

  try {
    const guest = await deps.guest.stored();
    const linkTicket = guest ? await gateway.linkTicket(guest) : null;

    const answer = provider === 'apple' ? await viaApple(linkTicket, deps) : await viaBrowser(provider, linkTicket, deps);
    if (answer.kind !== 'tokens') return answer;

    const { link } = answer;
    const { accessToken, refreshToken } = answer.tokens;
    // 표가 만료돼 붙지 못한 게스트도 기록은 게스트 계정에 있다
    const notCarried = link === 'ACCOUNT_EXISTS' || (link === 'NONE' && guest != null);
    // 응답만 잃은 로그인을 다시 하면 이 계정이 벌써 폰의 주인이다.
    const mine = link === 'LINKED' || deps.records.belongsTo(accessToken);
    const phoneRecords = mine ? 0 : notCarried ? deps.records.count() : deps.records.unsentCount();
    const phoneAssets = !mine && notCarried && guest ? await gateway.guestAssetCount(guest) : 0;

    // 계정이 비어 있어도 묻는다. 이 폰의 기록은 게스트 계정의 것으로 서버에 올라가 있어, 그냥 들어가면 다른 계정의 빈 목록에 덮여 사라진다.
    if (phoneRecords > 0 || phoneAssets > 0) {
      return {
        kind: 'conflict',
        accountRecords: await gateway.recordCount(accessToken),
        phoneRecords,
        phoneAssets,
        pending: { accessToken, refreshToken, provider },
      };
    }

    // 옮기지 못했으면 로그인하지 않는다. 게스트를 잊고 나면 그 그룹에 다시 닿을 길이 없다.
    if (guest && link !== 'LINKED') await gateway.moveGroups(guest, accessToken);
    await vault.save({ refreshToken, provider });
    if (link === 'LINKED') deps.records.carry();
    deps.records.claim(accessToken);
    deps.setAccessToken(accessToken);

    if (guest) {
      // 붙지 않은 게스트 계정은 서버에 빈 채로 남는다. 못 지워도 로그인은 끝난 것이다.
      if (link !== 'LINKED') await gateway.withdrawGuest(guest).catch(() => undefined);
      await deps.guest.forget();
    }

    return { kind: 'signedIn', link };
  } catch (error) {
    return { kind: 'failed', reason: reasonOf(error), offline: deps.isOffline(error) };
  }
}

/**
 * 계정의 기록을 쓰기로 했다. 이 폰의 기록을 비우는 일은 부른 쪽이 한다.
 * 게스트가 들어가 있던 그룹만 계정으로 옮기고, 서버의 게스트 계정은 기기에서만 잊는다. 옮기지 못하면 던지고 아무것도 바꾸지 않는다.
 */
export async function adoptAccount(pending: PendingSession, deps: AuthDeps): Promise<void> {
  const guest = await deps.guest.stored();
  if (guest) await deps.gateway.moveGroups(guest, pending.accessToken);

  await deps.vault.save({ refreshToken: pending.refreshToken, provider: pending.provider });
  deps.records.claim(pending.accessToken);
  deps.setAccessToken(pending.accessToken);
  await deps.guest.forget();
}

/** 게스트로 남기로 했다. 받아 둔 로그인만 버린다. */
export async function declineAccount(pending: PendingSession, deps: AuthDeps): Promise<void> {
  await deps.gateway.logout(pending.accessToken, pending.refreshToken).catch(() => undefined);
}

let refreshing: Promise<string | null> | null = null;

/**
 * 리프레시 토큰은 한 번 쓰면 바뀐다. 두 군데서 동시에 갱신하면 늦은 쪽이 거절당해
 * 멀쩡한 세션이 끝난 것처럼 보이므로 한 번에 하나만 돈다.
 */
export function refreshAccess(deps: AuthDeps): Promise<string | null> {
  refreshing ??= (async () => {
    const stored = await deps.vault.load();
    if (!stored?.refreshToken) return null;

    try {
      const tokens = await deps.gateway.reissue(stored.refreshToken);

      await deps.vault.save({ ...stored, refreshToken: tokens.refreshToken });
      deps.setAccessToken(tokens.accessToken);

      return tokens.accessToken;
    } catch (error) {
      if (deps.isRejected(error)) return null;

      throw error;
    }
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
}

/** 앱을 오래 켜 두면 들고 있던 토큰이 만료돼 있다. 거절당하면 새로 받아 한 번 더 보낸다. */
async function withAccess<T>(deps: AuthDeps, call: (accessToken: string) => Promise<T>): Promise<T> {
  const held = deps.getAccessToken();

  if (held) {
    try {
      return await call(held);
    } catch (error) {
      if (!deps.isRejected(error) || deps.isWithdrawn(error)) throw error;
    }
  }

  const fresh = await refreshAccess(deps);
  if (!fresh) throw new Error('SESSION_EXPIRED');

  return call(fresh);
}

/** 앱을 켤 때 부른다. 연결이 끊겨 있으면 던진다 — 세션이 끝난 것과는 다르다. */
export async function connect(deps: AuthDeps): Promise<Connection> {
  const stored = await deps.vault.load();

  if (!stored) return { kind: 'guest' };
  if (stored.refreshToken == null) return { kind: 'signedOut', provider: stored.provider };
  if (deps.getAccessToken()) return { kind: 'social', provider: stored.provider };

  return (await refreshAccess(deps))
    ? { kind: 'social', provider: stored.provider }
    : { kind: 'expired', provider: stored.provider };
}

/**
 * 서버에 닿지 못해도 기기에서는 로그아웃된다. 남은 리프레시 토큰은 제 수명에 끝난다.
 * 금고를 비우지 않고 제공자만 남긴다 — 비우면 다음 실행에 게스트 계정이 새로 생겨 기록이 갈린다.
 */
export async function signOut(deps: AuthDeps): Promise<void> {
  const stored = await deps.vault.load();
  if (!stored) return;

  try {
    await withAccess(deps, async (accessToken) => {
      const current = await deps.vault.load();

      if (current?.refreshToken) await deps.gateway.logout(accessToken, current.refreshToken);
    });
  } catch {
    // 아래에서 기기 쪽을 비운다
  }

  // 이 뒤에 적는 것은 앞사람 것이 아니다. 다음에 로그인하는 계정으로 간다.
  deps.records.carry();
  await deps.vault.save({ provider: stored.provider, refreshToken: null });
  deps.setAccessToken(null);
}

/** 로그아웃했거나 세션이 끝난 기기에서 로그인 없이 쓰기로 했다. 다음 연결부터 게스트다. */
export async function startOverAsGuest(deps: AuthDeps): Promise<void> {
  deps.records.carry();
  await deps.vault.clear();
  deps.setAccessToken(null);
}

/**
 * 소셜 계정을 서버에서 지운다. 로그인한 적 없으면 false.
 * 지우지 못하면 던진다 — 그때 기기를 비우면 서버에 남은 기록을 다시는 지울 수 없다.
 */
export async function withdrawSocial(deps: AuthDeps): Promise<boolean> {
  if (!(await deps.vault.load())) return false;

  try {
    await withAccess(deps, (accessToken) => deps.gateway.withdraw(accessToken));
  } catch (error) {
    if (!deps.isWithdrawn(error)) throw error;
  }
  await deps.vault.clear();
  deps.setAccessToken(null);

  return true;
}
