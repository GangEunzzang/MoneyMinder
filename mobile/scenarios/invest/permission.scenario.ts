import { call, type Credential, newAccount, signInTo } from '../server';
import { invest, investPhone, THIS_YEAR } from './helpers';

const V1 = '/api/v1';
const MINE = ['/surpluses', '/invest-profiles', '/savings-plans', '/policy-products/youth/eligibility'];
const COMMON = ['/invest-products', '/invest-products/isa', '/market-indicators', '/invest-contents', '/invest-contents/version'];

type Body = Record<string, unknown>;

class User {
  private constructor(
    readonly account: Credential,
    readonly token: string,
  ) {}

  static async join(): Promise<User> {
    const account = await newAccount();

    return new User(account, (await signInTo(account))!.accessToken);
  }

  ask<T = Body>(method: string, path: string, body?: unknown) {
    return call<T>(method, V1 + path, body, this.token);
  }
}

const profile = (over: Body = {}): Body => ({
  birthYear: 1995,
  annualSalary: 40000000,
  workType: 'EMPLOYEE',
  homeless: true,
  ...over,
});
const plan = (over: Body = {}): Body => ({
  emergencyMonths: 3,
  emergencySaved: 0,
  portfolioType: 'BALANCED',
  pensionPaid: 0,
  pensionYear: 2026,
  allocations: [],
  ...over,
});

const unlike = (got: Record<string, number>, ...expected: number[]) =>
  Object.fromEntries(Object.entries(got).filter(([, status]) => !expected.includes(status)));

/** 본문 하나에서 칸 하나씩만 망가뜨려 보낸다. */
async function broken(user: User, verb: string, path: string, valid: (over: Body) => Body, cases: Record<string, Body>) {
  const out: Record<string, number> = {};
  for (const [name, over] of Object.entries(cases)) out[name] = (await user.ask(verb, path, valid(over))).status;

  return out;
}

