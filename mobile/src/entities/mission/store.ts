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
import { toDateKey } from '@/shared/lib/format';
import { persistStorage } from '@/shared/lib/storage';

import {
  badgeMark,
  celebrationMark,
  dayMark,
  markIds,
  REMINDER_ID,
  toServerMark,
} from './marks';
import { type ActiveMission, type MissionId, type MissionPeriod, withGoal } from './model';
import { toServerGoals, toServerPeriod } from './serverAdapter';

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
  /** 받은 배지 id. 조건이 깨져도 거두지 않는다. */
  badges: string[];
  /** 축하를 이미 띄운 배지 id. 없으면 앱을 열 때마다 같은 배지가 다시 뜬다. */
  seenBadges: string[];
  /** 미션코드 → 서버가 발급한 id. 수정·중단은 이 id 로 간다. */
  serverIds: Record<string, number>;
  /** 사용자가 무지출을 확인한 날. */
  confirmedDays: string[];
  /** 확인 · 축하 · 배지 · 리마인더 시각을 지금 계정과 맞춘 적이 있다. 없으면 이 폰의 것을 먼저 올린다. */
  marksSynced: boolean;
};

type Actions = {
  start: (m: ActiveMission) => void;
  update: (id: MissionId, patch: Partial<Pick<ActiveMission, 'target' | 'period'>>) => void;
  stop: (id: MissionId) => void;
  celebrate: (id: MissionId, periodKey: string) => void;
  configure: (patch: Partial<Pick<State, 'weeklyGoal' | 'remindHour'>>) => void;
  resetStreak: () => void;
  /** 배지를 받는다. 축하를 띄웠는지는 따로 적는다. */
  receiveBadges: (ids: string[]) => void;
  seeBadges: (ids: string[]) => void;
  confirmDay: (dateKey: string) => void;
  unconfirmDay: (dateKey: string) => void;
};

function without(ids: Record<string, number>, id: string): Record<string, number> {
  const { [id]: _gone, ...rest } = ids;

  return rest;
}

const CONFLICT = 409;

const upload = (ids: string[]) => ids.forEach((id) => void edited('mark', id));

export function celebrationKey(id: string, periodKey: string): string {
  return `${id}:${periodKey}`;
}

export const useMissions = create<State & Actions>()(
  persist(
    (set, get) => ({
      active: SEED,
      celebrated: [],
      badges: [],
      seenBadges: [],
      weeklyGoal: 4,
      remindHour: 21,
      serverIds: {},
      confirmedDays: [],
      marksSynced: false,

      confirmDay: (dateKey) => {
        if (get().confirmedDays.includes(dateKey)) return;

        set((s) => ({ confirmedDays: [...s.confirmedDays, dateKey] }));
        upload([dayMark(dateKey)]);
      },
      unconfirmDay: (dateKey) => {
        if (!get().confirmedDays.includes(dateKey)) return;

        set((s) => ({ confirmedDays: s.confirmedDays.filter((d) => d !== dateKey) }));
        upload([dayMark(dateKey)]);
      },

      start: (m) => {
        set((s) => ({
          active: [...s.active.filter((x) => x.id !== m.id), m],
          ...(m.id === NO_SPEND ? { weeklyGoal: m.target } : {}),
          serverIds: without(s.serverIds, m.id),
        }));

        void edited('mission', m.id);
      },

      update: (id, patch) => {
        const now = get().active.find((m) => m.id === id);
        if (!now) return;

        const next = withGoal(now, patch, toDateKey(new Date()));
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
        if (patch.remindHour != null) upload([REMINDER_ID]);

        const goal = patch.weeklyGoal;
        const mission = get().active.find((m) => m.id === NO_SPEND);
        if (goal != null && mission && mission.target !== goal) get().update(NO_SPEND, { target: goal });
      },
      resetStreak: () => {
        const { celebrated } = get();

        set({ celebrated: [] });
        upload(celebrated.map(celebrationMark));
      },
      receiveBadges: (ids) => {
        const fresh = ids.filter((id) => !get().badges.includes(id));
        if (fresh.length === 0) return;

        set((s) => ({ badges: [...s.badges, ...fresh] }));
        upload(fresh.map(badgeMark));
      },
      seeBadges: (ids) => {
        get().receiveBadges(ids);
        set((s) => ({ seenBadges: [...new Set([...s.seenBadges, ...ids])] }));
      },

      celebrate: (id, periodKey) => {
        const key = celebrationKey(id, periodKey);
        if (get().celebrated.includes(key)) return;

        set((s) => ({ celebrated: [...s.celebrated, key] }));
        upload([celebrationMark(key)]);
      },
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
    await api.missions.update(known, wanted.target, toServerPeriod(wanted.period), toServerGoals(wanted));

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
      startedOn: mission.startedOn,
      goals: toServerGoals(mission),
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

  return found
    ? api.missions.update(found.missionId, mission.target, toServerPeriod(mission.period), toServerGoals(mission))
    : null;
}

registerSender('mission', {
  send,
  remove: (serverId) => api.missions.stop(serverId),
  exists: (id) => useMissions.getState().serverIds[id] != null,
});

registerSender('mark', {
  exists: () => true,
  send: async (id) => {
    const state = useMissions.getState();

    if (id === REMINDER_ID) {
      await api.missionReminders.save(state.remindHour);

      return;
    }
    if (!markIds(state).includes(id)) {
      await api.missionMarks.remove(toServerMark(id));

      return;
    }

    await api.missionMarks.add(toServerMark(id)).catch((error: unknown) => {
      // 다른 폰이 같은 순간에 같은 것을 남겼다.
      if (!(error instanceof ApiError && error.status === CONFLICT)) throw error;
    });
  },
});

export function useActiveMission(id: string | null): ActiveMission | undefined {
  return useMissions((s) => (id ? s.active.find((m) => m.id === id) : undefined));
}

export type { MissionPeriod };
