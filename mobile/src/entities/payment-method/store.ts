import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { api } from '@/shared/lib/api';
import { toServerId } from '@/shared/lib/serverId';
import { persistStorage } from '@/shared/lib/storage';

import type { PaymentMethod } from './model';
import { toAppPaymentMethod } from './serverAdapter';

/** 첫 실행 시드. 빈 목록으로 시작하면 기록 화면에서 고를 게 없다. */
const SEED: PaymentMethod[] = [
  { id: 'shinhan', name: '신한체크', kind: 'card', color: 'violet', billingDay: null },
  { id: 'kb', name: '국민카드', kind: 'card', color: 'violetDeep', billingDay: 25 },
  { id: 'kakao', name: '카카오뱅크', kind: 'account', color: 'mint', billingDay: null },
  { id: 'cash', name: '현금', kind: 'cash', color: 'mist', billingDay: null },
];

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

/** 수정에서 null 은 "그대로 둔다"로 읽힌다. 끊을 때는 빈 문자열을 보내야 한다. */
function aliasForUpdate(pm: PaymentMethod): string {
  return pm.captureAlias ?? '';
}

function toServerInput(pm: PaymentMethod) {
  return {
    name: pm.name,
    kind: pm.kind.toUpperCase() as 'CARD' | 'CASH' | 'ACCOUNT',
    color: pm.color,
    // 결제일은 카드만 가질 수 있다. 서버가 다른 종류의 결제일을 거부한다.
    billingDay: pm.kind === 'card' ? pm.billingDay : null,
    captureAlias: pm.captureAlias ?? null,
  };
}

export const usePaymentMethods = create<State & Actions>()(
  persist(
    (set, get) => ({
      methods: SEED,

      add: (pm) => {
        set((s) => ({ methods: [...s.methods, pm] }));

        api.paymentMethods
          .create(toServerInput(pm))
          .then((saved) =>
            set((s) => ({
              methods: s.methods.map((m) => (m.id === pm.id ? toAppPaymentMethod(saved) : m)),
            })),
          )
          .catch(() => undefined);
      },

      update: (id, patch) => {
        const next = { ...get().methods.find((m) => m.id === id), ...patch } as PaymentMethod;
        set((s) => ({ methods: s.methods.map((m) => (m.id === id ? next : m)) }));

        const serverId = toServerId(id);
        if (serverId) {
          api.paymentMethods
            .update(serverId, { ...toServerInput(next), captureAlias: aliasForUpdate(next) })
            .catch(() => undefined);
        }
      },

      linkAlias: (id, alias) => {
        const value = alias?.trim() || null;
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
        const send = (m: PaymentMethod, captureAlias: string) => {
          const serverId = toServerId(m.id);

          return serverId
            ? api.paymentMethods.update(serverId, { ...toServerInput(m), captureAlias }).catch(() => undefined)
            : Promise.resolve(undefined);
        };

        const target = get().methods.find((m) => m.id === id);

        Promise.all(holders.map((h) => send(h, ''))).then(() => (target ? send(target, value ?? '') : undefined));
      },

      remove: (id) => {
        set((s) => ({ methods: s.methods.filter((m) => m.id !== id) }));

        const serverId = toServerId(id);
        if (serverId) api.paymentMethods.remove(serverId).catch(() => undefined);
      },
    }),
    { name: 'moneyminder.payment-methods.v1', storage: persistStorage },
  ),
);

function sameAlias(a: string | null | undefined, b: string): boolean {
  return a != null && a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase();
}

export function usePaymentMethod(id: string | null): PaymentMethod | undefined {
  return usePaymentMethods((s) => (id ? s.methods.find((m) => m.id === id) : undefined));
}
