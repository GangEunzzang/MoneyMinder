import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useSession } from '@/entities/session/store';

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

  it('계정이 바뀌면 남은 값을 버린다', async () => {
    const first = await renderHook(() => useRemote('home:2', () => Promise.resolve('그룹')));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    await first.unmount();

    await act(() => useSession.getState().resync());
    const again = await renderHook(() => useRemote('home:2', () => new Promise<string>(() => undefined)));

    expect(again.result.current.status).toBe('loading');
  });
});
