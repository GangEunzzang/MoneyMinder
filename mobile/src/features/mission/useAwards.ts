import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { findMission } from '@/entities/mission/model';
import { celebrationKey, useMissions } from '@/entities/mission/store';
import { useSession } from '@/entities/session/store';
import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';

import { badgeStates } from './model/badges';
import { completion } from './model/complete';
import { pendingDay } from './model/no-spend';

export type Announce = {
  missionDone: (title: string) => Promise<void>;
  /** 알림을 띄웠으면 true. */
  badges: (labels: readonly string[]) => Promise<boolean>;
};

/**
 * 끝난 회차와 새로 받은 배지를 알린다. 다른 폰의 기록까지 받은 뒤, 앱으로 돌아올 때,
 * 오늘을 확인하거나 완주를 축하했을 때만 본다 — 기록할 때마다 보면 고치는 중인 숫자로 알린다.
 */
export function useAwards(announce: Announce): void {
  const status = useSession((s) => s.status);
  const confirmedDays = useMissions((s) => s.confirmedDays);
  const celebrated = useMissions((s) => s.celebrated);
  const ready = status === 'connected' || status === 'offline';

  useEffect(() => {
    if (!ready) return undefined;

    const look = () => {
      announceMissions(announce);
      void announceBadges(announce);
    };
    look();
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') look();
    });

    return () => resumed.remove();
  }, [ready, confirmedDays, celebrated, announce]);
}

function announceMissions({ missionDone }: Announce): void {
  const { active, celebrated, confirmedDays } = useMissions.getState();
  const { missionAlerted, alertMission } = useAppState.getState();
  const { transactions } = useLedger.getState();
  const today = new Date();

  for (const mission of active) {
    const spec = findMission(mission.id);
    const done = spec && completion(spec, mission, transactions, today, confirmedDays);
    if (!spec || !done) continue;

    const key = celebrationKey(spec.id, done.periodKey);
    if (celebrated.includes(key) || missionAlerted.includes(key)) continue;

    alertMission(key);
    missionDone(spec.title).catch(() => undefined);
  }
}

async function announceBadges({ badges: notify }: Announce): Promise<void> {
  const { celebrated, confirmedDays, badges, seenBadges, receiveBadges, seeBadges } = useMissions.getState();
  const { transactions } = useLedger.getState();
  const today = new Date();
  const earned = badgeStates(transactions, monthKey(today), today, celebrated, pendingDay(confirmedDays, today))
    .filter((b) => b.earned && !badges.includes(b.id));
  const fresh = earned.filter((b) => !seenBadges.includes(b.id));

  receiveBadges(earned.map((b) => b.id));
  if (fresh.length === 0) return;

  const shown = await notify(fresh.map((b) => b.label)).catch(() => false);
  // 알림으로 본 배지를 미션 탭에서 또 띄우지 않는다.
  if (shown) seeBadges(fresh.map((b) => b.id));
}
