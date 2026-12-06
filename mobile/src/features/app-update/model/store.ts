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
};

type Actions = {
  received: (check: UpdateCheck, at: number) => void;
  dismiss: (version: string) => void;
};

export const useAppUpdateState = create<State & Actions>()(
  persist(
    (set) => ({
      check: null,
      lastCheckedAt: null,
      dismissedVersion: null,
      hydrated: false,
      received: (check, at) => set({ check, lastCheckedAt: at }),
      dismiss: (version) => set({ dismissedVersion: version }),
    }),
    {
      name: 'moneyminder.app-update.v1',
      storage: persistStorage,
      partialize: ({ dismissedVersion }) => ({ dismissedVersion }),
      onRehydrateStorage: () => () => useAppUpdateState.setState({ hydrated: true }),
    },
  ),
);
