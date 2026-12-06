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
  forgetDeviceAccount,
  storedDeviceAccount,
  type DeviceAccount,
} from '@/features/sync/model/deviceAccount';
import { clearUploadPending } from '@/features/sync/model/upload';
import { api, ApiError, setAccessToken } from '@/shared/lib/api';

export type LeaveServer = {
  login: (email: string, password: string) => Promise<{ accessToken: string }>;
  withdraw: () => Promise<void>;
  setToken: (token: string | null) => void;
};

const server: LeaveServer = {
  login: api.login,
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
  account: DeviceAccount | null,
  { login, withdraw, setToken }: LeaveServer = server,
): Promise<void> {
  if (!account) return;

  let accessToken: string;

  try {
    ({ accessToken } = await login(account.email, account.password));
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

export async function leaveAccount(): Promise<void> {
  await deleteServerAccount(await storedDeviceAccount());

  wipeLocal();
  await forgetDeviceAccount();
  await clearUploadPending();
  setAccessToken(null);
}
