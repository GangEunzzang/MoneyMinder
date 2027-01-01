import { isDefaultCategory } from '@/entities/category/serverCode';
import { useCategoryStore } from '@/entities/category/store';
import { SEED_MISSION_ID, useMissions } from '@/entities/mission/store';
import { isUntouchedSeed, usePaymentMethods } from '@/entities/payment-method/store';
import { useRecurring } from '@/entities/recurring/store';
import { forgetGuest, guestToken, storedGuest } from '@/entities/session/guestCredential';
import { claimRecords } from '@/entities/session/records';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';
import { carryToNext, unsentCount, useUnsent } from '@/entities/unsent/store';
import { ApiError, getAccessToken, setAccessToken, setSessionRefresher, tokenUserId } from '@/shared/lib/api';

import { cryptoNonce } from '../adapter/cryptoNonce';
import { cryptoPkce } from '../adapter/cryptoPkce';
import { nativeApple } from '../adapter/nativeApple';
import { secureVault } from '../adapter/secureVault';
import { serverGateway } from '../adapter/serverGateway';
import { systemBrowser } from '../adapter/systemBrowser';
import type { GuestBook, Provider, RecordBook } from '../port/AuthGateway';
import {
  adoptAccount,
  type AuthDeps,
  connect,
  declineAccount,
  type PendingSession,
  startOverAsGuest,
  type Connection,
  refreshAccess,
  signIn,
  type SignInResult,
  signOut,
  withdrawSocial,
} from './session';

const guestBook: GuestBook = {
  stored: () => storedGuest(),
  forget: () => forgetGuest(),
};

/** 적은 기록이 없어도 직접 정해 둔 것이 있으면 묻는다. */
function setupCount(): number {
  const { budget, categoryBudgets } = useLedger.getState();

  return (
    (budget === useLedger.getInitialState().budget ? 0 : 1) +
    Object.keys(categoryBudgets).length +
    useCategoryStore.getState().categories.filter((c) => !isDefaultCategory(c.id)).length +
    usePaymentMethods.getState().methods.filter((m) => !isUntouchedSeed(m)).length +
    useMissions.getState().active.filter((m) => m.id !== SEED_MISSION_ID).length
  );
}

const records: RecordBook = {
  count: () => useLedger.getState().transactions.length + useRecurring.getState().items.length || setupCount(),
  unsentCount,
  belongsTo: (token) => useUnsent.getState().owner?.carry === true || isOwner(token),
  carry: carryToNext,
  claim: (token) => claimRecords(token, false),
};

/** 이 폰에 받아 둔 기록이나 직접 정한 것이 있다. */
export function accountInUse(): boolean {
  return records.count() > 0;
}

const USER_WITHDRAWN = 2006;

const deps: AuthDeps = {
  gateway: serverGateway,
  browser: systemBrowser,
  vault: secureVault,
  pkce: cryptoPkce,
  apple: nativeApple,
  nonce: cryptoNonce,
  guest: guestBook,
  records,
  getAccessToken,
  setAccessToken,
  isRejected: (error) => error instanceof ApiError && (error.status === 401 || error.status === 404),
  isWithdrawn: (error) => error instanceof ApiError && error.code === USER_WITHDRAWN,
  isOffline: (error) => !(error instanceof ApiError),
};

export function signInWith(provider: Provider): Promise<SignInResult> {
  return signIn(provider, deps);
}

export function appleSignInAvailable(): Promise<boolean> {
  return nativeApple.available().catch(() => false);
}

function isOwner(token: string): boolean {
  const { owner } = useUnsent.getState();

  return owner != null && owner.id === tokenUserId(token);
}

let entering: Promise<string | null> | null = null;

/** 다시 가입하지는 않는다. 계정이 사라졌으면 다음 맞추기가 새로 만든다. */
function refreshGuest(): Promise<string | null> {
  entering ??= (async () => {
    const guest = await storedGuest();
    if (!guest) return null;

    try {
      const { accessToken } = await guestToken(guest);
      if (!isOwner(accessToken)) return null;

      setAccessToken(accessToken);

      return accessToken;
    } catch (error) {
      if (deps.isRejected(error)) return null;

      throw error;
    }
  })().finally(() => {
    entering = null;
  });

  return entering;
}

/** 연결이 끊긴 채 켜 둔 폰은 토큰이 없다. 맞추는 중이면 그쪽이 토큰을 받는다. */
async function refreshSession(why: 'expired' | 'missing'): Promise<string | null> {
  if (why === 'missing' && useSession.getState().status !== 'offline') return null;

  const token = await ((await secureVault.load()) ? refreshAccess(deps) : refreshGuest());
  // 다시 이어졌다. 끊긴 동안 밀린 것을 맞춘다.
  if (token && why === 'missing') useSession.getState().resync();

  return token;
}

setSessionRefresher(refreshSession);

export async function connectAccount(): Promise<Connection> {
  const connection = await connect(deps);

  setSessionRefresher(connection.kind === 'expired' || connection.kind === 'signedOut' ? null : refreshSession);

  return connection;
}

export function adoptAccountRecords(pending: PendingSession): Promise<void> {
  return adoptAccount(pending, deps);
}

export function stayGuest(pending: PendingSession): Promise<void> {
  return declineAccount(pending, deps);
}

export async function continueWithoutLogin(): Promise<void> {
  await startOverAsGuest(deps);
  setSessionRefresher(refreshSession);
}

export async function signOutAccount(): Promise<void> {
  await signOut(deps);
  setSessionRefresher(null);
}

export async function leaveSocialAccount(): Promise<boolean> {
  const left = await withdrawSocial(deps);

  return left;
}
