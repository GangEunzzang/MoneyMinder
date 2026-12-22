import type { Transaction } from '@/entities/transaction/model';
import type * as Instant from '@/features/notification/instant';
import { monthKey } from '@/shared/lib/format';

import { Person, Phone } from '../phone';
import { savedOn, signInTo } from '../server';
import {
  addCategory,
  asOwner,
  budgetsOn,
  DEFAULT_BUDGET,
  ledger,
  LEDGER_KEY,
  newPhone,
  setBudget,
  setCategoryBudget,
  signedInPhone,
} from './helpers';

const mockNotices = new WeakMap<object, string[]>();
jest.mock('@/shared/lib/notifications', () => {
  const phone = (globalThis as { __phone?: object }).__phone!;

  return {
    notifyNow: async ({ title }: { title: string }) => {
      mockNotices.set(phone, [...(mockNotices.get(phone) ?? []), title]);
    },
  };
});

const THIS_MONTH = monthKey(new Date());

/** 한동안 쓴 게스트 폰. */
async function livedIn(): Promise<Phone> {
  const phone = await newPhone();
  await phone.record({ amount: 4500, merchant: '예전카페' });
  await phone.record({ amount: 30_000, merchant: '예전병원', categoryId: await addCategory(phone, '반려동물') });
  await setBudget(phone, 800_000);

  return phone;
}

/** #302. 폰에는 남의 번호가 남아 있고, 지금 계정에는 기록만 있고 예산은 없다. */
async function mixedUp(): Promise<{ phone: Phone; me: Person }> {
  const before = await livedIn();
  before.close();
  const phone = new Phone();
  before.disk.forEach((value, key) => phone.disk.set(key, value));
  const me = await Person.joined();
  await asOwner(me, 'POST', '/api/v1/account-books', {
    amount: 7000,
    categoryCode: 'DC006',
    transactionDate: `${THIS_MONTH}-01`,
    memo: '',
    merchant: '내기록',
    paymentMethodId: null,
  });
  const { refreshToken } = (await signInTo(me.account!))!;
  phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken, provider: 'kakao' }));
  await phone.open();

  return { phone, me };
}

