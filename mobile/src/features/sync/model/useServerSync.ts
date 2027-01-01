import { useEffect } from 'react';
import { AppState } from 'react-native';

import { type Category, SEED_CATEGORIES } from '@/entities/category/model';
import { toAppCategory } from '@/entities/category/serverAdapter';
import { findAppCategoryId, isDefaultCategory, toServerCategoryCode } from '@/entities/category/serverCode';
import { useCategoryStore } from '@/entities/category/store';
import { fromMarkIds, markIds, REMINDER_ID, toMarkId } from '@/entities/mission/marks';
import { toAppMission } from '@/entities/mission/serverAdapter';
import { SEED_MISSION_ID, useMissions } from '@/entities/mission/store';
import { toAppPaymentMethod } from '@/entities/payment-method/serverAdapter';
import { isSeedMethod, usePaymentMethods } from '@/entities/payment-method/store';
import { recurringIdOf } from '@/entities/recurring/model';
import { toAppRecurring } from '@/entities/recurring/serverAdapter';
import { isSeedRecurring, useRecurring } from '@/entities/recurring/store';
import { enterAsGuest } from '@/entities/session/guestCredential';
import { claimRecords, detachFromServer, detachStrayMethods, hasServerRows, recordsHydrated } from '@/entities/session/records';
import { useSession } from '@/entities/session/store';
import type { Transaction } from '@/entities/transaction/model';
import { mergeServerTransactions } from '@/entities/transaction/serverAdapter';
import {
  budgetEditId,
  budgetMonth,
  leftToServer,
  settlePendingShares,
  TOTAL_BUDGET_KEY,
  useLedger,
  withoutRemoved,
} from '@/entities/transaction/store';
import { era, hasEdit, isRemoved, isRemovedByKey, keepsMine, moment, reconcile, useUnsent, wasTried } from '@/entities/unsent/store';
import { flushAll, waitingCount } from '@/features/sync/model/flush';
import { matchNickname } from '@/features/sync/model/nickname';
import { queueLeftovers, takeLegacyPending } from '@/features/sync/model/queue';
import {
  api,
  ApiError,
  getAccessToken,
  type ServerBudget,
  type ServerCategory,
  type ServerMission,
  type ServerMissionMark,
  type ServerPaymentMethod,
  type ServerRecurring,
  type ServerTransaction,
  setAccessToken,
} from '@/shared/lib/api';
import { monthKey } from '@/shared/lib/format';

/**
 * 앱을 열 때 서버와 한 번 맞춘다. 서버가 없으면 로컬 데이터로 계속 간다 —
 * 연결 실패가 화면을 막지 않는 것이 지금 구조의 전제다.
 * 막혀 있다가 풀리면 그때 맞춘다.
 */
export type AccountConnection = { kind: 'guest' | 'social' | 'expired' | 'signedOut'; provider?: string };

const asGuest = async (): Promise<AccountConnection> => ({ kind: 'guest' });

