import { isDefaultCategory, toServerCategoryCode } from '@/entities/category/serverCode';
import { toCategoryInput } from '@/entities/category/serverAdapter';
import { useCategoryStore } from '@/entities/category/store';
import { toServerPeriod } from '@/entities/mission/serverAdapter';
import { useMissions } from '@/entities/mission/store';
import { toAppPaymentMethod } from '@/entities/payment-method/serverAdapter';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { toAppRecurring } from '@/entities/recurring/serverAdapter';
import { useRecurring } from '@/entities/recurring/store';
import { mergeServerTransactions } from '@/entities/transaction/serverAdapter';
import { settlePendingShares, TOTAL_BUDGET_KEY, useLedger, withoutRemoved } from '@/entities/transaction/store';
import {
  pushRows,
  replaceWithServer,
  settledByServer,
  unsaved,
  withPushed,
} from '@/features/sync/model/captured';
import { api } from '@/shared/lib/api';
import { monthKey } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

export { settledByServer };

const PENDING_KEY = 'moneyminder.upload-pending.v1';

/** 올리다 만 흔적. 결제수단은 올라가면 id 가 바뀌어, 아직 못 올린 거래 · 고정지출이 옛 id 로 찾을 수 있게 짝을 남긴다. */
type Pending = { methodIds: Record<string, number> };

async function readPending(): Promise<Pending | null> {
  const stored = await persistStorage?.getItem(PENDING_KEY);
  const state = stored?.state as Partial<Pending> | undefined;

  return state?.methodIds ? { methodIds: state.methodIds } : null;
}

async function writePending(pending: Pending): Promise<void> {
  await persistStorage?.setItem(PENDING_KEY, { state: pending, version: 0 });
}

/** 지난번 올리기가 끝까지 가지 못했다. 서버가 비어 있지 않아도 남은 것을 마저 올려야 한다. */
export async function uploadPending(): Promise<boolean> {
  return (await readPending()) != null;
}

export async function clearUploadPending(): Promise<void> {
  await persistStorage?.removeItem(PENDING_KEY);
}

/**
 * 로그인 전에 로컬에만 쌓인 것을 서버로 올린다. 서버가 비어 있거나 지난번에 올리다 만 때만 한다 —
 * 이미 서버에 기록이 있으면 그쪽이 진실이고, 여기서 올리면 같은 것이 두 벌 된다.
 *
 * 카테고리와 결제수단을 먼저 올려야 한다. 거래가 둘의 코드·id 를 물고 가기 때문이다.
 * 중간에 끊겨도 못 올린 것은 기기에 남기고, 다음에 켤 때 남은 것만 다시 올린다.
 */
export async function uploadLocalData(): Promise<void> {
  const pending = (await readPending()) ?? { methodIds: {} };
  await writePending(pending);

  const categories = await uploadCategories();
  const methods = await uploadPaymentMethods(pending.methodIds);
  await writePending({ methodIds: Object.fromEntries(methods.idMap) });

  const [transactions, recurrings] = await Promise.all([
    uploadTransactions(methods.idMap),
    uploadRecurrings(methods.idMap),
  ]);
  await settleRecurrings();
  const missions = await uploadMissions();
  const budget = await uploadBudget();

  if (categories && methods.complete && transactions && recurrings && missions && budget) {
    await clearUploadPending();
  }
}

const sameText = (a: string, b: string) => a.trim() === b.trim();

const serverMethod = (methodIdMap: Map<string, number>, id: string | null | undefined) =>
  id == null ? null : (methodIdMap.get(id) ?? toServerId(id));

/**
 * 직접 만든 카테고리를 서버에 그대로 올린다. 올리지 않으면 거래의 categoryCode 가 기타로 접힌다.
 * 기본 카테고리는 올리지 않는다 — 서버 기본 코드를 그대로 쓴다.
 */
async function uploadCategories(): Promise<boolean> {
  const { categories, server } = useCategoryStore.getState();
  const waiting = categories.filter((category) => !isDefaultCategory(category.id) && server[category.id] == null);
  if (waiting.length === 0) return true;

  // 응답만 못 받고 서버에는 들어간 것이 있을 수 있다. 같은 이름을 다시 만들지 않는다.
  const taken = new Set(Object.values(server).map((ref) => ref.id));
  const listed = (await api.categories.list().catch(() => [])).filter(
    (c) => c.isCustom && !taken.has(c.categoryId),
  );
  const linked: Record<string, { id: number; code: string }> = {};
  let complete = true;

  for (const category of waiting) {
    const input = toCategoryInput(category);
    const at = listed.findIndex(
      (c) => c.categoryType === input.categoryType && sameText(c.categoryName, input.categoryName),
    );
    const saved = at >= 0 ? listed.splice(at, 1)[0] : await api.categories.create(input).catch(() => null);

    if (saved) linked[category.id] = { id: saved.categoryId, code: saved.categoryCode };
    else complete = false;
  }

  if (Object.keys(linked).length > 0) useCategoryStore.getState().linkServer(linked);

  return complete;
}

