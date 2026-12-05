import { create } from "zustand";
import { persist } from "zustand/middleware";

import { persistStorage } from "@/shared/lib/storage";

import type { Market } from "../model/market";
import { EMPTY_PLAN, type Plan } from "../model/plan";
import type { Policy } from "../model/policy";
import type { InvestType, ProductSummary } from "../model/product";
import type { Profile } from "../model/profile";
import type { Surplus } from "../model/surplus";
import type { InvestAccount, InvestReference } from "../port/InvestGateway";

export const POLICY_CODE = "youth";

export type InvestPorts = {
  server: InvestReference;
  device: InvestReference;
  account: InvestAccount;
};

type State = {
  status: "idle" | "loading" | "ready";
  /** 서버에서 받았는지, 기기 안 자료로 냈는지. 화면 각주가 달라진다. */
  source: "server" | "device";
  surplus: Surplus | null;
  products: ProductSummary[];
  details: Record<string, InvestType | null>;
  policy: Policy | null;
  market: Market | null;
  profile: Profile | null;
  plan: Plan;
  /** 서버에 못 올린 내 조건 · 계획이 기기에 남아 있다. */
  unsynced: boolean;
};

type Actions = {
  load: () => Promise<void>;
  loadProduct: (id: string) => Promise<void>;
  loadMarket: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  savePlan: (patch: Partial<Plan>) => Promise<void>;
};

export function createInvestStore({ server, device, account }: InvestPorts) {
  async function prefer<T>(
    pick: (from: InvestReference) => Promise<T>,
  ): Promise<{ value: T; source: State["source"] }> {
    try {
      return { value: await pick(server), source: "server" };
    } catch {
      return { value: await pick(device), source: "device" };
    }
  }

  return create<State & Actions>()(
    persist(
      (set, get) => {
        async function refreshPolicy() {
          const { profile, unsynced } = get();
          // 서버의 내 조건이 기기보다 낡았으면 서버 판정을 믿을 수 없다.
          const policy = unsynced
            ? await device.policy(POLICY_CODE, profile)
            : (await prefer((r) => r.policy(POLICY_CODE, profile))).value;

          set({ policy });
        }

        async function syncAccount() {
          try {
            if (get().unsynced) {
              const { profile, plan } = get();

              if (profile) await account.saveProfile(profile);
              await account.savePlan(plan);
              set({ unsynced: false });

              return;
            }

            const [profile, plan] = await Promise.all([
              account.profile(),
              account.plan(),
            ]);

            set({ profile, plan });
          } catch {
            // 기기에 있는 값으로 계속 간다.
          }
        }

        return {
          status: "idle",
          source: "device",
          surplus: null,
          products: [],
          details: {},
          policy: null,
          market: null,
          profile: null,
          plan: EMPTY_PLAN,
          unsynced: false,

          load: async () => {
            if (get().status === "idle") set({ status: "loading" });

            await syncAccount();

            const [surplus, products] = await Promise.all([
              prefer((r) => r.surplus()),
              prefer((r) => r.products()),
            ]);

            await refreshPolicy();
            set({
              status: "ready",
              source: surplus.source,
              surplus: surplus.value,
              products: products.value,
            });
          },

          loadProduct: async (id) => {
            const { value } = await prefer((r) => r.product(id));

            set((s) => ({ details: { ...s.details, [id]: value } }));
          },

          loadMarket: async () => {
            set({ market: (await prefer((r) => r.market())).value });
          },

          saveProfile: async (profile) => {
            set({ profile, unsynced: true });

            try {
              await account.saveProfile(profile);
              await account.savePlan(get().plan);
              set({ unsynced: false });
            } catch {
              // 다음에 열 때 다시 올린다.
            }

            await refreshPolicy();
          },

          savePlan: async (patch) => {
            const plan = { ...get().plan, ...patch };

            set({ plan, unsynced: true });

            try {
              const { profile } = get();

              if (profile) await account.saveProfile(profile);
              await account.savePlan(plan);
              set({ unsynced: false });
            } catch {
              // 다음에 열 때 다시 올린다.
            }
          },
        };
      },
      {
        name: "moneyminder.invest.v1",
        storage: persistStorage,
        partialize: (s) => ({
          profile: s.profile,
          plan: s.plan,
          unsynced: s.unsynced,
        }),
      },
    ),
  );
}
