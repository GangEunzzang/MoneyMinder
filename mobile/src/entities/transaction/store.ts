import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { toServerCategoryCode } from '@/entities/category/serverCode';
import { api, ApiError } from '@/shared/lib/api';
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

const LEDGER_VERSION = 2;

/** 서버 id 를 기다리는 사이 고치거나 지운 행. 응답이 오면 그 일을 서버에 다시 한다. */
const creating = new Set<string>();
const editedMeanwhile = new Set<string>();
const removedMeanwhile = new Set<string>();
/** 맞추는 도중 지운 행은 지우기 전에 받은 서버 목록에 아직 있다. 이번 실행 동안은 되살리지 않는다. */
const removedThisSession = new Set<string>();

export const useLedger = create<State & Actions>()(
  persist(
    (set, get) => ({
      transactions: [],
      budget: 1_200_000,
      categoryBudgets: {},
      budgetIds: {},
      removedIds: [],
      hydrated: false,

      add: (input) => {
        const local = transactionSchema.parse({ ...input, id: nextId() });
        set((s) => ({ transactions: [local, ...s.transactions] }));
        creating.add(local.id);

        // 화면은 이미 그려졌다. 서버 응답이 오면 id 만 서버 것으로 바꾼다.
        api.transactions
          .create(toServerInput(local))
          .then((saved) => {
            if (removedMeanwhile.has(local.id)) {
              api.transactions.remove(saved.accountId).catch(() => undefined);

              return;
            }

            const current = get().transactions.find((t) => t.id === local.id);
            if (!current) return;

            const id = String(saved.accountId);
            const edited = editedMeanwhile.has(local.id);
            const next = edited
              ? { ...current, id }
              : { ...toAppTransaction(saved), captureKey: local.captureKey, needsReview: current.needsReview };
            // 응답을 기다리는 사이 사용자가 확인을 끝냈으면 그 결정을 서버에도 남긴다.
            const reviewedMeanwhile = (saved.needsReview ?? false) && !current.needsReview;

            set((s) => ({
              transactions: s.transactions.map((t) => (t.id === local.id ? next : t)),
            }));

            if (edited) api.transactions.update(saved.accountId, toServerInput(next)).catch(() => undefined);
            if (reviewedMeanwhile) api.transactions.markReviewed(saved.accountId).catch(() => undefined);
            if (current.pendingShareGroupId) {
              set((s) => ({
                transactions: s.transactions.map((t) =>
                  t.id === id ? { ...t, pendingShareGroupId: current.pendingShareGroupId } : t,
                ),
              }));
              void settleShare(id);
            }
          })
          .catch((error: unknown) => {
            if (error instanceof ApiError && error.status === GONE) {
              set((s) => ({ transactions: s.transactions.filter((t) => t.id !== local.id) }));
            }
          })
          .finally(() => {
            creating.delete(local.id);
            editedMeanwhile.delete(local.id);
            removedMeanwhile.delete(local.id);
          });

        return local.id;
      },

      update: (id, patch) => {
        const next = transactionSchema.parse({
          ...get().transactions.find((t) => t.id === id),
          ...patch,
        });

        set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? next : t)) }));

        const serverId = toServerId(id);
        if (serverId) api.transactions.update(serverId, toServerInput(next)).catch(() => undefined);
        else if (creating.has(id)) editedMeanwhile.add(id);
      },

      remove: (id) => {
        set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }));

        const serverId = toServerId(id);
        if (serverId) {
          removedThisSession.add(id);
          set((s) => ({ removedIds: s.removedIds.includes(id) ? s.removedIds : [...s.removedIds, id] }));
          void removeOnServer(id);
        } else if (creating.has(id)) removedMeanwhile.add(id);
      },

      markReviewed: (id) => {
        set((s) => ({
          transactions: s.transactions.map((t) => (t.id === id ? { ...t, needsReview: false } : t)),
        }));

        const serverId = toServerId(id);
        if (serverId) api.transactions.markReviewed(serverId).catch(() => undefined);
      },

      setBudget: (budget) => {
        set({ budget });
        saveBudget(get, set, TOTAL_BUDGET_KEY, null, budget);
      },

      setCategoryBudget: (categoryId, amount) => {
        set((s) => {
          const next = { ...s.categoryBudgets };
          // 0 은 "예산 없음"이다. 0원 예산을 둔 채로 두면 항상 초과로 보인다.
          if (amount > 0) next[categoryId] = amount;
          else delete next[categoryId];

          return { categoryBudgets: next };
        });

        if (amount > 0) {
          saveBudget(get, set, categoryId, toServerCategoryCode(categoryId), amount);
        }
      },
    }),
    {
      name: 'moneyminder.ledger.v2',
      storage: persistStorage,
      version: LEDGER_VERSION,
      migrate: (persisted, version) => migrateLedger(persisted, version),
      partialize: ({ transactions, budget, categoryBudgets, budgetIds, removedIds }) => ({
        transactions,
        budget,
        categoryBudgets,
        budgetIds,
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
    if (!(error instanceof ApiError && (error.status === NOT_FOUND || error.status === GONE))) return false;
  }

  useLedger.setState((s) => ({ removedIds: s.removedIds.filter((r) => r !== id) }));

  return true;
}

/** 서버 삭제를 못 끝낸 행을 다시 지운다. 서버 목록을 받기 전에 부른다. */
export async function flushRemovals(): Promise<void> {
  for (const id of useLedger.getState().removedIds) await removeOnServer(id);
}

/** 기기에서 지운 행을 서버 목록에서 뺀다. 서버 삭제가 늦었거나 목록이 먼저 왔을 때 되살아나지 않게. */
export function withoutRemoved<T extends { accountId: number }>(rows: readonly T[]): T[] {
  const removed = new Set([...removedThisSession, ...useLedger.getState().removedIds]);

  return rows.filter((row) => !removed.has(String(row.accountId)));
}

/** 서버 예산은 달마다 한 행이라 처음은 생성, 다음부터는 수정이다. */
function saveBudget(
  get: () => State & Actions,
  set: (partial: Partial<State>) => void,
  key: string,
  categoryCode: string | null,
  amount: number,
): void {
  const now = new Date();
  const ym = monthKey(now);
  const existing = get().budgetIds[ym]?.[key];

  const request = existing
    ? api.budgets.update(existing, amount)
    : api.budgets.create(now.getFullYear(), now.getMonth() + 1, amount, categoryCode);

  request
    .then((saved) =>
      set({ budgetIds: { [ym]: { ...get().budgetIds[ym], [key]: saved.budgetId } } }),
    )
    .catch(() => undefined);
}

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
    if (!(error instanceof ApiError)) return;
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
    transactions: (state.transactions ?? [])
      .map(withDefaults)
      .filter((t): t is Transaction => t != null),
  };
}
