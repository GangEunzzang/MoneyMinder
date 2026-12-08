import { useRecurring } from '@/entities/recurring/store';
import { forgetGuest, storedGuest } from '@/entities/session/guestCredential';
import { useLedger } from '@/entities/transaction/store';
import { ApiError, getAccessToken, setAccessToken, setSessionRefresher } from '@/shared/lib/api';

import { cryptoPkce } from '../adapter/cryptoPkce';
import { secureVault } from '../adapter/secureVault';
import { serverGateway } from '../adapter/serverGateway';
import { systemBrowser } from '../adapter/systemBrowser';
import type { GuestBook, Provider } from '../port/AuthGateway';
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

const deps: AuthDeps = {
  gateway: serverGateway,
  browser: systemBrowser,
  vault: secureVault,
  pkce: cryptoPkce,
  guest: guestBook,
  localRecordCount: () => useLedger.getState().transactions.length + useRecurring.getState().items.length,
  getAccessToken,
  setAccessToken,
  isRejected: (error) => error instanceof ApiError && (error.status === 401 || error.status === 404),
  isOffline: (error) => !(error instanceof ApiError),
};

export function signInWith(provider: Provider): Promise<SignInResult> {
  return signIn(provider, deps);
}

export async function connectAccount(): Promise<Connection> {
  const connection = await connect(deps);

  setSessionRefresher(connection.kind === 'social' ? () => refreshAccess(deps) : null);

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
  setSessionRefresher(null);
}

export async function signOutAccount(): Promise<void> {
  await signOut(deps);
  setSessionRefresher(null);
}

export async function leaveSocialAccount(): Promise<boolean> {
  const left = await withdrawSocial(deps);

  setSessionRefresher(null);

  return left;
}
