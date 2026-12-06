import Constants from 'expo-constants';
import { useCallback, useEffect, useMemo } from 'react';
import { AppState, Platform } from 'react-native';

import { api } from '@/shared/lib/api';

import { decide, parseCheck, shouldCheck, syncAllowed, type UpdatePrompt } from './decide';
import { useAppUpdateState } from './store';

let asking = false;

/** 실패는 삼킨다. 서버가 없어도 앱은 그대로 쓴다. 이미 받은 답은 지우지 않는다. */
async function ask(): Promise<void> {
  const version = Constants.expoConfig?.version;
  const { lastCheckedAt, check } = useAppUpdateState.getState();

  if (asking) return;

  if (Platform.OS === 'web' || !version || !shouldCheck(lastCheckedAt, Date.now(), check)) {
    useAppUpdateState.getState().settle();

    return;
  }

  asking = true;

  try {
    const next = parseCheck(await api.appVersion.check(Platform.OS, version));

    if (next) useAppUpdateState.getState().received(next, Date.now());
  } catch {
    // 다음에 앞으로 돌아올 때 다시 묻는다.
  } finally {
    asking = false;
    useAppUpdateState.getState().settle();
  }
}

/** 강제 업데이트가 걸린 동안과 첫 버전 확인 전에는 거짓이다. */
export function useSyncAllowed(): boolean {
  const check = useAppUpdateState((s) => s.check);
  const asked = useAppUpdateState((s) => s.asked);

  return syncAllowed(check, asked);
}

export function useAppUpdate(): { prompt: UpdatePrompt; dismiss: () => void } {
  const check = useAppUpdateState((s) => s.check);
  const dismissedVersion = useAppUpdateState((s) => s.dismissedVersion);
  const hydrated = useAppUpdateState((s) => s.hydrated);

  useEffect(() => {
    void ask();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void ask();
    });

    return () => subscription.remove();
  }, []);

  const prompt = useMemo<UpdatePrompt>(() => {
    const decided = decide(check, dismissedVersion);

    return decided.kind === 'recommend' && !hydrated ? { kind: 'none' } : decided;
  }, [check, dismissedVersion, hydrated]);

  const dismiss = useCallback(() => {
    if (prompt.kind === 'recommend') useAppUpdateState.getState().dismiss(prompt.latestVersion);
  }, [prompt]);

  return { prompt, dismiss };
}
