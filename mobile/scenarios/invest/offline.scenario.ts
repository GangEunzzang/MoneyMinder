import { BUNDLED_PRODUCTS } from '@/features/invest/adapter/bundledCatalog';
import { BUNDLED_CONTENT } from '@/features/invest/adapter/bundledContent';

import { type Fault, type Network } from '../phone';
import {
  addToAllocation,
  amounts,
  flow,
  invest,
  investOn,
  investPhone,
  monthsAgo,
  openInvest,
  phoneWithSurplus,
  PROFILE,
  saveAllocation,
  saveEmergency,
  slices,
} from './helpers';

const broken =
  (fault: Fault, ...paths: string[]): Network =>
  (method, path) =>
    paths.some((p) => path.startsWith(`/api/v1/${p}`) && method === 'PATCH') ? fault : null;
const unread =
  (fault: Fault, ...paths: string[]): Network =>
  (_, path) =>
    paths.some((p) => path.startsWith(`/api/v1/${p}`)) ? fault : null;

describe('투자 — 끊김 · 거절', () => {
  describe('저장이 서버에 닿지 못한다', () => {
    it.each([
      ['연결이 끊긴 채', 'drop'],
      ['서버가 500 을 주는 사이', 500],
      ['응답만 못 받은 채', 'lostReply'],
    ] as const)('%s 고친 조건과 계획은 폰에 남고, 다시 연결되면 서버에 그대로 있다', async (_, fault) => {
      const phone = await phoneWithSurplus();
      await invest(phone).saveProfile({ ...PROFILE, age: 50 });
      phone.network = broken(fault, 'invest-profiles', 'savings-plans');
      await invest(phone).saveProfile(PROFILE);
      await saveEmergency(phone, 9, 2_000_000, 150_000);
      expect(invest(phone)).toMatchObject({ profile: PROFILE, unsynced: true, plan: { emergencyMonths: 9 } });

      phone.network = 'off';
      await openInvest(phone);
      expect(invest(phone)).toMatchObject({ profile: PROFILE, unsynced: true, plan: { emergencyMonths: 9, emergencySaved: 2_000_000 } });

      phone.network = 'on';
      await openInvest(phone);
      const { plan, profile } = await investOn(phone.guest()!);
      expect(invest(phone).unsynced).toBe(false);
      expect(profile).toMatchObject({ annualSalary: PROFILE.salary, workType: 'SME' });
      expect(plan).toMatchObject({ emergencyMonths: 9, emergencySaved: 2_000_000 });
      expect(amounts(plan)).toEqual({ emergency: 150_000 });
    });

    it('조건은 올라갔는데 계획만 거절돼도 다음에 켤 때 계획이 마저 올라간다', async () => {
      const phone = await investPhone();
      phone.network = broken(503, 'savings-plans');
      await invest(phone).saveProfile(PROFILE);
      await invest(phone).savePlan({ pensionPaid: 3_000_000 });
      phone.network = 'on';
      await openInvest(phone);

      expect((await investOn(phone.guest()!)).plan.pensionPaid).toBe(3_000_000);
      expect(invest(phone).plan.pensionPaid).toBe(3_000_000);
    });

    it('끊긴 사이 고친 것이 있어도 연결된 뒤 하나만 더 고치면 앱을 끄지 않아도 모두 올라간다', async () => {
      const phone = await investPhone();
      phone.network = 'off';
      await invest(phone).saveProfile(PROFILE);
      await invest(phone).savePlan({ pensionPaid: 3_000_000 });
      phone.network = 'on';
      await invest(phone).savePlan({ portfolio: 'stable' });
      const { plan, profile } = await investOn(phone.guest()!);

      expect(profile!.annualSalary).toBe(PROFILE.salary);
      expect(plan).toMatchObject({ pensionPaid: 3_000_000, portfolioType: 'STABLE' });
    });

    it('처음 켤 때부터 오프라인이던 폰에서 정한 조건과 배분도 연결되면 올라간다', async () => {
      const phone = await investPhone('off');
      await invest(phone).saveProfile(PROFILE);
      await saveEmergency(phone, 6, 0, 200_000);
      await addToAllocation(phone, 'isa');
      await saveAllocation(phone, { isa: 100_000 });
      phone.network = 'on';
      await openInvest(phone);
      const { plan, profile } = await investOn(phone.guest()!);

      expect(profile!.annualSalary).toBe(PROFILE.salary);
      expect(amounts(plan)).toEqual({ emergency: 200_000, isa: 100_000 });
    });

    it('아직 못 올린 조건이 있으면 서버의 옛 조건이 아니라 방금 고친 조건으로 가입 자격을 판정한다', async () => {
      const phone = await investPhone();
      await invest(phone).saveProfile({ ...PROFILE, age: 50 });
      expect(invest(phone).policy!.type).toBe('ineligible');

      phone.network = broken(500, 'invest-profiles');
      await invest(phone).saveProfile(PROFILE);
      expect(invest(phone).policy).toMatchObject({ type: 'preferred', rate: 0.12 });

      await openInvest(phone);
      expect(invest(phone).policy).toMatchObject({ type: 'preferred', rate: 0.12 });
    });
  });

  describe('서버에서 읽지 못한다', () => {
    it('끊긴 채 켜도 폰의 가계부로 낸 남는 돈이 서버가 낸 것과 원 단위까지 같다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(1), 3_000_001, 1_234_567);
      await flow(phone, monthsAgo(2), 0, 765_432);
      await flow(phone, monthsAgo(3), 1_000_000, 100_000);
      await openInvest(phone);
      const online = invest(phone);
      expect(online.source).toBe('server');

      phone.network = 'off';
      await openInvest(phone);
      const offline = invest(phone);

      expect(offline.source).toBe('device');
      expect(offline.surplus).toEqual(online.surplus);
    });

    it.each(['drop', 500] as const)('남는 돈 계산만 막혀도(%s) 폰의 가계부로 보여 주고 내 계획은 서버 것을 쓴다', async (fault) => {
      const phone = await phoneWithSurplus();
      await saveEmergency(phone, 6, 0, 100_000);
      phone.network = unread(fault, 'surpluses');
      await openInvest(phone);

      expect(invest(phone)).toMatchObject({ source: 'device', surplus: { average: 1_200_000 }, plan: { emergencyMonths: 6 } });
    });

    it('조건과 계획을 못 읽어도 폰에 있던 값이 비워지지 않는다', async () => {
      const phone = await investPhone();
      await invest(phone).saveProfile(PROFILE);
      await saveEmergency(phone, 6, 500_000, 100_000);
      phone.network = unread(500, 'invest-profiles', 'savings-plans');
      await openInvest(phone);

      expect(invest(phone)).toMatchObject({ profile: PROFILE, unsynced: false, plan: { emergencyMonths: 6, emergencySaved: 500_000 } });
      expect(slices(phone)).toEqual({ emergency: 100_000 });
    });

    it('한 번도 연결된 적 없는 폰의 투자 종류 · 용어 · 기준값 · 가입 조건이 서버 것과 같다', async () => {
      const online = await investPhone();
      const offline = await investPhone('off');
      const facts: Record<string, unknown>[] = [];

      for (const phone of [online, offline]) {
        for (const { id } of BUNDLED_PRODUCTS) await invest(phone).loadProduct(id);
        const { content, details, policy, products } = invest(phone);
        const list = products.map(({ id, group, name, icon, summary, risk, lock }) => ({ id, group, name, icon, summary, risk, lock }));

        facts.push({ content, details, policy, products: list });
      }

      expect(facts[1].content).toEqual(BUNDLED_CONTENT);
      expect(facts[1]).toEqual(facts[0]);
    });

    it('한 번 본 시장 지표와 투자 종류 상세는 끊긴 뒤에도 마지막으로 받은 값으로 보인다', async () => {
      const phone = await investPhone();
      await invest(phone).loadMarket();
      await invest(phone).loadProduct('isa');
      const { details, market } = invest(phone);
      phone.network = 'off';
      await openInvest(phone);
      await invest(phone).loadMarket();
      await invest(phone).loadProduct('isa');

      expect(market!.rates.length).toBeGreaterThan(0);
      expect(invest(phone).market).toEqual(market);
      expect(invest(phone).details.isa).toEqual(details.isa);
    });

    it('내용을 받다 끊겨도 다음에 켤 때 다시 받는다', async () => {
      const phone = await investPhone((_, path) => (path === '/api/v1/invest-contents' ? 'lostReply' : null));
      expect(invest(phone).contentVersion).toBeNull();
      expect(invest(phone).content).toEqual(BUNDLED_CONTENT);

      phone.network = 'on';
      await openInvest(phone);
      expect(invest(phone).contentVersion).toEqual(expect.any(String));
    });
  });
});
