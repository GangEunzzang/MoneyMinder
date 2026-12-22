import { refund } from '@/features/invest/model/calc';
import { pensionRules } from '@/features/invest/model/content';
import { emergencyProgress, room } from '@/features/invest/model/plan';
import { averageLabel, balance, recentMonths } from '@/features/invest/model/surplus';

import { call, signInTo } from '../server';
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
  THIS_YEAR,
} from './helpers';

afterEach(() => jest.restoreAllMocks());

const nextYear = () => {
  const real = Date.prototype.getFullYear;
  jest.spyOn(Date.prototype, 'getFullYear').mockImplementation(function (this: Date) {
    return real.call(this) + 1;
  });
};

describe('투자 — 값 · 날짜 경계', () => {
  describe('남는 돈', () => {
    it('기록이 없으면 남는 돈을 지어내지 않고, 이번 달에만 적었어도 아직 계산하지 않는다', async () => {
      const phone = await investPhone();
      expect(invest(phone).surplus).toMatchObject({ enough: false, recorded: 0, average: 0 });

      await flow(phone, monthsAgo(0, 1), 3_000_000, 500_000);
      await openInvest(phone);
      expect(invest(phone).surplus).toMatchObject({ enough: false, recorded: 0, average: 0 });
    });

    it('석 달 전 1일과 지난달 마지막 날은 들어가고, 넉 달 전 마지막 날과 이번 달 1일은 빠진다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(4, 0), 0, 70_000_000);
      await flow(phone, monthsAgo(3, 1), 0, 3_000_000);
      await flow(phone, monthsAgo(1, 0), 0, 1_000_000);
      await flow(phone, monthsAgo(0, 1), 0, 50_000_000);
      await openInvest(phone);

      expect(invest(phone).surplus).toMatchObject({ expense: 2_000_000, recorded: 2 });
      expect(invest(phone).surplus!.months.map((m) => m.expense)).toEqual([3_000_000, 0, 1_000_000]);
    });

    it('한 달만 적었으면 그 달로만, 세 달을 다 적었으면 최근 3개월 평균으로 보여 준다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(2), 1_000_000, 400_000);
      await openInvest(phone);
      expect(invest(phone).surplus!.average).toBe(600_000);
      expect(averageLabel(invest(phone).surplus!)).toBe('기록이 있는 1개월 평균');

      await flow(phone, monthsAgo(1), 1_000_000, 0);
      await flow(phone, monthsAgo(3), 1_000_000, 500_000);
      await openInvest(phone);
      expect(invest(phone).surplus!.average).toBe(700_000);
      expect(averageLabel(invest(phone).surplus!)).toBe('최근 3개월 평균');
    });

    it('쓴 돈이 더 많으면 모자라는 돈으로 알리고 나눌 돈은 0원이다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(1), 1_000_000, 1_500_000);
      await openInvest(phone);
      const { plan, surplus } = invest(phone);

      expect(balance(surplus!.average)).toEqual({ kind: 'deficit', amount: 500_000, spendable: 0 });
      expect(room(surplus!.average, plan.allocation)).toEqual({ budget: 0, total: 0, left: 0, over: 0 });
    });

    it('번 만큼 다 썼으면 남지도 모자라지도 않는 0원이다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(1), 1_000_000, 1_000_000);
      await openInvest(phone);

      expect(invest(phone).surplus!.enough).toBe(true);
      expect(balance(invest(phone).surplus!.average)).toEqual({ kind: 'even', amount: 0, spendable: 0 });
    });

    it.each([
      ['1월에는 지난해 10~12월', new Date(2027, 0, 31), ['2026-10', '2026-11', '2026-12']],
      ['윤년 3월 31일에는 12월과 1 · 2월', new Date(2028, 2, 31), ['2027-12', '2028-1', '2028-2']],
      ['5월 31일에는 2~4월', new Date(2027, 4, 31), ['2027-2', '2027-3', '2027-4']],
    ])('%s로 평균을 낸다', (_, today, months) => {
      expect(recentMonths(today, 3).map((m) => `${m.year}-${m.month}`)).toEqual(months);
    });
  });

  describe('내 조건', () => {
    it('나이 만 19세 · 34세와 소득 3,600만 · 6,000만 · 7,500만원까지가 각 유형의 끝이다', async () => {
      const phone = await investPhone();
      const cases = [
        { age: 18, salary: 30_000_000, type: 'ineligible' },
        { age: 19, salary: 30_000_000, type: 'preferred' },
        { age: 34, salary: 36_000_000, type: 'preferred' },
        { age: 35, salary: 36_000_000, type: 'ineligible' },
        { age: 27, salary: 0, type: 'preferred' },
        { age: 27, salary: 36_000_001, type: 'general' },
        { age: 27, salary: 60_000_000, type: 'general' },
        { age: 27, salary: 60_000_001, type: 'none' },
        { age: 27, salary: 75_000_000, type: 'none' },
        { age: 27, salary: 75_000_001, type: 'ineligible' },
      ];
      const got: typeof cases = [];

      for (const { age, salary } of cases) {
        await invest(phone).saveProfile({ ...PROFILE, age, salary });
        got.push({ age, salary, type: invest(phone).policy!.type });
      }

      expect(got).toEqual(cases);
      expect(phone.refused).toEqual([]);
    });

    it('고를 수 있는 가장 어린 나이 15세와 가장 많은 나이 99세도 다시 켜면 그대로다', async () => {
      const phone = await investPhone();
      const back: number[] = [];

      for (const age of [15, 99]) {
        await invest(phone).saveProfile({ ...PROFILE, age });
        await openInvest(phone);
        back.push(invest(phone).profile!.age);
      }

      expect(back).toEqual([15, 99]);
    });

    it.failing('총급여를 숫자판이 받는 가장 큰 금액으로 잘못 적어도 뒤에 고친 비상금 계획은 서버에 저장된다 (#322)', async () => {
      const phone = await investPhone();
      await invest(phone).saveProfile({ ...PROFILE, salary: 999_999_999_999 });
      await saveEmergency(phone, 6, 1_000_000, 100_000);

      expect((await investOn(phone.guest()!)).plan).toMatchObject({ emergencyMonths: 6, emergencySaved: 1_000_000 });
    });

    it.failing('앱을 켜 둔 채 해가 바뀐 뒤 비상금만 고쳐도 태어난 해가 한 해 밀리지 않는다 (#322)', async () => {
      const phone = await investPhone();
      await invest(phone).saveProfile(PROFILE);

      nextYear();
      await saveEmergency(phone, 6, 0, 100_000);
      jest.restoreAllMocks();
      const { plan, profile } = await investOn(phone.guest()!);

      expect(plan.emergencyMonths).toBe(6);
      expect(profile!.birthYear).toBe(THIS_YEAR - PROFILE.age);
    });
  });

  describe('비상금', () => {
    it.each([1, 12])('개월 수의 끝인 %i개월도 저장되고 목표가 그만큼이다', async (months) => {
      const phone = await phoneWithSurplus();
      await saveEmergency(phone, months, 0, 0);
      await openInvest(phone);
      const { plan, surplus } = invest(phone);
      const progress = emergencyProgress({ expense: surplus!.expense, months: plan.emergencyMonths, saved: 0, monthly: 0 });

      expect(progress).toEqual({ target: 1_800_000 * months, left: 1_800_000 * months, filled: false, monthsToFill: null });
    });

    it('목표를 만원 단위로 올려 잡고, 목표만큼 모으면 다 채운 것이며 1원 모자라면 아니다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(1), 2_000_000, 1_000_001);
      await openInvest(phone);
      const progress = (saved: number) =>
        emergencyProgress({ expense: invest(phone).surplus!.expense, months: 3, saved, monthly: 100_000 });

      expect(progress(0).target).toBe(3_010_000);
      expect(progress(3_010_000)).toMatchObject({ left: 0, filled: true });
      expect(progress(3_009_999)).toMatchObject({ left: 1, filled: false, monthsToFill: 1 });
      expect(progress(9_000_000)).toMatchObject({ left: 0, filled: true });
    });

    it('숫자판이 받는 가장 큰 금액을 모은 돈으로 적어도 그대로 저장된다', async () => {
      const phone = await investPhone();
      await saveEmergency(phone, 3, 999_999_999_999, 0);
      await openInvest(phone);

      expect(invest(phone).plan.emergencySaved).toBe(999_999_999_999);
      expect(phone.refused).toEqual([]);
    });
  });

  describe('내 배분', () => {
    it('남는 돈을 딱 맞게 다 나누면 넘치지 않고, 1원만 더하면 넘친다', async () => {
      const phone = await phoneWithSurplus();
      await addToAllocation(phone, 'isa');
      await saveAllocation(phone, { emergency: 200_000, isa: 1_000_000 });
      const { plan, surplus } = invest(phone);

      expect(room(surplus!.average, plan.allocation)).toMatchObject({ left: 0, over: 0 });
      expect(room(surplus!.average, [...plan.allocation, { id: 'gold', label: '금', amount: 1 }])).toMatchObject({ left: 0, over: 1 });
    });

    it('투자 종류 14가지를 모두 넣어도 넣은 순서와 금액 그대로 돌아온다', async () => {
      const phone = await investPhone();
      const ids = invest(phone).products.map((p) => p.id).reverse();
      await saveEmergency(phone, 3, 0, 10_000);
      for (const id of ids) await addToAllocation(phone, id);
      await saveAllocation(phone, Object.fromEntries(ids.map((id, i) => [id, (i + 1) * 1_000])));
      await openInvest(phone);

      expect(invest(phone).plan.allocation.map((s) => [s.id, s.amount])).toEqual([
        ['emergency', 10_000],
        ...ids.map((id, i) => [id, (i + 1) * 1_000]),
      ]);
    });

    it('비상금은 0원으로 바꿔도 줄이 남고, 나머지를 다 0원으로 하면 비상금 줄만 남는다', async () => {
      const phone = await phoneWithSurplus();
      await addToAllocation(phone, 'gold');
      await saveAllocation(phone, { emergency: 100_000, gold: 100_000 });
      await saveAllocation(phone, { emergency: 0, gold: 0 });

      expect(amounts((await investOn(phone.guest()!)).plan)).toEqual({ emergency: 0 });
    });
  });

  describe('올해 넣은 연금', () => {
    it('0원과 한도 끝 900만원이 저장되고, 한도를 넘겨 넣어도 환급은 900만원까지만 계산한다', async () => {
      const phone = await investPhone();
      const rules = pensionRules(invest(phone).content);
      const back: number[] = [];

      for (const pensionPaid of [9_000_000, 0]) {
        await invest(phone).savePlan({ pensionPaid });
        await openInvest(phone);
        back.push(invest(phone).plan.pensionPaid);
      }

      expect(back).toEqual([9_000_000, 0]);
      expect(refund(0, 0, rules).amount).toBe(0);
      expect(refund(9_000_000, 40_000_000, rules).amount).toBe(1_485_000);
      expect(refund(18_000_000, 40_000_000, rules).amount).toBe(1_485_000);
    });

    it('지난해에 넣은 돈은 해가 바뀌면 0원부터 다시 세고 다른 계획은 그대로다', async () => {
      const phone = await investPhone();
      const { accessToken } = (await signInTo(phone.guest()!))!;
      const { status } = await call(
        'PUT',
        '/api/v1/savings-plans',
        {
          emergencyMonths: 5,
          emergencySaved: 700_000,
          portfolioType: 'STABLE',
          pensionPaid: 4_000_000,
          pensionYear: THIS_YEAR - 1,
          allocations: [],
        },
        accessToken,
      );
      await openInvest(phone);

      expect(status).toBe(200);
      expect(invest(phone).plan).toMatchObject({ emergencyMonths: 5, emergencySaved: 700_000, portfolio: 'stable', pensionPaid: 0, pensionYear: THIS_YEAR });
    });

    it('연결이 끊긴 채 해가 바뀐 폰도 지난해 넣은 돈을 올해 것으로 보여 주지 않는다', async () => {
      const phone = await investPhone();
      await invest(phone).savePlan({ pensionPaid: 4_000_000, emergencySaved: 700_000 });
      phone.network = 'off';
      nextYear();
      await openInvest(phone);

      expect(invest(phone).plan).toMatchObject({ pensionPaid: 0, pensionYear: THIS_YEAR + 1, emergencySaved: 700_000 });
    });
  });
});
