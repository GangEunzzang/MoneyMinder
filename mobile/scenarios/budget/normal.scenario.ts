import type * as Instant from '@/features/notification/instant';

import { Person, Phone } from '../phone';
import {
  addCategory,
  budgetScreen,
  budgetsOn,
  categories,
  DEFAULT_BUDGET,
  edit,
  ledger,
  newPhone,
  onDay,
  recordOf,
  removeCategory,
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

const JUNE = (day: number) => new Date(2044, 5, day, 12);
const june = (day: number) => `2044-06-${String(day).padStart(2, '0')}`;

/** 6월(30일) 그날에 총예산 90만 원으로 연 폰. */
const inJune = (day: number, run: (phone: Phone) => Promise<void>) =>
  onDay(JUNE(day), async () => {
    const phone = await newPhone();
    await setBudget(phone, 900_000);
    await run(phone);
  });

describe('예산 — 기본 흐름', () => {
  describe('정하기 · 고치기 · 지우기', () => {
    it('새 폰은 한 달 예산 120만 원으로 시작하고 서버에도 같은 금액이 남는다', async () => {
      const phone = await newPhone();

      expect(ledger(phone).budget).toBe(DEFAULT_BUDGET);
      expect(ledger(phone).categoryBudgets).toEqual({});
      expect(await budgetsOn(phone.guest()!)).toEqual({ 총액: DEFAULT_BUDGET });
    });

    it('예산 편집에서 전체와 카테고리 예산을 한 번에 저장하면 모두 서버에 남는다', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      ledger(phone).setBudget(900_000);
      ledger(phone).setCategoryBudget('food', 300_000);
      ledger(phone).setCategoryBudget('cafe', 80_000);
      ledger(phone).setCategoryBudget(hobby, 50_000);
      await phone.quiet();

      expect(await budgetsOn(phone.guest()!)).toEqual({
        총액: 900_000,
        DC006: 300_000,
        DC018: 80_000,
        [categories(phone).server[hobby].code]: 50_000,
      });
      expect(phone.refused).toEqual([]);
    });

    it('총예산과 카테고리 예산은 앱을 껐다 켜도 이 폰에 그대로다', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      await setBudget(phone, 700_000);
      await setCategoryBudget(phone, 'food', 300_000);
      await setCategoryBudget(phone, hobby, 50_000);
      await phone.open();
      await phone.open();

      expect(ledger(phone).budget).toBe(700_000);
      expect(ledger(phone).categoryBudgets).toEqual({ food: 300_000, [hobby]: 50_000 });
    });

    it('0으로 지운 카테고리 예산은 껐다 켜도 이 폰에 되살아나지 않는다', async () => {
      const phone = await newPhone();
      await setCategoryBudget(phone, 'food', 300_000);
      await setCategoryBudget(phone, 'cafe', 80_000);
      await setCategoryBudget(phone, 'food', 0);
      await phone.open();

      expect(ledger(phone).categoryBudgets).toEqual({ cafe: 80_000 });
      expect(ledger(phone).budget).toBe(DEFAULT_BUDGET);
    });

    it('카테고리 예산을 정한 뒤 앱을 다시 켜고 고쳐도 서버에 고친 값이 남는다 (#314)', async () => {
      const person = new Person();
      const phone = await signedInPhone(person);
      await setCategoryBudget(phone, 'food', 300_000);
      await setCategoryBudget(phone, 'food', 350_000);
      expect(await budgetsOn(person.account!)).toMatchObject({ DC006: 350_000 });
      await phone.open();
      await setCategoryBudget(phone, 'food', 400_000);

      expect(ledger(phone).categoryBudgets).toEqual({ food: 400_000 });
      expect(await budgetsOn(person.account!)).toMatchObject({ DC006: 400_000 });
    });

    it.failing('카테고리 예산을 0으로 지우면 서버에서도 지워진다 (#314)', async () => {
      const person = new Person();
      const phone = await signedInPhone(person);
      await setCategoryBudget(phone, 'food', 300_000);
      await setCategoryBudget(phone, 'food', 0);

      expect(ledger(phone).categoryBudgets).toEqual({});
      expect(await budgetsOn(person.account!)).toEqual({ 총액: 1_200_000 });
    });
  });

  describe('남은 돈', () => {
    it('지출을 적으면 그만큼 남은 돈이 줄고, 수입과 다른 달 지출은 세지 않는다', () =>
      inJune(10, async (phone) => {
        await phone.record({ amount: 100_000, merchant: '마트' });
        await phone.record({ amount: 500_000, merchant: '월급', categoryId: 'salary', type: 'income' });
        await phone.record({ amount: 70_000, merchant: '지난달', date: '2044-05-31' });

        expect(budgetScreen(phone).headline).toBe('800,000원 남았어요');
        await phone.open();
        expect(budgetScreen(phone).headline).toBe('800,000원 남았어요');
      }));

    it('기록의 금액 · 날짜 · 종류를 고치거나 지우면 남은 돈이 다시 계산된다', () =>
      inJune(10, async (phone) => {
        await phone.record({ amount: 100_000, merchant: '마트' });
        await edit(phone, '마트', { amount: 150_000 });
        expect(budgetScreen(phone).headline).toBe('750,000원 남았어요');
        await edit(phone, '마트', { date: '2044-05-31' });
        expect(budgetScreen(phone).headline).toBe('900,000원 남았어요');
        await edit(phone, '마트', { date: june(1) });
        await edit(phone, '마트', { type: 'income', categoryId: 'salary' });
        expect(budgetScreen(phone).headline).toBe('900,000원 남았어요');
        await edit(phone, '마트', { type: 'expense', categoryId: 'food' });
        ledger(phone).remove(recordOf(phone, '마트').id);
        await phone.quiet();
        await phone.open();

        expect(budgetScreen(phone).headline).toBe('900,000원 남았어요');
      }));

    it('고정지출이 자동으로 기록된 돈도 예산에서 빠진다', async () => {
      const phone = await newPhone();
      const { useRecurring } = phone.app.recurring;
      useRecurring.getState().items.forEach((r) => useRecurring.getState().remove(r.id));
      useRecurring.getState().add({
        id: 'rent',
        name: '월세',
        amount: 400_000,
        cycleDay: 1,
        categoryId: 'living',
        paymentMethodId: null,
        autoRecord: true,
        remindBeforeDays: 3,
        lastRecordedMonth: null,
      });
      await phone.quiet();
      const already = phone.records.reduce((sum, t) => sum + t.amount, 0);
      await phone.open();

      expect(recordOf(phone, '월세')).toMatchObject({ amount: 400_000, source: 'recurring' });
      expect(budgetScreen(phone).headline).toBe(`${(800_000 - already).toLocaleString('ko-KR')}원 남았어요`);
    });

    it('예산을 넘기면 넘긴 금액을 말하고, 총예산을 올리면 다시 남은 돈으로 돌아온다', () =>
      inJune(10, async (phone) => {
        await phone.record({ amount: 950_000, merchant: '노트북', date: june(9) });
        expect(budgetScreen(phone)).toMatchObject({
          headline: '예산보다 50,000원 더 썼어요',
          allowance: '남은 예산이 없어요 · 21일 남음',
        });
        await setBudget(phone, 1_000_000);

        expect(budgetScreen(phone).headline).toBe('50,000원 남았어요');
      }));

    it('남은 돈 그래프는 1일 아침 전체 예산에서 시작해 날마다 쓴 만큼 내려가고 오늘 점이 남은 돈과 같다', () =>
      inJune(4, async (phone) => {
        await phone.record({ amount: 100_000, merchant: '마트', date: june(2) });
        await phone.record({ amount: 30_000, merchant: '카페', date: june(4) });
        await phone.record({ amount: 20_000, merchant: '택시', date: june(4) });

        expect(budgetScreen(phone).points).toEqual([
          { day: 0, left: 900_000 },
          { day: 1, left: 900_000 },
          { day: 2, left: 800_000 },
          { day: 3, left: 800_000 },
          { day: 4, left: 750_000 },
        ]);
      }));

    it('지난 달은 남은 돈이 아니라 그 달에 쓴 돈을 지금 예산과 견줘 보여 준다', () =>
      inJune(10, async (phone) => {
        await phone.record({ amount: 650_000, merchant: '지난달', date: '2044-05-20' });
        await setCategoryBudget(phone, 'food', 600_000);

        expect(budgetScreen(phone, '2044-05')).toMatchObject({
          headline: '5월에 650,000원 썼어요',
          pace: '예산을 250,000원 남겼어요',
          rows: ['식비 · 50,000원 넘김 · 600,000원 중 · 5월 1건'],
        });
      }));
  });

  describe('쓰는 속도 · 하루 쓸 돈', () => {
    it.each([
      { spent: 400_000, chip: '계획보다 빨라요', line: '10일까지 계획보다 100,000원 더 썼어요' },
      { spent: 305_000, chip: '계획대로예요', line: '10일까지 계획만큼 썼어요' },
      { spent: 150_000, chip: '여유 있어요', line: '10일까지 계획보다 150,000원 덜 썼어요' },
    ])('90만 원 중 10일까지 $spent원을 쓰면 「$chip」라고 한다', ({ spent, chip, line }) =>
      inJune(10, async (phone) => {
        await phone.record({ amount: spent, merchant: '쓴 돈', date: june(3) });

        expect(budgetScreen(phone)).toMatchObject({ status: chip, pace: line });
      }));

    it('하루 쓸 돈은 오늘 쓰는 동안 줄지 않고, 다음 날 남은 돈으로 다시 나눈다', () =>
      inJune(21, async (phone) => {
        await phone.record({ amount: 400_000, merchant: '전에', date: june(5) });
        expect(budgetScreen(phone).allowance).toBe('하루 50,000원까지 · 10일 남음');
        await phone.record({ amount: 140_000, merchant: '오늘' });
        expect(budgetScreen(phone).allowance).toBe('하루 50,000원까지 · 10일 남음');

        jest.setSystemTime(JUNE(22));
        expect(budgetScreen(phone).allowance).toBe('하루 40,000원까지 · 9일 남음');
      }));

    it('이번 주 쓴 돈은 월요일부터 오늘까지만 더한다', () =>
      inJune(15, async (phone) => {
        // 2044-06-13 이 월요일이다.
        await phone.record({ amount: 10_000, merchant: '일요일', date: june(12) });
        await phone.record({ amount: 20_000, merchant: '월요일', date: june(13) });
        await phone.record({ amount: 30_000, merchant: '오늘' });

        expect(budgetScreen(phone).week).toBe('이번 주 50,000원 썼어요 · 한 주 예산 210,000원 중');
      }));
  });

  describe('카테고리별', () => {
    it('넘긴 카테고리가 맨 위, 그다음 많이 쓴 비율 순이고 예산 없는 것은 따로 묶인다', () =>
      inJune(21, async (phone) => {
        const before = budgetScreen(phone).unbudgeted.length;
        for (const [id, limit, used] of [
          ['food', 300_000, 100_000],
          ['cafe', 50_000, 60_000],
          ['transport', 100_000, 70_000],
          ['shopping', 100_000, 130_000],
        ] as const) {
          await setCategoryBudget(phone, id, limit);
          await phone.record({ amount: used, merchant: id, categoryId: id });
        }
        const view = budgetScreen(phone);

        expect(view.rows).toEqual([
          '쇼핑 · 30,000원 넘김 · 100,000원 중 · 이번 달 1건',
          '카페·간식 · 10,000원 넘김 · 50,000원 중 · 이번 달 1건',
          '교통 · 30,000원 남음 · 100,000원 중 · 하루 3,000원까지',
          '식비 · 200,000원 남음 · 300,000원 중 · 하루 20,000원까지',
        ]);
        expect(view.unbudgeted).toHaveLength(before - 4);
        expect(view.urgent).toBe('쇼핑 30,000원 넘김');
      }));

    it('넘긴 카테고리가 없으면 80% 넘게 쓴 카테고리를 먼저 알리고, 그것도 없으면 알리지 않는다', () =>
      inJune(10, async (phone) => {
        await setCategoryBudget(phone, 'food', 100_000);
        await phone.record({ amount: 79_900, merchant: '점심' });
        expect(budgetScreen(phone).urgent).toBeNull();
        await phone.record({ amount: 100, merchant: '사탕' });

        expect(budgetScreen(phone).urgent).toBe('식비 20,000원 남음');
      }));

    it('기록의 카테고리를 바꾸면 쓴 돈이 새 카테고리 예산으로 옮겨 간다', () =>
      inJune(21, async (phone) => {
        await setCategoryBudget(phone, 'food', 100_000);
        await setCategoryBudget(phone, 'cafe', 100_000);
        await phone.record({ amount: 40_000, merchant: '빵집' });
        await edit(phone, '빵집', { categoryId: 'cafe' });
        await phone.open();

        expect(budgetScreen(phone).rows).toEqual([
          '카페·간식 · 60,000원 남음 · 100,000원 중 · 하루 6,000원까지',
          '식비 · 100,000원 남음 · 100,000원 중 · 하루 10,000원까지',
        ]);
      }));

    it('내 카테고리의 이름을 바꿔도 그 예산과 쓴 돈은 이어진다', () =>
      inJune(21, async (phone) => {
        const hobby = await addCategory(phone, '취미');
        await setCategoryBudget(phone, hobby, 100_000);
        await phone.record({ amount: 40_000, merchant: '화방', categoryId: hobby });
        categories(phone).update(hobby, { label: '그림' });
        await phone.quiet();
        await phone.open();

        expect(budgetScreen(phone).rows).toEqual(['그림 · 60,000원 남음 · 100,000원 중 · 하루 6,000원까지']);
      }));

    it('예산을 정한 카테고리를 지우면 그 줄은 사라지고, 거기 쓴 돈은 전체에 그대로 남는다', () =>
      inJune(10, async (phone) => {
        const hobby = await addCategory(phone, '취미');
        await setCategoryBudget(phone, hobby, 100_000);
        await phone.record({ amount: 40_000, merchant: '화방', categoryId: hobby });
        await removeCategory(phone, hobby);

        for (const _ of ['지운 직후', '다시 켠 뒤']) {
          expect(budgetScreen(phone)).toMatchObject({ headline: '860,000원 남았어요', rows: [] });
          await phone.open();
        }
      }));

    it('수입 카테고리에는 예산을 묻지 않는다', async () => {
      const phone = await newPhone();
      await addCategory(phone, '부업', true);
      const { rows, unbudgeted } = budgetScreen(phone);

      expect(rows).toEqual([]);
      expect(unbudgeted).toHaveLength(13);
      expect(unbudgeted).not.toEqual(expect.arrayContaining(['부업']));
      expect(unbudgeted).not.toEqual(expect.arrayContaining(['수입']));
    });
  });

  describe('예산 초과 알림', () => {
    const noticed = (phone: Phone) => mockNotices.get(phone) ?? [];
    const alerting = () => {
      const phone = new Phone();
      phone.extras.instant = () => require('@/features/notification/instant');

      return phone;
    };
    const spend = async (phone: Phone, amount: number) => {
      await phone.record({ amount, merchant: '결제' });
      await phone.extra<typeof Instant>('instant').notifyAfterRecord({ type: 'expense', amount });
    };

    it('예산을 꼭 맞게 쓰면 알리지 않고, 넘는 순간 그 달에 한 번만 알리며, 다음 달에는 다시 알린다', () =>
      onDay(JUNE(10), async () => {
        const phone = alerting();
        await phone.open();
        await setBudget(phone, 100_000);
        await spend(phone, 100_000);
        expect(noticed(phone)).toEqual([]);
        await spend(phone, 1);
        await phone.open();
        await spend(phone, 5000);
        expect(noticed(phone)).toEqual(['이번 달 예산을 넘었어요']);

        jest.setSystemTime(new Date(2044, 6, 1, 12));
        await spend(phone, 90_000);
        expect(noticed(phone)).toHaveLength(1);
        await spend(phone, 20_000);
        expect(noticed(phone)).toHaveLength(2);
      }));

    it('예산 초과 알림을 끄면 넘겨도 알리지 않는다', () =>
      onDay(JUNE(10), async () => {
        const phone = alerting();
        await phone.open();
        await setBudget(phone, 100_000);
        phone.app.app.useAppState.getState().setNotify('budgetOver', false);
        await spend(phone, 150_000);

        expect(noticed(phone)).toEqual([]);
      }));
  });
});