/** 맞추는 사이 로그아웃해 기기를 비웠다. 받아 둔 목록을 되돌려 넣지 않는다. */
function emptied(started: number): boolean {
  if (started === era()) return false;

  useSession.getState().setOffline('다시 로그인해 주세요');

  return true;
}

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

  useResumeSync();

  useEffect(() => {
    if (!allowed) return undefined;

    let cancelled = false;

    (async () => {
      useSession.getState().setConnecting();

      try {
        await recordsHydrated();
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

        const newcomer = useUnsent.getState().owner == null;
        claimRecords(getAccessToken(), connection.kind === 'guest');
        let started = era();
        const over = () => cancelled || emptied(started);

        const synced = hasServerRows();
        const legacy = await takeLegacyPending();
        // 한 번도 맞춘 적 없는 폰이 빈 계정에 붙었으면 처음부터 있던 것까지 올린다.
        const asks = !synced || (newcomer && connection.kind === 'guest');
        const empty = asks && isEmpty(await fetchBook());
        if (over()) return;

        // 주인을 적어 두지 않던 앱이 올린 기기 계정이 서버에서 사라졌다.
        if (empty && synced) {
          detachFromServer();
          started = era();
        }
        // 예전 앱이 다른 계정에서 받은 번호를 쥐고 있으면 서버가 그 기록을 거절한다.
        if (newcomer && synced && !empty) detachStrayMethods(await api.paymentMethods.list());
        if (over()) return;
        queueLeftovers({ seeds: legacy || empty, tried: legacy || !empty });
        // 목록을 받기 전에 보내야 서버 목록이 이 폰에서 고친 것까지 담는다.
        await flushAll();
        if (over()) return;

        // 밀린 고정지출은 서버가 기록한다. 목록을 받기 전에 해야 그 거래와 이번 달 도장이 함께 온다.
        const settled = await api.recurrings.runAutoRecord().then(
          () => true,
          () => false,
        );
        if (over()) return;

        const since = moment();
        const book = await fetchBook();
        if (over()) return;

        applyBook(book, since, settled);
        void settlePendingShares();
        void matchNickname();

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

const RESUME_KINDS = ['guest', 'social', 'unknown'];

/** 앱으로 돌아왔을 때 끊겨 있었으면 다시 맞추고, 못 보낸 것만 있으면 그것을 보낸다. */
function useResumeSync(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;

      const { status, account, resync } = useSession.getState();

      if (status === 'offline' && RESUME_KINDS.includes(account.kind)) resync();
      else if (status === 'connected' && waitingCount() > 0) void flushAll();
    });

    return () => subscription?.remove();
  }, []);
}

type Book = {
  transactions: ServerTransaction[];
  paymentMethods: ServerPaymentMethod[];
  recurrings: ServerRecurring[];
  missions: ServerMission[];
  budgets: ServerBudget[];
  categories: ServerCategory[];
  marks: ServerMissionMark[];
  remindHour: number | null;
};

async function fetchBook(): Promise<Book> {
  const [transactions, paymentMethods, recurrings, missions, budgets, categories, marks, reminder] = await Promise.all([
    api.transactions.listAll(),
    api.paymentMethods.list(),
    api.recurrings.list(),
    api.missions.list(),
    api.budgets.list(),
    api.categories.list(),
    api.missionMarks.list(),
    api.missionReminders.find(),
  ]);

  return {
    transactions,
    paymentMethods,
    recurrings,
    missions,
    budgets,
    categories,
    marks,
    remindHour: reminder?.remindHour ?? null,
  };
}

function isEmpty(book: Book): boolean {
  const { categories, transactions, paymentMethods, recurrings, missions, budgets } = book;

  return [transactions, paymentMethods, recurrings, missions, budgets].every((rows) => rows.length === 0) && !categories.some((c) => c.isCustom);
}

/** 처음부터 있던 예시는 빈 계정에만 올린다. 이미 쓰던 계정에서는 서버에 없으면 지운 것이다. */
function applyBook(book: Book, since: number, settled: boolean): void {
  // 거래보다 먼저다. 거래의 categoryCode 를 여기서 등록한 코드로 되찾는다.
  applyCategories(book.categories, since);

  const thisMonth = monthKey(new Date());
  const local = useLedger.getState().transactions;
  const recorded = new Set(book.transactions.map((t) => t.captureKey));
  const transactions = reconcile(
    'transaction',
    mergeServerTransactions(local, withoutRemoved(book.transactions)).map((t) =>
      // 확인했다고 아직 못 알렸다.
      keepsMine('review', t.id, since) ? { ...t, needsReview: false } : t,
    ),
    local,
    since,
    // 이번 달 고정지출은 방금 서버가 기록했다.
    (t) => (!settled || !leftToServer(t)) && !(recurringIdOf(t.captureKey) && recorded.has(t.captureKey)),
    sameRecord,
  );
  useLedger.setState({ transactions: [...transactions.extra, ...transactions.rows] });

  const methods = reconcile(
    'method',
    book.paymentMethods.map(toAppPaymentMethod),
    usePaymentMethods.getState().methods,
    since,
    (m) => !isSeedMethod(m.id) || hasEdit('method', m.id),
    (a, b) => a.kind === b.kind && a.name.trim() === b.name.trim(),
  );
  usePaymentMethods.setState({ methods: [...methods.rows, ...methods.extra] });

  const recurrings = reconcile(
    'recurring',
    book.recurrings.map((r) => toAppRecurring(r)),
    useRecurring.getState().items,
    since,
    (r) => !isSeedRecurring(r.id) || hasEdit('recurring', r.id),
    (a, b) => a.name.trim() === b.name.trim() && a.amount === b.amount && a.cycleDay === b.cycleDay,
  );
  useRecurring.setState({ items: [...recurrings.rows, ...recurrings.extra] });

  applyMissions(book.missions, since);
  applyMarks(book.marks, book.remindHour, since);
  applyBudgets(book.budgets, thisMonth, since);
}

function applyMissions(server: ServerMission[], since: number): void {
  const { active: local } = useMissions.getState();
  const running = server.filter((m) => m.status === 'ACTIVE' && !isRemoved('mission', String(m.missionId)));
  const mine = (id: string) => (keepsMine('mission', id, since) ? local.find((m) => m.id === id) : undefined);

  const rows = running.flatMap((m) => {
    if (!keepsMine('mission', m.missionCode, since)) return [toAppMission(m)];

    return mine(m.missionCode) ?? [];
  });
  const extra = local.filter(
    (m) =>
      !running.some((r) => r.missionCode === m.id) && keepsMine('mission', m.id, since),
  );
  const active = [...rows, ...extra];
  const noSpend = active.find((m) => m.id === SEED_MISSION_ID);

  useMissions.setState((s) => ({
    active,
    serverIds: {
      ...Object.fromEntries(Object.entries(s.serverIds).filter(([id]) => keepsMine('mission', id, since))),
      ...Object.fromEntries(
        running.filter((m) => active.some((a) => a.id === m.missionCode)).map((m) => [m.missionCode, m.missionId]),
      ),
    },
    ...(noSpend ? { weeklyGoal: noSpend.target } : {}),
  }));
}

/** 확인 · 축하 · 배지 · 리마인더 시각. 못 올린 것은 기기 것을 지킨다. */
function applyMarks(server: ServerMissionMark[], remindHour: number | null, since: number): void {
  const mine = (id: string) => keepsMine('mark', id, since);

  useMissions.setState((s) => {
    const marks = fromMarkIds([
      ...server.map(toMarkId).filter((id) => !mine(id)),
      ...markIds(s).filter(mine),
    ]);

    return {
      ...marks,
      // 다른 폰에서 받은 배지는 거기서 축하했다.
      seenBadges: [...new Set([...s.seenBadges, ...marks.badges.filter((id) => !s.badges.includes(id))])],
      ...(remindHour == null || mine(REMINDER_ID) ? {} : { remindHour }),
      marksSynced: true,
    };
  });
}

/**
 * 서버에 올라간 내 카테고리로 목록을 맞춘다. 기본 카테고리는 서버 기본 코드와 1:1 이라 기기의 것을 그대로 둔다.
 * 아직 못 올린 내 카테고리도 남긴다 — 지우면 그 카테고리의 기록이 기타로 보인다.
 */
export function applyCategories(server: ServerCategory[], since = moment()): void {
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
  // 답만 잃은 것은 서버에도 있다. 다음에 보낼 때 이을 수 있게 서버 것을 잠시 감춘다.
  const unlinked = local.filter((c) => linked[c.id] == null);
  const keys = new Set(unlinked.map((c) => c.clientKey));
  const unanswered = unlinked.filter((c) => !c.clientKey && wasTried('category', c.id));
  const removedHere = (c: ServerCategory) =>
    isRemoved('category', String(c.categoryId)) || isRemovedByKey('category', c.clientKey);

  for (const category of server.filter((c) => c.isCustom && !removedHere(c))) {
    // 이 기기에서 올린 것은 로컬 id 를 지킨다. 거래가 그 id 를 참조하고 있다.
    const known = idByCode.get(category.categoryCode);
    if (!known && category.clientKey && keys.has(category.clientKey)) continue;

    const at = known
      ? -1
      : unanswered.findIndex(
          (c) => c.label.trim() === category.categoryName.trim() && !!c.income === (category.categoryType === 'INCOME'),
        );
    if (at >= 0) {
      unanswered.splice(at, 1);
      continue;
    }

    const id = known ?? `s${category.categoryId}`;

    const mine = keepsMine('category', id, since) ? local.find((c) => c.id === id) : undefined;

    categories.push(mine ?? toAppCategory(category, id));
    next[id] = { id: category.categoryId, code: category.categoryCode };
  }

  const unsent = local.filter(
    (c) => !isDefaultCategory(c.id) && !next[c.id] && (linked[c.id] == null || keepsMine('category', c.id, since)),
  );
  const links = Object.fromEntries(unsent.filter((c) => linked[c.id]).map((c) => [c.id, linked[c.id]]));

  useCategoryStore.setState({ categories: [...categories, ...unsent], server: { ...links, ...next } });
}

const sameRecord = (a: Transaction, b: Transaction) =>
  a.amount === b.amount &&
  a.date === b.date &&
  a.type === b.type &&
  a.categoryId === b.categoryId &&
  a.paymentMethodId === b.paymentMethodId &&
  a.merchant === b.merchant &&
  a.memo === b.memo;

/**
 * 카테고리 없는 행이 총액이고 나머지가 카테고리별 한도다. 이번 달에 정한 것이 없으면 앞 달 것을 이어 쓴다.
 * 0 원은 그 달부터 없앤 것이다.
 */
function applyBudgets(budgets: ServerBudget[], ym: string, since: number): void {
  const latest = new Map<string, ServerBudget>();
  const ids: Record<string, number> = {};

  for (const row of budgets) {
    const key = row.categoryCode == null ? TOTAL_BUDGET_KEY : findAppCategoryId(row.categoryCode);
    if (!key || budgetMonth(row) > ym) continue;
    // 앱에 짝이 없는 옛 기본 코드는 가까운 카테고리로 읽힌다. 그 예산까지 겹쳐 읽지 않는다.
    if (row.categoryCode != null && toServerCategoryCode(key) !== row.categoryCode) continue;

    const known = latest.get(key);

    if (budgetMonth(row) === ym) ids[key] = row.budgetId;
    if (!known || budgetMonth(known) < budgetMonth(row)) latest.set(key, row);
  }

  const waiting = new Set(
    Object.keys(useUnsent.getState().edits)
      .filter((edit) => edit.startsWith('budget:'))
      .map((edit) => edit.slice('budget:YYYY-MM/'.length)),
  );
  const mine = (key: string) => waiting.has(key) || keepsMine('budget', budgetEditId(key, ym), since);
  const total = latest.get(TOTAL_BUDGET_KEY);

  latest.delete(TOTAL_BUDGET_KEY);
  useLedger.setState((s) => ({
    budget: total && !mine(TOTAL_BUDGET_KEY) ? total.amount : s.budget,
    categoryBudgets: Object.fromEntries([
      ...Object.entries(s.categoryBudgets).filter(([key]) => mine(key)),
      ...[...latest].filter(([key, row]) => !mine(key) && row.amount > 0).map(([key, row]) => [key, row.amount]),
    ]),
    budgetIds: { [ym]: ids },
  }));
}
