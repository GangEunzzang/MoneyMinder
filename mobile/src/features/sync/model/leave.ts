import { useAppState } from '@/entities/app/store';
import { useCapture } from '@/entities/capture/store';
import { useCategoryStore } from '@/entities/category/store';
import { useFilter } from '@/entities/filter/store';
import { useMissions } from '@/entities/mission/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';
import {
  forgetGuest,
  type GuestCredential,
  guestToken,
  storedGuest,
} from '@/entities/session/guestCredential';
import { clearUploadPending } from '@/features/sync/model/upload';
import { api, ApiError, setAccessToken } from '@/shared/lib/api';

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
  useLedger.setState({ ...useLedger.getInitialState(), hydrated: true }, true);
  useAppState.setState({ ...useAppState.getInitialState(), hydrated: true }, true);
  useCategoryStore.setState(useCategoryStore.getInitialState(), true);
  usePaymentMethods.setState(usePaymentMethods.getInitialState(), true);
  useRecurring.setState(useRecurring.getInitialState(), true);
  useMissions.setState(useMissions.getInitialState(), true);
  useCapture.setState(useCapture.getInitialState(), true);
  useFilter.setState(useFilter.getInitialState(), true);
  useSession.setState(useSession.getInitialState(), true);
}

/**
 * 가계부 기록만 비운다. 온보딩 · 알림 설정 같은 앱 상태는 남긴다.
 * 로그아웃하거나 계정의 기록을 쓰기로 했을 때 — 남겨 두면 다음 계정으로 올라가 섞인다.
 */
export function clearLocalRecords(): void {
  useLedger.setState({ ...useLedger.getInitialState(), hydrated: true }, true);
  useCategoryStore.setState(useCategoryStore.getInitialState(), true);
  usePaymentMethods.setState(usePaymentMethods.getInitialState(), true);
  useRecurring.setState(useRecurring.getInitialState(), true);
  useMissions.setState(useMissions.getInitialState(), true);
  useCapture.setState(useCapture.getInitialState(), true);
  useFilter.setState(useFilter.getInitialState(), true);
  void clearUploadPending();
}

export async function leaveAccount(): Promise<void> {
  await deleteServerAccount(await storedGuest());

  wipeLocal();
  await forgetGuest();
  await clearUploadPending();
  setAccessToken(null);
}
