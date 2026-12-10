import { useMissions } from '@/entities/mission/store';

import { pendingDay } from './model/no-spend';

/** 오늘을 아직 확인하지 않았으면 오늘 날짜, 확인했으면 null. 무지출 계산에 그대로 넘긴다. */
export function usePendingDay(): string | null {
  const confirmedDays = useMissions((s) => s.confirmedDays);

  return pendingDay(confirmedDays, new Date());
}
