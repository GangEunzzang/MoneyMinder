import { useAppState } from '@/entities/app/store';
import { useCapture } from '@/entities/capture/store';
import { useSession } from '@/entities/session/store';
import { clearLocalRecords } from '@/entities/session/records';
import { setOwner } from '@/entities/unsent/store';
import {
  forgetGuest,
  type GuestCredential,
  guestToken,
  storedGuest,
} from '@/entities/session/guestCredential';
import { api, ApiError, setAccessToken } from '@/shared/lib/api';

export { clearLocalRecords };

export type LeaveServer = {
  login: (guest: GuestCredential) => Promise<{ accessToken: string }>;
  withdraw: () => Promise<void>;
  setToken: (token: string | null) => void;
};

const server: LeaveServer = {
  login: (guest) => guestToken(guest),
  withdraw: api.withdraw,
  setToken: setAccessToken,
};

function hasNoServerAccount(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

/**
 * 서버 계정을 지운다. 서버에 닿지 못하면 던진다 — 그때 기기를 비우면 계정 정보가 사라져
 * 서버에 남은 기록을 다시는 지울 수 없다.
 */
export async function deleteServerAccount(
  account: GuestCredential | null,
  { login, withdraw, setToken }: LeaveServer = server,
): Promise<void> {
  if (!account) return;

  let accessToken: string;

  try {
    ({ accessToken } = await login(account));
  } catch (error) {
    if (hasNoServerAccount(error)) return;

    throw error;
  }

  setToken(accessToken);
  await withdraw();
}

function wipeLocal(): void {
  clearLocalRecords();
  useCapture.getState().wipe();
  setOwner(null);
  useAppState.setState({ ...useAppState.getInitialState(), hydrated: true }, true);
  useSession.setState((s) => ({ ...useSession.getInitialState(), epoch: s.epoch + 1 }), true);
}

export async function leaveAccount(): Promise<void> {
  await deleteServerAccount(await storedGuest());

  await forgetGuest();
  setAccessToken(null);
  // epoch 이 바뀌면 바로 새 게스트로 이어진다. 앞사람 계정 정보를 먼저 지운다.
  wipeLocal();
}
