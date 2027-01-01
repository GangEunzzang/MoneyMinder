import { type ActiveMission, goalsOf, type MissionId, type MissionPeriod } from '@/entities/mission/model';
import type { ServerMission } from '@/shared/lib/api';

const PERIOD_TO_APP: Record<ServerMission['period'], MissionPeriod> = {
  WEEK: 'week',
  MONTH: 'month',
  FOREVER: 'forever',
};

export function toServerPeriod(period: MissionPeriod): ServerMission['period'] {
  return period === 'week' ? 'WEEK' : period === 'month' ? 'MONTH' : 'FOREVER';
}

export function toServerGoals(mission: ActiveMission): ServerMission['goals'] {
  return goalsOf(mission).map((g) => ({ ...g, period: toServerPeriod(g.period) }));
}

export function toAppMission(server: ServerMission): ActiveMission {
  return {
    id: server.missionCode as MissionId,
    target: server.target,
    period: PERIOD_TO_APP[server.period],
    startedOn: server.startedOn,
    goals: server.goals.map((g) => ({ ...g, period: PERIOD_TO_APP[g.period] })),
  };
}
