import { emergencyProgress } from '@/features/invest/model/plan';

import { Person, Phone } from '../phone';
import {
  amounts,
  flow,
  invest,
  investOn,
  investPhone,
  investSettled,
  logout,
  monthsAgo,
  openInvest,
  PROFILE,
  readiness,
  saveAllocation,
  saveEmergency,
  slices,
  THIS_YEAR,
  withdraw,
  withInvest,
} from './helpers';

const OTHER = { age: 50, salary: 80_000_000, work: 'self', homeless: false } as const;
const EMPTY = { emergencyMonths: 3, emergencySaved: 0, portfolio: 'balanced', pensionPaid: 0, allocation: [] };

async function loginTo(phone: Phone, person: Person): Promise<void> {
  await phone.login(person);
  await investSettled(phone);
}

/** 다른 폰에서 자기 조건과 계획을 정해 둔 사람. */
async function investor(): Promise<Person> {
  const person = await Person.joined();
  const phone = await investPhone();
  await loginTo(phone, person);
  await invest(phone).saveProfile(OTHER);
  await saveEmergency(phone, 12, 9_000_000, 900_000);
  phone.close();

  return person;
}

const disk = (phone: Phone) =>
  JSON.parse(phone.disk.get('moneyminder.invest.v1')!) as { state: Record<string, unknown>; version: number };