describe('투자 — 권한 · 잘못된 요청', () => {
  it('로그인하지 않으면 투자 정보를 읽지도 저장하지도 못한다', async () => {
    const got: Record<string, number> = {};
    for (const path of [...MINE, ...COMMON]) got[`GET ${path}`] = (await call('GET', V1 + path)).status;
    got['PUT 조건'] = (await call('PUT', `${V1}/invest-profiles`, profile())).status;
    got['PUT 계획'] = (await call('PUT', `${V1}/savings-plans`, plan())).status;

    expect(unlike(got, 401)).toEqual({});
  });

  it('내가 저장한 조건 · 계획 · 가계부는 다른 사람의 답에 나타나지 않는다', async () => {
    const [mine, other] = [await User.join(), await User.join()];
    const { data: untouched } = await other.ask('GET', '/savings-plans');
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const transactionDate = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}-15`;
    const { data: categories } = await mine.ask<{ categoryCode: string; categoryType: string }[]>('GET', '/categories');
    const categoryCode = categories.find((c) => c.categoryType === 'EXPENSE')!.categoryCode;

    await mine.ask('PUT', '/invest-profiles', profile());
    await mine.ask('PUT', '/savings-plans', plan({ emergencySaved: 777 }));
    await mine.ask('POST', '/account-books', { amount: 5000, categoryCode, transactionDate, memo: '', merchant: '카페' });

    expect((await mine.ask('GET', '/surpluses')).data).toMatchObject({ expense: 5000, enough: true });
    expect((await other.ask('GET', '/surpluses')).data).toMatchObject({ expense: 0, enough: false });
    expect((await other.ask('GET', '/invest-profiles')).data).toBeNull();
    expect((await other.ask('GET', '/savings-plans')).data).toEqual(untouched);
    expect((await other.ask('GET', '/policy-products/youth/eligibility')).data).toMatchObject({ profileEntered: false });
  });

  it('요청 본문에 남의 회원 번호를 끼워 넣어도 내 것만 바뀐다', async () => {
    const [mine, other] = [await User.join(), await User.join()];
    await other.ask('PUT', '/invest-profiles', profile({ annualSalary: 11_000_000 }));
    const { data: before } = await other.ask('GET', '/savings-plans');
    const { data: group } = await other.ask<{ groupId: number }>('POST', '/share-groups', { name: '우리집' });
    const { data: members } = await other.ask<{ userId: number }[]>('GET', `/share-groups/${group.groupId}/members`);
    const id = members[0].userId;

    expect(id).toEqual(expect.any(Number));
    expect((await mine.ask('PUT', '/invest-profiles', profile({ userId: id, id: 1 }))).status).toBe(200);
    expect((await mine.ask('PUT', '/savings-plans', plan({ userId: id, id: 1, emergencySaved: 5 }))).status).toBe(200);

    expect((await other.ask('GET', '/invest-profiles')).data).toMatchObject({ annualSalary: 11_000_000 });
    expect((await other.ask('GET', '/savings-plans')).data).toEqual(before);
    expect((await mine.ask('GET', '/savings-plans')).data).toMatchObject({ emergencySaved: 5 });
  });

  it('투자 정보 · 저축 계획', async () => {
    const user = await User.join();
    const got = {
      ...(await broken(user, 'PUT', '/invest-profiles', profile, {
        '1899년생': { birthYear: 1899 },
        '미래에 태어남': { birthYear: 2999 },
        '연 소득 음수': { annualSalary: -1 },
        '연 소득 아주 큼': { annualSalary: 9e15 },
        '연 소득 넘침': { annualSalary: 1e30 },
        '모르는 직업': { workType: 'X' },
        '집 없음 빔': { homeless: null },
      })),
      ...(await broken(user, 'PUT', '/savings-plans', plan, {
        '비상금 0달': { emergencyMonths: 0 },
        '비상금 99달': { emergencyMonths: 99 },
        '모은 돈 음수': { emergencySaved: -1 },
        '연금 음수': { pensionPaid: -1 },
        '연금 너무 큼': { pensionPaid: 18_000_001 },
        '모르는 비율': { portfolioType: 'X' },
        '배분 없음': { allocations: null },
        '모르는 상품': { allocations: [{ productCode: 'nope', label: '없음', amount: 1 }] },
        '배분 음수': { allocations: [{ productCode: 'nope', label: '없음', amount: -1 }] },
        '배분 21개': { allocations: Array.from({ length: 21 }, (_, i) => ({ productCode: `p${i}`, label: 'x', amount: 1 })) },
      })),
    };

    expect(unlike(got, 400)).toEqual({});
  });

  it('저축 계획의 배분 안이 비어 있어도 서버 오류가 아니라 400 이다', async () => {
    const user = await User.join();

    expect((await user.ask('PUT', '/savings-plans', plan({ allocations: [null] }))).status).toBe(400);
  });

  it('배분의 같은 상품 두 번 · 긴 이름 · 빈 이름은 400 이고, 거절된 저장은 앞서 저장한 계획을 건드리지 않는다', async () => {
    const user = await User.join();
    const isa = { productCode: 'isa', label: 'ISA', amount: 100 };
    const kept = plan({ emergencyMonths: 7, pensionYear: THIS_YEAR, allocations: [isa] });
    expect((await user.ask('PUT', '/savings-plans', kept)).status).toBe(200);
    const got = await broken(user, 'PUT', '/savings-plans', (over) => plan({ emergencyMonths: 2, ...over }), {
      '같은 상품 두 번': { allocations: [isa, isa] },
      '이름 41자': { allocations: [{ ...isa, label: '가'.repeat(41) }] },
      '이름 빈 칸': { allocations: [{ ...isa, label: ' ' }] },
      '금액 없음': { allocations: [{ ...isa, amount: null }] },
      '금액 음수': { allocations: [{ ...isa, amount: -1 }] },
      '모르는 상품이 섞임': { allocations: [isa, { ...isa, productCode: 'nope' }] },
      '담을 수 없게 큰 모은 돈': { emergencySaved: 1e30 },
    });

    expect(unlike(got, 400)).toEqual({});
    expect((await user.ask('GET', '/savings-plans')).data).toEqual(kept);
  });

  it('남는 돈의 기간은 1~12달만 받고 나머지는 400 이다', async () => {
    const user = await User.join();
    const got: Record<string, number> = {};
    for (const months of ['0', '-1', '13', '99999999999', '석달']) {
      got[months] = (await user.ask('GET', `/surpluses?months=${encodeURIComponent(months)}`)).status;
    }
    const sizes = await Promise.all(
      [1, 12].map(async (n) => (await user.ask<{ months: unknown[] }>('GET', `/surpluses?months=${n}`)).data.months.length),
    );

    expect(unlike(got, 400)).toEqual({});
    expect(sizes).toEqual([1, 12]);
  });

  it('없는 투자 종류 · 정책 상품은 404 이고, 앱은 찾는 종류가 없다고 알 수 있다', async () => {
    const user = await User.join();
    const phone = await investPhone();
    await invest(phone).loadProduct('nope');

    expect((await user.ask('GET', '/invest-products/nope')).status).toBe(404);
    expect((await user.ask('GET', '/policy-products/nope/eligibility')).status).toBe(404);
    expect(invest(phone).details.nope).toBeNull();
  });
});
