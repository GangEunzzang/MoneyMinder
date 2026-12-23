import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { toServerCategoryCode } from '@/entities/category/serverCode';
import { categoryUnsent, dropIfDeleted, sendCategory } from '@/entities/category/store';
import { dropMethodIfDeleted, methodUnsent, sendMethod } from '@/entities/payment-method/store';
import {
  edited,
  forget,
  hasEdit,
  isRefused,
  onRenamed,
  push,
  registerSender,
  removed,
  renamed,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';
import { api, type RecurringInput, type RecurringPatch, type ServerRecurring } from '@/shared/lib/api';
import { monthKey } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

import type { Recurring } from './model';
import { toAppRecurring } from './serverAdapter';

/** 예전 버전이 첫 실행에 넣어 두던 예시. 그 기기에서 사용자가 만든 것과 구분할 때만 쓴다. */
const SEED_IDS = new Set(['netflix', 'skt', 'gym']);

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
    lastRecordedMonth: r.lastRecordedMonth,
    recordFrom: r.recordFrom ?? null,
  };
}

/** 고친 칸만 보낸다. 아직 서버 번호가 없는 카테고리 · 결제수단은 번호가 생긴 뒤에 보낸다. */
function toServerPatch(r: Recurring, fields?: readonly string[]): RecurringPatch {
  const input = toServerInput(r);
  const patch: RecurringPatch = { ...input, paymentMethodId: input.paymentMethodId ?? 0 };
  const sends = (field: keyof Recurring) => !fields || fields.includes(field);

  if (!sends('categoryId') || categoryUnsent(r.categoryId)) delete patch.categoryCode;
  if (!sends('paymentMethodId') || methodUnsent(r.paymentMethodId)) delete patch.paymentMethodId;
  for (const field of ['name', 'amount', 'cycleDay', 'autoRecord', 'remindBeforeDays', 'lastRecordedMonth', 'recordFrom'] as const) {
    if (!sends(field)) delete patch[field];
  }

  return patch;
}

/** 꺼 두었던 달은 만들지 않는다. 켠 달부터 센다. */
function startedNow(before: Recurring | undefined, patch: Partial<Recurring>): Partial<Recurring> {
  return patch.autoRecord && !before?.autoRecord ? { recordFrom: monthKey(new Date()) } : {};
}

export const useRecurring = create<State & Actions>()(
  persist(
    (set, get) => ({
      items: [],

      add: (r) => {
        set((s) => ({ items: [...s.items, { ...r, recordFrom: r.recordFrom ?? monthKey(new Date()) }] }));

        void edited('recurring', r.id);
      },

      update: (id, patch) => {
        const before = get().items.find((r) => r.id === id);
        const next = { ...before, ...patch, ...startedNow(before, patch) } as Recurring;
        const fields = (Object.keys(next) as (keyof Recurring)[]).filter((key) => next[key] !== before?.[key]);
        if (fields.length === 0) return;

        set((s) => ({ items: s.items.map((r) => (r.id === id ? next : r)) }));

        void edited('recurring', id, fields);
      },

      remove: (id) => {
        set((s) => ({ items: s.items.filter((r) => r.id !== id) }));

        const serverId = toServerId(id);
        if (serverId) void removed('recurring', serverId);
        else forget('recurring', id);
      },

      markRecorded: (id, ym) => get().update(id, { lastRecordedMonth: ym }),
    }),
    { name: 'moneyminder.recurring.v1', storage: persistStorage },
  ),
);

const itemOf = (id: string) => useRecurring.getState().items.find((r) => r.id === id);
const missesRef = (r: Recurring) => categoryUnsent(r.categoryId) || methodUnsent(r.paymentMethodId);

function replace(id: string, next: Recurring): void {
  useRecurring.setState((s) => ({ items: s.items.map((r) => (r.id === id ? next : r)) }));
}

function refsAfter(partial: boolean, id: string): Sent {
  const item = itemOf(id);

  return { partial, again: partial && item != null && !missesRef(item) };
}

/** 다른 기기에서 지운 카테고리 · 결제수단을 물고 가면 서버가 거절한다. 그것만 떼고 다시 보낸다. */
async function deliver(r: Recurring, call: (r: Recurring) => Promise<ServerRecurring>): Promise<ServerRecurring> {
  try {
    return await call(r);
  } catch (error) {
    if (!isRefused(error)) throw error;

    const category = await dropIfDeleted(r.categoryId);
    const method = await dropMethodIfDeleted(r.paymentMethodId);
    if (!category && !method) throw error;

    return call(method ? { ...r, paymentMethodId: null } : r);
  }
}

const createOnServer = (r: Recurring) => api.recurrings.create(toServerInput(r));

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
    const saved = await deliver(sent, (r) => api.recurrings.patch(serverId, toServerPatch(r, context.fields)));

    if (!partial && !context.stale() && !context.changed()) replace(id, toAppRecurring(saved));

    return refsAfter(partial, id);
  }

  const saved = (context.tried ? await adopt(sent) : null) ?? (await deliver(sent, createOnServer));
  if (context.stale()) return undefined;

  const current = itemOf(id);
  if (!current) {
    void removed('recurring', saved.recurringId, id);

    return undefined;
  }

  const newId = String(saved.recurringId);
  const next = context.changed() || partial ? { ...current, id: newId } : toAppRecurring(saved);

  replace(id, next);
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

  return found ? api.recurrings.patch(found.recurringId, toServerPatch(item)) : null;
}

/** 회차 열쇠가 이 고정지출의 번호를 물고 간다. 거래보다 먼저 올린다. */
export async function sendRecurring(id: string): Promise<'done' | 'refused' | 'offline'> {
  return hasEdit('recurring', id) ? push('recurring', id) : edited('recurring', id);
}

registerSender('recurring', { send, remove: (serverId) => api.recurrings.remove(serverId) });

onRenamed((kind, from, to) => {
  if (kind !== 'method') return;

  const holding = useRecurring.getState().items.filter((r) => r.paymentMethodId === from);
  if (holding.length === 0) return;

  useRecurring.setState((s) => ({
    items: s.items.map((r) => (r.paymentMethodId === from ? { ...r, paymentMethodId: to } : r)),
  }));
  holding.filter((r) => toServerId(r.id)).forEach((r) => void edited('recurring', r.id, ['paymentMethodId']));
});