describe('투자 — 계정 전환 · 남은 데이터', () => {
  it('게스트로 정한 조건 · 계획이 새 소셜 계정을 연결한 뒤에도 이어진다', async () => {
    const phone = await investPhone();
    const person = new Person();
    await flow(phone, monthsAgo(1), 1_000_000, 400_000);
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    await loginTo(phone, person);
    await openInvest(phone);

    expect(invest(phone)).toMatchObject({ profile: PROFILE, surplus: { average: 600_000 }, plan: { emergencyMonths: 6 } });
    expect(amounts((await investOn(person.account!)).plan)).toEqual({ emergency: 50_000 });
  });

  it('이미 쓰던 계정으로 들어가 계정 기록을 고르면 투자도 계정 것이 보이고 게스트 것은 섞이지 않는다', async () => {
    const person = await investor();
    const phone = await investPhone();
    await phone.record({ amount: 1000, merchant: '게스트' });
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    await loginTo(phone, person);

    expect(invest(phone)).toMatchObject({ profile: OTHER, plan: { emergencyMonths: 12, emergencySaved: 9_000_000 } });
    expect((await investOn(person.account!)).profile!.annualSalary).toBe(OTHER.salary);
  });

  it('연결이 끊긴 채 조건을 고친 게스트 폰에서 이미 쓰던 계정으로 들어가도 계정의 조건이 덮이지 않는다 (#322)', async () => {
    const person = await investor();
    const phone = await investPhone();
    await phone.record({ amount: 1000, merchant: '게스트' });
    phone.network = 'off';
    await invest(phone).saveProfile(PROFILE);
    phone.network = 'on';
    await loginTo(phone, person);

    expect((await investOn(person.account!)).profile).toMatchObject({ annualSalary: OTHER.salary, birthYear: THIS_YEAR - OTHER.age });
    expect(invest(phone).profile).toEqual(OTHER);
  });

  it.each([
    ['이미 쓰던 계정', '계정의 값이 남는다', true],
    ['새로 만든 계정', '이 폰의 값이 이어진다', false],
  ])('한 번도 연결된 적 없는 폰에서 조건 · 계획을 정하고 %s으로 로그인하면 %s (#322)', async (_, __, used) => {
    const person = used ? await investor() : await Person.joined();
    const phone = await investPhone('off');
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    phone.network = 'on';
    await loginTo(phone, person);

    const { plan, profile } = await investOn(person.account!);
    expect([profile!.annualSalary, plan.emergencyMonths]).toEqual(used ? [OTHER.salary, 12] : [PROFILE.salary, 6]);
    expect(invest(phone)).toMatchObject({ profile: used ? OTHER : PROFILE, plan: { emergencyMonths: used ? 12 : 6 } });
  });

  it('올리지 못한 조건이 있으면 끊긴 채로는 로그아웃되지 않고 그대로 남는다 (#322)', async () => {
    const phone = await investPhone();
    await loginTo(phone, await investor());
    phone.network = 'off';
    await invest(phone).saveProfile(PROFILE);

    expect(await logout(phone)).toBe(1);
    expect(invest(phone).profile).toEqual(PROFILE);
  });

  it('로그아웃하면 폰에서 투자 값이 지워지고, 같은 계정으로 돌아오면 모두 돌아온다', async () => {
    const person = await investor();
    const phone = await investPhone();
    await loginTo(phone, person);
    expect(await logout(phone)).toBe(0);
    expect(invest(phone)).toMatchObject({ profile: null, plan: EMPTY });

    await loginTo(phone, person);
    expect(invest(phone)).toMatchObject({ profile: OTHER, plan: { emergencyMonths: 12, emergencySaved: 9_000_000 } });
    expect(slices(phone)).toEqual({ emergency: 900_000 });
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 앞사람의 조건 · 계획이 보이지도 올라가지도 않는다', async () => {
    const phone = await investPhone();
    await loginTo(phone, await investor());
    await logout(phone);
    const next = await Person.joined();
    await loginTo(phone, next);
    await openInvest(phone);

    expect(invest(phone)).toMatchObject({ profile: null, plan: EMPTY, policy: { type: 'unknown' } });
    expect(await investOn(next.account!)).toMatchObject({ profile: null, plan: { emergencySaved: 0, allocations: [] } });
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 투자 준비의 생활비 · 빚 확인도 처음부터다 (#322)', async () => {
    const phone = await investPhone();
    await loginTo(phone, await investor());
    readiness(phone).checkExpense();
    readiness(phone).setDebt('has');
    await logout(phone);
    await loginTo(phone, await Person.joined());

    expect(readiness(phone)).toMatchObject({ expenseChecked: false, debt: null });
  });

  it('저장이 한 번 막혀 못 올린 조건 · 계획이 있어도, 연결된 뒤 로그아웃했다 돌아오면 남아 있다 (#322)', async () => {
    const person = await investor();
    const phone = await investPhone();
    await loginTo(phone, person);
    phone.network = 'off';
    await invest(phone).saveProfile(PROFILE);
    phone.network = 'on';
    await logout(phone);
    await loginTo(phone, person);

    expect(invest(phone).profile).toEqual(PROFILE);
  });

  it('배분의 「저축」 줄에 적은 금액은 로그아웃했다 돌아와도 남아 있다 (#321)', async () => {
    const person = await investor();
    const phone = await investPhone();
    await loginTo(phone, person);
    await saveAllocation(phone, { saving: 400_000 });
    await logout(phone);
    await loginTo(phone, person);

    expect(slices(phone)).toEqual({ emergency: 900_000, saving: 400_000 });
  });

  it('로그인이 풀린 폰에서 고친 조건이, 다른 사람이 로그인하면 그 사람 계정에 올라가지 않는다 (#310)', async () => {
    const phone = await investPhone();
    await loginTo(phone, await Person.joined());
    phone.keychain.set('moneyminder.session.v1', JSON.stringify({ ...JSON.parse(phone.keychain.get('moneyminder.session.v1')!), refreshToken: 'gone' }));
    await openInvest(phone);
    expect(phone.account.kind).toBe('expired');
    await invest(phone).saveProfile(PROFILE);
    const next = await investor();
    await loginTo(phone, next);

    expect((await investOn(next.account!)).profile!.annualSalary).toBe(OTHER.salary);
  });

  it('탈퇴하면 조건 · 비상금 · 배분이 폰에서 지워지고, 다시 시작하면 투자 탭이 비어 있다', async () => {
    const phone = await investPhone();
    await flow(phone, monthsAgo(1), 1_000_000, 400_000);
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    const left = phone.guest()!;
    await withdraw(phone);

    expect(disk(phone).state).toMatchObject({ profile: null, plan: { ...EMPTY }, unsynced: false });
    await expect(investOn(left)).rejects.toThrow();

    await openInvest(phone);
    expect(invest(phone)).toMatchObject({ profile: null, plan: EMPTY, surplus: { enough: false } });
    expect((await investOn(phone.guest()!)).profile).toBeNull();
  });

  it('탈퇴하고 다시 시작하면 투자 준비의 생활비 · 빚 확인도 처음부터다 (#69)', async () => {
    const phone = await investPhone();
    readiness(phone).checkExpense();
    readiness(phone).setDebt('has');
    await withdraw(phone);
    await openInvest(phone);

    expect(readiness(phone)).toMatchObject({ expenseChecked: false, debt: null });
  });

  it('게스트가 앱을 지웠다 깔아도 조건과 계획이 서버에서 돌아온다', async () => {
    const phone = await investPhone();
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    phone.reinstall();
    await openInvest(phone);

    expect(invest(phone)).toMatchObject({ profile: PROFILE, plan: { emergencyMonths: 6, emergencySaved: 100_000 } });
  });

  it('투자 정보를 따로 받기 전 옛 버전의 저장분을 열어도 내 값이 그대로다', async () => {
    const phone = await investPhone();
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    const { state, version } = disk(phone);
    const { pensionYear: _, ...plan } = state.plan as Record<string, unknown>;
    phone.network = 'off';
    phone.close();
    phone.disk.set(
      'moneyminder.invest.v1',
      JSON.stringify({ state: { profile: state.profile, plan: { ...plan, pensionPaid: 1_000_000 } }, version }),
    );
    await openInvest(phone);
    const now = invest(phone);

    expect(now).toMatchObject({ profile: PROFILE, plan: { emergencyMonths: 6, pensionPaid: 1_000_000, pensionYear: THIS_YEAR } });
    expect(now.products).toHaveLength(14);
    expect(now.content.glossary.length).toBeGreaterThan(0);
    expect(emergencyProgress({ expense: 0, months: 6, saved: 0, monthly: 0 }).filled).toBe(false);
  });

  it('폰의 투자 저장분이 깨져 있어도 투자 탭이 열리고 서버 값이 돌아온다', async () => {
    const phone = await investPhone();
    await invest(phone).saveProfile(PROFILE);
    await saveEmergency(phone, 6, 100_000, 50_000);
    phone.close();
    phone.disk.set('moneyminder.invest.v1', '{"state":{"pro');
    await openInvest(phone);

    expect(invest(phone)).toMatchObject({ profile: PROFILE, plan: { emergencyMonths: 6 } });
  });

  it('투자 탭을 쓰지 않던 옛 버전에서 올라온 폰도 지난 기록으로 남는 돈이 나온다', async () => {
    const phone = new Phone();
    await phone.open();
    await flow(phone, monthsAgo(1), 1_000_000, 300_000);
    await openInvest(withInvest(phone));

    expect(invest(phone)).toMatchObject({ profile: null, plan: EMPTY, surplus: { average: 700_000 } });
  });
});
