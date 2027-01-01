import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/entities/session/store';
import { ApiError } from '@/shared/lib/api';

import { useShareGroups } from './groups';

export type RemoteStatus = 'loading' | 'ready' | 'offline' | 'missing' | 'error';

export type Remote<T> = { status: RemoteStatus; data: T | null; reload: () => void };

/** 주소가 틀렸거나(400), 없거나(404), 이제 없다(410). 다시 물어도 답이 같다. */
const GONE = [400, 404, 410];

const GROUP_KEY = /^(?:home|members|records|budget|entry):([^:]+)/;

/** 마지막으로 받은 값. 같은 화면을 다시 열면 받는 동안 이것을 먼저 그린다. */
const lastSeen = new Map<string, unknown>();

// 로그인 · 로그아웃 뒤에는 다른 계정의 값이다.
useSession.subscribe((s, prev) => {
  if (s.epoch !== prev.epoch) lastSeen.clear();
});

export function failureStatus(error: unknown): RemoteStatus {
  if (!(error instanceof ApiError)) return 'offline';

  return GONE.includes(error.status) ? 'missing' : 'error';
}

/** 나간 그룹이면 그 그룹에서 본 것을 모두 잊는다. */
function forgetSeen(key: string): void {
  lastSeen.delete(key);

  const groupId = GROUP_KEY.exec(key)?.[1];
  if (!groupId) return;

  for (const other of [...lastSeen.keys()]) if (GROUP_KEY.exec(other)?.[1] === groupId) lastSeen.delete(other);
  useShareGroups.getState().forget(groupId);
}

function seen<T>(key: string | null): { key: string | null; status: RemoteStatus; data: T | null } {
  const data = key == null ? undefined : (lastSeen.get(key) as T | undefined);

  return data === undefined ? { key, status: 'loading', data: null } : { key, status: 'ready', data };
}

/** remember 를 끄면 다시 열 때 예전 값을 먼저 그리지 않는다. */
export function useRemote<T>(
  key: string | null,
  load: () => Promise<T>,
  { remember = true }: { remember?: boolean } = {},
): Remote<T> {
  const [state, setState] = useState<{ key: string | null; status: RemoteStatus; data: T | null }>(() =>
    seen<T>(key),
  );
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });
  const seq = useRef(0);

  const run = useCallback(() => {
    if (key == null) return;
    seq.current += 1;
    const mine = seq.current;

    loader
      .current()
      .then((data) => {
        if (remember) lastSeen.set(key, data);
        if (mine === seq.current) setState({ key, status: 'ready', data });
      })
      .catch((error: unknown) => {
        const status = failureStatus(error);
        if (status === 'missing') forgetSeen(key);
        if (mine !== seq.current) return;
        setState((s) =>
          s.key === key && s.data != null && status !== 'missing' ? s : { key, status, data: null },
        );
      });
  }, [key, remember]);

  useFocusEffect(run);

  const current = state.key === key ? state : seen<T>(key);

  return { status: current.status, data: current.data, reload: run };
}
