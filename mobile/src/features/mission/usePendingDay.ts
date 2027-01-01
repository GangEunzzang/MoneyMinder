import { useMemo } from 'react';

import { useMissions } from '@/entities/mission/store';
import { toDateKey } from '@/shared/lib/format';

import { type PendingDay, pendingDay } from './model/no-spend';

/** 오늘 확인의 상태. 무지출 계산에 그대로 넘긴다. */
export function usePendingDay(): PendingDay {
  const confirmedDays = useMissions((s) => s.confirmedDays);

  const today = toDateKey(new Date());

  return useMemo(() => pendingDay(confirmedDays, new Date(`${today}T00:00:00`)), [confirmedDays, today]);
}
