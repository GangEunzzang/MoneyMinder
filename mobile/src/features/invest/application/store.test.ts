import { EMPTY_PLAN } from "../model/plan";
import type { Policy } from "../model/policy";
import type { Profile } from "../model/profile";
import type { InvestAccount, InvestReference } from "../port/InvestGateway";
import { createInvestStore } from "./store";

jest.mock("@/shared/lib/storage", () => {
  const { createJSONStorage } = jest.requireActual("zustand/middleware");
  const memory = new Map<string, string>();

  return {
    persistStorage: createJSONStorage(() => ({
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    })),
  };
});

const policy = (from: string): Policy => ({
  code: "youth",
  name: from,
  monthlyLimit: 500000,
  months: 36,
  recruiting: false,
  roundNote: "",
  asOf: "2026-12-06",
  source: "",
  generalRate: 0.06,
  preferredRate: 0.12,
  age: "met",
  income: "met",
  household: "selfCheck",
  type: "general",
  rate: 0.06,
});

const reference = (from: string, average: number): InvestReference => ({
  surplus: async () => ({
    average,
    income: average,
    expense: 0,
    enough: true,
    months: [],
  }),
  products: async () => [],
  product: async () => null,
  policy: async () => policy(from),
  market: async () => ({ rates: [], quotes: [] }),
});

const down: InvestReference = {
  surplus: () => Promise.reject(new Error("down")),
  products: () => Promise.reject(new Error("down")),
  product: () => Promise.reject(new Error("down")),
  policy: () => Promise.reject(new Error("down")),
  market: () => Promise.reject(new Error("down")),
};

const me: Profile = {
  age: 28,
  salary: 33600000,
  work: "employee",
  homeless: true,
};

function account(overrides: Partial<InvestAccount> = {}) {
  return {
    profile: jest.fn(async () => null),
    saveProfile: jest.fn(async (p: Profile) => p),
    plan: jest.fn(async () => EMPTY_PLAN),
    savePlan: jest.fn(async (p) => p),
    ...overrides,
  } satisfies InvestAccount;
}

describe("invest store", () => {
  it("서버가 닿으면 서버 값을 쓴다", async () => {
    const acc = account({ profile: jest.fn(async () => me) });
    const store = createInvestStore({
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    await store.getState().load();

    expect(store.getState()).toMatchObject({
      status: "ready",
      source: "server",
      profile: me,
    });
    expect(store.getState().surplus?.average).toBe(500000);
    expect(store.getState().policy?.name).toBe("server");
  });

  it("서버가 죽어 있으면 기기 자료로 낸다", async () => {
    const store = createInvestStore({
      server: down,
      device: reference("device", 100000),
      account: account({ plan: () => Promise.reject(new Error("down")) }),
    });

    await store.getState().load();

    expect(store.getState().source).toBe("device");
    expect(store.getState().surplus?.average).toBe(100000);
    expect(store.getState().plan).toEqual(EMPTY_PLAN);
  });

  it("못 올린 내 조건이 있으면 기기에서 판정하고, 다음에 열 때 올린다", async () => {
    const saveProfile = jest.fn<Promise<Profile>, [Profile]>(() =>
      Promise.reject(new Error("down")),
    );
    const failing = account({ saveProfile });
    const ports = {
      server: reference("server", 500000),
      device: reference("device", 100000),
    };
    const store = createInvestStore({ ...ports, account: failing });

    await store.getState().saveProfile(me);

    expect(store.getState().unsynced).toBe(true);
    expect(store.getState().policy?.name).toBe("device");

    saveProfile.mockImplementation(async (p) => p);
    await store.getState().load();

    expect(saveProfile).toHaveBeenLastCalledWith(me);
    expect(failing.profile).not.toHaveBeenCalled();
    expect(store.getState().unsynced).toBe(false);
    expect(store.getState().policy?.name).toBe("server");
  });

  it("계획은 바꾼 부분만 덮어쓰고 통째로 올린다", async () => {
    const acc = account();
    const store = createInvestStore({
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    await store.getState().savePlan({ emergencyMonths: 6 });

    expect(acc.savePlan).toHaveBeenCalledWith({
      ...EMPTY_PLAN,
      emergencyMonths: 6,
    });
    expect(store.getState().unsynced).toBe(false);
  });

  it("저장이 겹쳐도 마지막 값이 서버에 마지막으로 올라간다", async () => {
    const sent: number[] = [];
    let release: () => void = () => undefined;
    const first = new Promise<void>((resolve) => (release = resolve));
    const acc = account({
      savePlan: jest.fn(async (p) => {
        if (sent.length === 0) await first;
        sent.push(p.emergencyMonths);

        return p;
      }),
    });
    const store = createInvestStore({
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    const a = store.getState().savePlan({ emergencyMonths: 4 });
    const b = store.getState().savePlan({ emergencyMonths: 6 });

    release();
    await Promise.all([a, b]);

    expect(sent[sent.length - 1]).toBe(6);
    expect(store.getState().plan.emergencyMonths).toBe(6);
    expect(store.getState().unsynced).toBe(false);
  });

  it("앞선 올리기가 실패해도 뒤따른 올리기가 마지막 값을 올리면 맞춰진 것이다", async () => {
    const sent: number[] = [];
    const acc = account({
      savePlan: jest.fn(async (p) => {
        if (sent.push(p.emergencyMonths) === 1) throw new Error("down");

        return p;
      }),
    });
    const store = createInvestStore({
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    await Promise.all([
      store.getState().savePlan({ emergencyMonths: 4 }),
      store.getState().savePlan({ emergencyMonths: 6 }),
    ]);

    expect(sent).toEqual([6, 6]);
    expect(store.getState().unsynced).toBe(false);
  });

  it("불러오는 사이 고친 값은 서버 값으로 덮이지 않는다", async () => {
    let release: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => (release = resolve));
    const acc = account({
      plan: jest.fn(async () => {
        await slow;

        return EMPTY_PLAN;
      }),
    });
    const store = createInvestStore({
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    const loading = store.getState().load();
    const saving = store.getState().savePlan({ emergencyMonths: 5 });

    release();
    await Promise.all([loading, saving]);

    expect(store.getState().plan.emergencyMonths).toBe(5);
  });
});
