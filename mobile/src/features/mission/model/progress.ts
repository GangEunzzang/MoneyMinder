import { type ActiveMission, countedPeriod, countsToward, type MissionPeriod, type MissionSpec } from '@/entities/mission/model';
import { filterMonth, isExpense, sumExpense, type Transaction } from '@/entities/transaction/model';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { type PendingDay, startOfWeek, weekProgress } from './no-spend';

export type Progress = {
  /** 지금까지의 값. 단위는 spec.unit 을 따른다. */
  done: number;
  target: number;
  /** 0~1. 게이지용이라 1을 넘지 않는다. */
  ratio: number;
  /**
   * 목표가 상한인 미션(카페 5잔까지)은 적을수록 좋고,
   * 하한인 미션(무지출 4일)은 많을수록 좋다. 문구와 색이 갈린다.
   */
  ceiling: boolean;
  achieved: boolean;
};

function weekTxns(txns: readonly Transaction[], today: Date): Transaction[] {
  const from = toDateKey(startOfWeek(today));
  const to = toDateKey(today);

  return txns.filter((t) => t.date >= from && t.date <= to);
}

/** 지금 구간에서 미션이 세는 지출. 진행 숫자와 화면의 목록이 같은 것을 센다. */
export function countedTxns(
  spec: MissionSpec,
  period: MissionPeriod,
  txns: readonly Transaction[],
  today: Date,
): Transaction[] {
  const counted = countedPeriod(spec, period);
  const scope =
    counted === 'day'
      ? txns.filter((t) => t.date === toDateKey(today))
      : counted === 'month'
        ? filterMonth(txns, monthKey(today))
        : weekTxns(txns, today);

  return scope.filter((t) => isExpense(t) && countsToward(spec, t));
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function missionProgress(
  spec: MissionSpec,
  active: Pick<ActiveMission, 'target' | 'period'>,
  txns: readonly Transaction[],
  today: Date,
  pending?: PendingDay,
): Progress {
  const target = active.target;

  if (spec.id === 'no-spend') {
    const done = weekProgress(txns, startOfWeek(today), today, pending).achieved;

    return { done, target, ratio: clamp(done / target), ceiling: false, achieved: done >= target };
  }

  const counted = countedTxns(spec, active.period, txns, today);
  const done = spec.unit === 'won' ? sumExpense(counted) : counted.length;

  return { done, target, ratio: clamp(done / target), ceiling: true, achieved: done <= target };
}

/** "2잔 남았어요" / "달성까지 1일" — 남은 몫을 사람 말로. */
export function remainingLabel(spec: MissionSpec, progress: Progress): string {
  const left = progress.target - progress.done;

  if (progress.ceiling) {
    if (left < 0) return `${spec.unitLabel === '원' ? '' : ''}목표를 넘었어요`;
    if (left === 0) return '딱 목표까지 왔어요';

    return spec.unit === 'won'
      ? `${left.toLocaleString('ko-KR')}원 남았어요`
      : `${left}${spec.unitLabel} 남았어요`;
  }

  if (left <= 0) return '목표 달성!';

  return `달성까지 ${left}${spec.unitLabel}`;
}
