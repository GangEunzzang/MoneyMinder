import { inviteToken } from '@/features/together/model/view';
import { toDateKey } from '@/shared/lib/format';

import { Phone } from '../phone';
import { call, newAccount, signInTo } from '../server';
import { groupOf, groupShops, LAST, methodNamed, MONTH, opened, sharing, statusOf, YEAR, YM } from './helpers';
import { show, withScreens } from './screens';

describe('공유 · 값과 날짜의 경계', () => {
  it('10명이 찬 그룹에는 더 들어올 수 없고, 한 명이 나가면 들어온다', async () => {
    const [a, late] = [await opened(), await opened()];
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    for (let i = 0; i < 9; i += 1) {
      const { accessToken } = (await signInTo(await newAccount()))!;
      expect((await call('POST', '/api/v1/share-invites/acceptances', { token }, accessToken)).status).toBe(200);
    }
    expect(await sharing(late).previewInvite(token)).toMatchObject({ full: true, memberCount: 10 });
    expect(await statusOf(sharing(late).acceptInvite(token))).toBe(409);

    const last = (await sharing(a).members(groupId)).at(-1)!;
    await sharing(a).kick(groupId, last.userId);
    const again = await sharing(a).invite(groupId);
    expect(await statusOf(sharing(late).acceptInvite(again.token))).toBe(200);
  });

  it('이미 멤버인 사람이 같은 링크로 또 참여해도 멤버는 한 번만 들어가고 역할이 그대로다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    expect(await statusOf(sharing(b).acceptInvite(token))).toBe(200);
    expect(await statusOf(sharing(b).acceptInvite(token))).toBe(200);
    expect(await sharing(b).previewInvite(token)).toMatchObject({ alreadyMember: true });
    expect(await statusOf(sharing(a).acceptInvite(token))).toBe(200);
    expect((await sharing(a).members(groupId)).map((m) => m.role)).toEqual(['ADMIN', 'MEMBER']);
  });

  it('아무도 공유하지 않은 그룹은 0원과 안내가 보이고, 예산이 없으면 없다고 보인다', async () => {
    const a = await opened(withScreens(new Phone()));
    const groupId = await groupOf(a);

    const home = await show(a, 'home', { id: String(groupId) });
    await home.see('아직 공유한 지출이 없어요');
    expect(home.text()).toMatch(/공유한 지출\s+0원/);
    const list = await show(a, 'groups');
    await list.see('1명 · 예산 안 정함');
    expect(await sharing(a).home(groupId, YEAR, MONTH)).toMatchObject({
      budget: { amount: null, spent: 0, remaining: null },
      sharedAssets: [],
      autoShareCards: [],
    });
  });

  it('초대 화면이 떠 있을 때 다른 초대 링크를 열면 새 초대가 보인다 (#353)', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const [first, second] = (await Promise.all(['첫 그룹', '둘째 그룹'].map((name) => sharing(a).create(name)))).map((g) => g.groupId);
    const [one, two] = [await sharing(a).invite(first), await sharing(a).invite(second)];
    const join = await show(b, 'join', { token: one.token });
    await join.see('첫 그룹에 초대받았어요');
    await join.relink({ token: two.token });

    await join.see('둘째 그룹에 초대받았어요');
    expect(join.text()).not.toContain('첫 그룹');
  });

  it('참여한 그룹이 없으면 목록에 만들기 안내가 보인다', async () => {
    const a = await opened(withScreens(new Phone()));
    const list = await show(a, 'groups');

    await list.see('참여한 공유 그룹이 없어요');
  });

  it('예산은 다 쓰기 전까지 99%, 딱 맞으면 100%, 1원이라도 넘으면 넘은 돈으로 보인다', async () => {
    const a = await opened(withScreens(new Phone()));
    const groupId = await groupOf(a);
    await sharing(a).setBudget(groupId, YM, 10_000);
    await a.record({ amount: 9999, merchant: '거의 다', pendingShareGroupId: String(groupId) });
    const budget = async () => (await sharing(a).budget(groupId, YM)).budget;
    expect(await budget()).toMatchObject({ percentUsed: 99, remaining: 1 });
    await a.record({ amount: 1, merchant: '마지막 1원', pendingShareGroupId: String(groupId) });
    expect(await budget()).toMatchObject({ percentUsed: 100, remaining: 0 });
    const full = await show(a, 'budget', { id: String(groupId) });
    await full.see('0원 남았어요');
    full.close();
    await a.record({ amount: 1, merchant: '넘친 1원', pendingShareGroupId: String(groupId) });

    const over = await show(a, 'home', { id: String(groupId) });
    await over.see('넘은 예산');
    expect(over.text()).toMatch(/넘은 예산\s+1원/);
  });

  it('예산을 아주 작게 잘못 정하고 많이 써도 그룹 홈이 열린다 (#332)', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await sharing(a).setBudget(groupId, YM, 1);
    await a.record({ amount: 30_000_000, merchant: '전세금', pendingShareGroupId: String(groupId) });

    expect(await statusOf(sharing(b).home(groupId, YEAR, MONTH))).toBe(200);
    expect(await statusOf(sharing(b).budget(groupId, YM))).toBe(200);
  });

  it('달의 첫날과 마지막 날, 해가 바뀌는 날, 윤년 2월 29일 기록이 제 달에만 보인다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    for (const date of ['2024-02-01', '2024-02-29', '2024-03-01', '2025-12-31', '2026-01-01']) {
      await a.record({ amount: 1000, merchant: date, date, pendingShareGroupId: String(groupId) });
    }

    expect(await groupShops(a, groupId, 2024, 2)).toEqual(['2024-02-01', '2024-02-29']);
    expect(await groupShops(a, groupId, 2024, 3)).toEqual(['2024-03-01']);
    expect(await groupShops(a, groupId, 2025, 12)).toEqual(['2025-12-31']);
    expect(await groupShops(a, groupId, 2026, 1)).toEqual(['2026-01-01']);
    expect((await sharing(a).budget(groupId, '2024-02')).budget.spent).toBe(2000);
  });

  it('이번 달도 함께 공유해도 지난달과 다음 달 기록은 들어가지 않는다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    const paymentMethodId = methodNamed(a, '카카오뱅크').id;
    const seeded = (await sharing(a).autoSharePreview(Number(paymentMethodId), groupId)).count;
    const lastDay = new Date(YEAR, MONTH, 0);
    for (const day of [new Date(YEAR, MONTH - 1, 0), new Date(YEAR, MONTH - 1, 1), lastDay, new Date(YEAR, MONTH, 1)]) {
      await a.record({ amount: 1000, merchant: toDateKey(day), date: toDateKey(day), paymentMethodId });
    }

    expect(await sharing(a).setAutoShare(Number(paymentMethodId), groupId, true)).toMatchObject({ sharedThisMonth: seeded + 2 });
    expect(await groupShops(a, groupId)).toEqual(expect.arrayContaining([`${YM}-01`, toDateKey(lastDay)]));
    expect(await groupShops(a, groupId, LAST.getFullYear(), LAST.getMonth() + 1)).toEqual([]);
    const next = new Date(YEAR, MONTH, 1);
    expect(await groupShops(a, groupId, next.getFullYear(), next.getMonth() + 1)).toEqual([]);
  });

  it('쓴 적 없는 카드는 함께 공유할 것이 0건이고, 자동 공유는 그대로 켜진다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    const { paymentMethodId } = await a.app.api.api.paymentMethods.create({ name: '새 카드', kind: 'CARD', color: 'blue', billingDay: null });

    expect(await sharing(a).autoSharePreview(paymentMethodId, groupId)).toEqual({ count: 0, totalAmount: 0 });
    expect(await sharing(a).setAutoShare(paymentMethodId, groupId, true)).toMatchObject({ sharedThisMonth: 0 });
    expect(await sharing(a).autoShare(paymentMethodId)).toMatchObject({ enabled: true, groupId, groupName: '우리집' });
  });

  it('그룹 이름은 앞뒤 빈칸을 빼고, 이모지와 서른 글자까지 그대로 보이며, 같은 이름도 따로 만들어진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const names = ['  우리집  ', '우리집', '🏠🐶 집', '가'.repeat(30)];
    for (const name of names) {
      const { groupId } = await sharing(a).create(name);
      await sharing(b).acceptInvite((await sharing(a).invite(groupId)).token);
    }

    expect((await sharing(b).groups()).map((g) => g.name)).toEqual(names.map((n) => n.trim()));
  });

  it('메신저로 받은 문장째 · 빈칸이 붙은 채 붙여 넣어도 그 그룹에 초대된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    const link = `moneyminder://together/join?token=${token}`;

    for (const text of [`우리집에 초대해요 ${link}`, `\n ${link} \n`, `${link}&from=kakao`, `${link} 72시간 안에 눌러 주세요`, token]) {
      expect((await sharing(b).previewInvite(inviteToken(text))).groupId).toBe(groupId);
    }
  });

  it('공유한 기록의 카테고리를 주인이 지워도 그룹 합계는 그대로이고 「그 외」로 모인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    a.app.category.useCategoryStore.getState().add({ label: '강아지', icon: 'house', tint: 'mint', tintSoft: 'mintSoft' });
    await a.quiet();
    const categoryId = a.app.category.useCategoryStore.getState().categories.find((c) => c.label === '강아지')!.id;
    await a.record({ amount: 9000, merchant: '사료', categoryId, pendingShareGroupId: String(groupId) });
    a.app.category.useCategoryStore.getState().remove(categoryId);
    await a.quiet();

    expect(await groupShops(b, groupId)).toEqual(['사료']);
    expect(await sharing(b).budget(groupId, YM)).toMatchObject({
      budget: { spent: 9000 },
      categories: [{ categoryCode: 'OTHERS', categoryName: '그 외', amount: 9000 }],
    });
  });

  it('결제수단 · 가게 이름 없이 적은 기록도 공유되고 카테고리 이름으로 보인다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 7000, merchant: '', categoryId: 'cafe', paymentMethodId: null, pendingShareGroupId: String(groupId) });

    const seen = await show(b, 'entries', { id: String(groupId) });
    await seen.see('카페·간식');
    expect(seen.text()).toContain('7,000원');
  });
});
