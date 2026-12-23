import { Person, Phone } from '../phone';
import { savedOn, signInTo } from '../server';
import {
  addCategory,
  asOwner,
  BUDGETS,
  budgetScreen,
  budgetsOn,
  categories,
  inNextMonth,
  ledger,
  LEDGER_KEY,
  newPhone,
  onDay,
  setBudget,
  setCategoryBudget,
  signedInPhone,
} from './helpers';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

/** 그날, 그 총예산으로 연 폰. */
const phoneOn = (day: Date, budget: number, run: (phone: Phone) => Promise<void>) =>
  onDay(day, async () => {
    const phone = await newPhone();
    await setBudget(phone, budget);
    await run(phone);
  });

const now = new Date();
const LAST = new Date(now.getFullYear(), now.getMonth() - 1, 1);
const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** 예산을 지난달에 80만 원으로 정했고, 이번 달에는 아직 앱을 켜지 않았다. */
async function monthTurned(): Promise<{ phone: Phone; me: Person }> {
  const phone = new Phone();
  const me = await Person.joined();
  await asOwner(me, 'POST', '/api/v1/account-books', {
    amount: 7000,
    categoryCode: 'DC006',
    transactionDate: `${monthOf(now)}-01`,
    memo: '',
    merchant: '내기록',
    paymentMethodId: null,
  });
  const { budgetId } = await asOwner<{ budgetId: number }>(me, 'POST', BUDGETS, {
    year: String(LAST.getFullYear()),
    month: String(LAST.getMonth() + 1),
    amount: 800_000,
    categoryCode: null,
  });
  phone.disk.set(
    LEDGER_KEY,
    JSON.stringify({
      state: { transactions: [], budget: 800_000, categoryBudgets: {}, removedIds: [], budgetIds: { [monthOf(LAST)]: { __total__: budgetId } } },
      version: 2,
    }),
  );
  const { refreshToken } = (await signInTo(me.account!))!;
  phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken, provider: 'kakao' }));
  await phone.open();

  return { phone, me };
}

const lastMonthBudgets = (person: Person) =>
  asOwner<{ amount: number }[]>(person, 'GET', `${BUDGETS}?year=${LAST.getFullYear()}&month=${LAST.getMonth() + 1}`);

