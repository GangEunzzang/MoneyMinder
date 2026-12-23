import { flushRemovals, settlePendingShares, useLedger } from '@/entities/transaction/store';
import { flushUnsent, outboxCount, sendOutboxes, unsentCount } from '@/entities/unsent/store';
import { queueLeftovers } from '@/features/sync/model/queue';
import { toServerId } from '@/shared/lib/serverId';

/** 밀린 것을 모두 보낸다. 지운 것이 먼저다. 못 보낸 것은 그대로 남는다. */
export async function flushAll(): Promise<void> {
  await flushRemovals();
  await flushUnsent();
  await sendOutboxes();
}

export function waitingCount(): number {
  return unsentCount() + useLedger.getState().removedIds.length + outboxCount();
}

/**
 * 이 폰에만 있는 기록을 계정으로 올린다. 다 올렸으면 0, 남았으면 남은 건수.
 * 로그아웃은 기기 기록을 비우므로, 남은 것이 있으면 로그아웃하지 않는다.
 */
export async function flushLocalRecords(): Promise<number> {
  queueLeftovers();
  await flushAll();
  await settlePendingShares();

  return waitingCount() + unsharedCount();
}

/** 올라갔지만 그룹에 거는 일이 남은 기록 수. */
function unsharedCount(): number {
  return useLedger.getState().transactions.filter((t) => t.pendingShareGroupId && toServerId(t.id) != null).length;
}
