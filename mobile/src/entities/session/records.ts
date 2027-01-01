import { useAppState } from '@/entities/app/store';
import { useCapture } from '@/entities/capture/store';
import { useCategoryStore } from '@/entities/category/store';
import { useFilter } from '@/entities/filter/store';
import { useMissions } from '@/entities/mission/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { recurringIdOf } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { useLedger } from '@/entities/transaction/store';
import { accountReplaced, recordsCleared, resetUnsent, setOwner, useUnsent } from '@/entities/unsent/store';
import { tokenUserId } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

/** 예전 앱이 첫 올리기를 끝내지 못하면 남기던 표시. */
export const LEGACY_PENDING_KEY = 'moneyminder.upload-pending.v1';

const persisted = [useUnsent, useLedger, useCategoryStore, usePaymentMethods, useRecurring, useMissions, useCapture];

/** 저장된 것을 다 읽기 전에 맞추면 읽는 쪽이 맞춘 결과를 덮는다. */
export async function recordsHydrated(): Promise<void> {
  await Promise.all(
    // 깨진 저장분은 끝났다는 신호가 오지 않는다. 다시 읽기는 깨졌어도 끝난다.
    persisted.map((store) => (store.persist.hasHydrated() ? undefined : store.persist.rehydrate())),
  );
}

/**
 * 기록과 투자 · 알림함 · 알린 표시를 비운다. 온보딩 · 알림 설정 같은 앱 상태는 남긴다.
 * 로그아웃하거나 계정의 기록을 쓰기로 했을 때 — 남겨 두면 다음 계정으로 올라가 섞인다.
 */
export function clearLocalRecords(): void {
  resetUnsent();
  useLedger.setState({ ...useLedger.getInitialState(), hydrated: true }, true);
  useCategoryStore.setState(useCategoryStore.getInitialState(), true);
  usePaymentMethods.setState(usePaymentMethods.getInitialState(), true);
  useRecurring.setState(useRecurring.getInitialState(), true);
  useMissions.setState(useMissions.getInitialState(), true);
  useCapture.getState().leave(useUnsent.getState().owner?.id ?? null);
  useFilter.setState(useFilter.getInitialState(), true);
  const { budgetAlerted, missionAlerted } = useAppState.getInitialState();
  useAppState.setState({ budgetAlerted, missionAlerted });
  recordsCleared();
  accountReplaced();
  void persistStorage?.removeItem(LEGACY_PENDING_KEY);
}

/** 서버 번호를 가진 것이 있다. 한 번이라도 서버와 맞춘 폰이다. */
export function hasServerRows(): boolean {
  const { transactions } = useLedger.getState();

  return (
    [...transactions, ...usePaymentMethods.getState().methods, ...useRecurring.getState().items].some(
      (row) => toServerId(row.id) != null,
    ) ||
    Object.keys(useCategoryStore.getState().server).length > 0 ||
    Object.keys(useMissions.getState().serverIds).length > 0
  );
}

const localId = (id: string) => (toServerId(id) == null ? id : `l${id}`);
const localOccurrence = (key: string | null) => {
  const id = recurringIdOf(key);

  return id ? key!.replace(id, localId(id)) : key;
};
const localRef = (id: string | null) => (id == null ? null : localId(id));

/** 서버 번호를 떼어 이 기기에만 있는 기록으로 되돌린다. 새 계정에 처음부터 다시 올린다. */
export function detachFromServer(): void {
  resetUnsent();
  useLedger.setState((s) => ({
    transactions: s.transactions.map((t) => ({
      ...t,
      id: localId(t.id),
      paymentMethodId: localRef(t.paymentMethodId),
      captureKey: localOccurrence(t.captureKey),
    })),
    budgetIds: {},
    removedIds: [],
  }));
  usePaymentMethods.setState((s) => ({ methods: s.methods.map((m) => ({ ...m, id: localId(m.id) })) }));
  useRecurring.setState((s) => ({
    items: s.items.map((r) => ({ ...r, id: localId(r.id), paymentMethodId: localRef(r.paymentMethodId) })),
  }));
  useCategoryStore.setState({ server: {} });
  useMissions.setState({ serverIds: {}, marksSynced: false });
  useCapture.setState((s) => ({
    pending: s.pending.map((p) => ({
      ...p,
      paymentMethodId: localRef(p.paymentMethodId),
      duplicateOfId: localRef(p.duplicateOfId),
    })),
  }));
}

/** 이 계정에 없는 결제수단 번호를 못 올린 기록이 쥐고 있으면 그 결제수단을 새로 올릴 것으로 되돌린다. */
export function detachStrayMethods(server: readonly { paymentMethodId: number }[]): void {
  const mine = new Set(server.map((m) => String(m.paymentMethodId)));
  const waiting = useLedger.getState().transactions.filter((t) => toServerId(t.id) == null);
  const strays = new Set(
    usePaymentMethods
      .getState()
      .methods.map((m) => m.id)
      .filter((id) => toServerId(id) != null && !mine.has(id) && waiting.some((t) => t.paymentMethodId === id)),
  );
  if (strays.size === 0) return;

  const next = (id: string) => (strays.has(id) ? localId(id) : id);
  const relink = <T extends { paymentMethodId: string | null }>(row: T): T => ({
    ...row,
    paymentMethodId: row.paymentMethodId == null ? null : next(row.paymentMethodId),
  });

  usePaymentMethods.setState((s) => ({ methods: s.methods.map((m) => ({ ...m, id: next(m.id) })) }));
  useLedger.setState((s) => ({ transactions: s.transactions.map(relink) }));
  useRecurring.setState((s) => ({ items: s.items.map(relink) }));
}

function forgetPerson(): void {
  const { nickname, email, bio, budgetAlerted, missionAlerted } = useAppState.getInitialState();

  useAppState.setState({ nickname, email, bio, budgetAlerted, missionAlerted });
}

/**
 * 이 토큰의 계정이 이 폰의 주인이 된다. 토큰을 싣기 전에 부른다.
 * 기기 계정끼리 바뀌었으면 같은 사람이라 기록을 새 계정으로 가져가고, 아니면 앞사람 것을 비운다.
 */
export function claimRecords(token: string | null, guest: boolean): void {
  const id = tokenUserId(token);
  if (id == null) return;

  const { owner } = useUnsent.getState();

  if (owner && owner.id !== id) {
    const carried = owner.carry || (guest && owner.guest);

    if (carried) detachFromServer();
    else clearLocalRecords();
    if (carried && !owner.guest) accountReplaced();
    if (!owner.guest) forgetPerson();
  }

  useCapture.getState().enter(id);
  setOwner({ id, guest });
}