describe('예산 — 계정 전환 · 남은 데이터', () => {
  it('게스트로 정한 총예산과 카테고리 예산은 새 소셜 계정을 연결해도 폰과 서버에 이어진다', async () => {
    const phone = await newPhone();
    const person = new Person();
    await setBudget(phone, 700_000);
    await setCategoryBudget(phone, 'food', 300_000);
    await phone.login(person);

    expect(ledger(phone).budget).toBe(700_000);
    expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000 });
    expect(await budgetsOn(person.account!)).toEqual({ 총액: 700_000, DC006: 300_000 });
  });

  it('이미 가입한 계정의 기록을 고르면 계정의 총예산이 보이고, 폰에서 정한 카테고리 예산은 섞이지 않는다', async () => {
    const person = new Person();
    await setBudget(await signedInPhone(person), 600_000);
    const phone = await newPhone();
    await setBudget(phone, 900_000);
    await setCategoryBudget(phone, 'food', 300_000);
    await phone.login(person, 'kakao', 'account');

    expect(ledger(phone).budget).toBe(600_000);
    expect(ledger(phone).categoryBudgets).toEqual({});
    expect(await budgetsOn(person.account!)).toEqual({ 총액: 600_000 });
  });

  it('이미 가입한 계정 대신 폰 기록을 고르면 폰의 예산이 그대로고 계정의 예산은 바뀌지 않는다', async () => {
    const person = new Person();
    await setBudget(await signedInPhone(person), 600_000);
    const phone = await newPhone();
    await setBudget(phone, 900_000);
    await setCategoryBudget(phone, 'food', 300_000);
    await phone.login(person, 'kakao', 'phone');
    await phone.open();

    expect(ledger(phone).budget).toBe(900_000);
    expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000 });
    expect(await budgetsOn(person.account!)).toEqual({ 총액: 600_000 });
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 앞사람 예산이 보이지도 올라가지도 않는다', async () => {
    const [mine, other] = [new Person(), new Person()];
    const phone = await signedInPhone(mine);
    await setBudget(phone, 700_000);
    await setCategoryBudget(phone, 'food', 300_000);
    expect(await phone.logout()).toBe(0);
    await phone.login(other);

    expect(ledger(phone).budget).toBe(DEFAULT_BUDGET);
    expect(ledger(phone).categoryBudgets).toEqual({});
    expect(await budgetsOn(other.account!)).toEqual({ 총액: DEFAULT_BUDGET });
    expect(await budgetsOn(mine.account!)).toEqual({ 총액: 700_000, DC006: 300_000 });
  });

  it('로그아웃했다 같은 계정으로 돌아오면 총예산이 돌아오고, 고치면 그 계정에 저장된다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await setBudget(phone, 700_000);
    await phone.logout();
    expect(ledger(phone).budget).toBe(DEFAULT_BUDGET);
    await phone.login(person);
    expect(ledger(phone).budget).toBe(700_000);
    await setBudget(phone, 650_000);

    expect(await budgetsOn(person.account!)).toEqual({ 총액: 650_000 });
  });

  it.failing('카테고리 예산도 같은 계정으로 돌아오면 돌아온다 (#314)', async () => {
    const phone = await newPhone();
    const person = new Person();
    phone.app.ledger.useLedger.getState().setCategoryBudget('food', 300_000);
    await phone.login(person);
    await phone.logout();
    await phone.login(person);

    expect((await savedOn(person.account!)).budgets).toEqual(
      expect.arrayContaining([expect.objectContaining({ categoryCode: 'DC006', amount: 300_000 })]),
    );
    expect(phone.app.ledger.useLedger.getState().categoryBudgets).toEqual({ food: 300_000 });
  });

  it('탈퇴하고 게스트로 다시 시작하면 예전 예산 없이 기본값으로 시작한다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await setBudget(phone, 700_000);
    await setCategoryBudget(phone, 'food', 300_000);
    await phone.withdraw();
    await phone.startOverAsGuest();

    expect(ledger(phone).budget).toBe(DEFAULT_BUDGET);
    expect(ledger(phone).categoryBudgets).toEqual({});
    expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: DEFAULT_BUDGET });
    expect(await signInTo(person.account!)).toBeNull();
  });

  it.failing('앞사람이 이번 달 예산 초과 알림을 봤어도, 로그아웃 뒤 로그인한 다음 사람은 자기 예산을 넘으면 알림을 받는다 (#326)', async () => {
    const phone = new Phone();
    phone.extras.instant = () => require('@/features/notification/instant');
    await phone.open();
    const overspend = async () => {
      await setBudget(phone, 10_000);
      await phone.record({ amount: 50_000, merchant: '결제' });
      await phone.extra<typeof Instant>('instant').notifyAfterRecord({ type: 'expense', amount: 50_000 });
    };
    await phone.login(new Person());
    await overspend();
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());
    await overspend();

    expect(mockNotices.get(phone)).toEqual(['이번 달 예산을 넘었어요', '이번 달 예산을 넘었어요']);
  });

  it.failing('다른 계정의 번호가 남은 폰에서 고친 예산이 내 계정에 저장된다 (#310)', async () => {
    const { phone, me } = await mixedUp();
    ledger(phone).setBudget(900_000);
    await phone.quiet();

    expect((await savedOn(me.account!)).budgets.map((b) => b.amount)).toEqual([900_000]);
  });

  it.failing('앱을 지웠다 깔면 카테고리별 예산도 돌아오고, 고치면 서버에도 남는다 (#314)', async () => {
    const phone = await livedIn();
    ledger(phone).setCategoryBudget('food', 300_000);
    await phone.quiet();
    phone.reinstall();
    await phone.open();
    const restored = ledger(phone).categoryBudgets;
    ledger(phone).setCategoryBudget('food', 250_000);
    await phone.quiet();

    expect((await savedOn(phone.guest()!)).budgets.find((b) => b.categoryCode === 'DC006')?.amount).toBe(250_000);
    expect(restored).toEqual({ food: 300_000 });
  });

  it('옛 버전(달 구분 없는 예산 번호 · 출처 없음)의 저장분을 열어도 기록이 그대로고 예산을 고칠 수 있다', async () => {
    type LedgerState = { transactions: Partial<Transaction>[]; budget: number; budgetIds: Record<string, unknown> };
    const phone = await livedIn();
    phone.close();
    const { transactions, budget, budgetIds } = (JSON.parse(phone.disk.get(LEDGER_KEY)!) as { state: LedgerState }).state;
    phone.disk.set(
      LEDGER_KEY,
      JSON.stringify({
        state: {
          transactions: [
            { id: 'old-1', type: 'expense', amount: 2000, categoryId: 'food', paymentMethodId: null, date: `${THIS_MONTH}-02`, merchant: '옛붕어빵' },
            ...transactions.map(({ source: _s, captureKey: _c, occurredAt: _o, needsReview: _n, pendingShareGroupId: _p, ...old }) => old),
          ],
          budget,
          budgetIds: budgetIds[THIS_MONTH],
        },
        version: 1,
      }),
    );
    await phone.open();
    ledger(phone).setBudget(700_000);
    await phone.quiet();
    const saved = await savedOn(phone.guest()!);

    expect(phone.merchants).toEqual(['예전병원', '예전카페', '옛붕어빵']);
    expect(saved.records).toHaveLength(3);
    expect(saved.budgets.map((b) => b.amount)).toEqual([700_000]);
    expect(phone.refused).toEqual([]);
  });
});