async function uploadPaymentMethods(
  known: Record<string, number>,
): Promise<{ idMap: Map<string, number>; complete: boolean }> {
  const idMap = new Map<string, number>(Object.entries(known));
  const local = usePaymentMethods.getState().methods;
  const waiting = local.filter((m) => toServerId(m.id) == null);
  if (waiting.length === 0) return { idMap, complete: true };

  const taken = new Set(local.map((m) => toServerId(m.id)));
  const listed = (await api.paymentMethods.list().catch(() => [])).filter(
    (m) => !taken.has(m.paymentMethodId),
  );
  let complete = true;

  for (const method of waiting) {
    const kind = method.kind.toUpperCase() as 'CARD' | 'CASH' | 'ACCOUNT';
    const at = listed.findIndex((m) => m.kind === kind && sameText(m.name, method.name));
    const saved =
      at >= 0
        ? listed.splice(at, 1)[0]
        : await api.paymentMethods
            .create({
              name: method.name,
              kind,
              color: method.color,
              billingDay: method.kind === 'card' ? method.billingDay : null,
              captureAlias: method.captureAlias ?? null,
            })
            .catch(() => null);

    if (!saved) {
      complete = false;
      continue;
    }

    idMap.set(method.id, saved.paymentMethodId);
    // 올라간 것만 서버 것으로 바꾼다. 목록째 바꾸면 못 올린 수단이 기기에서 사라진다.
    usePaymentMethods.setState((s) => ({
      methods: s.methods.map((m) => (m.id === method.id ? toAppPaymentMethod(saved) : m)),
    }));
  }

  return { idMap, complete };
}

async function uploadTransactions(methodIdMap: Map<string, number>): Promise<boolean> {
  const transactions = useLedger.getState().transactions;
  if (transactions.length === 0) return true;

  const thisMonth = monthKey(new Date());
  const pushed = await pushRows(
    unsaved(transactions, thisMonth),
    api.transactions.create,
    (t) => serverMethod(methodIdMap, t.paymentMethodId),
  );

  // 목록을 못 받아도 방금 올린 행은 응답으로 알고 있다. 빈 목록으로 덮으면 내역이 통째로 사라진다.
  const listed = await api.transactions.listAll().catch(() => []);
  const server = mergeServerTransactions([], withPushed(withoutRemoved(listed), pushed.saved), pushed.keyById).map((t) => ({
    ...t,
    pendingShareGroupId: pushed.shareById.get(t.id) ?? null,
  }));

  useLedger.setState((s) => ({
    transactions: replaceWithServer(s.transactions, transactions, pushed.kept, server),
  }));
  await settlePendingShares();

  return pushed.kept.length === 0;
}

/** 올린 고정지출 중 결제일이 지난 것을 서버가 기록하게 하고, 그 결과로 기기를 맞춘다. */
async function settleRecurrings(): Promise<void> {
  const recorded = await api.recurrings.runAutoRecord().catch(() => []);
  if (recorded.length === 0) return;

  const [transactions, recurrings] = await Promise.all([
    api.transactions.listAll().catch(() => null),
    api.recurrings.list().catch(() => null),
  ]);

  if (transactions) {
    useLedger.setState((s) => ({
      transactions: mergeServerTransactions(s.transactions, withoutRemoved(transactions)),
    }));
  }

  if (recurrings && recurrings.length > 0) {
    useRecurring.setState({ items: recurrings.map((r) => toAppRecurring(r)) });
  }
}

async function uploadRecurrings(methodIdMap: Map<string, number>): Promise<boolean> {
  const local = useRecurring.getState().items;
  const waiting = local.filter((r) => toServerId(r.id) == null);
  if (waiting.length === 0) return true;

  const taken = new Set(local.map((r) => toServerId(r.id)));
  const listed = (await api.recurrings.list().catch(() => [])).filter((r) => !taken.has(r.recurringId));
  let complete = true;

  for (const item of waiting) {
    const at = listed.findIndex(
      (r) => sameText(r.name, item.name) && r.amount === item.amount && r.cycleDay === item.cycleDay,
    );
    const saved =
      at >= 0
        ? listed.splice(at, 1)[0]
        : await api.recurrings
            .create({
              name: item.name,
              amount: item.amount,
              cycleDay: item.cycleDay,
              categoryCode: toServerCategoryCode(item.categoryId),
              paymentMethodId: serverMethod(methodIdMap, item.paymentMethodId),
              autoRecord: item.autoRecord,
              remindBeforeDays: item.remindBeforeDays,
            })
            .catch(() => null);

    if (!saved) {
      complete = false;
      continue;
    }

    useRecurring.setState((s) => ({
      items: s.items.map((r) => (r.id === item.id ? toAppRecurring(saved) : r)),
    }));
  }

  return complete;
}

async function uploadMissions(): Promise<boolean> {
  const { active, serverIds: known } = useMissions.getState();
  const serverIds: Record<string, number> = {};
  let complete = true;

  for (const mission of active) {
    if (known[mission.id] != null) continue;

    const saved = await api.missions
      .start({
        missionCode: mission.id,
        target: mission.target,
        period: toServerPeriod(mission.period),
      })
      .catch(() => null);

    if (saved) serverIds[mission.id] = saved.missionId;
    else complete = false;
  }

  if (Object.keys(serverIds).length > 0) {
    useMissions.setState((s) => ({ serverIds: { ...s.serverIds, ...serverIds } }));
  }

  return complete;
}

async function uploadBudget(): Promise<boolean> {
  const { budget, categoryBudgets, budgetIds } = useLedger.getState();
  const now = new Date();
  const ym = monthKey(now);
  const known = budgetIds[ym] ?? {};
  const ids: Record<string, number> = {};
  let complete = true;

  const push = async (key: string, amount: number, categoryCode: string | null) => {
    if (known[key] != null) return;

    const saved = await api.budgets
      .create(now.getFullYear(), now.getMonth() + 1, amount, categoryCode)
      .catch(() => null);

    if (saved) ids[key] = saved.budgetId;
    else complete = false;
  };

  if (budget > 0) await push(TOTAL_BUDGET_KEY, budget, null);

  for (const [categoryId, amount] of Object.entries(categoryBudgets)) {
    await push(categoryId, amount, toServerCategoryCode(categoryId));
  }

  if (Object.keys(ids).length > 0) {
    useLedger.setState((s) => ({ budgetIds: { ...s.budgetIds, [ym]: { ...known, ...ids } } }));
  }

  return complete;
}
