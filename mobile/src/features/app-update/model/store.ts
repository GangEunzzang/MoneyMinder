import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/shared/lib/storage';

import { type UpdateCheck } from './decide';

type State = {
  check: UpdateCheck | null;
  lastCheckedAt: number | null;
  /** "나중에"를 누른 최신 버전. 같은 버전으로는 다시 권하지 않는다. */
  dismissedVersion: string | null;
  /** 복원 전에는 닫은 적이 있는지 모른다. 그 전에 권고를 띄우면 닫은 사람에게 또 뜬다. */
  hydrated: boolean;
  /** 이번 실행에서 버전을 한 번이라도 물어봤다. 답을 못 받았어도 참이다. */
  asked: boolean;
};

type Actions = {
  received: (check: UpdateCheck, at: number) => void;
  dismiss: (version: string) => void;
  settle: () => void;
};

export const useAppUpdateState = create<State & Actions>()(
  persist(
    (set) => ({
      check: null,
      lastCheckedAt: null,
      dismissedVersion: null,
      hydrated: false,
      asked: false,
      received: (check, at) => set({ check, lastCheckedAt: at }),
      dismiss: (version) => set({ dismissedVersion: version }),
      settle: () => set({ asked: true }),
    }),
    {
      name: 'moneyminder.app-update.v1',
      storage: persistStorage,
      partialize: ({ dismissedVersion }) => ({ dismissedVersion }),
      onRehydrateStorage: () => () => useAppUpdateState.setState({ hydrated: true }),
    },
  ),
);
