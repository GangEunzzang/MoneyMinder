import { type Fault, Person, Phone } from '../phone';
import {
  addCategory,
  beforeReply,
  BUDGETS,
  budgetsOn,
  type Change,
  DEFAULT_BUDGET,
  duringSync,
  expectSame,
  inNextMonth,
  ledger,
  newPhone,
  removeCategory,
  setBudget,
  setCategoryBudget,
  signedInPhone,
  survives,
  usedPhone,
} from './helpers';

const TOTAL: Change = { act: (p) => ledger(p).setBudget(700_000), look: 'budget', want: 700_000 };
const FOOD: Change = { act: (p) => ledger(p).setCategoryBudget('food', 200_000), look: 'foodBudget', want: 200_000, adds: true };

async function unconnected(): Promise<Phone> {
  const phone = new Phone();
  phone.network = 'off';
  await phone.open();

  return phone;
}

describe('예산 — 끊김 · 거절', () => {
  it.each<{ what: string; how: string; change: Change; faults: NonNullable<Fault>[] }>([
    { what: '총액 예산', how: '응답 유실 · 404 · 403', change: TOTAL, faults: ['lostReply', 404, 403] },
    { what: '카테고리 예산', how: '응답 유실', change: FOOD, faults: ['lostReply'] },
  ])('$what: $how 뒤에 껐다 켜도 폰과 서버가 같다', ({ change, faults }) => survives(change, faults));

  it.failing('연결이 끊긴 사이 바꾼 총액 예산은 되돌아가지 않는다 (#312)', () => survives(TOTAL, ['drop', 500]));
  it.failing('연결이 끊긴 사이 정한 카테고리 예산은 서버에도 남는다 (#314)', () => survives(FOOD, ['drop', 500, 404, 403]));

  it.failing('연결이 끊긴 사이 바꾼 총예산은 로그아웃했다 같은 계정으로 돌아와도 남는다 (#312)', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    phone.network = 'off';
    await setBudget(phone, 700_000);
    phone.network = 'on';
    await phone.logout();
    await phone.login(person);

    expect(ledger(phone).budget).toBe(700_000);
  });

  it('처음부터 연결이 없던 폰에서 정한 예산은 연결되면 한 벌씩 올라간다', async () => {
    const phone = await unconnected();
    const hobby = await addCategory(phone, '취미');
    await setBudget(phone, 900_000);
    await setBudget(phone, 850_000);
    await setCategoryBudget(phone, 'food', 300_000);
    await setCategoryBudget(phone, 'cafe', 90_000);
    await setCategoryBudget(phone, 'cafe', 0);
    await setCategoryBudget(phone, hobby, 50_000);
    phone.network = 'on';
    await phone.open();
    await phone.open();

    const { code } = phone.app.category.useCategoryStore.getState().server[hobby];
    expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: 850_000, DC006: 300_000, [code]: 50_000 });
    expect(ledger(phone).budget).toBe(850_000);
    expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000, [hobby]: 50_000 });
  });

  it.failing('연결이 없는 사이 예산을 정한 카테고리를 지우면, 연결된 뒤 그 금액이 「기타」 예산으로 올라가지 않는다 (#326)', async () => {
    const phone = await unconnected();
    const hobby = await addCategory(phone, '취미');
    await setCategoryBudget(phone, hobby, 50_000);
    await removeCategory(phone, hobby);
    phone.network = 'on';
    await phone.open();

    expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: DEFAULT_BUDGET });
  });

  it('카테고리 예산을 정해 둔 폰을 다시 켠 뒤 끊긴 사이 기록을 적어도, 연결되면 로그아웃할 수 있다 (#326)', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await setCategoryBudget(phone, 'food', 300_000);
    await phone.open();
    phone.network = 'off';
    await phone.record({ amount: 8000, merchant: '지하철 간식' });
    phone.network = 'on';
    await phone.logout();

    expect(await phone.logout()).toBe(0);
  });

  it('켤 때 예산 목록을 받지 못해도 정해 둔 예산이 그대로 보이고, 다시 켜면 서버와 맞는다', async () => {
    const phone = await newPhone();
    await setBudget(phone, 700_000);
    await setCategoryBudget(phone, 'food', 300_000);
    for (const fault of [500, 'drop'] as const) {
      phone.network = (method, path) => (method === 'GET' && path.startsWith(BUDGETS) ? fault : null);
      await phone.open();
      expect(phone.connected).toBe(false);
      expect(ledger(phone).budget).toBe(700_000);
      expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000 });
    }
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { budget: 700_000, foodBudget: 300_000 });
  });

  it('예산 편집에서 여러 개를 저장하다 하나가 거절돼도 나머지는 저장된다', async () => {
    const phone = await newPhone();
    let creates = 0;
    phone.network = (method, path) => {
      if (method !== 'POST' || path !== BUDGETS) return null;
      creates += 1;

      return creates === 1 ? 500 : null;
    };
    ledger(phone).setBudget(900_000);
    ledger(phone).setCategoryBudget('food', 300_000);
    ledger(phone).setCategoryBudget('cafe', 80_000);
    await phone.quiet();

    expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: 900_000, DC018: 80_000 });
    expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000, cafe: 80_000 });
  });

  it('새 달 첫 예산 저장의 응답을 잃은 뒤 바로 다시 고치면 나중에 고친 값이 남는다 (#326)', async () => {
    const phone = await newPhone();

    await inNextMonth(async () => {
      await phone.open();
      phone.network = () => 'lostReply';
      await setBudget(phone, 700_000);
      phone.network = 'on';
      await setBudget(phone, 750_000);

      expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: 750_000 });
      await phone.open();
      expect(ledger(phone).budget).toBe(750_000);
    });
  });

  it('다시 켠 뒤 고친 카테고리 예산은 서버에도 고쳐진다 (#314)', async () => {
    const phone = await usedPhone(new Phone());
    ledger(phone).setCategoryBudget('food', 200_000);
    await phone.quiet();
    await phone.open();
    ledger(phone).setCategoryBudget('food', 250_000);
    await phone.quiet();

    await expectSame(phone, { foodBudget: 250_000 });
  });

  it.failing('없앤 카테고리 예산은 서버에서도 없어진다 (#314)', async () => {
    const phone = await usedPhone(new Phone());
    ledger(phone).setCategoryBudget('food', 200_000);
    await phone.quiet();
    ledger(phone).setCategoryBudget('food', 0);
    await phone.quiet();

    await expectSame(phone, { foodBudget: null });
  });

  it('첫 올리기에서 예산의 응답을 잃어도 나중에 로그아웃할 수 있다 (#312)', async () => {
    const phone = await unconnected();
    await phone.record({ amount: 8000, merchant: '점심' });
    await setBudget(phone, 900_000);
    await setCategoryBudget(phone, 'food', 300_000);
    let lost = false;
    phone.network = (method, path) => {
      if (lost || method !== 'POST' || path !== BUDGETS) return null;
      lost = true;

      return 'lostReply';
    };
    await phone.open();
    phone.network = 'on';
    await phone.open();
    expect(lost).toBe(true);
    await phone.login(new Person());
    await phone.open();

    expect(await phone.logout()).toBe(0);
  });

  it('카테고리 예산을 답이 오기 전에 다시 바꾸면 마지막 값으로 남는다 (#314)', () =>
    beforeReply(`POST ${BUDGETS}`, (p) => ledger(p).setCategoryBudget('food', 200_000), (p) => ledger(p).setCategoryBudget('food', 250_000), {
      foodBudget: 250_000,
    }));

  it.failing('맞추는 도중 바꾼 총예산은 화면에서 옛 값으로 돌아가지 않는다 (#312)', () =>
    duringSync(`GET ${BUDGETS}`, (p) => ledger(p).setBudget(700_000), { budget: 700_000 }));
});
