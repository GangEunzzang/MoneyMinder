import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { toServerCategoryCode } from '@/entities/category/serverCode';
import { categoryUnsent, dropIfDeleted, onCategoryRemoved, sendCategory, useCategoryStore } from '@/entities/category/store';
import { dropMethodIfDeleted, methodUnsent, sendMethod } from '@/entities/payment-method/store';
import { recurringIdOf } from '@/entities/recurring/model';
import { sendRecurring, useRecurring } from '@/entities/recurring/store';
import {
  edited,
  era,
  forget,
  forgetByKey,
  hasEdit,
  isRefused,
  isRemovedByKey,
  onRenamed,
  registerSender,
  removedUnsaved,
  renamed,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';
import { api, ApiError, type ServerBudget, type ServerTransaction, type TransactionInput } from '@/shared/lib/api';
import { createWithKey, newClientKey } from '@/shared/lib/clientKey';
import { monthKey } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

import { type NewTransaction, SHARE_OFF, type Transaction, transactionSchema, withDefaults } from './model';
import { serverMethodId, toAppTransaction, toTransactionInput } from './serverAdapter';

type State = {
  transactions: Transaction[];
  budget: number;
  /**
   * 카테고리별 예산. 합이 총예산과 같을 필요는 없다 —
   * 일부만 정해두고 나머지는 총예산으로 관리하는 사람이 있다.
   */
  categoryBudgets: Record<string, number>;
  /** 복원 전 렌더에서 빈 화면이 깜빡이지 않도록. */
  hydrated: boolean;
  /** 서버가 발급한 예산 id. 달(YYYY-MM)마다 따로다 — 두 번째 저장부터는 생성이 아니라 수정이다. */
  budgetIds: Record<string, Record<string, number>>;
  /** 카테고리 예산을 서버에서 받지 않던 앱에서 올라왔다. 받기 전에 이 폰 것을 한 번 올린다. */
  budgetsToSend: boolean;
  /** 기기에서 지웠지만 서버 삭제를 아직 확인 못 한 서버 id. 맞출 때 다시 지우고, 그 전엔 서버 목록에서 뺀다. */
  removedIds: string[];
};

type Actions = {
  /** 만든 기록의 id 를 돌려준다. 서버가 받으면 이 id 는 서버 것으로 바뀐다. */
  add: (t: NewTransaction) => string;
  update: (id: string, patch: Partial<Omit<Transaction, 'id'>>) => void;
  remove: (id: string) => void;
  /** 자동으로 넣은 기록을 사용자가 확인했다. */
  markReviewed: (id: string) => void;
  setBudget: (n: number) => void;
  setCategoryBudget: (categoryId: string, amount: number) => void;
};

let seq = 0;

function nextId(): string {
  seq += 1;

  return `${Date.now().toString(36)}-${seq}`;
}

function toServerInput(t: Transaction) {
  return toTransactionInput(t, serverMethodId(t));
}

/** 서버에서 지운 자동기록은 다시 올리면 410 이 온다. 되살리지 않고 기기에서도 버린다. */
const GONE = 410;

/** 총액 예산은 카테고리가 없다. 서버도 categoryCode 를 비워 받는다. */
export const TOTAL_BUDGET_KEY = '__total__';

const LEDGER_VERSION = 3;

/** 맞추는 도중 지운 행은 지우기 전에 받은 서버 목록에 아직 있다. 이번 실행 동안은 되살리지 않는다. */
const removedThisSession = new Set<string>();

export const useLedger = create<State & Actions>()(
  persist(
    (set, get) => ({
      transactions: [],
      budget: 1_200_000,
      categoryBudgets: {},
      budgetIds: {},
      budgetsToSend: false,
      removedIds: [],
      hydrated: false,

      add: (input) => {
        const local = transactionSchema.parse({ ...input, id: nextId(), captureKey: input.captureKey ?? newClientKey() });
        set((s) => ({ transactions: [local, ...s.transactions] }));

        void edited('transaction', local.id);

        return local.id;
      },

      update: (id, patch) => {
        const next = transactionSchema.parse({
          ...get().transactions.find((t) => t.id === id),
          ...patch,
        });

        set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? next : t)) }));

        if (!leftToServer(next)) void edited('transaction', id);
      },

      remove: (id) => {
        const captureKey = rowOf(id)?.captureKey;
        set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }));

        forget('review', id);

        if (toServerId(id) == null) removedUnsaved('transaction', id, captureKey);
        else {
          forget('transaction', id);
          removedThisSession.add(id);
          set((s) => ({ removedIds: s.removedIds.includes(id) ? s.removedIds : [...s.removedIds, id] }));
          void removeOnServer(id);
        }
      },

      markReviewed: (id) => {
        set((s) => ({
          transactions: s.transactions.map((t) => (t.id === id ? { ...t, needsReview: false } : t)),
        }));

        if (toServerId(id)) void edited('review', id);
      },

      setBudget: (budget) => {
        set({ budget });
        saveBudget(TOTAL_BUDGET_KEY);
      },

      setCategoryBudget: (categoryId, amount) => {
        const had = get().categoryBudgets[categoryId] != null;
        set((s) => {
          const next = { ...s.categoryBudgets };
          // 0 은 "예산 없음"이다. 0원 예산을 둔 채로 두면 항상 초과로 보인다.
          if (amount > 0) next[categoryId] = amount;
          else delete next[categoryId];

          return { categoryBudgets: next };
        });

        if (amount > 0 || had) saveBudget(categoryId);
      },
    }),
    {
      name: 'moneyminder.ledger.v2',
      storage: persistStorage,
      version: LEDGER_VERSION,
      migrate: (persisted, version) => migrateLedger(persisted, version),
      partialize: ({ transactions, budget, categoryBudgets, budgetIds, budgetsToSend, removedIds }) => ({
        transactions,
        budget,
        categoryBudgets,
        budgetIds,
        budgetsToSend,
        removedIds,
      }),
      onRehydrateStorage: () => () => useLedger.setState({ hydrated: true }),
    },
  ),
);

