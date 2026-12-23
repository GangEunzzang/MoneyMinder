import { Person, Phone } from '../phone';
import {
  assetsOf,
  eventually,
  groupOf,
  groupShops,
  methodNamed,
  MONTH,
  myId,
  opened,
  roles,
  serverCalm,
  sharing,
  signedIn,
  statusOf,
  TODAY,
  YEAR,
  YM,
} from './helpers';
import { show, withScreens } from './screens';

describe('공유 · 바뀌는 계정', () => {
  it('관리자가 회원 탈퇴하면 그 사람의 기록이 빠지고 가장 오래된 멤버가 관리자가 된다', async () => {
    const [a, b, c] = [await opened(), await opened(), await opened()];
    const groupId = await groupOf(a, b, c);
    await a.record({ amount: 1000, merchant: '탈퇴한 사람 것', pendingShareGroupId: String(groupId) });
    await b.record({ amount: 2000, merchant: '남는 것', pendingShareGroupId: String(groupId) });
    await a.withdraw();

    await eventually(() => groupShops(c, groupId), ['남는 것']);
    await eventually(async () => (await sharing(c).members(groupId)).map((m) => [m.userId, m.role]), [
      [myId(b), 'ADMIN'],
      [myId(c), 'MEMBER'],
    ]);
    expect(await statusOf(sharing(b).setBudget(groupId, YM, 100_000))).toBe(200);
  });

  it('게스트로 참여한 사람이 소셜 계정에 연결해도 그룹 · 공유한 기록이 이어진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await b.record({ amount: 2000, merchant: '게스트 때 기록', pendingShareGroupId: String(groupId) });
    const before = myId(b);
    await b.login(new Person());
    await b.open();
    await b.record({ amount: 3000, merchant: '연결한 뒤 기록', pendingShareGroupId: String(groupId) });

    expect(myId(b)).toBe(before);
    expect(await sharing(b).groups()).toMatchObject([{ groupId, memberCount: 2 }]);
    expect(await groupShops(a, groupId)).toEqual(['게스트 때 기록', '연결한 뒤 기록']);
  });

  it('게스트로 참여한 사람이 이미 있던 소셜 계정으로 들어가도 참여한 그룹을 계속 볼 수 있다 (#316)', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await b.login(await Person.joined());

    expect(await sharing(b).groups()).toMatchObject([{ groupId }]);
  });

  it('게스트가 만든 그룹은 방장까지 계정으로 옮겨 가고, 계정이 이미 들어가 있던 그룹에는 한 번만 들어 있다', async () => {
    const person = new Person();
    const [mine, other, guest] = [await signedIn(person), await opened(), await opened()];
    const founded = await groupOf(guest, other, mine);
    const joined = await groupOf(other, guest);
    const account = myId(mine);
    await guest.login(person);

    expect(await roles(other, founded)).toEqual([
      [myId(other), 'MEMBER'],
      [account, 'ADMIN'],
    ]);
    expect(await roles(other, joined)).toEqual([
      [myId(other), 'ADMIN'],
      [account, 'MEMBER'],
    ]);
  });

  it('그룹을 옮기지 못하면 로그인하지 않고 게스트로 남아 그룹을 그대로 본다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const person = await Person.joined();
    b.network = (_, path) => (path.endsWith('/share-group-transfers') ? 'drop' : null);
    const before = myId(b);
    await b.login(person).catch(() => null);
    b.network = 'on';
    await b.open();
    expect(myId(b)).toBe(before);
    expect(await sharing(b).groups()).toMatchObject([{ groupId }]);

    await b.login(person);
    expect(await sharing(b).groups()).toMatchObject([{ groupId }]);
  });

  it('공유가 아직 안 걸린 기록이 있으면 로그아웃하면서 마저 걸거나 로그아웃을 막는다 (#316)', async () => {
    const person = new Person();
    const [a, b] = [await signedIn(person), await opened()];
    const groupId = await groupOf(a, b);
    a.network = (_, path) => (path.endsWith('/share') ? 'drop' : null);
    await a.record({ amount: 9000, merchant: '같이 점심', pendingShareGroupId: String(groupId) });
    a.network = 'on';
    if ((await a.logout()) > 0) return;
    await a.login(person);

    await eventually(() => groupShops(b, groupId), ['같이 점심'], 1500);
  });

  it('한 폰에서 다른 사람이 로그인하면 앞사람의 그룹이 목록과 홈에 보이지 않는다', async () => {
    const [first, second] = [new Person(), await Person.joined()];
    const a = await signedIn(first, withScreens(new Phone()));
    const groupId = await groupOf(a);
    await a.record({ amount: 9000, merchant: '앞사람 점심', pendingShareGroupId: String(groupId) });
    const before = await show(a, 'home', { id: String(groupId) });
    await before.see('앞사람 점심');
    before.close();
    expect(await a.logout()).toBe(0);
    await a.login(second);

    const list = await show(a, 'groups');
    await list.see('참여한 공유 그룹이 없어요');
    const home = await show(a, 'home', { id: String(groupId) });
    await home.see('나간 공유 그룹이에요');
    expect(home.text()).not.toContain('앞사람 점심');
  });

  it('로그아웃했다 돌아와도 그룹 · 공유한 기록 · 자동 공유가 그대로다', async () => {
    const person = new Person();
    const [a, b] = [await signedIn(person), await opened()];
    const groupId = await groupOf(a, b);
    const card = Number(methodNamed(a, '국민카드').id);
    await sharing(a).setAutoShare(card, groupId, false);
    await a.record({ amount: 9000, merchant: '나가기 전', pendingShareGroupId: String(groupId) });
    expect(await a.logout()).toBe(0);
    expect(await groupShops(b, groupId)).toEqual(['나가기 전']);
    await a.login(person);
    await a.record({ amount: 1000, merchant: '돌아온 뒤', paymentMethodId: String(card) });

    expect(await sharing(a).groups()).toMatchObject([{ groupId, myRole: 'ADMIN' }]);
    await eventually(() => groupShops(b, groupId), ['나가기 전', '돌아온 뒤']);
  });

  it('게스트로 공유하다 로그아웃한 폰에서 새 게스트로 시작하면 앞 그룹에 아무것도 가지 않는다', async () => {
    const person = new Person();
    const [a, b] = [await signedIn(person), await opened()];
    const groupId = await groupOf(a, b);
    await sharing(a).setAutoShare(Number(methodNamed(a, '국민카드').id), groupId, false);
    await a.logout();
    await a.startOverAsGuest();
    await a.record({ amount: 9000, merchant: '새 게스트 것', paymentMethodId: methodNamed(a, '국민카드').id });
    await serverCalm();

    expect(await sharing(a).groups()).toEqual([]);
    expect(await groupShops(b, groupId)).toEqual([]);
  });

  it('멤버가 회원 탈퇴하면 그 사람의 기록 · 자산만 빠지고 관리자는 그대로다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 1000, merchant: '남는 것', pendingShareGroupId: String(groupId) });
    await b.record({ amount: 2000, merchant: '탈퇴한 사람 것', pendingShareGroupId: String(groupId) });
    const { assetId } = await assetsOf(b).create({ name: '비상금', amount: 1000, asOf: TODAY, kind: 'BANK' });
    await assetsOf(b).share(assetId, groupId);
    await b.withdraw();

    await eventually(() => groupShops(a, groupId), ['남는 것']);
    expect(await sharing(a).home(groupId, YEAR, MONTH)).toMatchObject({ myRole: 'ADMIN', sharedAssets: [], budget: { spent: 1000 } });
    expect(await roles(a, groupId)).toEqual([[myId(a), 'ADMIN']]);
  });

  it('혼자 쓰던 그룹의 사람이 탈퇴하면 보내 둔 링크로 빈 그룹에 들어가지 않는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const { token } = await sharing(a).invite(await groupOf(a));
    await a.withdraw();

    expect(await statusOf(sharing(b).previewInvite(token))).toBe(404);
    expect(await statusOf(sharing(b).acceptInvite(token))).toBe(404);
    expect(await sharing(b).groups()).toEqual([]);
  });

  it('탈퇴한 뒤 같은 폰으로 다시 시작하면 예전 그룹은 없고, 새로 초대받아야 들어간다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await b.record({ amount: 2000, merchant: '예전 것', pendingShareGroupId: String(groupId) });
    await b.withdraw();
    await b.open();
    expect(await sharing(b).groups()).toEqual([]);
    await sharing(b).acceptInvite((await sharing(a).invite(groupId)).token);

    expect(await sharing(a).members(groupId)).toHaveLength(2);
    expect(await groupShops(a, groupId)).toEqual([]);
  });

  it('로그인하지 않은 멤버에게만 「게스트」가 붙는다', async () => {
    const [a, b] = [await opened(), await opened()];
    await a.login(await Person.joined());
    const groupId = await groupOf(a, b);

    expect((await sharing(a).members(groupId)).map((m) => m.guest)).toEqual([false, true]);
    expect((await sharing(a).home(groupId, YEAR, MONTH)).members.map((m) => m.guest)).toEqual([false, true]);
  });
});
