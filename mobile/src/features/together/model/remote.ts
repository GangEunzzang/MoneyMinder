import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/entities/session/store';
import { ApiError } from '@/shared/lib/api';

export type RemoteStatus = 'loading' | 'ready' | 'offline' | 'missing' | 'error';

export type Remote<T> = { status: RemoteStatus; data: T | null; reload: () => void };

const NOT_FOUND = 404;

/** 마지막으로 받은 값. 같은 화면을 다시 열면 받는 동안 이것을 먼저 그린다. */
const lastSeen = new Map<string, unknown>();

// 로그인 · 로그아웃 뒤에는 다른 계정의 값이다.
useSession.subscribe((s, prev) => {
  if (s.epoch !== prev.epoch) lastSeen.clear();
});

export function failureStatus(error: unknown): RemoteStatus {
  if (!(error instanceof ApiError)) return 'offline';

  return error.status === NOT_FOUND ? 'missing' : 'error';
}

function seen<T>(key: string | null): { key: string | null; status: RemoteStatus; data: T | null } {
  const data = key == null ? undefined : (lastSeen.get(key) as T | undefined);

  return data === undefined ? { key, status: 'loading', data: null } : { key, status: 'ready', data };
}

export function useRemote<T>(key: string | null, load: () => Promise<T>): Remote<T> {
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
        lastSeen.set(key, data);
        if (mine === seq.current) setState({ key, status: 'ready', data });
      })
      .catch((error: unknown) => {
        if (mine !== seq.current) return;
        setState((s) =>
          s.key === key && s.data != null ? s : { key, status: failureStatus(error), data: null },
        );
      });
  }, [key]);

  useFocusEffect(run);

  const current = state.key === key ? state : seen<T>(key);

  return { status: current.status, data: current.data, reload: run };
}
