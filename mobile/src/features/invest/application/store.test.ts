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
});
