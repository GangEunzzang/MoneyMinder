import { ApiError } from "@/shared/lib/api";
import { persistStorage } from "@/shared/lib/storage";

import { BUNDLED_CONTENT } from "../adapter/bundledContent";
import { pensionRules } from "../model/content";
import { EMPTY_PLAN, type Plan } from "../model/plan";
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
  ageMin: 19,
  ageMax: 34,
  incomeMax: 75000000,
  generalIncomeMax: 60000000,
  preferredIncomeMax: 36000000,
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
    recorded: 0,
    months: [],
  }),
  products: async () => [],
  product: async () => null,
  policy: async () => policy(from),
  market: async () => ({ rates: [], quotes: [] }),
  content: async () => ({ version: null, document: BUNDLED_CONTENT }),
  contentVersion: async () => null,
});

const down: InvestReference = {
  surplus: () => Promise.reject(new Error("down")),
  products: () => Promise.reject(new Error("down")),
  product: () => Promise.reject(new Error("down")),
  policy: () => Promise.reject(new Error("down")),
  market: () => Promise.reject(new Error("down")),
  content: () => Promise.reject(new Error("down")),
  contentVersion: () => Promise.reject(new Error("down")),
};

const TODAY = () => new Date(2026, 11, 6);

const me: Profile = {
  age: 28,
  salary: 33600000,
  work: "employee",
  homeless: true,
};

function account(overrides: Partial<InvestAccount> = {}) {
  return {
    profile: jest.fn(async () => null),
    saveProfile: jest.fn(async (_fields: (keyof Profile)[], p: Profile) => p),
    plan: jest.fn(async () => EMPTY_PLAN),
    savePlan: jest.fn(async (_fields: (keyof Plan)[], p: Plan) => p),
    ...overrides,
  } satisfies InvestAccount;
}

