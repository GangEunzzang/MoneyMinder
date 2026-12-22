import { Person, Phone } from '../phone';
import { call, newAccount, signInTo } from '../server';
import {
  groupOf,
  membersSeenBy,
  opened,
  readFood,
  record,
  recordId,
  serverCalm,
  sharing,
  signedIn,
  statuses,
  together,
  User,
  userGroup,
  worldOf,
} from './helpers';
import { show, withScreens } from './screens';

describe('공유 · 여러 기기', () => {
  beforeAll(readFood);

  it('여러 사람이 같은 순간에 참여를 눌러도 모두 들어간다', async () => {
    const a = await opened();
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    const tokens = await Promise.all([1, 2, 3, 4].map(async () => (await signInTo(await newAccount()))!.accessToken));
    const taps = await Promise.all(
      tokens.map((access) => call('POST', '/api/v1/share-invites/acceptances', { token }, access)),
    );

    expect(taps.map((t) => t.status)).toEqual([200, 200, 200, 200]);
    expect(await sharing(a).members(groupId)).toHaveLength(5);
  });

  it('초대 링크를 세 사람이 동시에 눌러도 모두 그룹에 들어온다', async () => {
    const admin = await User.join();
    const { groupId, inviteToken } = await worldOf(admin);
    const friends = await together(3, () => User.join());
    const got = await Promise.all(friends.map((f) => f.ask('POST', '/share-invites/acceptances', { token: inviteToken })));
    const { data: members } = await admin.ask<unknown[]>('GET', `/share-groups/${groupId}/members`);

    expect(statuses(got)).toEqual([200, 200, 200]);
    expect(members).toHaveLength(4);
  });

  it('한 폰에서 공유를 켜고 끄면 같은 계정의 다른 폰 거래 상세에도 그대로 보인다', async () => {
    const person = new Person();
    const one = await signedIn(person);
    const groupId = await groupOf(one);
    await one.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    const two = await signedIn(person, withScreens(new Phone()));
    const id = String(recordId(two, '점심'));
    const shown = await show(two, 'transaction', { id });
    await shown.see('우리집에 공유 중');
    shown.close();
    await sharing(one).unshareRecord(Number(id));
    await two.open();

    const after = await show(two, 'transaction', { id });
    await after.see('공유하기');
    expect(after.text()).not.toContain('공유 중');
  });

  it('한 폰에서 그룹을 나가면 같은 계정의 다른 폰 목록에서도 사라진다', async () => {
    const person = new Person();
    const one = await signedIn(person);
    const groupId = await groupOf(one);
    const two = await signedIn(person, withScreens(new Phone()));
    const list = await show(two, 'groups');
    await list.see('우리집');
    list.close();
    await sharing(one).leave(groupId);

    const after = await show(two, 'groups');
    await after.see('참여한 공유 그룹이 없어요');
  });

  it('같은 기록을 두 폰이 같은 순간에 서로 다른 그룹에 공유하면 한 그룹에만 보인다', async () => {
    const user = await User.join();
    for (let round = 0; round < 5; round += 1) {
      const [home, trip] = [await userGroup(user), await userGroup(user)];
      const accountId = await user.make('/account-books', record(), 'accountId');
      const got = await Promise.all(
        [home, trip].map(({ groupId }) => user.ask('PUT', `/account-books/${accountId}/share`, { groupId })),
      );
      const rows = await Promise.all(
        [home, trip].map(({ groupId }) => user.ask<unknown[]>('GET', `/share-groups/${groupId}/records?year=2026&month=12`)),
      );

      expect(got.filter((a) => a.status === 200).length).toBeGreaterThan(0);
      expect(got.filter((a) => ![200, 409].includes(a.status))).toEqual([]);
      expect(rows.flatMap((r) => r.data)).toHaveLength(1);
    }
  });

  it('두 폰이 같은 순간에 한 카드의 자동 공유를 서로 다른 그룹으로 켜면 한 그룹에만 공유된다', async () => {
    const user = await User.join();
    const [home, trip] = [await userGroup(user), await userGroup(user)];
    const paymentMethodId = await user.make('/payment-methods', { name: '카드', kind: 'CARD', color: 'blue' }, 'paymentMethodId');
    const got = await Promise.all(
      [home, trip].map(({ groupId }) =>
        user.ask('PUT', `/payment-methods/${paymentMethodId}/auto-share`, { groupId, includeThisMonth: false }),
      ),
    );
    await user.make('/account-books', record({ paymentMethodId }), 'accountId');
    await serverCalm();
    const rows = await Promise.all(
      [home, trip].map(({ groupId }) => user.ask<unknown[]>('GET', `/share-groups/${groupId}/records?year=2026&month=12`)),
    );

    expect(got.filter((a) => ![200, 409].includes(a.status))).toEqual([]);
    expect(rows.flatMap((r) => r.data)).toHaveLength(1);
  });

  it('한 자리 남은 그룹에 네 사람이 같은 순간에 참여를 누르면 한 사람만 들어간다', async () => {
    const admin = await User.join();
    const { groupId, token } = await userGroup(admin, ...(await together(8, () => User.join())));
    const late = await together(4, () => User.join());
    const got = await Promise.all(late.map((u) => u.ask('POST', '/share-invites/acceptances', { token })));

    expect(statuses(got)).toEqual([200, 409, 409, 409]);
    expect(await membersSeenBy(admin, groupId)).toHaveLength(10);
  });

  it('관리자와 다음 차례 사람이 같은 순간에 나가도 남은 사람 가운데 관리자가 한 명 있다', async () => {
    for (let round = 0; round < 3; round += 1) {
      const [a, b, c, d] = await together(4, () => User.join());
      const { groupId } = await userGroup(a, b, c, d);
      const got = await Promise.all([a, b].map((u) => u.ask('DELETE', `/share-groups/${groupId}/members/me`)));

      expect(statuses(got)).toEqual([200, 200]);
      expect((await membersSeenBy(d, groupId)).map((m) => [m.userId, m.role])).toEqual([
        [c.id, 'ADMIN'],
        [d.id, 'MEMBER'],
      ]);
    }
  });

  it('모두가 같은 순간에 나가면 그룹이 사라지고 아무도 갇히지 않는다', async () => {
    const people = await together(4, () => User.join());
    const { groupId, token } = await userGroup(people[0], ...people.slice(1));
    const got = await Promise.all(people.map((u) => u.ask('DELETE', `/share-groups/${groupId}/members/me`)));

    expect(statuses(got)).toEqual([200, 200, 200, 200]);
    for (const u of people) expect((await u.ask('GET', '/share-groups')).data).toEqual([]);
    expect((await (await User.join()).ask('POST', '/share-invites/acceptances', { token })).status).toBe(404);
  });

  it('내보내는 순간 그 사람이 스스로 나가도 서버 오류 없이 한 번만 빠진다', async () => {
    for (let round = 0; round < 5; round += 1) {
      const [admin, member] = await together(2, () => User.join());
      const { groupId } = await userGroup(admin, member);
      const got = await Promise.all([
        admin.ask('DELETE', `/share-groups/${groupId}/members/${member.id}`),
        member.ask('DELETE', `/share-groups/${groupId}/members/me`),
      ]);

      expect(statuses(got)).toEqual([200, 404]);
      expect((await membersSeenBy(admin, groupId)).map((m) => m.userId)).toEqual([admin.id]);
    }
  });

  it('마지막 사람이 나가는 순간 누가 들어오면, 들어온 사람이 관리자가 되거나 들어오지 못한다', async () => {
    for (let round = 0; round < 5; round += 1) {
      const [last, guest] = await together(2, () => User.join());
      const { groupId, token } = await userGroup(last);
      const [left, joined] = await Promise.all([
        last.ask('DELETE', `/share-groups/${groupId}/members/me`),
        guest.ask('POST', '/share-invites/acceptances', { token }),
      ]);
      const { data: groups } = await guest.ask<Record<string, unknown>[]>('GET', '/share-groups');

      expect(left.status).toBe(200);
      expect([200, 404]).toContain(joined.status);
      expect(groups.map((g) => [g.groupId, g.myRole, g.memberCount])).toEqual(joined.status === 200 ? [[groupId, 'ADMIN', 1]] : []);
    }
  });

  it('나가는 순간 공유를 눌러도 나간 뒤에는 그 기록이 그룹에 보이지 않는다', async () => {
    for (let round = 0; round < 5; round += 1) {
      const [admin, member] = await together(2, () => User.join());
      const { groupId } = await userGroup(admin, member);
      const accountId = await member.make('/account-books', record(), 'accountId');
      const [left] = await Promise.all([
        member.ask('DELETE', `/share-groups/${groupId}/members/me`),
        member.ask('PUT', `/account-books/${accountId}/share`, { groupId }),
      ]);
      expect(left.status).toBe(200);
      await serverCalm();

      expect((await admin.ask('GET', `/share-groups/${groupId}/records?year=2026&month=12`)).data).toEqual([]);
      expect((await admin.ask('GET', `/share-groups/${groupId}/home?year=2026&month=12`)).data).toMatchObject({ budget: { spent: 0 } });
    }
  });

  it('기록을 지우는 순간 다른 폰에서 공유해도 지운 기록이 그룹에 남지 않는다', async () => {
    const user = await User.join();
    const { groupId } = await userGroup(user);
    for (let round = 0; round < 5; round += 1) {
      const accountId = await user.make('/account-books', record(), 'accountId');
      const [, shared] = await Promise.all([
        user.ask('DELETE', `/account-books/${accountId}`),
        user.ask('PUT', `/account-books/${accountId}/share`, { groupId }),
      ]);
      expect([200, 404, 409]).toContain(shared.status);
    }
    await serverCalm();

    expect((await user.ask('GET', `/share-groups/${groupId}/records?year=2026&month=12`)).data).toEqual([]);
  });

  it('두 폰이 같은 순간에 그룹 예산을 서로 다르게 정하면 둘 중 하나로 정해지고 두 번 정해지지 않는다', async () => {
    const user = await User.join();
    const { groupId } = await userGroup(user);
    const path = `/share-groups/${groupId}/budgets/2026-12`;
    const got = await Promise.all([100_000, 200_000].map((amount) => user.ask('PUT', path, { amount })));
    const seen = async () => ((await user.ask('GET', path)).data as { budget: { amount: number | null } }).budget.amount;

    expect(got.some((a) => a.status === 200)).toBe(true);
    expect(got.filter((a) => ![200, 409].includes(a.status))).toEqual([]);
    expect([100_000, 200_000]).toContain(await seen());
    await user.ask('DELETE', path);
    expect(await seen()).toBeNull();
  });

  it('링크를 끊는 순간 참여를 눌러도 서버 오류 없이, 들어왔거나 못 들어왔거나 둘 중 하나다', async () => {
    for (let round = 0; round < 5; round += 1) {
      const [admin, guest] = await together(2, () => User.join());
      const { groupId, token, inviteId } = await userGroup(admin);
      const [revoked, joined] = await Promise.all([
        admin.ask('DELETE', `/share-groups/${groupId}/invites/${inviteId}`),
        guest.ask('POST', '/share-invites/acceptances', { token }),
      ]);

      expect(revoked.status).toBe(200);
      expect([200, 410]).toContain(joined.status);
      expect(await membersSeenBy(admin, groupId)).toHaveLength(joined.status === 200 ? 2 : 1);
    }
  });

  it('같은 그룹 둘에 든 사람들이 같은 순간에 회원 탈퇴해도 서버 오류 없이 남은 사람이 관리자가 된다', async () => {
    const [a, b, c] = await together(3, () => User.join());
    const groups = [await userGroup(a, b, c), await userGroup(b, a, c)];
    const got = await Promise.all([a, b].map((u) => u.ask('DELETE', '/users/me')));

    expect(statuses(got)).toEqual([200, 200]);
    for (const { groupId } of groups) {
      expect((await membersSeenBy(c, groupId)).map((m) => [m.userId, m.role])).toEqual([[c.id, 'ADMIN']]);
    }
  });

  it.failing('서로 다른 그룹의 여덟 사람이 같은 순간에 각자 나가도 모두 한 번에 나가진다 (#332)', async () => {
    const people = await together(8, () => User.join());
    for (let round = 0; round < 6; round += 1) {
      const groups = await Promise.all(people.map((u) => userGroup(u)));
      const got = await Promise.all(
        people.map((u, i) => call('DELETE', `/api/v1/share-groups/${groups[i].groupId}/members/me`, null, u.tokens.accessToken)),
      );

      expect(statuses(got)).toEqual(Array(8).fill(200));
    }
  });
});
