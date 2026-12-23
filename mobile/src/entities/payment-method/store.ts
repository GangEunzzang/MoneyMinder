import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  edited,
  forget,
  hasEdit,
  mark,
  push,
  registerSender,
  removed,
  removedUnsaved,
  renamed,
  retryPartial,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';
import { api, ApiError, type PaymentMethodPatch, type ServerPaymentMethod } from '@/shared/lib/api';
import { createWithKey, newClientKey } from '@/shared/lib/clientKey';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

import { CAPTURE_ALIAS_MAX, sameAlias, type PaymentMethod } from './model';
import { toAppPaymentMethod } from './serverAdapter';

/** 첫 실행 시드. 빈 목록으로 시작하면 기록 화면에서 고를 게 없다. */
const SEED: PaymentMethod[] = [
  { id: 'shinhan', name: '신한체크', kind: 'card', color: 'violet', billingDay: null },
  { id: 'kb', name: '국민카드', kind: 'card', color: 'violetDeep', billingDay: 25 },
  { id: 'kakao', name: '카카오뱅크', kind: 'account', color: 'mint', billingDay: null },
  { id: 'cash', name: '현금', kind: 'cash', color: 'mist', billingDay: null },
];

const SEED_IDS = new Set(SEED.map((m) => m.id));

export const isSeedMethod = (id: string) => SEED_IDS.has(id);

/** 서버 번호를 받은 뒤에도 처음 그대로인 기본 결제수단인가. */
export function isUntouchedSeed(m: PaymentMethod): boolean {
  return (
    !m.captureAlias &&
    SEED.some((s) => s.name === m.name && s.kind === m.kind && s.color === m.color && s.billingDay === m.billingDay)
  );
}

type State = { methods: PaymentMethod[] };
type Actions = {
  add: (pm: PaymentMethod) => void;
  update: (id: string, patch: Partial<PaymentMethod>) => void;
  /** 내역은 남기고 연결만 끊는다 — 과거 기록이 사라지면 가계부가 망가진다. */
  remove: (id: string) => void;
  /**
   * 결제 알림의 카드 표시를 이 수단에 묶는다. 표시 하나는 수단 하나에만 붙는다 —
   * 다른 수단이 쥐고 있으면 그쪽을 먼저 푼다. null 이면 끊는다.
   */
  linkAlias: (id: string, alias: string | null) => void;
};

function toServerInput(pm: PaymentMethod) {
  return {
    name: pm.name,
    kind: pm.kind.toUpperCase() as 'CARD' | 'CASH' | 'ACCOUNT',
    color: pm.color,
    // 결제일은 카드만 가질 수 있다. 서버가 다른 종류의 결제일을 거부한다.
    billingDay: pm.kind === 'card' ? pm.billingDay : null,
    captureAlias: pm.captureAlias ?? null,
    ...(pm.clientKey ? { clientKey: pm.clientKey } : {}),
  };
}

const FIELDS = ['name', 'kind', 'color', 'billingDay', 'captureAlias'] as const;

/** 고친 칸만 보낸다. */
function toServerPatch(pm: PaymentMethod, fields?: readonly string[]): PaymentMethodPatch {
  const input = toServerInput(pm);
  const patch: PaymentMethodPatch = { ...input, billingDay: input.billingDay ?? 0, captureAlias: input.captureAlias ?? '' };

  for (const field of FIELDS) if (fields && !fields.includes(field)) delete patch[field];

  return patch;
}

/** 현금에는 결제 알림이 오지 않는다. 카드 이름을 쥐고 있으면 다른 결제수단에 붙일 수 없다. */
function withoutCashAlias(pm: PaymentMethod): PaymentMethod {
  return pm.kind === 'cash' && pm.captureAlias ? { ...pm, captureAlias: null } : pm;
}

export const usePaymentMethods = create<State & Actions>()(
  persist(
    (set, get) => ({
      methods: SEED,

      add: (pm) => {
        set((s) => ({ methods: [...s.methods, { ...pm, clientKey: newClientKey() }] }));

        void edited('method', pm.id);
      },

      update: (id, patch) => {
        const before = get().methods.find((m) => m.id === id);
        const next = withoutCashAlias({ ...before, ...patch } as PaymentMethod);
        const fields = FIELDS.filter((key) => next[key] !== before?.[key]);
        if (fields.length === 0) return;

        set((s) => ({ methods: s.methods.map((m) => (m.id === id ? next : m)) }));

        void edited('method', id, fields);
      },

      linkAlias: (id, alias) => {
        const value = alias?.trim().slice(0, CAPTURE_ALIAS_MAX) || null;
        const holders = value
          ? get().methods.filter((m) => m.id !== id && sameAlias(m.captureAlias, value))
          : [];

        set((s) => ({
          methods: s.methods.map((m) => {
            if (m.id === id) return { ...m, captureAlias: value };

            return holders.some((h) => h.id === m.id) ? { ...m, captureAlias: null } : m;
          }),
        }));

        // 서버는 한 사람 안에서 표시가 겹치면 거절한다. 쥐고 있던 쪽을 먼저 풀고 나서 붙인다.
        [...holders.map((h) => h.id), id].forEach((m) => mark('method', m, undefined, ['captureAlias']));
        void push('method', id);
      },

      remove: (id) => {
        const clientKey = methodOf(id)?.clientKey;
        set((s) => ({ methods: s.methods.filter((m) => m.id !== id) }));

        const serverId = toServerId(id);
        if (serverId) void removed('method', serverId);
        else removedUnsaved('method', id, clientKey);
      },
    }),
    { name: 'moneyminder.payment-methods.v1', storage: persistStorage },
  ),
);

