import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  edited,
  forget,
  keepRemoved,
  registerSender,
  removalsOf,
  removed,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';
import { api, ApiError, type ServerMission } from '@/shared/lib/api';
import { persistStorage } from '@/shared/lib/storage';

import type { ActiveMission, MissionId, MissionPeriod } from './model';
import { toServerPeriod } from './serverAdapter';

const NO_SPEND = 'no-spend';
export const SEED_MISSION_ID = NO_SPEND;

/** 무지출은 앱의 기본 미션이라 처음부터 켜져 있다. */
const SEED: ActiveMission[] = [
  { id: 'no-spend', target: 4, period: 'forever', startedOn: '2026-07-01' },
];

type State = {
  active: ActiveMission[];
  /** 주 몇 일을 무지출로 보낼지. 무지출 미션의 목표와 같은 값이라 한쪽을 바꾸면 다른 쪽도 바뀐다. */
  weeklyGoal: number;
  /** 리마인더 시각(0~23). 저녁에 오늘 지출을 돌아보게 하는 용도라 기본은 21시. */
  remindHour: number;
  /**
   * 이미 축하한 회차(`미션id:회차키`). 완주는 회차가 닫힌 뒤 계속 참이라
   * 이걸 남기지 않으면 미션을 열 때마다 같은 축하가 다시 뜬다.
   */
  celebrated: string[];
  /** 축하를 이미 띄운 배지 id. 없으면 앱을 열 때마다 같은 배지가 다시 뜬다. */
  seenBadges: string[];
  /** 미션코드 → 서버가 발급한 id. 수정·중단은 이 id 로 간다. */
  serverIds: Record<string, number>;
  /** 사용자가 무지출을 확인한 날. 최근 것만 둔다. */
  confirmedDays: string[];
};

type Actions = {
  start: (m: ActiveMission) => void;
  update: (id: MissionId, patch: Partial<Pick<ActiveMission, 'target' | 'period'>>) => void;
  stop: (id: MissionId) => void;
  celebrate: (id: MissionId, periodKey: string) => void;
  configure: (patch: Partial<Pick<State, 'weeklyGoal' | 'remindHour'>>) => void;
  resetStreak: () => void;
  seeBadges: (ids: string[]) => void;
  confirmDay: (dateKey: string) => void;
  unconfirmDay: (dateKey: string) => void;
};

function without(ids: Record<string, number>, id: string): Record<string, number> {
  const { [id]: _gone, ...rest } = ids;

  return rest;
}

const CONFLICT = 409;
const KEEP_CONFIRMED = 14;

export function celebrationKey(id: string, periodKey: string): string {
  return `${id}:${periodKey}`;
}

export const useMissions = create<State & Actions>()(
  persist(
    (set, get) => ({
      active: SEED,
      celebrated: [],
      seenBadges: [],
      weeklyGoal: 4,
      remindHour: 21,
      serverIds: {},
      confirmedDays: [],

      confirmDay: (dateKey) =>
        set((s) =>
          s.confirmedDays.includes(dateKey)
            ? s
            : { confirmedDays: [...s.confirmedDays, dateKey].slice(-KEEP_CONFIRMED) },
        ),
      unconfirmDay: (dateKey) =>
        set((s) => ({ confirmedDays: s.confirmedDays.filter((d) => d !== dateKey) })),

      start: (m) => {
        set((s) => ({
          active: [...s.active.filter((x) => x.id !== m.id), m],
          ...(m.id === NO_SPEND ? { weeklyGoal: m.target } : {}),
          serverIds: without(s.serverIds, m.id),
        }));

        void edited('mission', m.id);
      },

      update: (id, patch) => {
        const next = { ...get().active.find((m) => m.id === id), ...patch } as ActiveMission;
        set((s) => ({
          active: s.active.map((m) => (m.id === id ? next : m)),
          ...(id === NO_SPEND ? { weeklyGoal: next.target } : {}),
        }));

        void edited('mission', id);
      },

      stop: (id) => {
        const serverId = get().serverIds[id];

        set((s) => ({ active: s.active.filter((m) => m.id !== id), serverIds: without(s.serverIds, id) }));
        if (serverId) void removed('mission', serverId, id);
        else forget('mission', id);
      },

      configure: (patch) => {
        set(patch);

        const goal = patch.weeklyGoal;
        const mission = get().active.find((m) => m.id === NO_SPEND);
        if (goal != null && mission && mission.target !== goal) get().update(NO_SPEND, { target: goal });
      },
      resetStreak: () => set({ celebrated: [] }),
      seeBadges: (ids) =>
        set((s) => ({ seenBadges: [...new Set([...s.seenBadges, ...ids])] })),

      celebrate: (id, periodKey) =>
        set((s) => {
          const key = celebrationKey(id, periodKey);

          return s.celebrated.includes(key) ? s : { celebrated: [...s.celebrated, key] };
        }),
    }),
    { name: 'moneyminder.missions.v1', storage: persistStorage },
  ),
);

const activeOf = (id: string) => useMissions.getState().active.find((m) => m.id === id);

async function send(id: string, context: SendContext): Promise<Sent> {
  const known = useMissions.getState().serverIds[id];
  const stopping = known ? null : removalsOf('mission');
  if (stopping) await stopping;

  const wanted = activeOf(id);
  if (!wanted || context.stale()) return;

  if (known) {
    await api.missions.update(known, wanted.target, toServerPeriod(wanted.period));

    return;
  }

  const saved = (context.tried ? await adopt(wanted) : null) ?? (await begin(wanted));
  if (context.stale()) return;

  if (!activeOf(id)) {
    void removed('mission', saved.missionId, id);

    return;
  }

  keepRemoved('mission', saved.missionId);
  useMissions.setState((s) => ({ serverIds: { ...s.serverIds, [id]: saved.missionId } }));
}

async function begin(mission: ActiveMission): Promise<ServerMission> {
  try {
    return await api.missions.start({
      missionCode: mission.id,
      target: mission.target,
      period: toServerPeriod(mission.period),
    });
  } catch (error) {
    // 다른 기기에서 벌써 시작했다.
    const running = error instanceof ApiError && error.status === CONFLICT ? await adopt(mission) : null;
    if (running) return running;

    throw error;
  }
}

async function adopt(mission: ActiveMission): Promise<ServerMission | null> {
  const found = (await api.missions.list()).find((m) => m.missionCode === mission.id && m.status === 'ACTIVE');

  return found ? api.missions.update(found.missionId, mission.target, toServerPeriod(mission.period)) : null;
}

registerSender('mission', {
  send,
  remove: (serverId) => api.missions.stop(serverId),
  exists: (id) => useMissions.getState().serverIds[id] != null,
});

export function useActiveMission(id: string | null): ActiveMission | undefined {
  return useMissions((s) => (id ? s.active.find((m) => m.id === id) : undefined));
}

export type { MissionPeriod };
