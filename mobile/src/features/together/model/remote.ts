import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '@/shared/lib/api';

export type RemoteStatus = 'loading' | 'ready' | 'offline' | 'missing' | 'error';

export type Remote<T> = { status: RemoteStatus; data: T | null; reload: () => void };

const NOT_FOUND = 404;

export function failureStatus(error: unknown): RemoteStatus {
  if (!(error instanceof ApiError)) return 'offline';

  return error.status === NOT_FOUND ? 'missing' : 'error';
}

export function useRemote<T>(key: string | null, load: () => Promise<T>): Remote<T> {
  const [state, setState] = useState<{ key: string | null; status: RemoteStatus; data: T | null }>({
    key,
    status: 'loading',
    data: null,
  });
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

  const current = state.key === key ? state : { status: 'loading' as const, data: null };

  return { status: current.status, data: current.data, reload: run };
}
