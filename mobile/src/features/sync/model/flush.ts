import { useCapture } from '@/entities/capture/store';
import { flushRemovals, useLedger } from '@/entities/transaction/store';
import { flushUnsent, unsentCount } from '@/entities/unsent/store';
import { queueLeftovers } from '@/features/sync/model/queue';

/** 밀린 것을 모두 보낸다. 지운 것이 먼저다. 못 보낸 것은 그대로 남는다. */
export async function flushAll(): Promise<void> {
  await flushRemovals();
  await flushUnsent();
}

export function waitingCount(): number {
  return unsentCount() + useLedger.getState().removedIds.length;
}

/** 원화 금액을 기다리는 해외 결제. 이 폰의 확인함에만 있다. */
export function foreignCount(): number {
  return useCapture.getState().pending.filter((p) => p.reason === 'foreign').length;
}

/**
 * 이 폰에만 있는 기록을 계정으로 올린다. 다 올렸으면 0, 남았으면 남은 건수.
 * 로그아웃은 기기 기록을 비우므로, 남은 것이 있으면 로그아웃하지 않는다.
 */
export async function flushLocalRecords(): Promise<number> {
  queueLeftovers();
  await flushAll();

  return waitingCount() + foreignCount();
}
