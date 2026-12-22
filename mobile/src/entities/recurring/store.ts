import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { toServerCategoryCode } from '@/entities/category/serverCode';
import { categoryUnsent, dropIfDeleted, sendCategory } from '@/entities/category/store';
import { dropMethodIfDeleted, methodUnsent, sendMethod } from '@/entities/payment-method/store';
import {
  edited,
  forget,
  isRefused,
  onRenamed,
  registerSender,
  removed,
  renamed,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';
import { api, type RecurringInput, type ServerRecurring } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

import type { Recurring } from './model';
import { toAppRecurring } from './serverAdapter';

const SEED: Recurring[] = [
  {
    id: 'netflix',
    name: '넷플릭스',
    amount: 17_000,
    cycleDay: 5,
    categoryId: 'subscription',
    paymentMethodId: 'shinhan',
    autoRecord: true,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  },
  {
    id: 'skt',
    name: 'SKT 통신비',
    amount: 55_000,
    cycleDay: 25,
    categoryId: 'telecom',
    paymentMethodId: 'kb',
    autoRecord: true,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  },
  {
    id: 'gym',
    name: '헬스장',
    amount: 99_000,
    cycleDay: 1,
    categoryId: 'etc',
    paymentMethodId: 'kakao',
    autoRecord: false,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  },
];

const SEED_IDS = new Set(SEED.map((r) => r.id));

export const isSeedRecurring = (id: string) => SEED_IDS.has(id);

type State = { items: Recurring[] };

type Actions = {
  add: (r: Recurring) => void;
  update: (id: string, patch: Partial<Recurring>) => void;
  remove: (id: string) => void;
  /** 자동기록 완료 표시. 이 달 도장을 찍어야 다음 실행에서 건너뛴다. */
  markRecorded: (id: string, ym: string) => void;
};

function toServerInput(r: Recurring) {
  return {
    name: r.name,
    amount: r.amount,
    cycleDay: r.cycleDay,
    categoryCode: toServerCategoryCode(r.categoryId),
    paymentMethodId: r.paymentMethodId == null ? null : toServerId(r.paymentMethodId),
    autoRecord: r.autoRecord,
    remindBeforeDays: r.remindBeforeDays,
  };
}

export const useRecurring = create<State & Actions>()(
  persist(
    (set, get) => ({
      items: SEED,

      add: (r) => {
        set((s) => ({ items: [...s.items, r] }));

        void edited('recurring', r.id);
      },

      update: (id, patch) => {
        const next = { ...get().items.find((r) => r.id === id), ...patch } as Recurring;
        set((s) => ({ items: s.items.map((r) => (r.id === id ? next : r)) }));

        void edited('recurring', id);
      },

      remove: (id) => {
        set((s) => ({ items: s.items.filter((r) => r.id !== id) }));

        const serverId = toServerId(id);
        if (serverId) void removed('recurring', serverId);
        else forget('recurring', id);
      },

      /**
       * 자동기록 도장은 서버가 찍는다. 여기서는 화면만 맞춰두고,
       * 다음 동기화에서 서버 값이 진실이 된다.
       */
      markRecorded: (id, ym) =>
        set((s) => ({
          items: s.items.map((r) => (r.id === id ? { ...r, lastRecordedMonth: ym } : r)),
        })),
    }),
    { name: 'moneyminder.recurring.v1', storage: persistStorage },
  ),
);

const itemOf = (id: string) => useRecurring.getState().items.find((r) => r.id === id);
const missesRef = (r: Recurring) => categoryUnsent(r.categoryId) || methodUnsent(r.paymentMethodId);

function refsAfter(partial: boolean, id: string): Sent {
  const item = itemOf(id);

  return { partial, again: partial && item != null && !missesRef(item) };
}

/** 다른 기기에서 지운 카테고리 · 결제수단을 물고 가면 서버가 거절한다. 그것만 떼고 다시 보낸다. */
async function deliver(r: Recurring, call: (input: RecurringInput) => Promise<ServerRecurring>): Promise<ServerRecurring> {
  try {
    return await call(toServerInput(r));
  } catch (error) {
    if (!isRefused(error)) throw error;

    const category = await dropIfDeleted(r.categoryId);
    const method = await dropMethodIfDeleted(r.paymentMethodId);
    if (!category && !method) throw error;

    return call(toServerInput(method ? { ...r, paymentMethodId: null } : r));
  }
}

async function send(id: string, context: SendContext): Promise<Sent> {
  const wanted = itemOf(id);
  if (!wanted) return undefined;

  if (categoryUnsent(wanted.categoryId)) await sendCategory(wanted.categoryId);
  if (methodUnsent(wanted.paymentMethodId)) await sendMethod(wanted.paymentMethodId!);
  if (context.stale()) return undefined;

  const sent = itemOf(id);
  if (!sent) return undefined;

  const partial = missesRef(sent);
  const serverId = toServerId(id);

  if (serverId) {
    await deliver(sent, (input) => api.recurrings.update(serverId, input));

    return refsAfter(partial, id);
  }

  const saved = (context.tried ? await adopt(sent) : null) ?? (await deliver(sent, api.recurrings.create));
  if (context.stale()) return undefined;

  const current = itemOf(id);
  if (!current) {
    void removed('recurring', saved.recurringId, id);

    return undefined;
  }

  const newId = String(saved.recurringId);
  const next = context.changed() || partial ? { ...current, id: newId } : toAppRecurring(saved);

  useRecurring.setState((s) => ({ items: s.items.map((r) => (r.id === id ? next : r)) }));
  renamed('recurring', id, newId);

  return refsAfter(partial, newId);
}

/** 답만 못 받고 서버에는 들어간 것이 있으면 그것과 잇는다. */
async function adopt(item: Recurring): Promise<ServerRecurring | null> {
  const found = (await api.recurrings.list()).find(
    (r) =>
      r.name.trim() === item.name.trim() &&
      r.amount === item.amount &&
      r.cycleDay === item.cycleDay &&
      !itemOf(String(r.recurringId)),
  );

  return found ? api.recurrings.update(found.recurringId, toServerInput(item)) : null;
}

registerSender('recurring', { send, remove: (serverId) => api.recurrings.remove(serverId) });

onRenamed((kind, from, to) => {
  if (kind !== 'method') return;

  const holding = useRecurring.getState().items.filter((r) => r.paymentMethodId === from);
  if (holding.length === 0) return;

  useRecurring.setState((s) => ({
    items: s.items.map((r) => (r.paymentMethodId === from ? { ...r, paymentMethodId: to } : r)),
  }));
  holding.filter((r) => toServerId(r.id)).forEach((r) => void edited('recurring', r.id));
});
