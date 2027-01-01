import { create } from "zustand";
import { persist } from "zustand/middleware";

import { era, isRefused } from "@/entities/unsent/store";
import { ApiError } from "@/shared/lib/api";
import { persistStorage } from "@/shared/lib/storage";

import { type ContentDocument, resolveContent } from "../model/content";
import type { Market } from "../model/market";
import {
  EMPTY_PLAN,
  forYear,
  isUntouched,
  type Plan,
  restorePlan,
} from "../model/plan";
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
  /** 지금 들어간 곳이 이 폰에서 만든 게스트가 아니라 로그인한 계정인가. */
  joined?: () => boolean;
};

type Parts = { profile: Profile; plan: Plan };
type Part = keyof Parts;
type Changed = { [P in Part]: (keyof Parts[P])[] };

const NOTHING_CHANGED: Changed = { profile: [], plan: [] };

/** 넣은 해는 넣은 돈을 따라간다. */
const FIELDS: Changed = {
  profile: ["age", "salary", "work", "homeless"],
  plan: [
    "emergencyMonths",
    "emergencySaved",
    "portfolio",
    "pensionPaid",
    "allocation",
  ],
};

/** 해가 바뀌면 지난해에 넣은 돈은 올릴 것이 아니다. */
const withoutPension = (changed: Changed): Changed => ({
  ...changed,
  plan: changed.plan.filter((k) => k !== "pensionPaid"),
});

const isConflict = (error: unknown) =>
  error instanceof ApiError && error.status === 409;

const left = (changed: Changed) => ({
  changed,
  unsynced: changed.profile.length + changed.plan.length > 0,
});

function pick<T extends object>(from: T, keys: (keyof T)[]): Partial<T> {
  return Object.fromEntries(keys.map((k) => [k, from[k]])) as Partial<T>;
}

function differing<T extends object>(before: T | null, after: T) {
  return (Object.keys(after) as (keyof T)[]).filter(
    (k) =>
      k !== "pensionYear" &&
      JSON.stringify(before?.[k]) !== JSON.stringify(after[k]),
  );
}

export type RefundBand = "low" | "high";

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
  /** 만 나이를 센 해. 해가 바뀐 뒤에 올려도 태어난 해가 밀리지 않는다. */
  ageYear: number;
  /** 서버에 못 올린 내 조건 · 계획이 기기에 남아 있다. */
  unsynced: boolean;
  /** 아직 못 올린 칸. 이 칸만 보내야 다른 폰에서 고친 칸을 덮지 않는다. */
  changed: Changed;
  /** 이 폰의 값을 계정과 한 번이라도 맞췄다. */
  matched: boolean;
  /** 내 조건 없이 환급 계산에서 고른 총급여 구간. */
  refundBand: RefundBand | null;
};

type Actions = {
  /** 서버를 기다리지 않고 기기 안 자료로 먼저 그린다. */
  loadDevice: () => Promise<void>;
  load: () => Promise<void>;
  loadProduct: (id: string) => Promise<void>;
  loadMarket: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  savePlan: (patch: Partial<Plan>) => Promise<void>;
  pickRefundBand: (band: RefundBand) => void;
  /** 가계부가 바뀌었다. 서버에 다 올라가기 전이라 기기 가계부로 다시 센다. */
  recount: () => Promise<void>;
  /** 못 올린 내 조건 · 계획을 보낸다. */
  flush: () => Promise<void>;
};

