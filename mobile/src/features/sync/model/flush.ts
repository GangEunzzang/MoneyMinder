import { useCapture } from '@/entities/capture/store';
import { flushRemovals, settlePendingShares, useLedger } from '@/entities/transaction/store';
import { flushUnsent, outboxCount, sendOutboxes, stopWaitingForCreates, unsentCount } from '@/entities/unsent/store';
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

/** 원화 금액을 기다리는 해외 결제. 이 폰의 확인함에만 있다. */
export function foreignCount(): number {
  return useCapture.getState().pending.filter((p) => p.reason === 'foreign').length;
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
  await settlePendingShares();

  return waitingCount() + unsharedCount() + foreignCount();
}

/** 올라갔지만 그룹에 거는 일이 남은 기록 수. */
function unsharedCount(): number {
  return useLedger.getState().transactions.filter((t) => t.pendingShareGroupId && toServerId(t.id) != null).length;
}
