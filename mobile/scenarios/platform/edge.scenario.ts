import { decide, DEFAULT_FORCE_MESSAGE } from '@/features/app-update/model/decide';
import { findLegalDocument } from '@/features/legal/model/documents';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { call } from '../server';
import { billIn, Handset, leaveBudget, VERSION_CHECK } from './helpers';

const recurring = (phone: Handset) => phone.app.recurring.useRecurring.getState();
const lastMonth = () => {
  const now = new Date();

  return new Date(now.getFullYear(), now.getMonth() - 1, 15);
};

describe('알림 · 앱 버전 · 테마 · 약관 · 경계', () => {
  it('예산과 딱 같게 쓰면 알리지 않고, 1원이라도 넘으면 알린다', async () => {
    const phone = await Handset.on();
    await leaveBudget(phone, 30_000);
    await phone.spend(30_000);
    expect(phone.alerts).toEqual([]);
    await phone.spend(1);

    expect(phone.alerts).toEqual(['이번 달 예산을 넘었어요']);
  });

  it('예산이 0원이면 아무리 써도 예산 초과를 알리지 않는다', async () => {
    const phone = await Handset.on();
    phone.app.ledger.useLedger.setState({ budget: 0 });
    await phone.spend(5_000_000);

    expect(phone.alerts).toEqual([]);
  });

  it('지난달 날짜로 적은 지출은 이번 달 예산 초과로 세지 않는다', async () => {
    const phone = await Handset.on();
    await leaveBudget(phone, 10_000);
    await phone.spend(500_000, { date: toDateKey(lastMonth()) });

    expect(phone.alerts).toEqual([]);
  });

  it('지난달에 예산 초과를 알렸어도 달이 바뀌면 이번 달 초과를 다시 알린다', async () => {
    const phone = await Handset.on();
    phone.settings.alertBudget(monthKey(lastMonth()));
    await leaveBudget(phone, 10_000);
    await phone.spend(20_000);

    expect(phone.alerts).toEqual(['이번 달 예산을 넘었어요']);
    expect(phone.settings.budgetAlerted).toEqual([monthKey(lastMonth()), monthKey(new Date())]);
  });

  it('알릴 날이 이미 지난 고정지출은 뒤늦게 울리지 않고, 알림을 끈 고정지출도 예약하지 않는다', async () => {
    const phone = await Handset.on();
    recurring(phone).add(billIn(1, { name: '내일 월세' }));
    recurring(phone).add(billIn(10, { id: 'quiet', name: '조용한 월세', remindBeforeDays: 0 }));
    await phone.quiet();

    expect(phone.planned.filter((p) => p.includes('월세'))).toEqual([]);
    expect(phone.alerts).toEqual([]);
  });

  it('31일이 결제일인 고정지출은 짧은 달에도 그 달 말일을 기준으로 알린다', async () => {
    const phone = await Handset.on();
    recurring(phone).add(billIn(0, { name: '말일 월세', cycleDay: 31, remindBeforeDays: 1 }));
    await phone.quiet();
    const now = new Date();
    const lastDay = (offset: number) => new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
    const at = lastDay(0) > now ? lastDay(0) : lastDay(1);
    at.setDate(at.getDate() - 1);
    at.setHours(9);
    const planned = phone.planned.filter((p) => p.startsWith('말일 월세'));

    expect(planned).toHaveLength(at > now ? 1 : 0);
    if (at > now) expect(planned[0]).toContain(`${toDateKey(at)} 09:00`);
  });

  it('알림 목록은 최근 100건까지만 남고 가장 오래된 것부터 빠진다', async () => {
    const phone = await Handset.on();
    for (let i = 1; i <= 101; i += 1) phone.inbox.add({ id: `a${i}`, title: `알림 ${i}`, body: '', at: i });
    await phone.open();

    expect(phone.inbox.items).toHaveLength(100);
    expect(phone.inbox.items[0].title).toBe('알림 101');
    expect(phone.inbox.items.at(-1)!.title).toBe('알림 2');
  });

  it('최근 고른 색은 8개까지만 남는다', async () => {
    const phone = await Handset.on();
    for (let i = 1; i <= 9; i += 1) phone.settings.rememberColor(`c${i}`);

    expect(phone.settings.recentColors).toEqual(['c9', 'c8', 'c7', 'c6', 'c5', 'c4', 'c3', 'c2']);
  });

  it('버전은 숫자로 비교해 1.10 은 1.9 보다 새것이고, 빠진 자리는 0, 꼬리와 넷째 자리는 버린다', async () => {
    const status = async (version: string) =>
      (await call<{ status: string }>('GET', `${VERSION_CHECK}?platform=IOS&version=${encodeURIComponent(version)}`)).data.status;
    const got: Record<string, string> = {};
    for (const v of ['0.0.9', '0.0.10-beta', '0', '1', '1.0', '1.0.0.9', '1.0.0+45', '1.0.0 (45)', '1.10.0', '10.0.0']) {
      got[v] = await status(v);
    }

    expect(got).toEqual({
      '0.0.9': 'FORCE',
      '0.0.10-beta': 'FORCE',
      '0': 'FORCE',
      '1': 'OK',
      '1.0': 'OK',
      '1.0.0.9': 'OK',
      '1.0.0+45': 'OK',
      '1.0.0 (45)': 'OK',
      '1.10.0': 'OK',
      '10.0.0': 'OK',
    });
  });

  it('스토어 주소와 문구가 없는 강제 업데이트도 기본 문구로 막고, 갈 곳 없는 권고는 띄우지 않는다', () => {
    const check = { latestVersion: '2.0.0', storeUrl: null, message: null };

    expect(decide({ ...check, status: 'FORCE' }, null)).toEqual({ kind: 'force', storeUrl: null, message: DEFAULT_FORCE_MESSAGE });
    expect(decide({ ...check, status: 'RECOMMEND' }, null)).toEqual({ kind: 'none' });
  });

  it('앱을 오가도 10분 안에는 버전을 다시 묻지 않고, 10분이 지나면 다시 묻는다', async () => {
    const phone = await Handset.on();
    const asked = () => phone.requests.filter((r) => r.path.startsWith(VERSION_CHECK)).length;
    await phone.comeBack();
    expect(asked()).toBe(1);
    phone.update.received(phone.update.check!, Date.now() - 10 * 60_000);
    await phone.comeBack();

    expect(asked()).toBe(2);
  });

  it('없는 약관 주소로 들어오면 문서를 찾지 못한 것으로 알려 준다', () => {
    expect(findLegalDocument('nope')).toBeUndefined();
    expect(findLegalDocument(undefined)).toBeUndefined();
  });
});