describe('예산 — 값 · 날짜 경계', () => {
  describe('금액', () => {
    it('예산을 1원도 남기지 않고 다 쓰면 넘긴 것이 아니라 「0원 남았어요」다', () =>
      phoneOn(at(2044, 6, 10), 900_000, async (phone) => {
        await setCategoryBudget(phone, 'food', 900_000);
        await phone.record({ amount: 900_000, merchant: '몽땅' });
        const view = budgetScreen(phone);

        expect(view.headline).toBe('0원 남았어요');
        expect(view.urgent).toBe('식비 0원 남음');
        await phone.record({ amount: 1, merchant: '한 푼' });
        expect(budgetScreen(phone)).toMatchObject({ headline: '예산보다 1원 더 썼어요', urgent: '식비 1원 넘김' });
      }));

    it('숫자판으로 넣을 수 있는 가장 작은 예산과 가장 큰 예산이 그대로 저장된다', async () => {
      const phone = await newPhone();
      for (const amount of [1, 999_999_999_999]) {
        await setBudget(phone, amount);
        await phone.open();
        expect(ledger(phone).budget).toBe(amount);
        expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: amount });
      }
    });

    it('카테고리 예산의 합이 총예산보다 커도 저마다 저장되고 총예산은 바뀌지 않는다', async () => {
      const phone = await newPhone();
      await setBudget(phone, 100_000);
      await setCategoryBudget(phone, 'food', 90_000);
      await setCategoryBudget(phone, 'cafe', 90_000);
      await phone.open();

      expect(ledger(phone).budget).toBe(100_000);
      expect(ledger(phone).categoryBudgets).toEqual({ food: 90_000, cafe: 90_000 });
      expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: 100_000, DC006: 90_000, DC018: 90_000 });
    });

    it('계획의 꼭 1.1배와 0.9배는 「계획대로」이고, 1원만 벗어나도 판정이 바뀐다', () =>
      phoneOn(at(2044, 6, 15), 2_000_000, async (phone) => {
        const statusAt = async (amount: number) => {
          const id = await phone.record({ amount, merchant: '쓴 돈' });
          const { status } = budgetScreen(phone);
          ledger(phone).remove(phone.records.find((t) => t.merchant === '쓴 돈')?.id ?? id);
          await phone.quiet();

          return status;
        };

        expect(await statusAt(1_100_001)).toBe('계획보다 빨라요');
        expect(await statusAt(1_100_000)).toBe('계획대로예요');
        expect(await statusAt(900_000)).toBe('계획대로예요');
        expect(await statusAt(899_999)).toBe('여유 있어요');
      }));

    it('조금 남았을 때 위에서는 남았다고 하고 아래에서는 남은 예산이 없다고 하지 않는다 (#326)', () =>
      phoneOn(at(2044, 6, 11), 900_000, async (phone) => {
        await phone.record({ amount: 898_500, merchant: '큰 지출', date: '2044-06-02' });
        const view = budgetScreen(phone);

        expect(view.headline).toBe('1,500원 남았어요');
        expect(view.allowance).not.toContain('남은 예산이 없어요');
      }));

    it('오늘 하루에 예산을 넘기면 「하루 N원까지」를 함께 보여 주지 않는다 (#326)', () =>
      phoneOn(at(2044, 6, 11), 900_000, async (phone) => {
        await phone.record({ amount: 950_000, merchant: '큰 지출' });
        const view = budgetScreen(phone);

        expect(view.headline).toBe('예산보다 50,000원 더 썼어요');
        expect(view.allowance).toBe('남은 예산이 없어요 · 20일 남음');
      }));

    it('월초에 「계획보다 빨라요」라고 하면서 바로 아래에 「계획만큼 썼어요」라고 하지 않는다 (#326)', () =>
      phoneOn(at(2044, 6, 1), 1_200_000, async (phone) => {
        await phone.record({ amount: 48_000, merchant: '첫날 장보기' });
        const view = budgetScreen(phone);

        expect(view.status === '계획보다 빨라요' && view.pace.includes('계획만큼')).toBe(false);
      }));
  });

  describe('날짜', () => {
    it.each([
      { name: '31일까지인 달', day: at(2044, 7, 31) },
      { name: '30일까지인 달', day: at(2044, 6, 30) },
      { name: '윤년 2월 29일', day: at(2044, 2, 29) },
      { name: '평년 2월 28일', day: at(2045, 2, 28) },
    ])('$name의 마지막 날에는 남은 돈을 오늘 하루에 모두 쓸 수 있다', ({ day }) =>
      phoneOn(day, 500_000, async (phone) => {
        const ym = monthOf(day);
        await phone.record({ amount: 420_000, merchant: '그동안', date: `${ym}-01` });
        const view = budgetScreen(phone);

        expect(view.allowance).toBe('하루 80,000원까지 · 1일 남음');
        expect(view.points).toHaveLength(day.getDate() + 1);
      }));

    it('윤년 2월 28일에는 아직 이틀이 남았다', () =>
      phoneOn(at(2044, 2, 28), 290_000, async (phone) => {
        expect(budgetScreen(phone).allowance).toBe('하루 145,000원까지 · 2일 남음');
      }));

    it('1일에는 하루치 계획과 견주고, 이번 주 쓴 돈에 지난달 말 지출을 넣지 않는다', () =>
      phoneOn(at(2044, 6, 1), 900_000, async (phone) => {
        // 2044-06-01 은 수요일이라 같은 주 월 · 화가 5월이다.
        await phone.record({ amount: 50_000, merchant: '화요일', date: '2044-05-31' });
        await phone.record({ amount: 30_000, merchant: '오늘' });

        expect(budgetScreen(phone)).toMatchObject({
          status: '계획대로예요',
          allowance: '하루 30,000원까지 · 30일 남음',
          week: '이번 주 30,000원 썼어요 · 한 주 예산 210,000원 중',
        });
      }));

    it('앱을 켜 둔 채 해가 바뀌면 쓴 돈은 0부터 세고, 고친 예산은 새해 1월에만 저장된다', async () => {
      const person = new Person();
      const year = 2044;
      const stored = async (y: number, m: number) =>
        (await asOwner<{ amount: number; categoryCode: string | null }[]>(person, 'GET', `${BUDGETS}?year=${y}&month=${m}`)).map((b) => b.amount);

      await onDay(at(year, 12, 31), async () => {
        const phone = await signedInPhone(person);
        await setBudget(phone, 800_000);
        await phone.record({ amount: 300_000, merchant: '연말 모임' });
        expect(budgetScreen(phone).headline).toBe('500,000원 남았어요');

        jest.setSystemTime(at(year + 1, 1, 1));
        expect(budgetScreen(phone).headline).toBe('800,000원 남았어요');
        expect(budgetScreen(phone, `${year}-12`).headline).toBe('12월에 300,000원 썼어요');
        await setBudget(phone, 700_000);
        await setBudget(phone, 750_000);
        await phone.open();
        expect(ledger(phone).budget).toBe(750_000);
      });

      expect(await stored(year, 12)).toEqual([800_000]);
      expect(await stored(year + 1, 1)).toEqual([750_000]);
    });

    it('달이 바뀌어도 정해 둔 총예산과 카테고리 예산은 이 폰에서 이어진다', async () => {
      const phone = await newPhone();
      await setBudget(phone, 700_000);
      await setCategoryBudget(phone, 'food', 300_000);

      await inNextMonth(async () => {
        await phone.open();

        expect(budgetScreen(phone).headline).toBe('700,000원 남았어요');
        expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000 });
      });
    });

    it('지난달 예산 번호가 남은 채 달이 바뀌어도 이번 달 예산을 고치면 이번 달에만 저장된다', async () => {
      const { phone, me } = await monthTurned();
      ledger(phone).setBudget(900_000);
      await phone.quiet();

      expect((await savedOn(me.account!)).budgets.map((b) => b.amount)).toEqual([900_000]);
      expect((await lastMonthBudgets(me)).map((b) => b.amount)).toEqual([800_000]);
    });

    it('달이 바뀐 뒤 앱을 지웠다 깔아도 정해 둔 예산이 기본값으로 돌아가지 않는다 (#314)', async () => {
      const { phone } = await monthTurned();
      const shown = ledger(phone).budget;
      phone.reinstall();
      await phone.open();

      expect(shown).toBe(800_000);
      expect(ledger(phone).budget).toBe(800_000);
    });

    it('앞 달에 정한 카테고리 예산을 새 달에 없애면 다시 깔아도 없고, 앞 달 것은 남는다 (#314)', async () => {
      const phone = await signedInPhone(new Person());
      await setCategoryBudget(phone, 'food', 300_000);

      await inNextMonth(async () => {
        await phone.open();
        await setCategoryBudget(phone, 'food', 0);
        phone.reinstall();
        await phone.open();

        expect(ledger(phone).categoryBudgets).toEqual({});
      });
      phone.reinstall();
      await phone.open();

      expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000 });
    });

    it('달이 바뀐 뒤 예산을 정한 카테고리를 지워도 그 금액이 총예산 자리로 가지 않는다', async () => {
      const person = new Person();
      const phone = await signedInPhone(person);
      const hobby = await addCategory(phone, '취미');

      await inNextMonth(async () => {
        await phone.open();
        await setCategoryBudget(phone, hobby, 50_000);
        categories(phone).remove(hobby);
        await phone.quiet();
        await phone.open();

        expect(ledger(phone).budget).toBe(1_200_000);
      });
    });
  });
});
