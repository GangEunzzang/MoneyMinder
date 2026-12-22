import { SHARE_OFF } from '@/entities/transaction/model';
import { toDateKey } from '@/shared/lib/format';

import { Phone } from '../phone';
import { savedOn } from '../server';
import {
  assetsOf,
  eventually,
  groupOf,
  groupShops,
  LAST,
  LAST_YM,
  methodNamed,
  MONTH,
  myId,
  now,
  only,
  opened,
  paste,
  recordId,
  roles,
  serverCalm,
  sharing,
  sms,
  statusOf,
  TODAY,
  YEAR,
  YM,
} from './helpers';
import { copiedOn, movedTo, show, withScreens } from './screens';

describe('공유 · 기본 흐름', () => {
  it('세 사람이 초대 링크 하나로 모이면 모두에게 같은 그룹과 멤버 3명이 보인다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const groupId = await groupOf(a, b, c);

    for (const phone of [a, b, c]) {
      expect(await sharing(phone).groups()).toMatchObject([{ groupId, memberCount: 3, myRole: phone === a ? 'ADMIN' : 'MEMBER' }]);
      expect((await sharing(phone).members(groupId)).map((m) => m.userId).sort()).toEqual([a, b, c].map(myId).sort());
    }
  });

  it('기록을 공유하면 다른 멤버에게 보이고, 끄면 사라지며 내 가계부에는 남는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 30_000, merchant: '마트', memo: '비밀 메모' });
    await a.record({ amount: 5000, merchant: '혼자 간식' });
    await sharing(a).shareRecord(recordId(a, '마트'), groupId);

    const [seen] = await sharing(b).records(groupId, YEAR, MONTH);
    expect(await groupShops(b, groupId)).toEqual(['마트']);
    expect(seen).toMatchObject({ amount: 30_000, sharerUserId: myId(a) });
    expect(JSON.stringify(seen)).not.toContain('비밀 메모');

    await sharing(a).unshareRecord(recordId(a, '마트'));
    expect(await groupShops(b, groupId)).toEqual([]);
    expect((await savedOn(a.guest()!)).records).toHaveLength(2);
  });

  it('카드 자동 공유를 이번 달 빼고 켜면 앞으로 쓴 지출만 공유된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = methodNamed(a, '국민카드').id;
    await a.record({ amount: 1000, merchant: '켜기 전', paymentMethodId: card });
    await sharing(a).setAutoShare(Number(card), groupId, false);
    await a.record({ amount: 2000, merchant: '켠 뒤', paymentMethodId: card });
    await a.record({ amount: 3000, merchant: '다른 카드', paymentMethodId: methodNamed(a, '신한체크').id });
    await a.record({ amount: 4000, merchant: '환급', type: 'income', categoryId: 'salary', paymentMethodId: card });

    await eventually(() => groupShops(b, groupId), ['켠 뒤']);
    await sharing(a).clearAutoShare(Number(card));
    await a.record({ amount: 5000, merchant: '끈 뒤', paymentMethodId: card });
    await serverCalm();
    expect(await groupShops(b, groupId)).toEqual(['켠 뒤']);
  });

  it('이번 달도 함께 공유하면 미리 본 건수만큼 들어가고, 전에 끈 기록과 확인 필요한 기록은 빠진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = Number(methodNamed(a, '신한체크').id);
    const seeded = (await sharing(a).autoSharePreview(card, groupId)).count;
    for (const merchant of ['하나', '둘', '끈 것']) await a.record({ amount: 1000, merchant, paymentMethodId: String(card) });
    await paste(a, sms({ shop: '큐브릿지' }));
    await sharing(a).shareRecord(recordId(a, '끈 것'), groupId);
    await sharing(a).unshareRecord(recordId(a, '끈 것'));

    expect(await sharing(a).autoSharePreview(card, groupId)).toMatchObject({ count: seeded + 2 });
    expect(await sharing(a).setAutoShare(card, groupId, true)).toMatchObject({ sharedThisMonth: seeded + 2 });
    const shops = await groupShops(b, groupId);
    expect(shops).toEqual(expect.arrayContaining(['하나', '둘']));
    expect(shops).toHaveLength(seeded + 2);
  });

  it('기록할 때 고른 그룹에 저장되자마자 공유된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 9000, merchant: '같이 점심', pendingShareGroupId: String(groupId) });

    expect(await groupShops(b, groupId)).toEqual(['같이 점심']);
    expect(only(a).pendingShareGroupId).toBeNull();
  });

  it('자동 공유 카드로 적으면서 「공유 안 함」을 고른 기록은 그룹에 보이지 않는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(card), groupId, false);
    for (let i = 0; i < 8; i += 1) {
      await a.record({ amount: 1000 + i, merchant: `선물 ${i}`, paymentMethodId: card, pendingShareGroupId: SHARE_OFF });
    }
    await serverCalm();

    expect(await groupShops(b, groupId)).toEqual([]);
  });

  it('자동 공유 카드로 적으면서 다른 그룹을 고르면 고른 그룹에만 보인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const home = await groupOf(a, b);
    const trip = await groupOf(a, b);
    const card = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(card), home, false);
    for (let i = 0; i < 8; i += 1) {
      await a.record({ amount: 1000 + i, merchant: '기차표', paymentMethodId: card, pendingShareGroupId: String(trip) });
    }
    await serverCalm();

    expect(await groupShops(b, home)).toEqual([]);
    expect(await groupShops(b, trip)).toHaveLength(8);
  });

  it('확인이 필요한 기록은 공유할 수 없고, 확인하면 자동 공유 카드의 그룹에 들어간다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await sharing(a).setAutoShare(Number(methodNamed(a, '신한체크').id), groupId, false);
    await paste(a, sms({ shop: '큐브릿지' }));
    expect(await statusOf(sharing(a).shareRecord(recordId(a, '큐브릿지'), groupId))).toBe(409);
    await serverCalm();
    expect(await groupShops(b, groupId)).toEqual([]);

    a.app.ingest.confirmReview(only(a).id, only(a).captureKey);
    await eventually(() => groupShops(b, groupId), ['큐브릿지']);
  });

  it('공유한 기록을 고치면 그룹에도 고친 값이 보이고, 지난달로 옮기면 지난달에, 지우면 어디에도 없다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 30_000, merchant: '마트', pendingShareGroupId: String(groupId) });
    const { id } = only(a);
    a.app.ledger.useLedger.getState().update(id, { amount: 25_000, merchant: '큰 마트' });
    await a.quiet();
    expect(await sharing(b).records(groupId, YEAR, MONTH)).toMatchObject([{ amount: 25_000, merchant: '큰 마트' }]);

    const last = new Date(YEAR, MONTH - 2, 10);
    a.app.ledger.useLedger.getState().update(id, { date: toDateKey(last) });
    await a.quiet();
    const lastMonth = async () => (await sharing(b).records(groupId, last.getFullYear(), last.getMonth() + 1)).length;
    await eventually(lastMonth, 1);
    expect(await groupShops(b, groupId)).toEqual([]);

    a.app.ledger.useLedger.getState().remove(id);
    await a.quiet();
    await eventually(lastMonth, 0);
  });

  it('공유한 자동기록이 취소 문자로 지워지면 그룹과 그룹 예산에서도 빠진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await paste(a, sms());
    await sharing(a).shareRecord(recordId(a, '스타벅스'), groupId);
    expect((await sharing(b).budget(groupId, YM)).budget.spent).toBe(12_000);
    await paste(a, sms({ what: '승인취소', ago: 1 }));

    await eventually(() => groupShops(b, groupId), []);
    expect((await sharing(b).budget(groupId, YM)).budget.spent).toBe(0);
  });

  it('그룹을 나가면 내 기록과 자동 공유가 빠지고 그룹을 볼 수 없으며, 내 가계부는 그대로다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = methodNamed(b, '국민카드').id;
    await a.record({ amount: 1000, merchant: '남는 것', pendingShareGroupId: String(groupId) });
    await b.record({ amount: 2000, merchant: '나간 사람 것', paymentMethodId: card, pendingShareGroupId: String(groupId) });
    await sharing(b).setAutoShare(Number(card), groupId, false);
    expect(await sharing(b).leavePreview(groupId, 'me')).toMatchObject({ sharedExpenseCount: 1, autoShareCardCount: 1 });
    await sharing(b).leave(groupId);

    await eventually(() => groupShops(a, groupId), ['남는 것']);
    expect(await sharing(b).groups()).toEqual([]);
    expect(await statusOf(sharing(b).records(groupId, YEAR, MONTH))).toBe(404);
    await eventually(async () => (await sharing(b).autoShare(Number(card))).enabled, false);
    expect((await savedOn(b.guest()!)).records).toHaveLength(1);

    const { token } = await sharing(a).invite(groupId);
    await sharing(b).acceptInvite(token);
    await serverCalm();
    expect(await groupShops(a, groupId)).toEqual(['남는 것']);
  });

  it('내보낸 사람의 기록 · 자산은 그룹에서 빠지고 그 사람은 그룹을 볼 수 없다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const groupId = await groupOf(a, b, c);
    await b.record({ amount: 2000, merchant: '내보낸 사람 것', pendingShareGroupId: String(groupId) });
    const asset = await b.app.api.api.assets.create({ name: '비상금', amount: 1_000_000, asOf: toDateKey(now), kind: 'BANK' });
    await b.app.api.api.assets.share(asset.assetId, groupId);
    expect(await statusOf(sharing(c).kick(groupId, myId(b)))).toBe(403);
    await sharing(a).kick(groupId, myId(b));

    expect(await groupShops(c, groupId)).toEqual([]);
    expect((await sharing(c).home(groupId, YEAR, MONTH)).sharedAssets).toEqual([]);
    expect((await sharing(c).members(groupId)).map((m) => m.userId)).not.toContain(myId(b));
    expect(await statusOf(sharing(b).home(groupId, YEAR, MONTH))).toBe(404);
    expect(await statusOf(sharing(b).shareRecord(recordId(b, '내보낸 사람 것'), groupId))).toBe(404);
    expect((await savedOn(b.guest()!)).records).toHaveLength(1);
  });

  it('그룹 예산은 관리자만 정하고, 공유한 지출만 빠지며, 넘으면 음수로 보인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    expect(await statusOf(sharing(b).setBudget(groupId, YM, 50_000))).toBe(403);
    await sharing(a).setBudget(groupId, YM, 50_000);
    await a.record({ amount: 30_000, merchant: '마트', pendingShareGroupId: String(groupId) });
    await b.record({ amount: 25_000, merchant: '외식', pendingShareGroupId: String(groupId) });
    await b.record({ amount: 99_000, merchant: '공유 안 한 것' });
    await b.record({ amount: 10_000, merchant: '용돈', type: 'income', categoryId: 'salary', pendingShareGroupId: String(groupId) });

    expect((await sharing(b).budget(groupId, YM)).budget).toMatchObject({ amount: 50_000, spent: 55_000, remaining: -5000 });
    expect(await sharing(b).groups()).toMatchObject([{ remainingBudget: -5000 }]);
    await sharing(a).clearBudget(groupId, YM);
    expect((await sharing(b).budget(groupId, YM)).budget).toMatchObject({ amount: null, spent: 55_000 });
  });

  it('공유한 자산은 고친 금액으로 보이고, 끄거나 지우면 그룹에서 사라진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const { assets } = a.app.api.api;
    const input = { name: '비상금', amount: 1_000_000, asOf: toDateKey(now), kind: 'BANK' as const };
    const { assetId } = await assets.create(input);
    const seen = async () => (await sharing(b).home(groupId, YEAR, MONTH)).sharedAssets.map((s) => s.amount);
    expect(await seen()).toEqual([]);
    await assets.share(assetId, groupId);
    await assets.share(assetId, groupId);
    await assets.update(assetId, { ...input, amount: 2_000_000 });
    expect(await seen()).toEqual([2_000_000]);
    expect(await statusOf(b.app.api.api.assets.update(assetId, input))).not.toBe(200);

    await assets.unshare(assetId, groupId);
    expect(await seen()).toEqual([]);
    await assets.share(assetId, groupId);
    await assets.remove(assetId);
    await eventually(seen, []);
  });

  it('자동 공유하던 카드를 지워도 이미 공유한 기록은 그룹에 남는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(card), groupId, false);
    await a.record({ amount: 2000, merchant: '마트', paymentMethodId: card });
    await eventually(() => groupShops(b, groupId), ['마트']);
    a.app.method.usePaymentMethods.getState().remove(card);
    await a.quiet();
    await serverCalm();

    expect(await groupShops(b, groupId)).toEqual(['마트']);
    await eventually(async () => (await sharing(a).home(groupId, YEAR, MONTH)).autoShareCards, []);
  });

  it('그룹을 만들고 복사한 링크를 받은 사람이 붙여 넣으면 같은 그룹에 들어온다', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened(withScreens(new Phone()))];
    const form = await show(a, 'new');
    await form.press('제주 여행');
    await form.press('만들고 초대하기');
    const [{ groupId }] = await sharing(a).groups();
    expect(movedTo(a)).toEqual([`/together/${groupId}/invite?created=1`]);
    const invite = await show(a, 'invite', { id: String(groupId), created: '1' });
    await invite.see('제주 여행을 만들었어요');
    await invite.press('링크 복사');

    const join = await show(b, 'join');
    await join.type('초대 링크', copiedOn(a));
    await join.press('확인');
    await join.see('제주 여행에 초대받았어요');
    expect(join.text()).toContain('멤버 1 / 10명');
    await join.press('참여하기');

    expect(await sharing(b).groups()).toMatchObject([{ groupId, name: '제주 여행', memberCount: 2, myRole: 'MEMBER' }]);
  });

  it('그룹 홈은 이번 달 공유한 지출만 더하고 최근 것 다섯 건을 날짜순으로 보인다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    const pendingShareGroupId = String(groupId);
    for (const day of [3, 1, 6, 2, 5, 4]) {
      await a.record({ amount: day * 1000, merchant: `${day}일 가게`, date: `${YM}-0${day}`, pendingShareGroupId });
    }
    await b.record({ amount: 700_000, merchant: '월급', type: 'income', categoryId: 'salary', pendingShareGroupId });
    await b.record({ amount: 90_000, merchant: '지난달 것', date: toDateKey(LAST), pendingShareGroupId });

    const home = await sharing(b).home(groupId, YEAR, MONTH);
    expect(home.recentExpenses.map((r) => r.merchant)).toEqual(['6일 가게', '5일 가게', '4일 가게', '3일 가게', '2일 가게']);
    expect(home.budget.spent).toBe(21_000);
    const seen = await show(b, 'home', { id: String(groupId) });
    await seen.see('21,000원');
    expect(seen.text()).not.toContain('월급');
  });

  it('공유한 내역은 지출과 수입을 따로 더하고, 멤버를 고르면 그 사람 것만 더한다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    const pendingShareGroupId = String(groupId);
    await a.record({ amount: 31_000, merchant: '마트', pendingShareGroupId });
    await b.record({ amount: 12_000, merchant: '외식', pendingShareGroupId });
    await b.record({ amount: 50_000, merchant: '용돈', type: 'income', categoryId: 'salary', pendingShareGroupId });

    const seen = await show(b, 'entries', { id: String(groupId) });
    await seen.see('43,000원');
    expect(seen.text()).toContain('50,000원');
    await seen.press('나');
    expect(seen.text()).toMatch(/내가 공유한 지출\s+12,000원/);
    expect(seen.text()).not.toContain('마트');
    await seen.press((await sharing(b).members(groupId)).find((m) => m.userId === myId(a))!.nickname);
    expect(seen.text()).toMatch(/공유한 지출\s+31,000원/);
    expect(seen.text()).not.toContain('공유한 수입');
  });

  it('그룹 예산은 기본 카테고리끼리 모으고, 직접 만든 카테고리는 「그 외」로 모은다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    const pendingShareGroupId = String(groupId);
    a.app.category.useCategoryStore.getState().add({ label: '강아지', icon: 'house', tint: 'mint', tintSoft: 'mintSoft' });
    await a.quiet();
    const dog = a.app.category.useCategoryStore.getState().categories.find((c) => c.label === '강아지')!.id;
    await a.record({ amount: 30_000, merchant: '마트', categoryId: 'food', pendingShareGroupId });
    await b.record({ amount: 10_000, merchant: '분식', categoryId: 'food', pendingShareGroupId });
    await a.record({ amount: 10_000, merchant: '동물 병원', categoryId: dog, pendingShareGroupId });

    expect((await sharing(b).budget(groupId, YM)).categories).toMatchObject([
      { categoryName: '식비', amount: 40_000, count: 2, percent: 80 },
      { categoryCode: 'OTHERS', amount: 10_000, count: 1, percent: 20 },
    ]);
    const seen = await show(b, 'budget', { id: String(groupId) });
    await seen.see('그 외');
    expect(seen.text()).toMatch(/식비\s/);
  });

  it('다른 멤버가 직접 만든 카테고리는 내 폰에 없어도 그 이름으로 보인다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    a.app.category.useCategoryStore.getState().add({ label: '강아지', icon: 'house', tint: 'mint', tintSoft: 'mintSoft' });
    await a.quiet();
    const categoryId = a.app.category.useCategoryStore.getState().categories.find((c) => c.label === '강아지')!.id;
    await a.record({ amount: 9000, merchant: '사료', categoryId, pendingShareGroupId: String(groupId) });

    const seen = await show(b, 'entry', { id: String(groupId), entryId: String(recordId(a, '사료')), ym: YM });
    await seen.see('강아지');
    expect(seen.text()).toContain('9,000');
  });

  it('그룹 예산은 달마다 따로 정하고, 지난달은 지난달 지출과 견준다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    const pendingShareGroupId = String(groupId);
    await sharing(a).setBudget(groupId, LAST_YM, 100_000);
    await sharing(a).setBudget(groupId, YM, 50_000);
    await a.record({ amount: 80_000, merchant: '지난달', date: toDateKey(LAST), pendingShareGroupId });
    await a.record({ amount: 10_000, merchant: '이번 달', pendingShareGroupId });

    expect((await sharing(a).budget(groupId, LAST_YM)).budget).toMatchObject({ amount: 100_000, spent: 80_000, remaining: 20_000, daysLeft: 0 });
    expect((await sharing(a).budget(groupId, YM)).budget).toMatchObject({ amount: 50_000, spent: 10_000, remaining: 40_000 });
    expect(await sharing(a).groups()).toMatchObject([{ remainingBudget: 40_000 }]);
  });

  it('공유한 지출을 수입으로 고치면 그룹 예산에서 빠지고 공유한 수입이 된다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    await a.record({ amount: 30_000, merchant: '잘못 적은 것', pendingShareGroupId: String(groupId) });
    a.app.ledger.useLedger.getState().update(only(a).id, { type: 'income', categoryId: 'salary' });
    await a.quiet();

    expect(await sharing(a).budget(groupId, YM)).toMatchObject({ sharedIncome: 30_000, expenseCount: 0, budget: { spent: 0 } });
  });

  it('두 그룹에 든 사람이 기록을 다른 그룹으로 옮기면 앞 그룹에서는 사라진다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const [home, trip] = [await groupOf(a, b), await groupOf(a, c)];
    await sharing(a).setBudget(home, YM, 100_000);
    await a.record({ amount: 30_000, merchant: '숙소', pendingShareGroupId: String(home) });
    await sharing(a).shareRecord(recordId(a, '숙소'), trip);

    expect(await groupShops(b, home)).toEqual([]);
    expect(await groupShops(c, trip)).toEqual(['숙소']);
    expect(await sharing(a).groups()).toMatchObject([
      { groupId: home, remainingBudget: 100_000 },
      { groupId: trip, remainingBudget: null },
    ]);
  });

  it('카드의 자동 공유 그룹을 바꾸면 앞으로 쓴 것만 새 그룹에 가고 이미 공유한 것은 남는다', async () => {
    const a = await opened();
    const [home, trip] = [await groupOf(a), await groupOf(a)];
    const paymentMethodId = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(paymentMethodId), home, false);
    await a.record({ amount: 1000, merchant: '바꾸기 전', paymentMethodId });
    await eventually(() => groupShops(a, home), ['바꾸기 전']);
    await sharing(a).setAutoShare(Number(paymentMethodId), trip, true);
    await a.record({ amount: 2000, merchant: '바꾼 뒤', paymentMethodId });

    await eventually(() => groupShops(a, trip), ['바꾼 뒤']);
    expect(await groupShops(a, home)).toEqual(['바꾸기 전']);
  });

  it('자동 공유 카드로 나가는 고정지출이 자동 기록되면 그룹에도 보인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const card = Number(methodNamed(a, '카카오뱅크').id);
    await sharing(a).setAutoShare(card, groupId, false);
    const { api } = a.app.api;
    const categoryCode = (await api.categories.list()).find((c) => c.categoryName === '생활')!.categoryCode;
    await api.recurrings.create({
      name: '월세',
      amount: 500_000,
      cycleDay: 1,
      categoryCode,
      paymentMethodId: card,
      autoRecord: true,
      remindBeforeDays: 0,
    });
    await api.recurrings.runAutoRecord();

    await eventually(() => groupShops(b, groupId), ['월세']);
  });

  it('결제수단 화면에서 자동 공유를 켜면 이번 달 건수를 묻고, 함께 공유하면 그 건수를 알려 준다', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a, b);
    await a.open();
    const paymentMethodId = methodNamed(a, '카카오뱅크').id;
    const before = (await sharing(a).autoSharePreview(Number(paymentMethodId), groupId)).count;
    await a.record({ amount: 1000, merchant: '하나', paymentMethodId });
    await a.record({ amount: 2000, merchant: '둘', paymentMethodId });
    const card = await show(a, 'card', { id: paymentMethodId });
    await card.press('자동 공유');
    await card.press('우리집');
    await card.see(`${before + 2}건`);
    await card.press('함께 공유');
    await card.see(`${before + 2}건을 우리집에 공유했어요`);

    expect(await groupShops(b, groupId)).toEqual(expect.arrayContaining(['둘', '하나']));
  });

  it('거래 상세에서 공유를 켜고, 끄고, 되돌리면 그때마다 그룹에 그대로 보인다', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a, b);
    await a.open();
    await a.record({ amount: 9000, merchant: '점심' });
    const detail = await show(a, 'transaction', { id: only(a).id });
    await detail.press('공유하기');
    await detail.press('우리집');
    await detail.see('우리집에 공유 중');
    expect(await groupShops(b, groupId)).toEqual(['점심']);
    await detail.press('공유 끄기');
    await detail.see('우리집 공유를 껐어요');
    expect(await groupShops(b, groupId)).toEqual([]);
    await detail.press('되돌리기');
    await detail.see('우리집에 공유 중');
    expect(await groupShops(b, groupId)).toEqual(['점심']);
  });

  it('공유 중이던 기록을 거래 상세에서 지웠다가 되돌리면 다시 공유된다', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    await a.open();
    const detail = await show(a, 'transaction', { id: only(a).id });
    await detail.press('삭제');
    await eventually(() => groupShops(b, groupId), []);
    a.app.session.useSession.getState().flash!.action!.onPress();
    await a.quiet();

    await eventually(() => groupShops(b, groupId), ['점심']);
  });

  it.failing('자동 공유 카드의 기록에서 공유를 끈 뒤 지웠다가 되돌려도 끈 채로 돌아온다 (#332)', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a, b);
    await a.open();
    const paymentMethodId = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(paymentMethodId), groupId, false);
    await a.record({ amount: 9000, merchant: '깜짝 선물', paymentMethodId });
    await eventually(() => groupShops(b, groupId), ['깜짝 선물']);
    const detail = await show(a, 'transaction', { id: only(a).id });
    await detail.press('공유 끄기');
    expect(await groupShops(b, groupId)).toEqual([]);
    await detail.press('삭제');
    a.app.session.useSession.getState().flash!.action!.onPress();
    await a.quiet();
    await serverCalm();

    expect(await groupShops(b, groupId)).toEqual([]);
  });

  it('나가기 전에 미리 보여 준 건수 · 금액 · 자산 · 카드 · 다음 관리자가 실제로 빠진 것과 같다', async () => {
    const [a, b, c] = [await opened(withScreens(new Phone())), await opened(), await opened()];
    const groupId = await groupOf(a, b, c);
    const pendingShareGroupId = String(groupId);
    await a.record({ amount: 30_000, merchant: '이번 달', pendingShareGroupId });
    await a.record({ amount: 20_000, merchant: '지난달', date: toDateKey(LAST), pendingShareGroupId });
    await a.record({ amount: 5000, merchant: '용돈', type: 'income', categoryId: 'salary', pendingShareGroupId });
    await b.record({ amount: 1000, merchant: '남는 것', pendingShareGroupId });
    const { assetId } = await assetsOf(a).create({ name: '비상금', amount: 1000, asOf: TODAY, kind: 'BANK' });
    await assetsOf(a).share(assetId, groupId);
    await sharing(a).setAutoShare(Number(methodNamed(a, '국민카드').id), groupId, false);
    const next = (await sharing(a).members(groupId)).find((m) => m.userId === myId(b))!.nickname;

    expect(await sharing(a).leavePreview(groupId, 'me')).toMatchObject({
      sharedExpenseCount: 2,
      sharedExpenseTotal: 50_000,
      sharedAssetCount: 1,
      autoShareCardCount: 1,
      nextAdminName: next,
      groupWillBeDeleted: false,
    });
    const members = await show(a, 'members', { id: String(groupId) });
    await members.press('공유 그룹 나가기');
    await members.see('2건 · 50,000원');
    for (let press = 0; press < 5 && movedTo(a).length === 0; press += 1) {
      if (press > 0) await members.press('공유 그룹 나가기');
      await members.press('나가기');
    }

    await eventually(() => groupShops(b, groupId), ['남는 것']);
    expect(await groupShops(b, groupId, LAST.getFullYear(), LAST.getMonth() + 1)).toEqual([]);
    expect((await sharing(b).home(groupId, YEAR, MONTH)).sharedAssets).toEqual([]);
    expect(await roles(b, groupId)).toEqual([
      [myId(b), 'ADMIN'],
      [myId(c), 'MEMBER'],
    ]);
    expect((await sharing(b).groups())[0].name).toBe('우리집');
  });

  it('관리자가 나가도 정해 둔 예산과 보낸 링크는 그대로이고, 링크에 나간 사람 이름은 나오지 않는다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await sharing(a).setBudget(groupId, YM, 50_000);
    const { token, inviteId } = await sharing(a).invite(groupId);
    expect((await sharing(c).previewInvite(token)).inviterName).not.toBeNull();
    await sharing(a).leave(groupId);

    expect((await sharing(b).budget(groupId, YM)).budget.amount).toBe(50_000);
    expect(await sharing(c).previewInvite(token)).toMatchObject({ inviterName: null, memberCount: 1 });
    await sharing(c).acceptInvite(token);
    expect(await roles(b, groupId)).toEqual([
      [myId(b), 'ADMIN'],
      [myId(c), 'MEMBER'],
    ]);
    await sharing(b).revokeInvite(groupId, inviteId);
    expect(await statusOf(sharing(a).acceptInvite(token))).toBe(410);
  });

  it('혼자 남은 사람이 나가면 그룹이 사라지고 보낸 링크로도 들어올 수 없다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    expect(await sharing(a).leavePreview(groupId, 'me')).toMatchObject({ groupWillBeDeleted: true, nextAdminName: null });
    await sharing(a).leave(groupId);

    expect(await sharing(a).groups()).toEqual([]);
    expect(await statusOf(sharing(b).previewInvite(token))).toBe(404);
    expect(await statusOf(sharing(b).acceptInvite(token))).toBe(404);
  });

  it('닉네임을 바꾸면 멤버 목록 · 공유한 기록 · 자산에 새 이름으로 보인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    const { assetId } = await assetsOf(a).create({ name: '비상금', amount: 1000, asOf: TODAY, kind: 'BANK' });
    await assetsOf(a).share(assetId, groupId);
    a.app.app.useAppState.getState().editProfile({ nickname: '살림꾼' });
    await a.quiet();

    const home = await sharing(b).home(groupId, YEAR, MONTH);
    expect(home.members.find((m) => m.userId === myId(a))!.nickname).toBe('살림꾼');
    expect(home.recentExpenses[0].sharerName).toBe('살림꾼');
    expect(home.sharedAssets[0].ownerName).toBe('살림꾼');
  });

  it('자산 하나를 두 그룹에 공유하고 한쪽만 끄면 다른 쪽에는 남는다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const [home, trip] = [await groupOf(a, b), await groupOf(a, c)];
    const { assetId } = await assetsOf(a).create({ name: '비상금', amount: 1000, asOf: TODAY, kind: 'BANK' });
    await assetsOf(a).share(assetId, home);
    await assetsOf(a).share(assetId, trip);
    expect(await assetsOf(a).sharedIds()).toEqual([{ assetId, groupIds: [home, trip] }]);
    await assetsOf(a).unshare(assetId, home);

    expect((await sharing(b).home(home, YEAR, MONTH)).sharedAssets).toEqual([]);
    expect((await sharing(c).home(trip, YEAR, MONTH)).sharedAssets).toHaveLength(1);
    expect((await assetsOf(a).shares(assetId)).map((s) => [s.groupId, s.shared])).toEqual([
      [home, false],
      [trip, true],
    ]);
  });
});
