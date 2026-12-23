import { useEffect } from 'react';
import { create } from 'zustand';

import { useSession } from '@/entities/session/store';
import { api, tokenUserId } from '@/shared/lib/api';

import { toGroupSummary, toMember } from '../adapter/server';
import type { GroupSummary, Member } from './types';

type State = {
  groups: GroupSummary[] | null;
  members: Record<string, Member[]>;
  load: () => Promise<void>;
  loadMembers: (groupId: string) => Promise<void>;
  /** 나간 그룹을 목록에서 뺀다. */
  forget: (groupId: string) => void;
  reset: () => void;
};

export const useShareGroups = create<State>()((set) => ({
  groups: null,
  members: {},
  load: async () => {
    try {
      const groups = await api.sharing.groups();
      set({ groups: groups.map(toGroupSummary) });
    } catch {
    }
  },
  loadMembers: async (groupId) => {
    try {
      const summary = await api.sharing.summary(Number(groupId));
      const myId = tokenUserId();
      set((s) => ({ members: { ...s.members, [groupId]: summary.members.map((m) => toMember(m, myId)) } }));
    } catch {
    }
  },
  forget: (groupId) =>
    set((s) => {
      const { [groupId]: _left, ...members } = s.members;

      return { groups: s.groups?.filter((g) => g.id !== groupId) ?? null, members };
    }),
  reset: () => set({ groups: null, members: {} }),
}));

export function useShareGroupsSync(): void {
  const status = useSession((s) => s.status);
  const epoch = useSession((s) => s.epoch);

  useEffect(() => {
    if (status !== 'connected') return;
    useShareGroups.getState().reset();
    void useShareGroups.getState().load();
  }, [status, epoch]);
}

export function useGroupSummary(groupId: string | undefined): GroupSummary | undefined {
  return useShareGroups((s) => s.groups?.find((g) => g.id === groupId));
}
