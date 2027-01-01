import { isDefaultCategory } from '@/entities/category/serverCode';
import { useCategoryStore } from '@/entities/category/store';
import { markIds, REMINDER_ID } from '@/entities/mission/marks';
import { SEED_MISSION_ID, useMissions } from '@/entities/mission/store';
import { isSeedMethod, usePaymentMethods } from '@/entities/payment-method/store';
import { occurrenceKey } from '@/entities/recurring/model';
import { isSeedRecurring, useRecurring } from '@/entities/recurring/store';
import { LEGACY_PENDING_KEY } from '@/entities/session/records';
import { budgetEditId, leftToServer, TOTAL_BUDGET_KEY, useLedger } from '@/entities/transaction/store';
import { hasEdit, type Kind, mark } from '@/entities/unsent/store';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

type Options = {
  /** 처음 깔 때 들어 있던 것까지 올린다. 빈 계정에만 한다. */
  seeds: boolean;
  /** 서버에 이미 올라갔을 수 있다. 만들기 전에 같은 것을 찾아본다. */
  tried: boolean;
};

/** 예전 앱이 끊긴 사이 적은 고정지출 기록에 회차 열쇠를 붙인다. 이름이 겹치면 어느 것인지 알 수 없어 둔다. */
function keyLegacyOccurrences(): void {
  const { items } = useRecurring.getState();
  const { transactions } = useLedger.getState();
  const taken = new Set(transactions.map((t) => t.captureKey));

  const next = transactions.map((t) => {
    if (t.source !== 'recurring' || t.captureKey || toServerId(t.id) != null || hasEdit('transaction', t.id)) return t;

    const owners = items.filter((r) => r.name === t.merchant);
    const captureKey = owners.length === 1 ? occurrenceKey(owners[0].id, t.date.slice(0, 7)) : null;
    if (!captureKey || taken.has(captureKey)) return t;
    taken.add(captureKey);

    return { ...t, captureKey };
  });

  if (next.some((t, i) => t !== transactions[i])) useLedger.setState({ transactions: next });
}

/** 서버 번호가 없는데 보낼 목록에도 없는 것을 목록에 넣는다. */
export function queueLeftovers({ seeds, tried }: Options = { seeds: false, tried: true }): void {
  const add = (kind: Kind, id: string) => {
    if (!hasEdit(kind, id)) mark(kind, id, tried);
  };
  const { categories, server } = useCategoryStore.getState();
  const { active, serverIds } = useMissions.getState();
  keyLegacyOccurrences();
  const { transactions, budget, categoryBudgets, budgetsToSend } = useLedger.getState();
  const local = (row: { id: string }) => toServerId(row.id) == null;

  categories.filter((c) => !isDefaultCategory(c.id) && !server[c.id]).forEach((c) => add('category', c.id));
  usePaymentMethods
    .getState()
    .methods.filter((m) => local(m) && (seeds || !isSeedMethod(m.id)))
    .forEach((m) => add('method', m.id));
  [...transactions]
    .reverse()
    .filter((t) => local(t) && !leftToServer(t))
    .forEach((t) => add('transaction', t.id));
  useRecurring
    .getState()
    .items.filter((r) => local(r) && (seeds || !isSeedRecurring(r.id)))
    .forEach((r) => add('recurring', r.id));
  active
    .filter((m) => !serverIds[m.id] && (seeds || m.id !== SEED_MISSION_ID))
    .forEach((m) => add('mission', m.id));
  queueMarks((id) => add('mark', id));

  if (seeds || budgetsToSend) Object.keys(categoryBudgets).forEach((id) => add('budget', budgetEditId(id)));
  if (budgetsToSend) useLedger.setState({ budgetsToSend: false });
  if (seeds && budget > 0) add('budget', budgetEditId(TOTAL_BUDGET_KEY));
}

/** 서버에 두지 않던 앱에서 남긴 확인 · 축하 · 배지 · 리마인더 시각을 올린다. */
function queueMarks(add: (id: string) => void): void {
  const { marksSynced, seenBadges, badges, remindHour } = useMissions.getState();
  if (marksSynced) return;

  useMissions.setState({ badges: [...new Set([...badges, ...seenBadges])] });
  markIds(useMissions.getState()).forEach(add);
  if (remindHour !== useMissions.getInitialState().remindHour) add(REMINDER_ID);
}

/** 예전 앱이 올리다 만 폰인가. 그렇다면 옛 결제수단 id 를 서버 번호로 바꾸고 표시를 지운다. */
export async function takeLegacyPending(): Promise<boolean> {
  let methodIds: Record<string, number> = {};

  try {
    const stored = await persistStorage?.getItem(LEGACY_PENDING_KEY);
    if (!stored) return false;

    methodIds = (stored.state as { methodIds?: Record<string, number> } | undefined)?.methodIds ?? {};
  } catch {
    // 깨진 표시는 짝 없이 처음부터 찾아 잇는다.
  }

  const refOf = <T extends { paymentMethodId: string | null }>(row: T): T => {
    const id = row.paymentMethodId == null ? undefined : methodIds[row.paymentMethodId];

    return id ? { ...row, paymentMethodId: String(id) } : row;
  };

  useLedger.setState((s) => ({ transactions: s.transactions.map(refOf) }));
  useRecurring.setState((s) => ({ items: s.items.map(refOf) }));
  await persistStorage?.removeItem(LEGACY_PENDING_KEY);

  return true;
}
