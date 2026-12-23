import { flushRemovals, useLedger } from '@/entities/transaction/store';
import { flushUnsent, stopWaitingForCreates, unsentCount } from '@/entities/unsent/store';
import { queueLeftovers } from '@/features/sync/model/queue';

/** 밀린 것을 모두 보낸다. 지운 것이 먼저다. 못 보낸 것은 그대로 남는다. */
export async function flushAll(): Promise<void> {
  await flushRemovals();
  await flushUnsent();
}

export function waitingCount(): number {
  return unsentCount() + useLedger.getState().removedIds.length;
}

/** 로그아웃이 늦은 저장 답을 기다리는 시간. */
const REPLY_WAIT_MS = 2_000;

/**
 * 이 폰에만 있는 기록을 계정으로 올린다. 다 올렸으면 0, 남았으면 남은 건수.
 * 로그아웃은 기기 기록을 비우므로, 남은 것이 있으면 먼저 묻는다.
 */
export async function flushLocalRecords(): Promise<number> {
  queueLeftovers();
  await stopWaitingForCreates(REPLY_WAIT_MS);
  await flushAll();

  return waitingCount();
}
