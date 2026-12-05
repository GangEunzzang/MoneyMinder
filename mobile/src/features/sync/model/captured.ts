import { isCaptured, type Transaction } from '@/entities/transaction/model';
import { toTransactionInput } from '@/entities/transaction/serverAdapter';
import { ApiError, type ServerTransaction, type TransactionInput } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';

const GONE = 410;

export type PushResult = {
  /** 서버가 받았거나 이미 갖고 있던 행. */
  saved: ServerTransaction[];
  /** 서버 id → captureKey. 서버는 키를 돌려주지 않는다. */
  keyById: Map<string, string>;
  /** 서버에 닿지 못해 기기에 그대로 둬야 하는 것. */
  kept: Transaction[];
};

/**
 * 서버에 못 올라간 자동기록을 올린다. 같은 키는 서버가 있는 행을 돌려주므로 몇 번을 불러도 한 건이다.
 * 사용자가 서버에서 지운 것(410)은 버린다.
 */
export async function pushCaptured(
  local: readonly Transaction[],
  create: (input: TransactionInput) => Promise<ServerTransaction>,
  methodId: (t: Transaction) => number | null,
): Promise<PushResult> {
  const result: PushResult = { saved: [], keyById: new Map(), kept: [] };
  const waiting = local.filter((t) => isCaptured(t) && t.captureKey && toServerId(t.id) == null);

  for (const transaction of [...waiting].reverse()) {
    try {
      const row = await create(toTransactionInput(transaction, methodId(transaction)));

      result.saved.push(row);
      result.keyById.set(String(row.accountId), transaction.captureKey as string);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === GONE)) result.kept.push(transaction);
    }
  }

  return result;
}

/** 목록에 이미 있는 행은 다시 넣지 않는다. id 내림차순은 목록과 같다. */
export function withPushed(
  listed: readonly ServerTransaction[],
  pushed: readonly ServerTransaction[],
): ServerTransaction[] {
  const seen = new Set(listed.map((row) => row.accountId));
  const fresh = pushed.filter((row) => !seen.has(row.accountId));

  return [...fresh, ...listed].sort((a, b) => b.accountId - a.accountId);
}
