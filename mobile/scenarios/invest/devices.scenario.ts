import { Person } from '../phone';
import { call, signInTo } from '../server';
import {
  addToAllocation,
  amounts,
  flow,
  invest,
  investOn,
  investPhone,
  investSettled,
  monthsAgo,
  openInvest,
  PROFILE,
  saveAllocation,
  saveEmergency,
  slices,
} from './helpers';

/** 같은 사람이 로그인한 폰 두 대. */
async function twoPhones() {
  const person = await Person.joined();
  const first = await investPhone();
  const second = await investPhone();

  for (const phone of [first, second]) {
    await phone.login(person);
    await investSettled(phone);
  }

  return { first, second, account: person.account! };
}

describe('투자 — 여러 기기 · 동시', () => {
  it('한 폰에서 정한 조건 · 비상금 · 배분 · 연금 · 유형이 다른 폰을 다시 켜면 모두 보인다', async () => {
    const { first, second } = await twoPhones();
    await invest(first).saveProfile(PROFILE);
    await saveEmergency(first, 6, 1_000_000, 200_000);
    await addToAllocation(first, 'pension');
    await saveAllocation(first, { pension: 300_000 });
    await invest(first).savePlan({ pensionPaid: 3_000_000, portfolio: 'growth' });
    await openInvest(second);

    expect(invest(second).profile).toEqual(PROFILE);
    expect(invest(second).plan).toEqual(invest(first).plan);
    expect(slices(second)).toEqual({ emergency: 200_000, pension: 300_000 });
    expect(invest(second).policy!.type).toBe('preferred');
  });

  it('한 폰에서 적은 지난달 수입과 지출이 다른 폰의 남는 돈에도 들어간다', async () => {
    const { first, second } = await twoPhones();
    await flow(first, monthsAgo(1), 2_000_000, 0);
    await flow(second, monthsAgo(1), 0, 500_000);
    await openInvest(first);
    await openInvest(second);

    expect([invest(first).surplus!.average, invest(second).surplus!.average]).toEqual([1_500_000, 1_500_000]);
  });

  it('다른 폰에서 고친 내 조건은, 먼저 켜 둔 폰에서 비상금만 고쳐도 옛 조건으로 돌아가지 않는다 (#322)', async () => {
    const { first, second, account } = await twoPhones();
    await invest(first).saveProfile(PROFILE);
    await openInvest(second);
    await invest(first).saveProfile({ ...PROFILE, salary: 50_000_000, work: 'employee' });
    await saveEmergency(second, 6, 0, 100_000);
    const { plan, profile } = await investOn(account);

    expect(plan.emergencyMonths).toBe(6);
    expect(profile).toMatchObject({ annualSalary: 50_000_000, workType: 'EMPLOYEE' });
  });

  it('한 폰에서 올해 넣은 연금을, 먼저 켜 둔 폰에서 비상금을 고치면 둘 다 남는다 (#322)', async () => {
    const { first, second, account } = await twoPhones();
    await invest(first).savePlan({ pensionPaid: 6_000_000 });
    await saveEmergency(second, 6, 0, 100_000);
    const { plan } = await investOn(account);

    expect(plan.emergencyMonths).toBe(6);
    expect(plan.pensionPaid).toBe(6_000_000);
  });

  it('두 폰이 같은 순간에 다른 계획을 저장해도 다시 켜면 둘 중 하나로 온전히 모인다', async () => {
    const { first, second, account } = await twoPhones();
    await addToAllocation(first, 'isa');
    await addToAllocation(second, 'gold');
    await Promise.all([saveEmergency(first, 6, 600_000, 60_000), saveEmergency(second, 9, 900_000, 90_000)]);
    await openInvest(first);
    await openInvest(second);
    await openInvest(first);
    const { plan } = await investOn(account);
    const seen = { months: plan.emergencyMonths, saved: plan.emergencySaved, allocation: amounts(plan) };

    expect([
      { months: 6, saved: 600_000, allocation: { isa: 0, emergency: 60_000 } },
      { months: 9, saved: 900_000, allocation: { gold: 0, emergency: 90_000 } },
    ]).toContainEqual(seen);
    expect(invest(first).plan).toEqual(invest(second).plan);
    expect(invest(first).plan.emergencyMonths).toBe(plan.emergencyMonths);
  });

  it('여러 사람이 같은 순간에 조건과 계획을 처음 저장해도 거절되지 않고 모두 저장된다 (#322)', async () => {
    const tokens = await Promise.all(
      Array.from({ length: 8 }, async () => (await signInTo((await Person.joined()).account!))!.accessToken),
    );
    const saves = tokens.flatMap((token) => [
      call('PATCH', '/api/v1/invest-profiles', { birthYear: 1995, annualSalary: 1, workType: 'SME', homeless: true }, token),
      call('PATCH', '/api/v1/savings-plans', { allocations: [{ productCode: 'isa', label: 'ISA', amount: 1 }] }, token),
    ]);

    expect((await Promise.all(saves)).map((r) => r.status)).toEqual(saves.map(() => 200));
  });

  it('배분이 다른 저장 여섯 개가 서버에 한꺼번에 와도 서버 오류가 없고 배분이 섞이지 않는다', async () => {
    const { account } = await Person.joined();
    const { accessToken } = (await signInTo(account!))!;
    const codes = ['isa', 'gold', 'bond', 'cma', 'irp', 'stock'];
    const save = (code: string, amount: number) =>
      call(
        'PUT',
        '/api/v1/savings-plans',
        {
          emergencyMonths: 3,
          emergencySaved: 0,
          portfolioType: 'BALANCED',
          pensionPaid: 0,
          pensionYear: new Date().getFullYear(),
          allocations: [
            { productCode: 'emergency', label: '비상금', amount },
            { productCode: code, label: code, amount },
          ],
        },
        accessToken,
      );
    await save('isa', 100);
    const got = await Promise.all(codes.map((code, i) => save(code, i + 1)));
    const left = amounts((await investOn(account!)).plan);

    expect(got.filter(({ status }) => status !== 200 && status !== 409)).toEqual([]);
    expect(codes.map((code, i) => ({ emergency: i + 1, [code]: i + 1 }))).toContainEqual(left);
  });
});