const NOT_FOUND = 404;

/** 토큰이 아직 없거나 서버에 닿지 못하면 남겨 두고 다음 맞추기에서 다시 지운다. */
async function removeOnServer(id: string): Promise<boolean> {
  const serverId = toServerId(id);
  if (!serverId) return true;

  try {
    await api.transactions.remove(serverId);
  } catch (error) {
    if (!isRefused(error)) return false;
    // 서버가 지우지 않겠다고 했다. 다음 맞추기 때 다시 보이게 둔다.
    if (error instanceof ApiError && error.status !== NOT_FOUND && error.status !== GONE) removedThisSession.delete(id);
  }

  useLedger.setState((s) => ({ removedIds: s.removedIds.filter((r) => r !== id) }));

  return true;
}

/** 서버 삭제를 못 끝낸 행을 다시 지운다. 서버 목록을 받기 전에 부른다. */
export async function flushRemovals(): Promise<void> {
  for (const id of useLedger.getState().removedIds) await removeOnServer(id);
}

/** 기기에서 지운 행을 서버 목록에서 뺀다. 서버 삭제가 늦었거나 목록이 먼저 왔을 때 되살아나지 않게. */
export function withoutRemoved<T extends { accountId: number; captureKey?: string | null }>(rows: readonly T[]): T[] {
  const removed = new Set([...removedThisSession, ...useLedger.getState().removedIds]);

  return rows.filter((row) => !removed.has(String(row.accountId)) && !isRemovedByKey('transaction', row.captureKey));
}

/** 고친 달의 예산이다. 달이 바뀐 뒤에 보내도 그 달로 간다. */
export function budgetEditId(key: string, ym = monthKey(new Date())): string {
  return `${ym}/${key}`;
}

function saveBudget(key: string): void {
  const now = new Date();
  // 지난달에 못 보낸 것은 버린다. 기기에는 지금 금액만 있어 그 달 금액을 잘못 올리게 된다.
  forget('budget', budgetEditId(key, monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))));
  void edited('budget', budgetEditId(key, monthKey(now)));
}