export function usePaymentMethod(id: string | null): PaymentMethod | undefined {
  return usePaymentMethods((s) => (id ? s.methods.find((m) => m.id === id) : undefined));
}

const methodOf = (id: string) => usePaymentMethods.getState().methods.find((m) => m.id === id);

/** 서버에 아직 없는 결제수단인가. */
export function methodUnsent(id: string | null): boolean {
  return id != null && toServerId(id) == null && methodOf(id) != null;
}

/** 거래보다 먼저 올린다. 거래가 이 결제수단의 번호를 물고 간다. */
export function sendMethod(id: string): Promise<unknown> {
  return hasEdit('method', id) ? push('method', id) : edited('method', id);
}

/** 서버에서 지운 결제수단을 같은 키로 다시 만들려 했다. */
const GONE = 410;

async function send(id: string, context: SendContext): Promise<Sent> {
  const others = usePaymentMethods.getState().methods.filter((m) => m.id !== id && !m.captureAlias && hasEdit('method', m.id));
  if (methodOf(id)?.captureAlias && others.length > 0) {
    const released = await Promise.all(others.map((m) => push('method', m.id)));

    // 앞 카드를 풀지 못한 채 붙이면 서버가 겹쳤다고 거절한다.
    if (released.includes('offline')) throw new Error('앞 카드의 표시를 아직 풀지 못했어요');
  }
  if (context.stale()) return;

  const wanted = methodOf(id);
  if (!wanted) return;

  const serverId = toServerId(id);
  if (serverId) {
    const saved = await api.paymentMethods.patch(serverId, toServerPatch(wanted, context.fields));

    if (!context.stale() && !context.changed()) replace(id, toAppPaymentMethod(saved));

    return;
  }

  let saved = context.tried && !wanted.clientKey ? await adopt(wanted) : null;
  if (context.stale()) return;

  if (!saved) {
    const keyed = wanted.clientKey ? wanted : { ...wanted, clientKey: newClientKey() };

    if (keyed !== wanted) {
      usePaymentMethods.setState((s) => ({
        methods: s.methods.map((m) => (m.id === id ? { ...m, clientKey: keyed.clientKey } : m)),
      }));
    }
    try {
      saved = await createWithKey(() => api.paymentMethods.create(toServerInput(keyed)));
    } catch (error) {
      if (!context.stale() && error instanceof ApiError && error.status === GONE) {
        usePaymentMethods.setState((s) => ({ methods: s.methods.filter((m) => m.id !== id) }));

        return;
      }

      throw error;
    }
  }
  if (context.stale()) return;

  const current = methodOf(id);
  if (!current) {
    void removed('method', saved.paymentMethodId, id, saved.clientKey);

    return;
  }

  const newId = String(saved.paymentMethodId);
  const next = context.changed() ? { ...current, id: newId } : toAppPaymentMethod(saved);

  renamed('method', id, newId);
  replace(id, next);
  setTimeout(retryPartial, 0);
}

function replace(id: string, next: PaymentMethod): void {
  usePaymentMethods.setState((s) => ({ methods: s.methods.map((m) => (m.id === id ? next : m)) }));
}

/** 키 없이 만들던 앱이 답을 잃은 것을 서버에서 찾아 잇는다. */
async function adopt(method: PaymentMethod): Promise<ServerPaymentMethod | null> {
  const input = toServerInput(method);
  const found = (await api.paymentMethods.list()).find(
    (m) => !m.clientKey && m.kind === input.kind && m.name.trim() === input.name.trim() && !methodOf(String(m.paymentMethodId)),
  );

  return found ? api.paymentMethods.patch(found.paymentMethodId, toServerPatch(method)) : null;
}

registerSender('method', {
  send,
  remove: (serverId) => api.paymentMethods.remove(serverId),
  removeByKey: async (clientKey) => {
    const found = (await api.paymentMethods.list()).find((m) => m.clientKey === clientKey);

    if (found) await api.paymentMethods.remove(found.paymentMethodId);
  },
});

/** 다른 기기에서 지운 결제수단이면 이 기기에서도 없앤다. */
export async function dropMethodIfDeleted(id: string | null): Promise<boolean> {
  const serverId = id == null ? null : toServerId(id);
  if (!serverId || (await api.paymentMethods.list()).some((m) => m.paymentMethodId === serverId)) return false;

  forget('method', String(serverId));
  usePaymentMethods.setState((s) => ({ methods: s.methods.filter((m) => m.id !== id) }));

  return true;
}
