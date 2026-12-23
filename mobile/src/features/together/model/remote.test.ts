import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useSession } from '@/entities/session/store';
import { ApiError } from '@/shared/lib/api';

import { useRemote } from './remote';

jest.mock('expo-router', () => ({
  useFocusEffect: (run: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(run, [run]);
  },
}));

describe('useRemote', () => {
  it('다시 열면 받는 동안 마지막 값을 먼저 그린다', async () => {
    const first = await renderHook(() => useRemote('home:1', () => Promise.resolve('그룹')));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    await first.unmount();

    const again = await renderHook(() => useRemote('home:1', () => new Promise<string>(() => undefined)));

    expect(again.result.current).toMatchObject({ status: 'ready', data: '그룹' });
  });

  it('나간 그룹이면 그 그룹에서 본 것을 모두 버리고, 연결이 끊긴 것이면 그대로 둔다', async () => {
    const open = async (key: string, load: () => Promise<string>) => {
      const hook = await renderHook(() => useRemote(key, load));
      await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
      const { status, data } = hook.result.current;
      await hook.unmount();

      return { status, data };
    };
    const wait = () => new Promise<string>(() => undefined);
    await open('home:7:2026-12', async () => '홈');
    await open('records:7:2026-12', async () => '기록');
    await open('home:8:2026-12', async () => '다른 그룹');

    const offline = await renderHook(() => useRemote('home:7:2026-12', () => Promise.reject(new Error('network'))));
    await act(async () => undefined);
    expect(offline.result.current).toMatchObject({ status: 'ready', data: '홈' });
    await offline.unmount();

    const left = await renderHook(() => useRemote('home:7:2026-12', () => Promise.reject(new ApiError(404, 'x'))));
    await waitFor(() => expect(left.result.current).toMatchObject({ status: 'missing', data: null }));
    await left.unmount();
    const records = await renderHook(() => useRemote('records:7:2026-12', wait));
    const other = await renderHook(() => useRemote('home:8:2026-12', wait));

    expect(records.result.current.status).toBe('loading');
    expect(other.result.current.data).toBe('다른 그룹');
  });

  it('기억하지 않기로 한 값은 다시 열 때 그리지 않는다', async () => {
    const first = await renderHook(() => useRemote('invite:1', async () => '링크', { remember: false }));
    await waitFor(() => expect(first.result.current.data).toBe('링크'));
    await first.unmount();

    const again = await renderHook(() => useRemote('invite:1', () => new Promise<string>(() => undefined), { remember: false }));
    expect(again.result.current.status).toBe('loading');
  });

  it('계정이 바뀌면 남은 값을 버린다', async () => {
    const first = await renderHook(() => useRemote('home:2', () => Promise.resolve('그룹')));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    await first.unmount();

    await act(() => useSession.getState().resync());
    const again = await renderHook(() => useRemote('home:2', () => new Promise<string>(() => undefined)));

    expect(again.result.current.status).toBe('loading');
  });
});