/** 서버 예산은 달마다 한 행이라 처음은 생성, 다음부터는 수정이다. */
async function sendBudget(id: string, context: SendContext): Promise<Sent> {
  const [ym, key] = [id.slice(0, 7), id.slice(8)];
  const { budget, categoryBudgets, budgetIds } = useLedger.getState();
  const total = key === TOTAL_BUDGET_KEY;
  const amount = total ? budget : categoryBudgets[key];
  if (!total && !useCategoryStore.getState().categories.some((c) => c.id === key)) return undefined;
  if (amount == null) return clearBudget(ym, key, context);

  if (!total && categoryUnsent(key)) await sendCategory(key);
  if (context.stale()) return undefined;
  if (!total && categoryUnsent(key)) return { partial: true };

  const known = budgetIds[ym]?.[key];
  const [year, month] = ym.split('-').map(Number);
  const create = () => api.budgets.create(year, month, amount, total ? null : toServerCategoryCode(key));
  const saved = await (known
    ? api.budgets.update(known, amount).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === NOT_FOUND) return create();

        throw error;
      })
    : create());
  if (context.stale()) return undefined;

  const latest = useLedger.getState().budgetIds;
  useLedger.setState({ budgetIds: { [ym]: { ...latest[ym], [key]: saved.budgetId } } });

  return undefined;
}

export const budgetMonth = (b: Pick<ServerBudget, 'year' | 'month'>) => `${b.year}-${String(b.month).padStart(2, '0')}`;

/** 없앤 예산은 지운다. 앞 달에 정한 것이 있으면 그것이 이어지므로 이 달에 0 을 남긴다. */
async function clearBudget(ym: string, key: string, context: SendContext): Promise<Sent> {
  if (categoryUnsent(key)) return;

  const code = toServerCategoryCode(key);
  const rows = (await api.budgets.list()).filter((b) => b.categoryCode === code);
  if (context.stale()) return;

  const here = rows.find((b) => budgetMonth(b) === ym);
  const [before] = rows.filter((b) => budgetMonth(b) < ym).sort((a, b) => (budgetMonth(a) < budgetMonth(b) ? 1 : -1));

  if (before && before.amount > 0) {
    const [year, month] = ym.split('-').map(Number);

    await api.budgets.create(year, month, 0, code);
  } else if (here) await api.budgets.remove(here.budgetId);
  if (context.stale()) return;

  const { budgetIds } = useLedger.getState();
  const { [key]: _gone, ...ids } = budgetIds[ym] ?? {};
  useLedger.setState({ budgetIds: { ...budgetIds, [ym]: ids } });
}

registerSender('budget', {
  send: sendBudget,
  exists: (id) => useLedger.getState().budgetIds[id.slice(0, 7)]?.[id.slice(8)] != null,
});

/**
 * 이번 달 고정지출 자동기록은 올리지 않는다. 방금 올린 고정지출에는 서버 도장이 없어서
 * 서버가 같은 달을 다시 기록한다 — 기기 것까지 올리면 두 건이 된다.
 */
export function settledByServer(t: Pick<Transaction, 'source' | 'date'>, thisMonth: string): boolean {
  return t.source === 'recurring' && t.date.startsWith(thisMonth);
}

/** 예전 앱이 회차 열쇠 없이 대신 적은 이번 달 고정지출. 사용자가 되돌린 것은 보낼 목록에 있어 가려진다. */
export function leftToServer(t: Transaction): boolean {
  return (
    toServerId(t.id) == null && !t.captureKey && settledByServer(t, monthKey(new Date())) && !hasEdit('transaction', t.id)
  );
}

/** 회차 열쇠가 가리키는 고정지출이 아직 서버에 없는가. */
function unsentRecurring(t: Transaction): string | null {
  const id = recurringIdOf(t.captureKey);

  return id && toServerId(id) == null && useRecurring.getState().items.some((r) => r.id === id) ? id : null;
}

const rowOf = (id: string) => useLedger.getState().transactions.find((t) => t.id === id);

function replaceRow(id: string, next: Transaction | null): void {
  useLedger.setState((s) => ({
    transactions: next
      ? s.transactions.map((t) => (t.id === id ? next : t))
      : s.transactions.filter((t) => t.id !== id),
  }));
}

const missesRef = (t: Transaction) => categoryUnsent(t.categoryId) || methodUnsent(t.paymentMethodId);

function refsAfter(partial: boolean, id: string): Sent {
  const row = rowOf(id);

  return { partial, again: partial && row != null && !missesRef(row) };
}

