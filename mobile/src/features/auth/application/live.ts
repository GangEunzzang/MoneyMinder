import { useRecurring } from '@/entities/recurring/store';
import { forgetDeviceAccount, storedDeviceAccount } from '@/entities/session/deviceAccount';
import { useLedger } from '@/entities/transaction/store';
import { ApiError, getAccessToken, setAccessToken, setSessionRefresher } from '@/shared/lib/api';

import { cryptoPkce } from '../adapter/cryptoPkce';
import { secureVault } from '../adapter/secureVault';
import { serverGateway } from '../adapter/serverGateway';
import { systemBrowser } from '../adapter/systemBrowser';
import type { DeviceAccountBook, Provider } from '../port/AuthGateway';
import {
  type AuthDeps,
  connect,
  type Connection,
  refreshAccess,
  signIn,
  type SignInResult,
  signOut,
  withdrawSocial,
} from './session';

const deviceBook: DeviceAccountBook = {
  stored: storedDeviceAccount,
  forget: forgetDeviceAccount,
};

const deps: AuthDeps = {
  gateway: serverGateway,
  browser: systemBrowser,
  vault: secureVault,
  pkce: cryptoPkce,
  device: deviceBook,
  hasLocalRecords: () =>
    useLedger.getState().transactions.length > 0 || useRecurring.getState().items.length > 0,
  getAccessToken,
  setAccessToken,
  isRejected: (error) => error instanceof ApiError && (error.status === 401 || error.status === 404),
};

export function signInWith(provider: Provider): Promise<SignInResult> {
  return signIn(provider, deps);
}

export async function connectAccount(): Promise<Connection> {
  const connection = await connect(deps);

  setSessionRefresher(connection.kind === 'social' ? () => refreshAccess(deps) : null);

  return connection;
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
