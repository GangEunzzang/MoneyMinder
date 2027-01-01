import { inviteToken } from '@/features/together/model/view';

import { Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import {
  answers,
  asset,
  eventually,
  everythingOf,
  expireInvite,
  groupOf,
  groupShops,
  membersSeenBy,
  methodNamed,
  MONTH,
  myId,
  opened,
  readFood,
  record,
  recordId,
  serverCalm,
  sharing,
  statusOf,
  together,
  unlike,
  User,
  userGroup,
  type World,
  worldOf,
  YEAR,
  YM,
} from './helpers';
import { copiedOn, show, withScreens } from './screens';

type Ask = [method: string, path: string, body?: unknown];

/** 그룹 번호나 그룹 안의 것을 건드리는 모든 요청. mine 은 부르는 사람 자신의 기록 · 카드 · 자산이다. */
function groupAsks(theirs: World, mine: World): Ask[] {
  const { groupId } = theirs;
  const group = `/share-groups/${groupId}`;

  return [
    ['GET', group],
    ['GET', `${group}/members`],
    ['GET', `${group}/home?year=2026&month=12`],
    ['GET', `${group}/records?year=2026&month=12`],
    ['GET', `${group}/budgets/2026-12`],
    ['PUT', `${group}/budgets/2026-12`, { amount: 1 }],
    ['DELETE', `${group}/budgets/2026-12`],
    ['POST', `${group}/invites`],
    ['DELETE', `${group}/invites/${theirs.inviteId}`],
    ['GET', `${group}/members/me/leave-previews`],
    ['GET', `${group}/members/${theirs.memberUserId}/leave-previews`],
    ['DELETE', `${group}/members/${theirs.memberUserId}`],
    ['DELETE', `${group}/members/me`],
    ['PUT', `/account-books/${mine.accountId}/share`, { groupId }],
    ['PUT', `/payment-methods/${mine.paymentMethodId}/auto-share`, { groupId, includeThisMonth: true }],
    ['GET', `/payment-methods/${mine.paymentMethodId}/auto-share/previews?groupId=${groupId}`],
    ['PUT', `/assets/${mine.assetId}/shares/${groupId}`],
  ];
}

describe('공유 · 권한', () => {
  beforeAll(readFood);

  it('그룹 밖의 사람은 그룹을 볼 수도, 남의 기록을 공유할 수도 없다', async () => {
    const [a, b, outsider] = [await opened(), await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 1000, merchant: '우리 것', pendingShareGroupId: String(groupId) });
    await outsider.record({ amount: 1000, merchant: '남의 것' });
    const api = sharing(outsider);

    expect(await statusOf(api.summary(groupId))).toBe(404);
    expect(await statusOf(api.members(groupId))).toBe(404);
    expect(await statusOf(api.home(groupId, YEAR, MONTH))).toBe(404);
    expect(await statusOf(api.records(groupId, YEAR, MONTH))).toBe(404);
    expect(await statusOf(api.budget(groupId, YM))).toBe(404);
    expect(await statusOf(api.invite(groupId))).toBe(404);
    expect(await statusOf(api.shareRecord(recordId(outsider, '남의 것'), groupId))).toBe(404);
    expect(await statusOf(sharing(b).shareRecord(recordId(a, '우리 것'), groupId))).not.toBe(200);
    expect(await statusOf(sharing(b).unshareRecord(recordId(a, '우리 것')))).not.toBe(200);
    expect(await groupShops(a, groupId)).toEqual(['우리 것']);
  });

  it('끊은 링크와 기간이 지난 링크로는 들어올 수 없다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a);
    const revoked = await sharing(a).invite(groupId);
    const expired = await sharing(a).invite(groupId);
    await sharing(a).revokeInvite(groupId, revoked.inviteId);
    expireInvite(expired.inviteId);

    for (const { token } of [revoked, expired]) {
      expect(await statusOf(sharing(b).previewInvite(token))).toBe(410);
      expect(await statusOf(sharing(b).acceptInvite(token))).toBe(410);
    }
    expect(await statusOf(sharing(b).acceptInvite('no-such-link'))).toBe(404);
    expect(await sharing(b).groups()).toEqual([]);
    expect(await sharing(a).members(groupId)).toHaveLength(1);
  });

  it('내 것과 남의 그룹을 섞어도 공유되지 않는다', async () => {
    const [owner, stranger] = await Promise.all([User.join(), User.join()]);
    const [theirs, mine] = await Promise.all([worldOf(owner), worldOf(stranger)]);
    const before = await everythingOf(owner, theirs);
    const got = await answers({
      '내 기록을 남의 그룹에': () => stranger.ask('PUT', `/account-books/${mine.accountId}/share`, { groupId: theirs.groupId }),
      '내 카드를 남의 그룹에': () =>
        stranger.ask('PUT', `/payment-methods/${mine.paymentMethodId}/auto-share`, { groupId: theirs.groupId, includeThisMonth: true }),
      '내 자산을 남의 그룹에': () => stranger.ask('PUT', `/assets/${mine.assetId}/shares/${theirs.groupId}`),
      '카드 미리보기에 남의 그룹': () =>
        stranger.ask('GET', `/payment-methods/${mine.paymentMethodId}/auto-share/previews?groupId=${theirs.groupId}`),
      '내 그룹 번호로 남의 초대를 끊기': () =>
        stranger.ask('DELETE', `/share-groups/${mine.groupId}/invites/${theirs.inviteId}`),
      '내 그룹에서 남을 내보내기': () =>
        stranger.ask('DELETE', `/share-groups/${mine.groupId}/members/${theirs.memberUserId}`),
    });
    const invite = await owner.ask('POST', '/share-invites/previews', { token: theirs.inviteToken });

    expect(unlike(got, 403, 404)).toEqual({});
    expect(invite.status).toBe(200);
    expect(await everythingOf(owner, theirs)).toEqual(before);
  });

  it('그룹 멤버라도 관리자가 아니면 초대 · 예산 · 내보내기를 못 하고, 남의 기록을 고치지 못한다', async () => {
    const [admin, member] = await Promise.all([User.join(), User.join()]);
    const world = await worldOf(admin);
    await member.ask('POST', '/share-invites/acceptances', { token: world.inviteToken });
    const group = `/share-groups/${world.groupId}`;
    const got = await answers({
      초대: () => member.ask('POST', `${group}/invites`),
      '초대 끊기': () => member.ask('DELETE', `${group}/invites/${world.inviteId}`),
      예산: () => member.ask('PUT', `${group}/budgets/2026-12`, { amount: 1 }),
      '예산 지우기': () => member.ask('DELETE', `${group}/budgets/2026-12`),
      내보내기: () => member.ask('DELETE', `${group}/members/${world.memberUserId}`),
      '남의 나가기 미리보기': () => member.ask('GET', `${group}/members/${world.memberUserId}/leave-previews`),
      '공유된 기록 고치기': () => member.ask('PUT', `/account-books/${world.accountId}`, record()),
      '공유된 기록 지우기': () => member.ask('DELETE', `/account-books/${world.accountId}`),
      '공유된 기록 끄기': () => member.ask('DELETE', `/account-books/${world.accountId}/share`),
      '공유된 자산 끄기': () => member.ask('DELETE', `/assets/${world.assetId}/shares/${world.groupId}`),
    });

    expect(unlike(got, 403)).toEqual({});
    expect((await member.ask('GET', `${group}/home?year=2026&month=12`)).status).toBe(200);
  });

  it('내보낸 멤버는 그룹을 더 볼 수 없고, 그 사람의 기록도 그룹에서 빠진다', async () => {
    const [admin, member] = await Promise.all([User.join(), User.join()]);
    const world = await worldOf(admin);
    const group = `/share-groups/${world.groupId}`;
    await member.ask('POST', '/share-invites/acceptances', { token: world.inviteToken });
    const accountId = await member.make('/account-books', record({ merchant: '멤버 가게' }), 'accountId');
    await member.ask('PUT', `/account-books/${accountId}/share`, { groupId: world.groupId });
    const shared = async () =>
      (await admin.ask<{ accountId: number }[]>('GET', `${group}/records?year=2026&month=12`)).data.map((r) => r.accountId);
    expect(await shared()).toContain(accountId);

    const { data: members } = await admin.ask<{ userId: number }[]>('GET', `${group}/members`);
    const kicked = members.find((m) => m.userId !== world.memberUserId)!.userId;
    expect((await admin.ask('DELETE', `${group}/members/${kicked}`)).status).toBe(200);

    const got = await answers({
      요약: () => member.ask('GET', group),
      홈: () => member.ask('GET', `${group}/home?year=2026&month=12`),
      기록: () => member.ask('GET', `${group}/records?year=2026&month=12`),
    });
    expect(unlike(got, 404)).toEqual({});
    expect(await shared()).toEqual([world.accountId]);
    expect((await savedOn(member.account)).records).toHaveLength(1);
  });

  it('로그인하지 않으면 공유 화면이 쓰는 모든 요청이 401 이다', async () => {
    const world = await worldOf(await User.join());
    const got = await answers(
      Object.fromEntries(
        groupAsks(world, world).map(([method, path, body]) => [
          `${method} ${path}`,
          () => call(method, `/api/v1${path}`, body),
        ]),
      ),
    );

    expect(unlike(got, 401)).toEqual({});
  });

  it.each(['그룹에 든 적 없는 사람', '스스로 나간 사람', '내보낸 사람'])(
    '%s은 그룹을 보지도, 고치지도, 그 그룹에 공유하지도 못한다',
    async (who) => {
      const [admin, outsider] = await together(2, () => User.join());
      const [theirs, mine] = [await worldOf(admin), await worldOf(outsider)];
      if (who !== '그룹에 든 적 없는 사람') {
        await outsider.ask('POST', '/share-invites/acceptances', { token: theirs.inviteToken });
        await (who === '내보낸 사람' ? admin : outsider).ask(
          'DELETE',
          `/share-groups/${theirs.groupId}/members/${who === '내보낸 사람' ? outsider.id : 'me'}`,
        );
        await serverCalm();
      }
      const before = await everythingOf(admin, theirs);
      const got = await answers(
        Object.fromEntries(
          groupAsks(theirs, mine).map(([method, path, body]) => [`${method} ${path}`, () => outsider.ask(method, path, body)]),
        ),
      );
      await serverCalm();

      expect(unlike(got, 404)).toEqual({});
      expect(await everythingOf(admin, theirs)).toEqual(before);
    },
  );

  it('내보낸 사람이 그 그룹에 걸어 둔 자동 공유는 꺼지고, 그 카드로 적어도 그룹에 가지 않는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const paymentMethodId = methodNamed(b, '국민카드').id;
    await sharing(b).setAutoShare(Number(paymentMethodId), groupId, false);
    await sharing(a).kick(groupId, myId(b));
    await b.record({ amount: 9000, merchant: '내보낸 뒤', paymentMethodId });

    await eventually(async () => (await sharing(b).autoShare(Number(paymentMethodId))).enabled, false);
    await sharing(b).acceptInvite((await sharing(a).invite(groupId)).token);
    await serverCalm();
    expect(await groupShops(a, groupId)).toEqual([]);
  });

  it('보던 그룹에서 내보내진 뒤 다시 열면 남의 기록 대신 나간 그룹이라고 보인다 (#332)', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 9000, merchant: '우리끼리 점심', pendingShareGroupId: String(groupId) });
    const before = await show(b, 'home', { id: String(groupId) });
    await before.see('우리끼리 점심');
    before.close();
    await sharing(a).kick(groupId, myId(b));

    const after = await show(b, 'home', { id: String(groupId) });
    expect(after.text()).not.toContain('우리끼리 점심');
    expect(after.text()).toContain('나간 공유 그룹이에요');
  });

  it('앱을 다시 켜고 초대 화면에서 링크를 끊으면 전에 보낸 링크로도 더 이상 들어올 수 없다 (#332)', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a);
    const first = await show(a, 'invite', { id: String(groupId) });
    await first.press('링크 복사');
    first.close();
    const sent = inviteToken(copiedOn(a));
    await a.open();
    const again = await show(a, 'invite', { id: String(groupId) });
    await again.press('링크 끊기');
    await again.see('링크를 받은 사람이 더 이상 참여할 수 없어요');
    await again.press('끊기');
    await again.see('새 링크를 만들어야 참여할 수 있어요');

    expect(await statusOf(sharing(b).acceptInvite(sent))).toBe(410);
  });

  it('내보낸 사람은 전에 받아 둔 링크로 다시 들어오지 못한다', async () => {
    const [admin, kicked] = await together(2, () => User.join());
    const { groupId, token } = await userGroup(admin, kicked);
    expect((await admin.ask('DELETE', `/share-groups/${groupId}/members/${kicked.id}`)).status).toBe(200);

    expect((await kicked.ask('POST', '/share-invites/acceptances', { token })).status).toBe(410);
    expect((await membersSeenBy(admin, groupId)).map((m) => m.userId)).toEqual([admin.id]);
  });

  it('게스트가 아닌 사람의 확인표나 지어낸 확인표로는 남의 그룹을 가져오지 못한다', async () => {
    const [owner, thief] = await together(2, () => User.join());
    const { groupId } = await userGroup(owner);
    const { data } = await owner.ask<{ ticket: string }>('POST', '/auth/link-ticket');
    const got = await answers({
      '가입한 사람의 표': () => thief.ask('POST', '/share-group-transfers', { ticket: data.ticket }),
      '지어낸 표': () => thief.ask('POST', '/share-group-transfers', { ticket: 'nope' }),
      '빈 표': () => thief.ask('POST', '/share-group-transfers', { ticket: '' }),
    });

    expect(unlike(got, 400)).toEqual({});
    expect((await membersSeenBy(owner, groupId)).map((m) => m.userId)).toEqual([owner.id]);
  });

  it('게스트의 확인표라도 로그인한 사람의 토큰이 없으면 그룹이 그대로이고, 한 번 쓴 확인표는 다시 쓰지 못한다', async () => {
    const [guest, owner, late] = [await opened(), await User.join(), await User.join()];
    const groupId = await groupOf(guest);
    const { accessToken } = (await signInTo(guest.guest()!))!;
    const { data } = await call<{ ticket: string }>('POST', '/api/v1/auth/link-ticket', undefined, accessToken);
    const move = (token: string | null) => call('POST', '/api/v1/share-group-transfers', data, token);

    expect((await move(null)).status).toBe(401);
    expect((await move('nope')).status).toBe(401);
    expect((await sharing(guest).members(groupId)).map((m) => m.userId)).toEqual([myId(guest)]);

    expect((await move(owner.tokens.accessToken)).status).toBe(200);
    expect((await move(late.tokens.accessToken)).status).toBe(400);
    expect((await membersSeenBy(owner, groupId)).map((m) => [m.userId, m.role])).toEqual([[owner.id, 'ADMIN']]);
  });

  it('나갔다 돌아온 옛 관리자는 멤버일 뿐이라 초대 · 예산 · 내보내기를 못 한다', async () => {
    const [old, heir] = await together(2, () => User.join());
    const { groupId } = await userGroup(old, heir);
    await old.ask('DELETE', `/share-groups/${groupId}/members/me`);
    const { data } = await heir.ask('POST', `/share-groups/${groupId}/invites`);
    await old.ask('POST', '/share-invites/acceptances', { token: data.token });
    const got = await answers({
      초대: () => old.ask('POST', `/share-groups/${groupId}/invites`),
      예산: () => old.ask('PUT', `/share-groups/${groupId}/budgets/2026-12`, { amount: 1000 }),
      내보내기: () => old.ask('DELETE', `/share-groups/${groupId}/members/${heir.id}`),
    });

    expect(unlike(got, 403)).toEqual({});
    expect((await membersSeenBy(old, groupId)).map((m) => [m.userId, m.role])).toEqual([
      [heir.id, 'ADMIN'],
      [old.id, 'MEMBER'],
    ]);
  });

  it('관리자도 자기 자신이나 그룹에 없는 사람은 내보낼 수 없다', async () => {
    const [admin, stranger] = await together(2, () => User.join());
    const { groupId } = await userGroup(admin);
    const got = await answers({
      '나 400': () => admin.ask('DELETE', `/share-groups/${groupId}/members/${admin.id}`),
      '그룹에 없는 사람 404': () => admin.ask('DELETE', `/share-groups/${groupId}/members/${stranger.id}`),
      '없는 사람 미리보기 404': () => admin.ask('GET', `/share-groups/${groupId}/members/${stranger.id}/leave-previews`),
    });

    expect(Object.entries(got).filter(([name, status]) => !name.endsWith(String(status)))).toEqual([]);
    expect(await membersSeenBy(admin, groupId)).toHaveLength(1);
  });

  it('같은 그룹 멤버라도 남의 기록 · 카드 · 자산을 대신 공유하거나 끄지 못한다', async () => {
    const [owner, member] = await together(2, () => User.join());
    const world = await worldOf(owner);
    await member.ask('POST', '/share-invites/acceptances', { token: world.inviteToken });
    const { groupId, accountId, assetId, paymentMethodId } = world;
    const before = await everythingOf(owner, world);
    const got = await answers({
      '기록 공유': () => member.ask('PUT', `/account-books/${accountId}/share`, { groupId }),
      '기록 공유 보기': () => member.ask('GET', `/account-books/${accountId}/share`),
      '카드 자동 공유': () => member.ask('PUT', `/payment-methods/${paymentMethodId}/auto-share`, { groupId, includeThisMonth: true }),
      '카드 자동 공유 끄기': () => member.ask('DELETE', `/payment-methods/${paymentMethodId}/auto-share`),
      '카드 자동 공유 보기': () => member.ask('GET', `/payment-methods/${paymentMethodId}/auto-share`),
      '자산 공유': () => member.ask('PUT', `/assets/${assetId}/shares/${groupId}`),
      '자산 공유 보기': () => member.ask('GET', `/assets/${assetId}/shares`),
    });

    expect(unlike(got, 403, 404)).toEqual({});
    expect(await everythingOf(owner, world)).toEqual(before);
  });

  it('멤버에게 가는 어떤 응답에도 메모 · 결제수단 이름 · 이메일 · 공유하지 않은 것이 없다', async () => {
    const [owner, member] = await together(2, () => User.join());
    const world = await worldOf(owner);
    await member.ask('POST', '/share-invites/acceptances', { token: world.inviteToken });
    const paymentMethodId = await owner.make('/payment-methods', { name: '비밀카드', kind: 'CARD', color: 'blue' }, 'paymentMethodId');
    const accountId = await owner.make('/account-books', record({ memo: '비밀메모', paymentMethodId }), 'accountId');
    await owner.ask('PUT', `/account-books/${accountId}/share`, { groupId: world.groupId });
    await owner.ask('PUT', `/payment-methods/${paymentMethodId}/auto-share`, { groupId: world.groupId, includeThisMonth: false });
    await owner.make('/account-books', record({ merchant: '비밀가게' }), 'accountId');
    await owner.make('/assets', asset({ name: '비밀통장' }), 'assetId');
    const group = `/share-groups/${world.groupId}`;
    const seen = await Promise.all(
      ['', '/members', '/home?year=2026&month=12', '/records?year=2026&month=12', '/budgets/2026-12'].map((p) => member.ask('GET', group + p)),
    );
    const preview = await member.ask('POST', '/share-invites/previews', { token: world.inviteToken });
    const text = JSON.stringify([...seen, preview]);

    expect(seen.map((a) => a.status)).toEqual([200, 200, 200, 200, 200]);
    expect(text).not.toContain('비밀');
    expect(text).not.toContain('@');
  });

  it('그룹 이름 · 예산 · 초대 · 조회 달이 잘못되면 400 으로 거절하고 아무것도 바뀌지 않는다', async () => {
    const user = await User.join();
    const world = await worldOf(user);
    const before = await everythingOf(user, world);
    const group = `/share-groups/${world.groupId}`;
    const got = await answers({
      '이름 공백': () => user.ask('POST', '/share-groups', { name: '   ' }),
      '이름 31자': () => user.ask('POST', '/share-groups', { name: '가'.repeat(31) }),
      '예산 0원': () => user.ask('PUT', `${group}/budgets/2026-12`, { amount: 0 }),
      '예산 음수': () => user.ask('PUT', `${group}/budgets/2026-12`, { amount: -1 }),
      '예산 글자': () => user.ask('PUT', `${group}/budgets/2026-12`, { amount: '많이' }),
      '없는 달 예산': () => user.ask('PUT', `${group}/budgets/2026-13`, { amount: 1000 }),
      '없는 달 내역': () => user.ask('GET', `${group}/records?year=2026&month=0`),
      '달 없는 내역': () => user.ask('GET', `${group}/records`),
      '빈 초대': () => user.ask('POST', '/share-invites/previews', { token: ' ' }),
      '그룹 없는 공유': () => user.ask('PUT', `/account-books/${world.accountId}/share`, {}),
      '그룹 없는 자동 공유': () => user.ask('PUT', `/payment-methods/${world.paymentMethodId}/auto-share`, { includeThisMonth: true }),
    });

    expect(unlike(got, 400)).toEqual({});
    expect(await everythingOf(user, world)).toEqual(before);
  });
});