/** 다른 기기에서 지운 카테고리 · 결제수단을 물고 가면 서버가 거절한다. 그것만 떼고 다시 보낸다. */
async function deliver(
  t: Transaction,
  call: (input: TransactionInput) => Promise<ServerTransaction>,
): Promise<ServerTransaction> {
  try {
    return await call(toServerInput(t));
  } catch (error) {
    if (!isRefused(error) || (error instanceof ApiError && error.status === GONE)) throw error;

    const category = await dropIfDeleted(t.categoryId);
    const method = await dropMethodIfDeleted(t.paymentMethodId);
    if (!category && !method) throw error;

    return call(toTransactionInput(t, method ? null : serverMethodId(t)));
  }
}

const LISTING_MS = 10_000;

/** 밀린 것마다 목록을 다시 받지 않는다. 답을 잃은 뒤에는 새로 받아야 그 기록이 보인다. */
let listing: { at: number; era: number; rows: Promise<ServerTransaction[]> } | null = null;

/** 키 없이 적던 앱이 답을 잃은 기록을 서버에서 찾아 잇는다. 키가 있는 것은 서버가 가린다. */
async function adopt(t: Transaction): Promise<ServerTransaction | null> {
  if (t.captureKey) return null;

  if (!listing || listing.era !== era() || Date.now() - listing.at > LISTING_MS) {
    listing = { at: Date.now(), era: era(), rows: api.transactions.listAll() };
  }

  const input = toServerInput(t);

  return (
    withoutRemoved(await listing.rows).find(
      (row) =>
        row.amount === input.amount &&
        row.transactionDate === input.transactionDate &&
        row.categoryCode === input.categoryCode &&
        !row.captureKey &&
        row.paymentMethodId === input.paymentMethodId &&
        (row.merchant ?? '') === input.merchant &&
        (row.memo ?? '') === input.memo &&
        !rowOf(String(row.accountId)),
    ) ?? null
  );
}

async function sendTransaction(id: string, context: SendContext): Promise<Sent> {
  const wanted = rowOf(id);
  if (!wanted) return undefined;

  if (categoryUnsent(wanted.categoryId)) await sendCategory(wanted.categoryId);
  if (methodUnsent(wanted.paymentMethodId)) await sendMethod(wanted.paymentMethodId!);
  const recurringId = unsentRecurring(wanted);
  if (recurringId && (await sendRecurring(recurringId)) === 'offline') throw new Error('고정지출을 아직 올리지 못했어요');
  if (context.stale()) return undefined;

  const sent = rowOf(id);
  if (!sent) return undefined;

  const partial = missesRef(sent);
  const serverId = toServerId(id);

  if (serverId) {
    await deliver(sent, (input) => api.transactions.update(serverId, input));

    return refsAfter(partial, id);
  }

  let saved;

  try {
    saved = context.tried ? await adopt(sent) : null;
    if (context.stale()) return undefined;
    if (!saved) {
      const keyed = sent.captureKey ? sent : { ...sent, captureKey: newClientKey() };

      if (keyed !== sent) replaceRow(id, keyed);
      if (partial) context.incomplete();
      saved = await deliver(keyed, (input) => createWithKey(() => api.transactions.create(input)));
    }
  } catch (error) {
    listing = null;
    if (!context.stale() && error instanceof ApiError && error.status === GONE) {
      replaceRow(id, null);

      return undefined;
    }

    throw error;
  }

  if (context.stale()) return undefined;

  const current = rowOf(id);
  const newId = String(saved.accountId);

  if (!current) {
    // 답을 기다리는 사이 지웠다.
    forgetByKey('transaction', saved.captureKey);
    removedThisSession.add(newId);
    useLedger.setState((s) => ({ removedIds: [...s.removedIds, newId] }));
    void removeOnServer(newId);

    return undefined;
  }

  const asWritten = context.changed() || partial;
  const next: Transaction = asWritten
    ? { ...current, id: newId }
    : {
        ...toAppTransaction(saved),
        captureKey: current.captureKey,
        needsReview: current.needsReview,
        pendingShareGroupId: current.pendingShareGroupId,
      };

  // 같은 결제 알림이면 서버가 있던 행을 돌려준다. 그 행이 벌써 목록에 있을 수 있다.
  renamed('transaction', id, newId);
  replaceRow(id, rowOf(newId) ? null : next);

  if ((saved.needsReview ?? false) && !current.needsReview) void edited('review', newId);
  if (current.pendingShareGroupId) void settleShare(newId);

  return refsAfter(partial, newId);
}

