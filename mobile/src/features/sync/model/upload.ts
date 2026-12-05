import { toServerCategoryCode } from '@/entities/category/serverCode';
import { toCategoryInput } from '@/entities/category/serverAdapter';
import { useCategoryStore } from '@/entities/category/store';
import { toServerPeriod } from '@/entities/mission/serverAdapter';
import { useMissions } from '@/entities/mission/store';
import { toAppPaymentMethod } from '@/entities/payment-method/serverAdapter';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { toAppRecurring } from '@/entities/recurring/serverAdapter';
import { useRecurring } from '@/entities/recurring/store';
import { mergeServerTransactions, toTransactionInput } from '@/entities/transaction/serverAdapter';
import { useLedger } from '@/entities/transaction/store';
import type { Transaction } from '@/entities/transaction/model';
import { api } from '@/shared/lib/api';
import { toDateKey } from '@/shared/lib/format';

/**
 * 로그인 전에 로컬에만 쌓인 것을 서버로 올린다. 서버가 비어 있을 때만 한다 —
 * 이미 서버에 기록이 있으면 그쪽이 진실이고, 여기서 올리면 같은 것이 두 벌 된다.
 *
 * 카테고리와 결제수단을 먼저 올려야 한다. 거래가 둘의 코드·id 를 물고 가기 때문이다.
 */
export async function uploadLocalData(): Promise<void> {
  await uploadCategories();

  const methodIdMap = await uploadPaymentMethods();

  await Promise.all([uploadTransactions(methodIdMap), uploadRecurrings(methodIdMap)]);
  await settleRecurrings();
  await uploadMissions();
  await uploadBudget();
}

/**
 * 앱 카테고리를 서버에 그대로 올린다. 올리지 않으면 거래의 categoryCode 가
 * 기본 카테고리 표를 타고, 표에 없는 것은 전부 기타로 접힌다.
 */
async function uploadCategories(): Promise<void> {
  const categories = useCategoryStore.getState().categories;
  const linked: Record<string, { id: number; code: string }> = {};

  for (const category of categories) {
    const saved = await api.categories.create(toCategoryInput(category)).catch(() => null);

    if (saved) linked[category.id] = { id: saved.categoryId, code: saved.categoryCode };
  }

  if (Object.keys(linked).length > 0) useCategoryStore.getState().linkServer(linked);
}

async function uploadPaymentMethods(): Promise<Map<string, number>> {
  const methods = usePaymentMethods.getState().methods;
  const idMap = new Map<string, number>();

  for (const method of methods) {
    const saved = await api.paymentMethods
      .create({
        name: method.name,
        kind: method.kind.toUpperCase() as 'CARD' | 'CASH' | 'ACCOUNT',
        color: method.color,
        billingDay: method.kind === 'card' ? method.billingDay : null,
        captureAlias: method.captureAlias ?? null,
      })
      .catch(() => null);

    if (saved) idMap.set(method.id, saved.paymentMethodId);
  }

  if (idMap.size > 0) {
    const fresh = await api.paymentMethods.list().catch(() => []);
    if (fresh.length > 0) usePaymentMethods.setState({ methods: fresh.map(toAppPaymentMethod) });
  }

  return idMap;
}

async function uploadTransactions(methodIdMap: Map<string, number>): Promise<void> {
  const transactions = useLedger.getState().transactions;
  if (transactions.length === 0) return;

  const keyById = new Map<string, string>();

  const thisMonth = toDateKey(new Date()).slice(0, 7);

  // 오래된 것부터 올려야 서버 id 순서가 시간 순서와 어긋나지 않는다.
  for (const transaction of [...transactions].reverse()) {
    if (settledByServer(transaction, thisMonth)) continue;

    const methodId =
      transaction.paymentMethodId == null
        ? null
        : (methodIdMap.get(transaction.paymentMethodId) ?? null);

    const saved = await api.transactions
      .create(toTransactionInput(transaction, methodId))
      .catch(() => null);

    if (saved && transaction.captureKey) keyById.set(String(saved.accountId), transaction.captureKey);
  }

  const fresh = await api.transactions.listAll().catch(() => []);
  useLedger.setState({ transactions: mergeServerTransactions([], fresh, keyById) });
}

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
      transactions: mergeServerTransactions(s.transactions, transactions),
    }));
  }

  if (recurrings && recurrings.length > 0) {
    useRecurring.setState({ items: recurrings.map((r) => toAppRecurring(r)) });
  }
}

async function uploadRecurrings(methodIdMap: Map<string, number>): Promise<void> {
  const items = useRecurring.getState().items;
  if (items.length === 0) return;

  for (const item of items) {
    await api.recurrings
      .create({
        name: item.name,
        amount: item.amount,
        cycleDay: item.cycleDay,
        categoryCode: toServerCategoryCode(item.categoryId),
        paymentMethodId:
          item.paymentMethodId == null ? null : (methodIdMap.get(item.paymentMethodId) ?? null),
        autoRecord: item.autoRecord,
        remindBeforeDays: item.remindBeforeDays,
      })
      .catch(() => null);
  }

  const fresh = await api.recurrings.list().catch(() => []);
  if (fresh.length > 0) useRecurring.setState({ items: fresh.map((r) => toAppRecurring(r)) });
}

async function uploadMissions(): Promise<void> {
  const active = useMissions.getState().active;
  const serverIds: Record<string, number> = {};

  for (const mission of active) {
    const saved = await api.missions
      .start({
        missionCode: mission.id,
        target: mission.target,
        period: toServerPeriod(mission.period),
      })
      .catch(() => null);

    if (saved) serverIds[mission.id] = saved.missionId;
  }

  if (Object.keys(serverIds).length > 0) useMissions.setState({ serverIds });
}

async function uploadBudget(): Promise<void> {
  const { budget, categoryBudgets } = useLedger.getState();
  const now = new Date();
  const budgetIds: Record<string, number> = {};

  if (budget > 0) {
    const saved = await api.budgets
      .create(now.getFullYear(), now.getMonth() + 1, budget, null)
      .catch(() => null);

    if (saved) budgetIds.__total__ = saved.budgetId;
  }

  for (const [categoryId, amount] of Object.entries(categoryBudgets)) {
    const saved = await api.budgets
      .create(now.getFullYear(), now.getMonth() + 1, amount, toServerCategoryCode(categoryId))
      .catch(() => null);

    if (saved) budgetIds[categoryId] = saved.budgetId;
  }

  if (Object.keys(budgetIds).length > 0) useLedger.setState({ budgetIds });
}
