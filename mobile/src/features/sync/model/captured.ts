import type { Transaction } from '@/entities/transaction/model';
import { toTransactionInput } from '@/entities/transaction/serverAdapter';
import { ApiError, type ServerTransaction, type TransactionInput } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';

const GONE = 410;

export type PushResult = {
  /** 서버가 받았거나 이미 갖고 있던 행. */
  saved: ServerTransaction[];
  /** 서버 id → captureKey. 서버는 키를 돌려주지 않는다. */
  keyById: Map<string, string>;
  shareById: Map<string, string>;
  /** 서버에 닿지 못해 기기에 그대로 둬야 하는 것. */
  kept: Transaction[];
};

/**
 * 이번 달 고정지출 자동기록은 올리지 않는다. 방금 올린 고정지출에는 서버 도장이 없어서
 * 서버가 같은 달을 다시 기록한다 — 기기 것까지 올리면 두 건이 된다.
 */
export function settledByServer(
  t: Pick<Transaction, 'source' | 'date'>,
  thisMonth: string,
): boolean {
  return t.source === 'recurring' && t.date.startsWith(thisMonth);
}

/** 서버 id 를 받지 못한 행. 손으로 넣은 것도 올리지 않으면 서버 목록으로 바꿀 때 사라진다. */
export function unsaved(local: readonly Transaction[], thisMonth: string): Transaction[] {
  return local.filter((t) => toServerId(t.id) == null && !settledByServer(t, thisMonth));
}

/**
 * 넘겨받은 행을 오래된 것부터 올린다. 자동기록은 같은 키면 서버가 있는 행을 돌려주므로 몇 번을 불러도 한 건이다.
 * 사용자가 서버에서 지운 것(410)은 버리고, 닿지 못한 것은 남긴다.
 */
export async function pushRows(
  rows: readonly Transaction[],
  create: (input: TransactionInput) => Promise<ServerTransaction>,
  methodId: (t: Transaction) => number | null,
): Promise<PushResult> {
  const result: PushResult = { saved: [], keyById: new Map(), shareById: new Map(), kept: [] };

  for (const transaction of [...rows].reverse()) {
    try {
      const row = await create(toTransactionInput(transaction, methodId(transaction)));

      result.saved.push(row);
      if (transaction.captureKey) result.keyById.set(String(row.accountId), transaction.captureKey);
      if (transaction.pendingShareGroupId) {
        result.shareById.set(String(row.accountId), transaction.pendingShareGroupId);
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status === GONE)) result.kept.unshift(transaction);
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

/**
 * 기기 내역을 서버 목록으로 바꾼다. 맞추기 시작할 때 있던 행(snapshot)만 갈아 끼우고,
 * 서버에 닿지 못한 행과 그 사이 새로 넣은 행은 지금 모습 그대로 남긴다.
 */
export function replaceWithServer(
  current: readonly Transaction[],
  snapshot: readonly Transaction[],
  kept: readonly Transaction[],
  server: readonly Transaction[],
): Transaction[] {
  const replaced = new Set(snapshot.map((t) => t.id));

  for (const t of kept) replaced.delete(t.id);
  for (const t of server) replaced.add(t.id);

  return [...current.filter((t) => !replaced.has(t.id)), ...server];
}