/** 서버 목록은 올라온 순서다. 먼저 적은 것부터 올려야 새 기록이 위에 남는다. */
function oldestFirst(ids: string[]): string[] {
  const at = new Map(useLedger.getState().transactions.map((t, i) => [t.id, i]));

  return [...ids].sort((a, b) => (at.get(b) ?? -1) - (at.get(a) ?? -1));
}

registerSender('transaction', {
  send: sendTransaction,
  removeByKey: (captureKey) => api.transactions.cancelCapture({ captureKey }),
  order: oldestFirst,
});
registerSender('review', {
  send: async (id) => {
    const serverId = toServerId(id);

    if (serverId && rowOf(id)) await api.transactions.markReviewed(serverId);
  },
});

onRenamed((kind, from, to) => {
  if (kind !== 'recurring') return;

  useLedger.setState((s) => ({
    transactions: s.transactions.map((t) =>
      recurringIdOf(t.captureKey) === from ? { ...t, captureKey: t.captureKey!.replace(from, to) } : t,
    ),
  }));
});

onRenamed((kind, from, to) => {
  if (kind !== 'method') return;

  const holding = useLedger.getState().transactions.filter((t) => t.paymentMethodId === from);
  if (holding.length === 0) return;

  useLedger.setState((s) => ({
    transactions: s.transactions.map((t) => (t.paymentMethodId === from ? { ...t, paymentMethodId: to } : t)),
  }));
  holding.filter((t) => toServerId(t.id)).forEach((t) => void edited('transaction', t.id));
});

onCategoryRemoved((id) => {
  const { [id]: budget, ...categoryBudgets } = useLedger.getState().categoryBudgets;

  if (budget != null) forget('budget', budgetEditId(id));
  useLedger.setState((s) => ({
    categoryBudgets,
    transactions: s.transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: 'etc' } : t)),
  }));
});

/** 서버에 닿지 못했으면 다음에 다시 한다. 서버가 거절했으면(확인 필요 · 나간 그룹) 그만둔다. */
async function settleShare(id: string): Promise<void> {
  const row = useLedger.getState().transactions.find((t) => t.id === id);
  const serverId = toServerId(id);
  const pending = row?.pendingShareGroupId;
  if (!serverId || !pending) return;

  try {
    if (pending === SHARE_OFF) await api.sharing.unshareRecord(serverId);
    else await api.sharing.shareRecord(serverId, Number(pending));
  } catch (error) {
    if (!isRefused(error)) return;
  }

  useLedger.setState((s) => ({
    transactions: s.transactions.map((t) => (t.id === id ? { ...t, pendingShareGroupId: null } : t)),
  }));
}

export async function settlePendingShares(): Promise<void> {
  const waiting = useLedger
    .getState()
    .transactions.filter((t) => t.pendingShareGroupId && toServerId(t.id) != null)
    .map((t) => t.id);

  for (const id of waiting) await settleShare(id);
}

/**
 * 결제 알림 자동기록 전에 저장된 거래에는 출처·확인 여부가 없다. 기본값을 채워 넣는다.
 * 읽지 못하는 행은 버린다 — 깨진 행 하나가 내역 전체를 못 그리게 두지 않는다.
 */
export function migrateLedger(persisted: unknown, version = LEDGER_VERSION): unknown {
  const state = (persisted ?? {}) as { transactions?: unknown[] };

  return {
    ...state,
    // 달 구분 없이 저장된 예산 id 는 어느 달 것인지 알 수 없다. 버리면 다음 맞추기 때 다시 받는다.
    ...(version < 2 ? { budgetIds: {} } : {}),
    ...(version < 3 ? { budgetsToSend: true } : {}),
    transactions: (state.transactions ?? [])
      .map(withDefaults)
      .filter((t): t is Transaction => t != null),
  };
}
