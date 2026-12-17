import { useEffect } from 'react';

import { toAppCategory } from '@/entities/category/serverAdapter';
import { useCategoryStore } from '@/entities/category/store';
import { type Category, SEED_CATEGORIES } from '@/entities/category/model';
import { isDefaultCategory } from '@/entities/category/serverCode';
import { toAppMission } from '@/entities/mission/serverAdapter';
import { useMissions } from '@/entities/mission/store';
import { toAppPaymentMethod } from '@/entities/payment-method/serverAdapter';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { toAppRecurring } from '@/entities/recurring/serverAdapter';
import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { mergeServerTransactions, serverMethodId } from '@/entities/transaction/serverAdapter';
import {
  flushRemovals,
  settlePendingShares,
  TOTAL_BUDGET_KEY,
  useLedger,
  withoutRemoved,
} from '@/entities/transaction/store';
import {
  pushRows,
  replaceWithServer,
  unsaved,
  withPushed,
} from '@/features/sync/model/captured';
import { enterAsGuest } from '@/entities/session/guestCredential';
import { uploadLocalData, uploadPending } from '@/features/sync/model/upload';
import {
  api,
  ApiError,
  setAccessToken,
  type ServerBudget,
  type ServerCategory,
} from '@/shared/lib/api';
import { monthKey } from '@/shared/lib/format';

/**
 * 앱을 열 때 서버와 한 번 맞춘다. 서버가 없으면 로컬 데이터로 계속 간다 —
 * 연결 실패가 화면을 막지 않는 것이 지금 구조의 전제다.
 * 막혀 있다가 풀리면 그때 맞춘다.
 */
export type AccountConnection = { kind: 'guest' | 'social' | 'expired' | 'signedOut'; provider?: string };

const asGuest = async (): Promise<AccountConnection> => ({ kind: 'guest' });

/** 로그인한 계정이 있으면 그 토큰이 이미 실려 있다. 없으면 게스트로 들어간다. */
async function enter(connection: AccountConnection): Promise<string> {
  if (connection.kind === 'social') {
    useSession.getState().setAccount({ kind: 'social', provider: connection.provider });

    return '소셜 계정';
  }

  setAccessToken(await enterAsGuest());
  useSession.getState().setAccount({ kind: 'guest' });

  return '게스트';
}

