import { SHARE_OFF } from '@/entities/transaction/model';

import { Phone } from '../phone';
import { savedOn } from '../server';
import {
  eventually,
  groupOf,
  groupShops,
  methodNamed,
  myId,
  only,
  opened,
  reopened,
  roles,
  serverCalm,
  sharing,
  statusOf,
} from './helpers';
import { movedTo, show, withScreens } from './screens';

describe('공유 · 끊김', () => {
  it('오프라인에서 그룹을 골라 적은 기록은 연결되면 올라가면서 공유된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    a.network = 'off';
    await a.record({ amount: 9000, merchant: '같이 점심', pendingShareGroupId: String(groupId) });
    await a.open();
    await reopened(a);

    await eventually(() => groupShops(b, groupId), ['같이 점심']);
    expect(only(a).pendingShareGroupId).toBeNull();
    expect((await savedOn(a.guest()!)).records).toHaveLength(1);
  });

  it('공유 요청만 연결이 끊겨 못 갔으면 다시 켰을 때 공유된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    a.network = (_, path) => (path.endsWith('/share') ? 'drop' : null);
    await a.record({ amount: 9000, merchant: '같이 점심', pendingShareGroupId: String(groupId) });
    expect(await groupShops(b, groupId)).toEqual([]);
    await reopened(a);

    await eventually(() => groupShops(b, groupId), ['같이 점심']);
  });

  it.failing('공유하는 순간 서버가 잠깐 멈췄으면(503) 다시 켰을 때 공유된다 (#316)', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    a.network = (_, path) => (path.endsWith('/share') ? 503 : null);
    await a.record({ amount: 9000, merchant: '같이 점심', pendingShareGroupId: String(groupId) });
    await reopened(a);

    await eventually(() => groupShops(b, groupId), ['같이 점심'], 1500);
  });

  it('공유한 기록을 오프라인에서 지우면 연결된 뒤 그룹에서도 빠지고, 되돌리면 다시 공유된다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 30_000, merchant: '마트', pendingShareGroupId: String(groupId) });
    const { id, ...kept } = only(a);
    a.network = 'off';
    a.app.ledger.useLedger.getState().remove(id);
    await a.quiet();
    await reopened(a);
    await eventually(() => groupShops(b, groupId), []);
    expect(a.merchants).toEqual([]);

    a.app.ledger.useLedger.getState().add({ ...kept, captureKey: null, pendingShareGroupId: String(groupId) });
    await a.quiet();
    expect(await groupShops(b, groupId)).toEqual(['마트']);
  });

  it('연결이 없으면 공유 화면이 안내만 보이고, 다시 시도하면 열린다', async () => {
    const a = await opened(withScreens(new Phone()));
    const groupId = await groupOf(a);
    a.network = 'off';
    const home = await show(a, 'home', { id: String(groupId) });
    await home.see('연결되면 볼 수 있어요');
    a.network = 'on';
    await home.press('다시 시도');

    await home.see('아직 공유한 지출이 없어요');
  });

  it('오프라인에서 자동 공유 카드로 적은 기록은 연결되면 그룹에 한 건으로 보인다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const paymentMethodId = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(paymentMethodId), groupId, false);
    a.network = 'off';
    await a.record({ amount: 9000, merchant: '지하 식당', paymentMethodId });
    await reopened(a);

    await eventually(() => groupShops(b, groupId), ['지하 식당']);
  });

  it('오프라인에서 자동 공유 카드로 적으며 「공유 안 함」을 고른 기록은 연결된 뒤에도 그룹에 남지 않는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const paymentMethodId = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(paymentMethodId), groupId, false);
    a.network = 'off';
    await a.record({ amount: 9000, merchant: '깜짝 선물', paymentMethodId, pendingShareGroupId: SHARE_OFF });
    await reopened(a);
    await serverCalm();

    expect(await groupShops(b, groupId)).toEqual([]);
    expect(only(a).pendingShareGroupId).toBeNull();
  });

  it('「공유 안 함」 요청만 끊겨 못 갔으면 다시 켰을 때 그룹에서 빠진다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const paymentMethodId = methodNamed(a, '국민카드').id;
    await sharing(a).setAutoShare(Number(paymentMethodId), groupId, false);
    a.network = (_, path) => (path.endsWith('/share') ? 'drop' : null);
    await a.record({ amount: 9000, merchant: '깜짝 선물', paymentMethodId, pendingShareGroupId: SHARE_OFF });
    await reopened(a);

    await eventually(() => groupShops(b, groupId), []);
    expect(only(a).pendingShareGroupId).toBeNull();
  });

  it('공유는 됐는데 응답만 잃었으면 다시 켜도 한 건으로 공유돼 있다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    a.network = (_, path) => (path.endsWith('/share') ? 'lostReply' : null);
    await a.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    await reopened(a);

    expect(await groupShops(b, groupId)).toEqual(['점심']);
    expect(only(a).pendingShareGroupId).toBeNull();
  });

  it('오프라인에서 그룹을 골라 적은 사이 내보내졌으면 기록은 내 가계부에만 남고 다시 묻지 않는다', async () => {
    const [a, b] = [await opened(), await opened()];
    const groupId = await groupOf(a, b);
    const kicked = myId(b);
    b.network = 'off';
    await b.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    await sharing(a).kick(groupId, kicked);
    await reopened(b);

    expect(only(b).pendingShareGroupId).toBeNull();
    expect((await savedOn(b.guest()!)).records).toHaveLength(1);
    expect(await groupShops(a, groupId)).toEqual([]);
    b.requests.length = 0;
    await b.open();
    expect(b.refused).toEqual([]);
  });

  it('참여 응답을 잃어 한 번 더 눌러도 멤버는 한 번만 들어간다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a);
    const { token } = await sharing(a).invite(groupId);
    const join = await show(b, 'join', { token });
    b.network = (_, path) => (path.endsWith('/acceptances') ? 'lostReply' : null);
    await join.press('참여하기');
    await join.see('참여하지 못했어요');
    b.network = 'on';
    await join.press('참여하기');

    expect(movedTo(b)).toEqual(['/']);
    expect(await sharing(a).members(groupId)).toHaveLength(2);
  });

  it.failing('그룹 만들기 응답을 잃어 한 번 더 눌러도 그룹은 하나다 (#332)', async () => {
    const a = await opened(withScreens(new Phone()));
    const form = await show(a, 'new');
    await form.press('데이트');
    a.network = (method, path) => (method === 'POST' && path === '/api/v1/share-groups' ? 'lostReply' : null);
    await form.press('만들고 초대하기');
    a.network = 'on';
    await form.press('만들고 초대하기');
    if (movedTo(a).length === 0) throw new Error('그룹을 만들지 못했다');

    expect(await sharing(a).groups()).toHaveLength(1);
  });

  it.failing('서버가 잠깐 멈췄을 때(503) 연 멀쩡한 초대 링크를 만료됐다고 하지 않는다 (#332)', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const { token } = await sharing(a).invite(await groupOf(a));
    b.network = (_, path) => (path.endsWith('/previews') ? 503 : null);
    const join = await show(b, 'join', { token });

    expect(join.text()).not.toContain('만료된 초대 링크예요');
  });

  it('연결이 끊긴 채 거래 상세에서 공유를 끄면 못 했다고 알리고 공유 중으로 되돌아온다', async () => {
    const [a, b] = [await opened(withScreens(new Phone())), await opened()];
    const groupId = await groupOf(a, b);
    await a.record({ amount: 9000, merchant: '점심', pendingShareGroupId: String(groupId) });
    await a.open();
    const detail = await show(a, 'transaction', { id: only(a).id });
    await detail.see('우리집에 공유 중');
    a.network = 'off';
    await detail.press('공유 끄기');

    await detail.see('공유를 끄지 못했어요');
    expect(detail.text()).toContain('우리집에 공유 중');
    expect(await groupShops(b, groupId)).toEqual(['점심']);
  });

  it('나가기 응답을 잃었어도 서버에서 나갔으면 다시 켰을 때 그룹이 목록에 없다', async () => {
    const [a, b] = [await opened(), await opened(withScreens(new Phone()))];
    const groupId = await groupOf(a, b);
    b.network = (method) => (method === 'DELETE' ? 'lostReply' : null);
    expect(await statusOf(sharing(b).leave(groupId))).toBe(0);
    await reopened(b);

    const list = await show(b, 'groups');
    await list.see('참여한 공유 그룹이 없어요');
    expect(await roles(a, groupId)).toEqual([[myId(a), 'ADMIN']]);
  });
});
