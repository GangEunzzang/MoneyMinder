import { toAppCategoryId, toServerTransactionCode } from '@/entities/category/serverCode';
import { recurringIdOf } from '@/entities/recurring/model';
import { isCaptured, type Transaction, type TransactionSource } from '@/entities/transaction/model';
import type { ServerTransaction, TransactionInput } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';

const SOURCE: Record<string, TransactionSource> = {
  MANUAL: 'manual',
  RECURRING: 'recurring',
  NOTIFICATION: 'notification',
  PASTE: 'paste',
  SHORTCUT: 'shortcut',
};

export function toAppTransaction(server: ServerTransaction): Transaction {
  return {
    id: String(server.accountId),
    type: server.categoryType === 'INCOME' ? 'income' : 'expense',
    amount: server.amount,
    categoryId: toAppCategoryId(server.categoryCode),
    paymentMethodId: server.paymentMethodId == null ? null : String(server.paymentMethodId),
    merchant: server.merchant ?? '',
    memo: server.memo ?? '',
    date: server.transactionDate,
    autoRecorded: server.autoRecorded,
    source: (server.source && SOURCE[server.source]) ?? (server.autoRecorded ? 'recurring' : 'manual'),
    captureKey: server.captureKey ?? null,
    occurredAt: server.occurredAt ?? null,
    needsReview: server.needsReview ?? false,
    pendingShareGroupId: null,
  };
}

/**
 * captureKey 를 돌려주지 않는 서버면 이 기기가 알고 있던 키를 같은 id 의 행에 다시 붙인다.
 */
export function mergeServerTransactions(
  local: readonly Transaction[],
  server: readonly ServerTransaction[],
  keyById: ReadonlyMap<string, string> = new Map(),
): Transaction[] {
  const known = new Map(keyById);
  const pending = new Map<string, string>();

  for (const t of local) {
    if (t.captureKey) known.set(t.id, t.captureKey);
    if (t.pendingShareGroupId) pending.set(t.id, t.pendingShareGroupId);
  }

  return server.map((row) => {
    const next = toAppTransaction(row);

    return { ...next, captureKey: next.captureKey ?? known.get(next.id) ?? null, pendingShareGroupId: pending.get(next.id) ?? null };
  });
}

/**
 * 결제수단 id 는 로컬 것일 수 있다. 서버 id 를 아는 쪽(methodId)이 정해 넘긴다.
 */
export function toTransactionInput(t: Transaction, methodId: number | null): TransactionInput {
  const input: TransactionInput = {
    amount: t.amount,
    categoryCode: toServerTransactionCode(t.categoryId, t.type),
    transactionDate: t.date,
    memo: t.memo,
    merchant: t.merchant,
    paymentMethodId: methodId,
  };

  if (t.source === 'recurring' && toServerId(recurringIdOf(t.captureKey) ?? '') != null) {
    return { ...input, source: 'RECURRING', captureKey: t.captureKey! };
  }
  if (!isCaptured(t)) return input;

  return {
    ...input,
    source: t.source.toUpperCase() as TransactionInput['source'],
    needsReview: t.needsReview,
    ...(t.captureKey ? { captureKey: t.captureKey } : {}),
    ...(t.occurredAt ? { occurredAt: t.occurredAt } : {}),
  };
}

export function serverMethodId(t: Pick<Transaction, 'paymentMethodId'>): number | null {
  return t.paymentMethodId == null ? null : toServerId(t.paymentMethodId);
}