export function useServerSync(
  allowed = true,
  connect: () => Promise<AccountConnection> = asGuest,
): void {
  const epoch = useSession((s) => s.epoch);

  useEffect(() => {
    if (!allowed) return undefined;

    let cancelled = false;

    (async () => {
      useSession.getState().setConnecting();

      try {
        const connection = await connect();
        if (cancelled) return;

        // 로그인했던 기기를 게스트로 내려 보내면 기록이 두 계정으로 갈린다.
        if (connection.kind === 'expired' || connection.kind === 'signedOut') {
          useSession.getState().setAccount({ kind: connection.kind, provider: connection.provider });
          useSession.getState().setOffline('다시 로그인해 주세요');

          return;
        }

        const label = await enter(connection);
        if (cancelled) return;

        // 밀린 고정지출은 서버가 기록한다. 목록을 받기 전에 해야 그 거래와 이번 달 도장이 함께 온다.
        await api.recurrings.runAutoRecord().catch(() => undefined);
        // 토큰을 받기 전에 지운 행은 서버에 닿지 못했다. 목록을 받기 전에 지워야 되살아나지 않는다.
        await flushRemovals();
        if (cancelled) return;

        const now = new Date();
        const [transactions, paymentMethods, recurrings, missions, budgets, categories] =
          await Promise.all([
            api.transactions.listAll(),
            api.paymentMethods.list(),
            api.recurrings.list(),
            api.missions.list(),
            api.budgets.list(now.getFullYear(), now.getMonth() + 1),
            api.categories.list(),
          ]);
        if (cancelled) return;

        const serverEmpty =
          transactions.length === 0 &&
          paymentMethods.length === 0 &&
          recurrings.length === 0 &&
          missions.length === 0 &&
          budgets.length === 0;

        // 로그인 전에 로컬에만 쌓인 것이 있으면 그것부터 올린다. 안 하면 첫 로그인에 기록이 사라진 것처럼 보인다.
        if (serverEmpty || (await uploadPending())) {
          await uploadLocalData();
          if (cancelled) return;

          useSession.getState().setConnected(label, new Date().toISOString());

          return;
        }

        // 거래보다 먼저다. 거래의 categoryCode 를 여기서 등록한 코드로 되찾는다.
        applyCategories(categories);

        // 서버 id 가 없는 행을 먼저 올린다. 안 하면 아래에서 서버 목록으로 덮여 사라진다.
        const local = useLedger.getState().transactions;
        const pushed = await pushRows(
          unsaved(local, monthKey(now)),
          api.transactions.create,
          serverMethodId,
        );
        if (cancelled) return;

        const server = mergeServerTransactions(
          local,
          withPushed(withoutRemoved(transactions), pushed.saved),
          pushed.keyById,
        ).map((t) => (pushed.shareById.has(t.id) ? { ...t, pendingShareGroupId: pushed.shareById.get(t.id)! } : t));

        useLedger.setState((s) => ({
          transactions: replaceWithServer(s.transactions, local, pushed.kept, server),
        }));
        void settlePendingShares();

        if (paymentMethods.length > 0) {
          usePaymentMethods.setState({ methods: paymentMethods.map(toAppPaymentMethod) });
        }

        if (recurrings.length > 0) {
          useRecurring.setState({ items: recurrings.map((r) => toAppRecurring(r)) });
        }

        if (missions.length > 0) {
          const active = missions.filter((m) => m.status === 'ACTIVE').map(toAppMission);
          const noSpend = active.find((m) => m.id === 'no-spend');

          useMissions.setState({
            active,
            serverIds: Object.fromEntries(missions.map((m) => [m.missionCode, m.missionId])),
            ...(noSpend ? { weeklyGoal: noSpend.target } : {}),
          });
        }

        applyBudgets(budgets, monthKey(now));

        useSession.getState().setConnected(label, new Date().toISOString());
      } catch (error) {
        if (cancelled) return;

        const message =
          error instanceof ApiError
            ? `${error.status} ${error.message}`
            : error instanceof Error
              ? error.message
              : '알 수 없는 오류';

        useSession.getState().setOffline(message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [allowed, connect, epoch]);
}

/**
 * 서버에 올라간 내 카테고리로 목록을 맞춘다. 기본 카테고리는 서버 기본 코드와 1:1 이라 기기의 것을 그대로 둔다.
 * 아직 못 올린 내 카테고리도 남긴다 — 지우면 그 카테고리의 기록이 기타로 보인다.
 */
export function applyCategories(server: ServerCategory[]): void {
  const { categories: local, server: linked } = useCategoryStore.getState();
  const idByCode = new Map(
    Object.entries(linked)
      .filter(([id]) => !isDefaultCategory(id))
      .map(([id, ref]) => [ref.code, id]),
  );

  const defaults = local.filter((c) => isDefaultCategory(c.id));
  // 기본 카테고리까지 서버에서 받아 온 기기는 기본 카테고리가 하나도 없다. 서버가 그 사본을 기본 카테고리로 합쳤다.
  const categories: Category[] = defaults.length > 0 ? defaults : [...SEED_CATEGORIES];
  const next: Record<string, { id: number; code: string }> = {};

  for (const category of server.filter((c) => c.isCustom)) {
    // 이 기기에서 올린 것은 로컬 id 를 지킨다. 거래가 그 id 를 참조하고 있다.
    const id = idByCode.get(category.categoryCode) ?? `s${category.categoryId}`;

    categories.push(toAppCategory(category, id));
    next[id] = { id: category.categoryId, code: category.categoryCode };
  }

  const unsent = local.filter((c) => !isDefaultCategory(c.id) && linked[c.id] == null);

  useCategoryStore.setState({ categories: [...categories, ...unsent], server: next });
}

/** 카테고리 없는 행이 그 달 총액이고, 나머지가 카테고리별 한도다. */
function applyBudgets(budgets: ServerBudget[], ym: string): void {
  if (budgets.length === 0) return;

  const total = budgets.find((b) => b.categoryCode == null);
  const byCategory = budgets.filter((b) => b.categoryCode != null);

  useLedger.setState((s) => ({
    budget: total ? total.amount : s.budget,
    budgetIds: {
      [ym]: Object.fromEntries([
        ...(total ? [[TOTAL_BUDGET_KEY, total.budgetId] as const] : []),
        ...byCategory.map((b) => [b.categoryCode as string, b.budgetId] as const),
      ]),
    },
  }));
}
