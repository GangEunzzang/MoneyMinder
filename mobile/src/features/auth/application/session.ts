import type {
  AuthBrowser,
  AuthGateway,
  DeviceAccountBook,
  LinkOutcome,
  Pkce,
  Provider,
  SessionVault,
} from '../port/AuthGateway';

export const RETURN_URL = 'moneyminder://oauth';

export type AuthDeps = {
  gateway: AuthGateway;
  browser: AuthBrowser;
  vault: SessionVault;
  pkce: Pkce;
  device: DeviceAccountBook;
  /** 이 기기에만 있을 수 있는 기록이 있는가. 있으면 다른 계정의 기록과 섞지 않는다. */
  hasLocalRecords: () => boolean;
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  /** 서버가 토큰을 거절한 것인가. 연결이 끊긴 것과 구별한다. */
  isRejected: (error: unknown) => boolean;
};

export type SignInResult =
  | { kind: 'signedIn'; link: LinkOutcome }
  | { kind: 'cancelled' }
  /** 소셜 계정에도 기기에도 기록이 있다. 어느 쪽을 남길지 정해지기 전에는 아무것도 바꾸지 않는다. */
  | { kind: 'conflict' }
  | { kind: 'failed'; reason: string };

export type Connection =
  | { kind: 'guest' }
  | { kind: 'social'; provider: Provider }
  /** 로그인했던 기기인데 세션이 끝났다. 기기 계정으로 내려가면 기록이 둘로 갈린다. */
  | { kind: 'expired'; provider: Provider };

function paramOf(url: string, name: string): string | null {
  const query = url.split('#')[0].split('?')[1] ?? '';

  for (const pair of query.split('&')) {
    const cut = pair.indexOf('=');

    if (cut > 0 && pair.slice(0, cut) === name) return decodeURIComponent(pair.slice(cut + 1));
  }

  return null;
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : 'UNKNOWN';
}

export async function signIn(provider: Provider, deps: AuthDeps): Promise<SignInResult> {
  const { gateway, browser, vault, pkce } = deps;

  try {
    const verifier = await pkce.verifier();
    const challenge = await pkce.challenge(verifier);
    const device = await deps.device.stored();
    const linkTicket = device ? await gateway.linkTicket(device) : null;

    const answer = await browser.open(
      gateway.startUrl({ provider, challenge, returnUrl: RETURN_URL, linkTicket: linkTicket ?? undefined }),
      RETURN_URL,
    );
    if (answer.type === 'dismissed') return { kind: 'cancelled' };
    if (!answer.url.startsWith(RETURN_URL)) return { kind: 'failed', reason: 'UNEXPECTED_RETURN' };

    const code = paramOf(answer.url, 'code');
    if (!code) return { kind: 'failed', reason: paramOf(answer.url, 'error') ?? 'OAUTH2_LOGIN_FAILED' };

    const { accessToken, refreshToken, link } = await gateway.exchange(code, verifier);

    if (link === 'ACCOUNT_EXISTS' && deps.hasLocalRecords()) {
      await gateway.logout(accessToken, refreshToken).catch(() => undefined);

      return { kind: 'conflict' };
    }

    await vault.save({ refreshToken, provider });
    deps.setAccessToken(accessToken);

    if (device) {
      // 붙지 않은 기기 계정은 서버에 빈 채로 남는다. 못 지워도 로그인은 끝난 것이다.
      if (link !== 'LINKED') await gateway.withdrawDevice(device).catch(() => undefined);
      await deps.device.forget();
    }

    return { kind: 'signedIn', link };
  } catch (error) {
    return { kind: 'failed', reason: reasonOf(error) };
  }
}

let refreshing: Promise<string | null> | null = null;

/**
 * 리프레시 토큰은 한 번 쓰면 바뀐다. 두 군데서 동시에 갱신하면 늦은 쪽이 거절당해
 * 멀쩡한 세션이 끝난 것처럼 보이므로 한 번에 하나만 돈다.
 */
export function refreshAccess(deps: AuthDeps): Promise<string | null> {
  refreshing ??= (async () => {
    const stored = await deps.vault.load();
    if (!stored) return null;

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

/** 앱을 켤 때 부른다. 연결이 끊겨 있으면 던진다 — 세션이 끝난 것과는 다르다. */
export async function connect(deps: AuthDeps): Promise<Connection> {
  const stored = await deps.vault.load();

  if (!stored) return { kind: 'guest' };
  if (deps.getAccessToken()) return { kind: 'social', provider: stored.provider };

  return (await refreshAccess(deps))
    ? { kind: 'social', provider: stored.provider }
    : { kind: 'expired', provider: stored.provider };
}

/** 서버에 닿지 못해도 기기에서는 로그아웃된다. 남은 리프레시 토큰은 제 수명에 끝난다. */
export async function signOut(deps: AuthDeps): Promise<void> {
  const stored = await deps.vault.load();

  if (stored) {
    try {
      const accessToken = deps.getAccessToken() ?? (await refreshAccess(deps));
      const current = await deps.vault.load();

      if (accessToken && current) await deps.gateway.logout(accessToken, current.refreshToken);
    } catch {
      // 아래에서 기기 쪽을 비운다
    }
  }

  await deps.vault.clear();
  deps.setAccessToken(null);
}

/**
 * 소셜 계정을 서버에서 지운다. 로그인한 적 없으면 false.
 * 지우지 못하면 던진다 — 그때 기기를 비우면 서버에 남은 기록을 다시는 지울 수 없다.
 */
export async function withdrawSocial(deps: AuthDeps): Promise<boolean> {
  if (!(await deps.vault.load())) return false;

  const accessToken = deps.getAccessToken() ?? (await refreshAccess(deps));
  if (!accessToken) throw new Error('SESSION_EXPIRED');

  await deps.gateway.withdraw(accessToken);
  await deps.vault.clear();
  deps.setAccessToken(null);

  return true;
}
