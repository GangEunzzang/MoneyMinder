import { call, signInTo } from '../server';
import { Person } from '../phone';
import {
  addCategory,
  asOwner,
  BUDGETS,
  budgetScreen,
  budgetsOn,
  categories,
  categoryOf,
  inNextMonth,
  ledger,
  setBudget,
  setCategoryBudget,
  signedInPhone,
  twoPhones,
} from './helpers';

describe('예산 — 여러 기기 · 동시', () => {
  it('총예산을 여러 번 바꾸고 다시 켠 뒤 또 바꿔도 마지막 값이 두 폰과 서버에 같다', async () => {
    const { person, first, second } = await twoPhones();
    await setBudget(first, 900_000);
    await setBudget(first, 800_000);
    await first.open();
    await setBudget(first, 700_000);
    await second.open();
    expect(ledger(second).budget).toBe(700_000);
    await setBudget(second, 650_000);
    await first.open();

    expect(ledger(first).budget).toBe(650_000);
    expect(await budgetsOn(person.account!)).toEqual({ 총액: 650_000 });
  });

  it.failing('카테고리별 예산을 정하면 다른 폰에서도 보인다 (#314)', async () => {
    const { first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    await setCategoryBudget(first, 'food', 300_000);
    await setCategoryBudget(first, hobby, 50_000);
    await second.open();

    expect(ledger(second).categoryBudgets).toEqual({ food: 300_000, [categoryOf(second, '취미').id]: 50_000 });
  });

  it('예산을 정해 둔 카테고리를 지워도 다른 폰의 총예산은 그대로다', async () => {
    const { first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    await setBudget(first, 900_000);
    await setCategoryBudget(first, hobby, 50_000);
    categories(first).remove(hobby);
    await first.quiet();
    await second.open();

    expect(ledger(second).budget).toBe(900_000);
  });

  it.failing('달이 바뀐 뒤 새 폰에서 로그인해도 정해 둔 총예산이 보인다 (#314)', async () => {
    const person = new Person();
    const first = await signedInPhone(person);
    await setBudget(first, 700_000);

    await inNextMonth(async () => {
      await first.open();
      expect(ledger(first).budget).toBe(700_000);
      const second = await signedInPhone(person);

      expect(ledger(second).budget).toBe(700_000);
    });
  });

  it('새 달에 두 폰을 켜 둔 채 차례로 총예산을 바꾸면 나중에 바꾼 값이 남는다 (#326)', async () => {
    const { person, first, second } = await twoPhones();

    await inNextMonth(async () => {
      await first.open();
      await second.open();
      await setBudget(first, 900_000);
      await setBudget(second, 700_000);

      expect(await budgetsOn(person.account!)).toEqual({ 총액: 700_000 });
    });
  });

  it('두 폰에서 서로 다른 카테고리의 예산을 정하면 서버에 둘 다 남는다', async () => {
    const { person, first, second } = await twoPhones();
    await setCategoryBudget(first, 'food', 300_000);
    await setCategoryBudget(second, 'cafe', 80_000);

    expect(await budgetsOn(person.account!)).toEqual({ 총액: 1_200_000, DC006: 300_000, DC018: 80_000 });
  });

  it('한 폰에서 쓴 돈만큼 다른 폰의 남은 돈도 줄어든다', async () => {
    const { first, second } = await twoPhones();
    await setBudget(first, 5_000_000);
    await second.open();
    const before = budgetScreen(second).headline;
    await first.record({ amount: 123_000, merchant: '마트' });
    await first.open();
    await second.open();

    expect(budgetScreen(second).headline).not.toBe(before);
    expect(budgetScreen(second).headline).toBe(budgetScreen(first).headline);
  });

  it('두 폰에서 같은 순간 총예산을 바꾸면 하나로 정해지고, 다시 켜면 두 폰이 그 값을 같이 보여 준다', async () => {
    const { person, first, second } = await twoPhones();
    ledger(first).setBudget(900_000);
    ledger(second).setBudget(700_000);
    await Promise.all([first.quiet(), second.quiet()]);
    await Promise.all([first.open(), second.open()]);
    const saved = await budgetsOn(person.account!);

    expect([900_000, 700_000]).toContain(saved.총액);
    expect([ledger(first).budget, ledger(second).budget]).toEqual([saved.총액, saved.총액]);
  });

  it('같은 예산을 동시에 지워도 서버 오류가 나지 않는다', async () => {
    const person = await Person.joined();
    const { budgetId } = await asOwner<{ budgetId: number }>(person, 'POST', BUDGETS, { amount: 300_000, year: '2026', month: '12', categoryCode: null });
    const { accessToken } = (await signInTo(person.account!))!;
    const got = await Promise.all(Array.from({ length: 6 }, () => call('DELETE', `${BUDGETS}/${budgetId}`, undefined, accessToken)));

    expect(got.map((a) => a.status).filter((status) => ![200, 404, 409].includes(status))).toEqual([]);
  });
});
