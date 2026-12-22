import { create } from "zustand";
import { persist } from "zustand/middleware";

import { persistStorage } from "@/shared/lib/storage";

import { type ContentDocument, resolveContent } from "../model/content";
import type { Market } from "../model/market";
import { EMPTY_PLAN, forYear, type Plan, restorePlan } from "../model/plan";
import type { Policy } from "../model/policy";
import type { InvestType, ProductSummary } from "../model/product";
import type { Profile } from "../model/profile";
import type { Surplus } from "../model/surplus";
import type { InvestAccount, InvestReference } from "../port/InvestGateway";
import { type Kept, NOTHING_KEPT, restoreKept } from "./kept";

export const POLICY_CODE = "youth";

export type InvestPorts = {
  server: InvestReference;
  device: InvestReference;
  account: InvestAccount;
  /** 서버 값을 받기 전에, 그리고 서버 값이 깨졌을 때 쓰는 앱에 담긴 값. */
  bundled: ContentDocument;
  today?: () => Date;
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
  /** 용어 · 기준값 · 문구 · 묶음. 언제나 빠진 데 없이 채워져 있다. */
  content: ContentDocument;
  contentVersion: string | null;
  kept: Kept;
  profile: Profile | null;
  plan: Plan;
  /** 서버에 못 올린 내 조건 · 계획이 기기에 남아 있다. */
  unsynced: boolean;
};

type Actions = {
  /** 서버를 기다리지 않고 기기 안 자료로 먼저 그린다. */
  loadDevice: () => Promise<void>;
  load: () => Promise<void>;
  loadProduct: (id: string) => Promise<void>;
  loadMarket: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  savePlan: (patch: Partial<Plan>) => Promise<void>;
};

export function createInvestStore({
  server,
  device,
  account,
  bundled,
  today = () => new Date(),
}: InvestPorts) {
  const year = () => today().getFullYear();

  async function prefer<T>(
    pick: (from: InvestReference) => Promise<T>,
    kept?: () => T | null | undefined,
  ): Promise<{ value: T; source: State["source"] }> {
    try {
      return { value: await pick(server), source: "server" };
    } catch {
      return { value: kept?.() ?? (await pick(device)), source: "device" };
    }
  }

  let revision = 0;
  let upgraded = false;
  let queue: Promise<void> = Promise.resolve();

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

        function keep(patch: Partial<Kept>) {
          set((s) => ({ kept: { ...s.kept, ...patch } }));
        }

        async function refreshContent() {
          try {
            const latest = await server.contentVersion();

            if (latest && latest === get().contentVersion) return;

            const { version, document } = await server.content();

            set({
              content: resolveContent(bundled, document),
              contentVersion: version,
            });
          } catch {
            // 마지막으로 받은 값, 없으면 앱에 담긴 값으로 계속 간다.
          }
        }

        async function showDevice() {
          const [surplus, products, policy] = await Promise.all([
            device.surplus(),
            get().kept.products ?? device.products(),
            device.policy(POLICY_CODE, get().profile),
          ]);

          // 서버 값이 먼저 자리 잡았으면 기기 값으로 되돌리지 않는다.
          if (upgraded) return;

          set((s) => ({
            status: s.status === "idle" ? "loading" : s.status,
            source: "device",
            surplus,
            products,
            policy,
          }));
        }

        // 올리기는 한 줄로 세운다. 겹쳐서 나가면 늦게 끝난 옛 값이 서버에 남는다.
        function push() {
          const run = async () => {
            // 앞 차례가 이미 올렸거나 계정이 바뀌어 비웠다.
            if (!get().unsynced) return;

            const mine = revision;
            const { profile, plan } = get();

            try {
              if (profile) await account.saveProfile(profile);
              await account.savePlan(plan);
              // 올리는 사이 또 고쳤으면 서버는 아직 옛 값이다.
              if (mine === revision) set({ unsynced: false });
            } catch {
              // 다음에 열 때 다시 올린다.
            }
          };

          queue = queue.then(run, run);

          return queue;
        }

        function edit(patch: Pick<State, "profile"> | Pick<State, "plan">) {
          revision += 1;
          set({ ...patch, unsynced: true });

          return push();
        }

        async function syncAccount() {
          if (get().unsynced) return push();

          const before = revision;

          try {
            const [profile, plan] = await Promise.all([
              account.profile(),
              account.plan(),
            ]);

            // 받아 오는 사이 고친 값이 있으면 그쪽이 새것이다.
            if (before === revision) {
              set({ profile, plan: forYear(plan, year()) });
            }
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
          content: bundled,
          contentVersion: null,
          kept: NOTHING_KEPT,
          profile: null,
          plan: EMPTY_PLAN,
          unsynced: false,

          loadDevice: showDevice,

          load: async () => {
            if (get().status === "idle") set({ status: "loading" });

            await Promise.all([
              get().surplus ? undefined : showDevice(),
              syncAccount(),
            ]);

            const [surplus, products] = await Promise.all([
              prefer((r) => r.surplus()),
              prefer(
                (r) => r.products(),
                () => get().kept.products,
              ),
              refreshContent(),
            ]);

            await refreshPolicy();
            upgraded = true;
            if (products.source === "server" && products.value.length > 0) {
              keep({ products: products.value });
            }
            set({
              status: "ready",
              source: surplus.source,
              surplus: surplus.value,
              products: products.value,
            });
          },

          loadProduct: async (id) => {
            const { value, source } = await prefer(
              (r) => r.product(id),
              () => get().kept.details[id],
            );

            set((s) => ({ details: { ...s.details, [id]: value } }));
            if (source === "server" && value) {
              keep({ details: { ...get().kept.details, [id]: value } });
            }
          },

          loadMarket: async () => {
            const { value, source } = await prefer(
              (r) => r.market(),
              () => get().kept.market,
            );

            set({ market: value });
            if (source === "server") keep({ market: value });
          },

          saveProfile: async (profile) => {
            await edit({ profile });
            await refreshPolicy();
          },

          savePlan: (patch) =>
            edit({ plan: { ...forYear(get().plan, year()), ...patch } }),
        };
      },
      {
        name: "moneyminder.invest.v1",
        storage: persistStorage,
        partialize: (s) => ({
          profile: s.profile,
          plan: s.plan,
          unsynced: s.unsynced,
          content: s.content,
          contentVersion: s.contentVersion,
          kept: s.kept,
        }),
        merge: (persisted, current) => {
          const stored = persisted as Partial<State> | undefined;

          return {
            ...current,
            ...stored,
            plan: restorePlan(stored?.plan, year()),
            content: resolveContent(bundled, stored?.content),
            contentVersion:
              typeof stored?.contentVersion === "string"
                ? stored.contentVersion
                : null,
            kept: restoreKept(stored?.kept),
          };
        },
      },
    ),
  );
}
