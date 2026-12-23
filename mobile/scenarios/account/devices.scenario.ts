import type { PaymentMethod } from '@/entities/payment-method/model';
import type { Recurring } from '@/entities/recurring/model';

import { Person, Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import { expectSameAsServer, furnish, joinedGroup, newPhone, nicknameIn, signups } from './helpers';
import {
  asset,
  budget,
  category,
  type Fields,
  method,
  mission,
  plan,
  profile,
  record,
  recurring as recurringBody,
  statuses,
  together,
  unlike,
  User,
  V1,
  worldOf,
} from './world';

const today = new Date();
const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

async function signedInPhone(person: Person): Promise<Phone> {
  const phone = new Phone();
  await phone.open();
  await phone.login(person);
  expect(phone.connected).toBe(true);

  return phone;
}

async function twoPhones() {
  const person = new Person();
  const first = await signedInPhone(person);
  const second = await signedInPhone(person);

  return { person, first, second };
}

const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
const methods = (phone: Phone) => phone.app.method.usePaymentMethods.getState();
const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
const missions = (phone: Phone) => phone.app.mission.useMissions.getState();
const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();

const recordOf = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!;
const methodOf = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)!;
const recurringOf = (phone: Phone, name: string) => recurring(phone).items.find((r) => r.name === name)!;
const categoryOf = (phone: Phone, label: string) => categories(phone).categories.find((c) => c.label === label)!;

async function addMethod(phone: Phone, input: Partial<PaymentMethod> & { name: string }): Promise<string> {
  methods(phone).add({ id: `pm-${input.name}`, kind: 'card', color: 'violet', billingDay: null, ...input });
  await phone.quiet();

  return methodOf(phone, input.name).id;
}

async function addRecurring(phone: Phone, input: Partial<Recurring> & { name: string }): Promise<void> {
  recurring(phone).add({
    id: `rec-${input.name}`,
    amount: 10_000,
    cycleDay: lastDay,
    categoryId: 'living',
    paymentMethodId: null,
    autoRecord: true,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
    ...input,
  });
  await phone.quiet();
}

async function addCategory(phone: Phone, label: string, income = false): Promise<string> {
  categories(phone).add({ label, icon: 'book', tint: 'mint', tintSoft: 'mintSoft', ...(income ? { income } : {}) });
  await phone.quiet();

  return categoryOf(phone, label).id;
}

const goals = (phone: Phone) =>
  Object.fromEntries(missions(phone).active.map((m) => [m.id, `${m.target}/${m.period}`]));

async function setBudget(phone: Phone, amount: number): Promise<void> {
  ledger(phone).setBudget(amount);
  await phone.quiet();
}