export function createInvestStore({
  server,
  device,
  account,
  bundled,
  today = () => new Date(),
  joined = () => false,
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
  let counted = 0;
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

        /** 이미 쓰던 계정에 처음 들어왔다. 계정에 값이 있으면 이 폰에서 고친 것은 버린다. */
        async function yieldToAccount(born: number) {
          const [profile, plan] = await Promise.all([
            account.profile(),
            account.plan(),
          ]);

          if (born !== era()) return;

          set((s) => {
            const taken = !isUntouched(plan);

            return {
              matched: true,
              ...(profile ? { profile, ageYear: year() } : {}),
              ...(taken ? { plan: forYear(plan, year()) } : {}),
              ...left({
                profile: profile ? [] : s.changed.profile,
                plan: taken ? [] : s.changed.plan,
              }),
            };
          });
        }

        async function send<P extends Part>(
          part: P,
          born: number,
          save: () => Promise<Parts[P]>,
        ) {
          const fields = get().changed[part];
          const sent = get()[part] as Parts[P] | null;

          if (born !== era() || fields.length === 0 || !sent) return;

          // 보내는 사이 또 고친 칸은 다시 보낸다.
          const settle = (saved: Partial<Parts[P]>) =>
            set((s) => {
              const now = s[part] as Parts[P];
              const rest = s.changed[part].filter(
                (k) =>
                  !fields.includes(k as never) ||
                  now[k as keyof Parts[P]] !== sent[k as keyof Parts[P]],
              );

              return {
                [part]: { ...now, ...saved, ...pick(now, rest as never) },
                ...left({ ...s.changed, [part]: rest }),
              };
            });

          try {
            const saved = await save();

            if (born === era()) settle(saved);
          } catch (error) {
            // 서버가 받지 않는 값은 다시 보내도 같다. 붙들고 있으면 뒤에 고친 것까지 막힌다.
            if (born === era() && isRefused(error) && !isConflict(error)) {
              settle({});
            }
          }
        }

        async function pushNow() {
          // 앞 차례가 이미 올렸거나 계정이 바뀌어 비웠다.
          if (!get().unsynced) return;

          const born = era();

          if (!get().matched && joined()) {
            try {
              await yieldToAccount(born);
            } catch {
              return;
            }
          }

          await send("profile", born, () => {
            const { profile, changed, ageYear } = get();

            return account.saveProfile(changed.profile, profile!, ageYear);
          });
          await send("plan", born, async () => {
            const { plan, changed } = get();

            return forYear(
              await account.savePlan(changed.plan, plan),
              year(),
            );
          });
          if (born === era() && !get().unsynced) set({ matched: true });
        }

        // 올리기와 받기는 한 줄로 세운다. 겹치면 늦게 끝난 옛 값이 남는다.
        function inLine(run: () => Promise<void>) {
          queue = queue.then(run, run);

          return queue;
        }

        const push = () => inLine(pushNow);

        function edit<P extends Part>(
          part: P,
          before: Parts[P] | null,
          after: Parts[P],
          extra: Partial<State> = {},
        ) {
          revision += 1;
          set((s) => ({
            ...extra,
            [part]: after,
            ...left({
              ...s.changed,
              [part]: [
                ...new Set([...s.changed[part], ...differing(before, after)]),
              ],
            }),
          }));

          return push();
        }

        async function pullNow() {
          await pushNow();

          const before = revision;
          const born = era();

          try {
            const [profile, plan] = await Promise.all([
              account.profile(),
              account.plan(),
            ]);

            // 받아 오는 사이 고친 값이 있으면 그쪽이 새것이다.
            if (before !== revision || born !== era()) return;

            set((s) => {
              const mine = s.changed.profile;

              return {
                profile:
                  s.profile && mine.length > 0
                    ? { ...s.profile, ...profile, ...pick(s.profile, mine) }
                    : profile,
                ageYear: mine.includes("age") ? s.ageYear : year(),
                plan: {
                  ...forYear(plan, year()),
                  ...pick(s.plan, s.changed.plan),
                },
                matched: s.matched || !s.unsynced,
              };
            });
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
          ageYear: year(),
          unsynced: false,
          changed: NOTHING_CHANGED,
          matched: false,
          refundBand: null,

          loadDevice: showDevice,

          load: async () => {
            if (get().status === "idle") set({ status: "loading" });

            await Promise.all([
              get().surplus ? undefined : showDevice(),
              inLine(pullNow),
            ]);

            const before = counted;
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
              products: products.value,
              // 받아 오는 사이 가계부가 바뀌었으면 서버가 센 값이 옛것이다.
              ...(before === counted
                ? { source: surplus.source, surplus: surplus.value }
                : {}),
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
            const before = get().profile;

            await edit(
              "profile",
              before,
              profile,
              before?.age === profile.age ? {} : { ageYear: year() },
            );
            await refreshPolicy();
          },

          savePlan: (patch) => {
            const { plan, changed } = get();
            const before = forYear(plan, year());

            if (before !== plan) set(left(withoutPension(changed)));

            return edit("plan", before, { ...before, ...patch });
          },

          pickRefundBand: (refundBand) => set({ refundBand }),

          recount: async () => {
            if (!get().surplus) return;

            counted += 1;
            const mine = counted;
            const surplus = await device.surplus();

            if (mine === counted && get().surplus) {
              set({ surplus, source: "device" });
            }
          },

          flush: push,
        };
      },
      {
        name: "moneyminder.invest.v1",
        storage: persistStorage,
        partialize: (s) => ({
          profile: s.profile,
          plan: s.plan,
          ageYear: s.ageYear,
          unsynced: s.unsynced,
          changed: s.changed,
          matched: s.matched,
          refundBand: s.refundBand,
          content: s.content,
          contentVersion: s.contentVersion,
          kept: s.kept,
        }),
        merge: (persisted, current) => {
          const stored = persisted as Partial<State> | undefined;
          const plan = restorePlan(stored?.plan, year());
          // 칸을 나눠 적지 않던 앱은 무엇을 못 올렸는지 모른다.
          const changed =
            stored?.changed ?? (stored?.unsynced ? FIELDS : NOTHING_CHANGED);
          const turned = (stored?.plan?.pensionYear ?? year()) < year();

          return {
            ...current,
            ...stored,
            plan,
            ...left({
              ...(turned ? withoutPension(changed) : changed),
              ...(stored?.profile ? {} : { profile: [] }),
            }),
            matched: stored?.matched ?? stored != null,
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