describe("invest store", () => {
  beforeEach(() => persistStorage?.removeItem("moneyminder.invest.v1"));

  it("서버가 닿으면 서버 값을 쓴다", async () => {
    const acc = account({ profile: jest.fn(async () => me) });
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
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
      bundled: BUNDLED_CONTENT,
      server: down,
      device: reference("device", 100000),
      account: account({ plan: () => Promise.reject(new Error("down")) }),
    });

    await store.getState().load();

    expect(store.getState().source).toBe("device");
    expect(store.getState().surplus?.average).toBe(100000);
    expect(store.getState().plan).toEqual({
      ...EMPTY_PLAN,
      pensionYear: new Date().getFullYear(),
    });
  });

  it("못 올린 내 조건이 있으면 기기에서 판정하고, 다음에 열 때 올린다", async () => {
    const saveProfile = jest.fn<Promise<Profile>, [(keyof Profile)[], Profile, number]>(() =>
      Promise.reject(new Error("down")),
    );
    const failing = account({ saveProfile, profile: jest.fn(async () => me) });
    const ports = {
      server: reference("server", 500000),
      device: reference("device", 100000),
    };
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      ...ports,
      account: failing,
    });

    await store.getState().saveProfile(me);

    expect(store.getState().unsynced).toBe(true);
    expect(store.getState().policy?.name).toBe("device");

    saveProfile.mockImplementation(async (_fields, p) => p);
    await store.getState().load();

    expect(saveProfile).toHaveBeenLastCalledWith(
      ["age", "salary", "work", "homeless"],
      me,
      new Date().getFullYear(),
    );
    expect(store.getState().profile).toEqual(me);
    expect(store.getState().unsynced).toBe(false);
    expect(store.getState().policy?.name).toBe("server");
  });

  it("계획은 바꾼 칸만 올린다", async () => {
    const acc = account();
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
      today: TODAY,
    });

    await store.getState().savePlan({ emergencyMonths: 6 });

    expect(acc.savePlan).toHaveBeenCalledWith(["emergencyMonths"], {
      ...EMPTY_PLAN,
      pensionYear: 2026,
      emergencyMonths: 6,
    });
    expect(store.getState().unsynced).toBe(false);
  });

  it("저장이 겹쳐도 마지막 값이 서버에 마지막으로 올라간다", async () => {
    const sent: number[] = [];
    let release: () => void = () => undefined;
    const first = new Promise<void>((resolve) => (release = resolve));
    const acc = account({
      savePlan: jest.fn(async (_fields, p) => {
        if (sent.length === 0) await first;
        sent.push(p.emergencyMonths);

        return p;
      }),
    });
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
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
      savePlan: jest.fn(async (_fields, p) => {
        if (sent.push(p.emergencyMonths) === 1) throw new Error("down");

        return p;
      }),
    });
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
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
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
    });

    const loading = store.getState().load();

    await new Promise((resolve) => setTimeout(resolve, 0));
    const saving = store.getState().savePlan({ emergencyMonths: 5 });

    release();
    await Promise.all([loading, saving]);

    expect(store.getState().plan.emergencyMonths).toBe(5);
  });

  it("서버를 기다리는 동안 기기 자료를 먼저 보여 주고, 닿으면 서버 값으로 바꾼다", async () => {
    let release: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => (release = resolve));
    const server = reference("server", 500000);
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: {
        ...server,
        surplus: async () => {
          await slow;

          return server.surplus();
        },
      },
      device: reference("device", 100000),
      account: account(),
    });

    const loading = store.getState().load();

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(store.getState()).toMatchObject({
      status: "loading",
      source: "device",
    });
    expect(store.getState().surplus?.average).toBe(100000);
    expect(store.getState().policy?.name).toBe("device");

    release();
    await loading;

    expect(store.getState()).toMatchObject({
      status: "ready",
      source: "server",
    });
    expect(store.getState().surplus?.average).toBe(500000);
  });

  it("서버 값이 자리 잡은 뒤에는 기기 자료로 되돌리지 않는다", async () => {
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: account(),
    });

    await store.getState().loadDevice();
    expect(store.getState().surplus?.average).toBe(100000);

    await store.getState().load();
    await store.getState().loadDevice();

    expect(store.getState().source).toBe("server");
    expect(store.getState().surplus?.average).toBe(500000);
  });

  it("서버 계획이 지난해 것이면 올해 넣은 돈은 0 이다", async () => {
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: account({
        plan: jest.fn(async () => ({
          ...EMPTY_PLAN,
          pensionPaid: 6000000,
          pensionYear: 2025,
        })),
      }),
      today: TODAY,
    });

    store.setState({ unsynced: false });
    await store.getState().load();

    expect(store.getState().plan).toMatchObject({
      pensionPaid: 0,
      pensionYear: 2026,
    });
  });

  it("올해 넣은 돈을 저장하면 올해로 적어 올린다", async () => {
    const acc = account();
    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: acc,
      today: TODAY,
    });

    store.setState({
      plan: { ...EMPTY_PLAN, pensionPaid: 6000000, pensionYear: 2025 },
    });
    await store.getState().savePlan({ pensionPaid: 3000000 });

    expect(acc.savePlan).toHaveBeenLastCalledWith(
      ["pensionPaid"],
      expect.objectContaining({ pensionPaid: 3000000, pensionYear: 2026 }),
    );
  });

  it("해가 없는 옛 저장분은 올해 것으로 되살린다", async () => {
    const { pensionYear: _dropped, ...old } = {
      ...EMPTY_PLAN,
      pensionPaid: 1200000,
    };

    await persistStorage?.setItem("moneyminder.invest.v1", {
      state: { profile: null, plan: old, unsynced: false },
      version: 0,
    });

    const store = createInvestStore({
      bundled: BUNDLED_CONTENT,
      server: reference("server", 500000),
      device: reference("device", 100000),
      account: account(),
      today: TODAY,
    });

    expect(store.getState().plan).toMatchObject({
      pensionPaid: 1200000,
      pensionYear: 2026,
    });
  });

  describe("고친 칸", () => {
    const older = { ...EMPTY_PLAN, emergencyMonths: 6, pensionYear: 2026 };
    const make = (over: Partial<InvestAccount>, joined = false) => {
      const acc = account(over);
      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: reference("server", 500000),
        device: reference("device", 100000),
        account: acc,
        today: TODAY,
        joined: () => joined,
      });

      return { acc, store };
    };

    it("올린 답에 담긴 다른 폰의 값은 받아들인다", async () => {
      const { store } = make({
        savePlan: jest.fn(async (_fields, p: Plan) => ({
          ...p,
          pensionPaid: 6000000,
        })),
      });

      await store.getState().savePlan({ emergencyMonths: 5 });

      expect(store.getState().plan).toMatchObject({
        emergencyMonths: 5,
        pensionPaid: 6000000,
      });
    });

    it("서버가 받지 않는 조건은 놓아 주고 계획은 올린다", async () => {
      const { acc, store } = make({
        saveProfile: jest.fn(() => Promise.reject(new ApiError(400, "범위"))),
      });

      await store.getState().saveProfile(me);
      await store.getState().savePlan({ emergencySaved: 1000 });

      expect(acc.savePlan).toHaveBeenCalledTimes(1);
      expect(store.getState().unsynced).toBe(false);
    });

    it("해가 바뀐 뒤 올려도 나이를 센 해를 함께 보낸다", async () => {
      let now = TODAY();
      const saveProfile = jest
        .fn<Promise<Profile>, [(keyof Profile)[], Profile, number]>()
        .mockRejectedValueOnce(new Error("down"))
        .mockImplementation(async (_fields, p) => p);
      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: reference("server", 500000),
        device: reference("device", 100000),
        account: account({ saveProfile }),
        today: () => now,
      });

      await store.getState().saveProfile(me);
      now = new Date(2027, 0, 1);
      await store.getState().flush();

      expect(saveProfile.mock.calls.map(([, , y]) => y)).toEqual([2026, 2026]);
    });

    it("칸을 나눠 적지 않던 앱의 저장분은 못 올린 것을 모두 올린다", async () => {
      await persistStorage?.setItem("moneyminder.invest.v1", {
        state: { profile: me, plan: older, unsynced: true },
        version: 0,
      } as never);
      const saveProfile = jest.fn(
        async (_fields: (keyof Profile)[], p: Profile) => p,
      );
      const savePlan = jest.fn(async (_fields: (keyof Plan)[], p: Plan) => p);
      const { store } = make({ saveProfile, savePlan }, true);

      await store.getState().flush();

      expect(saveProfile.mock.calls[0][0]).toHaveLength(4);
      expect(savePlan.mock.calls[0][0]).toHaveLength(5);
    });

    it("맞춘 적 없는 폰이 값이 있는 계정에 로그인하면 계정의 값이 남는다", async () => {
      const mine = { ...me, salary: 1 };
      const { acc, store } = make(
        {
          profile: jest.fn(async () => me),
          plan: jest.fn(async () => older),
          saveProfile: jest.fn(() => Promise.reject(new Error("down"))),
        },
        true,
      );

      store.setState({
        profile: mine,
        changed: { profile: ["salary"], plan: ["emergencySaved"] },
        unsynced: true,
      });
      await store.getState().flush();

      expect(acc.saveProfile).not.toHaveBeenCalled();
      expect(acc.savePlan).not.toHaveBeenCalled();
      expect(store.getState()).toMatchObject({ profile: me, plan: older });
    });

    it("맞춘 적 없는 폰이 빈 계정에 로그인하면 이 폰의 값이 올라간다", async () => {
      const { acc, store } = make({}, true);

      await store.getState().saveProfile(me);

      expect(acc.saveProfile).toHaveBeenCalledTimes(1);
      expect(store.getState()).toMatchObject({ profile: me, unsynced: false });
    });

    it("받아 오는 사이 가계부가 바뀌면 기기에서 다시 센 값이 남는다", async () => {
      let release: () => void = () => undefined;
      const slow = new Promise<void>((resolve) => (release = resolve));
      const server = reference("server", 500000);
      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: {
          ...server,
          surplus: async () => {
            await slow;

            return server.surplus();
          },
        },
        device: reference("device", 100000),
        account: account(),
      });
      const loading = store.getState().load();

      await new Promise((resolve) => setTimeout(resolve, 0));
      await store.getState().recount();
      release();
      await loading;

      expect(store.getState().surplus?.average).toBe(100000);
    });
  });

  describe("투자 정보", () => {
    const limit = (value: unknown) => ({
      parameters: [
        {
          ...BUNDLED_CONTENT.parameters.find(
            (p) => p.key === "pension.credit.limit.total",
          ),
          value,
        },
      ],
    });
    const total = (store: ReturnType<typeof createInvestStore>) =>
      pensionRules(store.getState().content).totalLimit;
    const item = {
      id: "usd",
      group: "global",
      name: "달러 예금",
      icon: "globe" as const,
      summary: "",
      risk: "none" as const,
      lock: "",
    };

    it("서버가 준 값을 쓰고, 판이 같으면 다시 내려받지 않는다", async () => {
      const content = jest.fn(async () => ({
        version: "v2",
        document: limit(10000000),
      }));
      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: {
          ...reference("server", 500000),
          content,
          contentVersion: async () => "v2",
        },
        device: reference("device", 100000),
        account: account(),
      });

      expect(total(store)).toBe(9000000);

      await store.getState().load();
      await store.getState().load();

      expect(total(store)).toBe(10000000);
      expect(content).toHaveBeenCalledTimes(1);
    });

    it("서버 값이 깨져 있으면 앱에 담긴 값으로 낸다", async () => {
      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: {
          ...reference("server", 500000),
          content: async () => ({ version: "v3", document: limit("천만원") }),
          contentVersion: async () => "v3",
        },
        device: reference("device", 100000),
        account: account(),
      });

      await store.getState().load();

      expect(store.getState().content).toEqual(BUNDLED_CONTENT);
    });

    it("서버가 닿지 않으면 마지막으로 받은 값과 상품을 쓴다", async () => {
      const online = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: {
          ...reference("server", 500000),
          products: async () => [item],
          content: async () => ({ version: "v2", document: limit(10000000) }),
          contentVersion: async () => "v2",
        },
        device: reference("device", 100000),
        account: account(),
      });

      await online.getState().load();

      const offline = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: down,
        device: reference("device", 100000),
        account: account(),
      });

      await offline.getState().load();

      expect(total(offline)).toBe(10000000);
      expect(offline.getState().products).toEqual([item]);
      expect(offline.getState().source).toBe("device");
    });

    it("기기에 적어 둔 값이 깨져 있으면 그 조각만 버린다", async () => {
      await persistStorage?.setItem("moneyminder.invest.v1", {
        state: {
          profile: null,
          plan: EMPTY_PLAN,
          unsynced: false,
          content: { ...limit(-5), texts: { "type.note": "받아 둔 문구" } },
          contentVersion: 7,
          kept: { products: [{ id: "usd" }], details: "?", market: null },
        },
        version: 0,
      } as never);

      const store = createInvestStore({
        bundled: BUNDLED_CONTENT,
        server: down,
        device: reference("device", 100000),
        account: account(),
      });

      expect(total(store)).toBe(9000000);
      expect(store.getState().content.texts["type.note"]).toBe("받아 둔 문구");
      expect(store.getState().contentVersion).toBeNull();
      expect(store.getState().kept).toEqual({
        products: null,
        details: {},
        market: null,
      });
    });
  });
});