describe('계정 · 여러 기기', () => {
  it('새 폰에서 로그인하면 기록 · 결제수단 · 고정지출 · 총예산 · 미션 목표 · 카테고리가 서로 이어진 채 돌아온다', async () => {
    const person = new Person();
    const first = await signedInPhone(person);
    const hobby = await addCategory(first, '취미');
    const card = await addMethod(first, { name: '여행카드', billingDay: 14, captureAlias: '신한 1234' });
    await first.record({ amount: 12_000, merchant: '화방', memo: '물감', categoryId: hobby, paymentMethodId: card });
    await addRecurring(first, { name: '학원', amount: 150_000, cycleDay: 31, categoryId: hobby, paymentMethodId: card });
    await setBudget(first, 700_000);
    missions(first).update('no-spend', { target: 6 });
    await first.quiet();
    const second = await signedInPhone(person);

    expect(second.merchants).toEqual(['화방']);
    const category = categoryOf(second, '취미');
    const method = methodOf(second, '여행카드');
    expect(category).toMatchObject({ icon: 'book', tint: 'mint' });
    expect(method).toMatchObject({ billingDay: 14, captureAlias: '신한 1234' });
    expect(recordOf(second, '화방')).toMatchObject({ amount: 12_000, memo: '물감', categoryId: category.id, paymentMethodId: method.id });
    expect(recurringOf(second, '학원')).toMatchObject({ amount: 150_000, cycleDay: 31, categoryId: category.id, paymentMethodId: method.id });
    expect(second.methods).toHaveLength(5);
    expect(recurring(second).items).toHaveLength(4);
    expect(ledger(second).budget).toBe(700_000);
    expect(goals(second)).toEqual({ 'no-spend': '6/forever' });
    expect(missions(second).weeklyGoal).toBe(6);
  });

  it('한 폰에서 로그아웃해도 다른 폰은 로그인된 채다', async () => {
    const person = new Person();
    const first = await newPhone('카페');
    await first.login(person);
    const second = await newPhone();
    await second.login(person);
    await first.logout();
    await second.record({ amount: 100, merchant: '둘째폰' });
    await second.open();

    expect(second.account.kind).toBe('social');
    expect(second.merchants).toEqual(['둘째폰', '카페']);
  });

  it('한 폰에서 로그아웃해도 다른 폰은 로그인된 채 계속 적을 수 있다', async () => {
    const { person, first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '점심' });
    expect(await first.logout()).toBe(0);
    expect(first.merchants).toEqual([]);
    await second.open();
    await second.record({ amount: 2000, merchant: '저녁' });
    await second.open();

    expect(second.account.kind).toBe('social');
    expect(second.connected).toBe(true);
    expect(second.merchants).toEqual(['저녁', '점심']);
    await first.login(person);
    expect(first.merchants).toEqual(['저녁', '점심']);
  });

  it('한 폰에서 탈퇴하면 다른 폰은 다시 로그인하라고 하고, 몰래 게스트 계정을 만들지 않는다', async () => {
    const { first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '점심' });
    await second.open();
    await first.withdraw();
    const before = second.requests.length;
    await second.open();

    expect(second.account.kind).toBe('expired');
    expect(second.requests.slice(before).filter((r) => r.path === '/api/v1/users/signup')).toEqual([]);
  });

  it('다른 폰에서 탈퇴한 뒤 다시 가입하면 결제수단 · 고정지출 · 예산을 새 계정에서 제대로 쓸 수 있다 (#310)', async () => {
    const { person, first, second } = await twoPhones();
    await second.open();
    await first.withdraw();
    await second.open();
    await second.login(person);
    expect(second.connected).toBe(true);
    const method = second.methods[0];
    if (method) await second.record({ amount: 1000, merchant: '점심', paymentMethodId: method.id });
    await setBudget(second, 500_000);
    const shown = { methods: second.methods.length, recurrings: recurring(second).items.length };
    const saved = await savedOn(person.account!);

    expect({ methods: saved.methods.length, recurrings: saved.recurrings.length }).toEqual(shown);
    expect(saved.budgets.map((b) => b.amount)).toEqual([500_000]);
    if (method) expect(saved.records[0].paymentMethodId).not.toBeNull();
  });

  it('다른 폰에서 탈퇴한 뒤 이 폰에서 다시 가입하면 옛 결제수단 · 고정지출이 뒤섞이지 않는다 (#310)', async () => {
    const person = new Person();
    const phone = await newPhone();
    await phone.login(person);
    await furnish(phone, '나');
    const other = await newPhone();
    await other.login(person);
    await other.withdraw();
    await phone.open();
    expect(phone.account.kind).toBe('expired');
    await phone.login(person);
    await phone.record({ amount: 100, merchant: '재가입' });
    await phone.open();

    expect(phone.merchants).toEqual(['재가입']);
    await expectSameAsServer(phone, person.account!);
  });

  it('쓰는 도중 다른 폰에서 탈퇴하면 그 뒤 적은 기록은 폰에 남고 새 계정이 몰래 생기지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    const old = person.account!;
    await first.withdraw();
    await second.record({ amount: 1000, merchant: '탈퇴뒤' });
    const before = signups(second);
    await second.open();

    expect(second.account.kind).toBe('expired');
    expect(second.merchants).toEqual(['탈퇴뒤']);
    expect(signups(second)).toBe(before);
    expect(await signInTo(old)).toBeNull();
  });

  it('다른 폰에서 이미 탈퇴한 계정을 이 폰에서 또 탈퇴하면 탈퇴가 끝난다 (#311)', async () => {
    const { first, second } = await twoPhones();
    await first.withdraw();
    await second.withdraw();

    expect(second.merchants).toEqual([]);
  });

  it.failing('다른 폰에서 로그인하면 내가 정한 닉네임이 보인다 (#333)', async () => {
    const { person, first } = await twoPhones();
    const group = await joinedGroup(first);
    first.app.app.useAppState.getState().editProfile({ nickname: '짠순이' });
    await first.quiet();
    expect(await nicknameIn(first, group)).toBe('짠순이');
    const third = await signedInPhone(person);

    expect(third.app.app.useAppState.getState().nickname).toBe('짠순이');
  });

  describe('같은 순간에 겹침', () => {
    it('게스트 가입이 동시에 여러 번 나가도 계정은 하나고 바로 로그인된다', async () => {
      const guest = { email: `guest-${Date.now().toString(36)}@moneyminder.local`, password: 'Guest-pass-1!' };
      const got = statuses(await together(5, () => call('POST', `${V1}/users/signup`, { ...guest, name: '게스트' })));

      expect(got).toEqual([200, 409, 409, 409, 409]);
      expect(await signInTo(guest)).not.toBeNull();
    });

    it('같은 리프레시 토큰을 동시에 여러 번 써도 모두 같은 새 토큰을 받는다 (#311)', async () => {
      const { tokens } = await User.join();
      const got = await together(8, () =>
        call<{ refreshToken: string }>('POST', `${V1}/auth/reissue`, { refreshToken: tokens.refreshToken }),
      );

      expect(statuses(got)).toEqual(Array(8).fill(200));
      expect(new Set(got.map((a) => a.data.refreshToken)).size).toBe(1);
    });

    it('동시에 두 번 탈퇴해도 서버 오류가 나지 않는다', async () => {
      const user = await User.join();
      await worldOf(user);
      const got = await together(4, () => user.ask('DELETE', '/users/me'));

      expect(unlike(Object.fromEntries(got.map((a, i) => [i, a.status])), 200, 401)).toEqual({});
      expect(await signInTo(user.account)).toBeNull();
    });

    it('예산 · 미션 · 카드표시를 동시에 만들어도 하나만 생긴다', async () => {
      const user = await User.join();
      const got = {
        미션: statuses(await together(6, () => user.ask('POST', '/missions', mission()))),
        카드: statuses(await together(6, () => user.ask('POST', '/payment-methods', method({ captureAlias: '국민 1' })))),
      };
      const budgetGot = statuses(await together(6, () => user.ask('POST', '/budgets', budget())));
      const { budgets, missions, methods } = await savedOn(user.account);
      const once = [200, 409, 409, 409, 409, 409];

      expect(got).toEqual({ 미션: once, 카드: once });
      expect(budgetGot).toContain(200);
      expect(budgetGot.filter((status) => ![200, 409].includes(status))).toEqual([]);
      expect([budgets.length, missions.length, methods.length]).toEqual([1, 1, 1]);
    });

    it('같은 저장 버튼을 동시에 눌러도 서버 오류가 나지 않고 하나만 남는다', async () => {
      const user = await User.join();
      const w = await worldOf(user);
      const other = await user.make('/share-groups', { name: '모임' }, 'groupId');
      const accountId = await user.make('/account-books', record(), 'accountId');
      const card = await user.make('/payment-methods', method({ name: '새 카드' }), 'paymentMethodId');
      const asks: Record<string, () => Promise<{ status: number }>> = {
        '기록 공유': () => user.ask('PUT', `/account-books/${accountId}/share`, { groupId: w.groupId }),
        '카드 자동 공유': () => user.ask('PUT', `/payment-methods/${card}/auto-share`, { groupId: w.groupId, includeThisMonth: true }),
        '자산 공유': () => user.ask('PUT', `/assets/${w.assetId}/shares/${other}`),
        '그룹 예산': () => user.ask('PUT', `/share-groups/${other}/budgets/2026-12`, { amount: 5 }),
        '투자 정보': () => user.ask('PUT', '/invest-profiles', profile()),
        '저축 계획': () => user.ask('PUT', '/savings-plans', plan()),
        '기기 토큰': () => user.ask('POST', '/device-tokens', { token: `ExponentPushToken[${accountId}]`, platform: 'IOS' }),
        '기록 고치기': () => user.ask('PUT', `/account-books/${accountId}`, record({ amount: 7 })),
        '확인함': () => user.ask('PUT', `/account-books/${accountId}/reviewed`),
      };
      const odd: Record<string, number[]> = {};

      for (const [name, ask] of Object.entries(asks)) {
        const got = statuses(await together(6, ask));
        if (!got.includes(200) || got.some((s) => s !== 200 && s !== 409)) odd[name] = got;
      }
      const { data: rows } = await user.ask<Fields[]>('GET', `/share-groups/${w.groupId}/records?year=2026&month=12`);

      expect(odd).toEqual({});
      expect(rows.filter((row) => row.accountId === accountId)).toHaveLength(1);
    });

    it('같은 것을 동시에 지워도 서버 오류가 나지 않고 지워진다', async () => {
      const user = await User.join();
      const odd: Record<string, number[]> = {};

      for (let round = 0; round < 3; round += 1) {
        const accountId = await user.make('/account-books', record(), 'accountId');
        const targets = [
          `/account-books/${accountId}`,
          `/recurrings/${await user.make('/recurrings', recurringBody(), 'recurringId')}`,
          `/payment-methods/${await user.make('/payment-methods', method(), 'paymentMethodId')}`,
          `/categories/${await user.make('/categories', category(), 'categoryId')}`,
          `/assets/${await user.make('/assets', asset(), 'assetId')}`,
          `/share-groups/${await user.make('/share-groups', { name: '모임' }, 'groupId')}/members/me`,
        ];
        for (const path of targets) {
          const got = statuses(await together(6, () => user.ask('DELETE', path)));
          if (!got.includes(200) || got.some((s) => ![200, 404, 409].includes(s))) odd[`${round} ${path}`] = got;
        }
      }

      expect(odd).toEqual({});
      expect((await savedOn(user.account)).records).toEqual([]);
    });
  });
});
