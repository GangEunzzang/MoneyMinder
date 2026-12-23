import { decide } from '@/features/app-update/model/decide';
import { findLegalDocument, LEGAL_DOCUMENTS } from '@/features/legal/model/documents';
import { completion } from '@/features/mission/model/complete';
import { badgeStates } from '@/features/mission/model/badges';
import type * as Instant from '@/features/notification/instant';
import { findMission } from '@/entities/mission/model';
import { monthKey, toDateKey } from '@/shared/lib/format';

import { shortcut, sms } from '../capture/helpers';
import { savedOn } from '../server';
import { billIn, Handset, leaveBudget, sql, VERSION_CHECK } from './helpers';

const STORE = 'https://apps.apple.com/app/id000';

/** 1.0.0 은 언제나 최신이라, 옛 버전으로 물어보는 이 파일만 바뀐 정책을 본다. */
function policy(min: string, latest: string, store: string | null = STORE): void {
  const url = store ? `'${store}'` : 'null';
  sql(
    `update app_version_policy set min_supported_version='${min}', latest_version='${latest}', store_url=${url},` +
      ` force_message=${store ? "'보안 문제로 업데이트가 필요해요'" : 'null'} where platform='IOS'`,
  );
}

const promptOf = (phone: Handset) => decide(phone.update.check, phone.update.dismissedVersion);
const recurring = (phone: Handset) => phone.app.recurring.useRecurring.getState();
const missions = (phone: Handset) => phone.app.mission.useMissions.getState();
const pad = (n: number) => String(n).padStart(2, '0');
const morningIn = (days: number) => {
  const at = new Date();
  at.setDate(at.getDate() + days);

  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} 09:00`;
};

describe('알림 · 앱 버전 · 테마 · 약관 · 기본 흐름', () => {
  afterAll(() => policy('1.0.0', '1.0.0', null));

  it('알림 스위치 · 리마인더 시간 · 테마 색 · 밝기 · 최근 고른 색이 다시 켜도 남는다', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('weekly', true);
    phone.settings.setNotify('budgetOver', false);
    phone.settings.setAccent('cyan');
    phone.settings.setScheme('dark');
    phone.settings.rememberColor('mint');
    phone.settings.rememberColor('blue');
    phone.settings.rememberColor('mint');
    missions(phone).configure({ remindHour: 20 });
    await phone.quiet();
    await phone.open();

    expect(phone.settings).toMatchObject({ accent: 'cyan', scheme: 'dark', recentColors: ['mint', 'blue'] });
    expect(phone.settings.notify).toMatchObject({ weekly: true, budgetOver: false, noSpendRemind: true, marketing: false });
    expect(missions(phone).remindHour).toBe(20);
  });

  it('무지출 리마인더는 고른 시각에 매일 울리고, 시각을 바꾸면 옛 시각은 사라지며, 끄면 울리지 않는다', async () => {
    const phone = await Handset.on();
    const remind = () => phone.planned.filter((p) => p.startsWith('오늘 기록을'));
    expect(remind()).toEqual(['오늘 기록을 남겨 주세요 | 매일 21시']);
    missions(phone).configure({ remindHour: 19 });
    await phone.quiet();
    expect(remind()).toEqual(['오늘 기록을 남겨 주세요 | 매일 19시']);
    phone.settings.setNotify('noSpendRemind', false);
    await phone.quiet();
    expect(remind()).toEqual([]);
  });

  it('주간 리포트는 켠 사람에게만 월요일 아침 9시에 예약된다', async () => {
    const phone = await Handset.on();
    expect(phone.planned.join()).not.toContain('지난주 소비 리포트');
    phone.settings.setNotify('weekly', true);
    await phone.quiet();

    expect(phone.planned).toContain('지난주 소비 리포트 | 매주 2 9시');
  });

  it('고정지출 알림은 결제일 며칠 전 아침에 예약되고, 고치면 바뀌고 지우면 사라진다', async () => {
    const phone = await Handset.on();
    const rent = () => phone.planned.filter((p) => p.includes('결제가 다가와요') && p.includes('세'));
    recurring(phone).add(billIn(10));
    await phone.quiet();
    expect(rent()).toEqual([`월세 결제가 다가와요 | ${morningIn(7)}`]);

    const id = recurring(phone).items.find((r) => r.name === '월세')!.id;
    recurring(phone).update(id, { name: '전세 이자', remindBeforeDays: 1 });
    await phone.quiet();
    expect(rent()).toEqual([`전세 이자 결제가 다가와요 | ${morningIn(9)}`]);

    recurring(phone).remove(id);
    await phone.quiet();
    expect(rent()).toEqual([]);
  });

  it('앱을 켜면 무지출 리마인더가 한 번만 예약돼 같은 알림이 두 번 울리지 않는다', async () => {
    const phone = await Handset.on();
    await phone.open();

    expect(phone.system.scheduled.filter((s) => s.content.title === '오늘 기록을 남겨 주세요')).toHaveLength(1);
  });

  it('이번 달 예산을 넘는 순간 한 번 알리고, 그 달에는 더 써도 다시 알리지 않는다', async () => {
    const phone = await Handset.on();
    await leaveBudget(phone, 50_000);
    await phone.spend(40_000);
    expect(phone.alerts).toEqual([]);
    await phone.spend(15_000);
    expect(phone.system.shown.map((n) => n.request.content.body)).toEqual([expect.stringContaining('5,000원 초과')]);
    await phone.open();
    await phone.spend(1000);

    expect(phone.alerts).toEqual(['이번 달 예산을 넘었어요']);
  });

  it('큰 지출 알림을 켜면 10만 원부터 알리고, 그보다 적은 지출과 수입은 알리지 않는다', async () => {
    const phone = await Handset.on();
    await phone.spend(200_000);
    expect(phone.alerts).toEqual([]);
    phone.settings.setNotify('bigSpend', true);
    await phone.spend(99_999);
    await phone.spend(3_000_000, { type: 'income' });
    expect(phone.alerts).toEqual([]);
    await phone.spend(100_000);

    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요']);
  });

  it('자동으로 기록된 10만 원 넘는 결제도 큰 지출 알림이 온다 (#328)', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    await shortcut(phone, sms({ amount: 200_000 }));
    expect(phone.records.some((t) => t.amount === 200_000)).toBe(true);
    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요']);

    await phone.open();
    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요']);
  });

  it('큰 지출로 알린 기록을 고쳐도 또 알리지 않고, 작은 기록을 큰 금액으로 고치면 알린다 (#328)', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    const { notifyAfterRecord } = phone.extra<typeof Instant>('instant');
    const [small, big] = [3000, 200_000].map((amount) => ({ type: 'expense', amount }) as const);
    await notifyAfterRecord(big);
    await notifyAfterRecord({ ...big, amount: 250_000 }, big);
    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요']);

    await notifyAfterRecord(big, small);
    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요', '큰 지출이 기록됐어요']);
  });

  it('미션을 완주하면 켜 둔 미션 달성 알림이 온다 (#328)', async () => {
    const phone = await Handset.on();
    const start = new Date();
    start.setDate(start.getDate() - 21);
    const mission = { id: 'cafe-diet', target: 5, period: 'week', startedOn: toDateKey(start) } as const;
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    phone.settings.setNotify('badge', false);
    missions(phone).start(mission);
    await phone.spend(3000, { date: toDateKey(lastWeek) });
    expect(completion(findMission('cafe-diet')!, mission, phone.records, new Date())).not.toBeNull();
    await phone.open();
    expect(phone.alerts).toEqual(['미션 완주!']);

    await phone.comeBack();
    await phone.open();
    expect(phone.alerts).toEqual(['미션 완주!']);
  });

  it('새 배지를 받으면 켜 둔 배지 획득 알림이 온다 (#328)', async () => {
    const phone = await Handset.on();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    await phone.spend(3000, { date: toDateKey(yesterday) });
    missions(phone).confirmDay(toDateKey(new Date()));
    expect(badgeStates(phone.records, monthKey(new Date()), new Date(), []).some((b) => b.earned)).toBe(true);
    await phone.open();
    await phone.comeBack();

    expect(phone.alerts).toEqual(['새 배지를 받았어요']);
    expect(missions(phone).seenBadges).toEqual(missions(phone).badges);
  });

  it('미션 달성 · 배지 알림을 끄면 울리지 않고, 새 배지는 미션 탭에서 알린다 (#328)', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('missionDone', false);
    phone.settings.setNotify('badge', false);
    const day = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);

      return toDateKey(d);
    };
    missions(phone).start({ id: 'cafe-diet', target: 5, period: 'week', startedOn: day(-21) });
    await phone.spend(3000, { date: day(-7) });
    await phone.open();

    expect(phone.alerts).toEqual([]);
    expect(missions(phone).badges).toContain('first');
    expect(missions(phone).seenBadges).toEqual([]);
  });

  it('받은 알림은 앱이 켜져 있든 꺼져 있든 알림 목록에 한 번씩 남고, 읽으면 다시 켜도 읽은 채다', async () => {
    const phone = await Handset.on();
    await phone.ring('지난주 소비 리포트', '/monthly');
    phone.close();
    await phone.ring('오늘 기록을 남겨 주세요', '/add');
    await phone.open();
    await phone.comeBack();
    expect(phone.inbox.items.map((i) => [i.title, i.route, i.read])).toEqual([
      ['오늘 기록을 남겨 주세요', '/add', false],
      ['지난주 소비 리포트', '/monthly', false],
    ]);

    phone.inbox.readAll();
    await phone.open();
    expect(phone.inbox.items.map((i) => i.read)).toEqual([true, true]);
  });

  it('알림을 누르면 그 알림이 말한 화면으로 가고, 갈 곳이 없는 알림은 그 자리에 있다', async () => {
    const phone = await Handset.on();
    const tap = async (route?: string) => {
      const notification = await phone.ring('알림', route);
      for (const listener of phone.system.tapped) listener({ notification });
    };
    await tap('/recurring');
    await tap();

    expect(phone.system.routes).toEqual(['/recurring']);
  });

  it('약관 화면에서 개인정보처리방침 · 이용약관 · 계정 삭제 · 고객 지원이 시행일과 함께 열린다', () => {
    expect(LEGAL_DOCUMENTS.map((d) => d.slug)).toEqual(['privacy', 'terms', 'delete-account', 'support']);
    for (const { slug } of LEGAL_DOCUMENTS) {
      const doc = findLegalDocument(slug)!;
      expect(doc.effective).toMatch(/^\d{4}년 \d{1,2}월 \d{1,2}일$/);
      expect(doc.sections.length).toBeGreaterThan(0);
      expect(JSON.stringify(doc)).not.toMatch(/\{(name|email|app)\}/);
    }
  });

  it('최신 버전이면 아무 안내도 뜨지 않고 서버와 맞춘다', async () => {
    const phone = await Handset.on();

    expect(phone.update.check?.status).toBe('OK');
    expect(promptOf(phone)).toEqual({ kind: 'none' });
    expect(phone.connected).toBe(true);
  });

  it('새 버전 권고는 「나중에」를 누르면 다시 켜도 안 뜨고, 더 새 버전이 나오면 다시 뜬다', async () => {
    policy('0.5.0', '0.8.0');
    const phone = await Handset.on({ version: '0.7.0' });
    expect(promptOf(phone)).toMatchObject({ kind: 'recommend', latestVersion: '0.8.0', storeUrl: STORE });
    expect(phone.connected).toBe(true);
    phone.update.dismiss('0.8.0');
    await phone.open();
    expect(promptOf(phone)).toEqual({ kind: 'none' });

    policy('0.5.0', '0.9.0');
    await phone.open();
    expect(promptOf(phone)).toMatchObject({ kind: 'recommend', latestVersion: '0.9.0' });
  });

  it('막힌 버전은 안내만 뜨고 서버에 아무것도 보내지 않으며, 풀린 뒤 돌아오면 쌓아 둔 기록이 올라간다', async () => {
    policy('0.5.0', '0.8.0');
    const phone = new Handset();
    phone.network = 'off';
    await phone.open();
    await phone.record({ amount: 4500, merchant: '카페' });
    phone.close();
    phone.system.version = '0.4.0';
    phone.network = 'on';
    phone.requests.length = 0;
    const connected = await phone.openBlocked();
    expect(promptOf(phone)).toEqual({ kind: 'force', storeUrl: STORE, message: '보안 문제로 업데이트가 필요해요' });
    expect(phone.requests.filter((r) => !r.path.startsWith(VERSION_CHECK))).toEqual([]);
    expect(phone.merchants).toEqual(['카페']);

    policy('0.3.0', '0.8.0');
    await phone.comeBack();
    await connected();
    expect(promptOf(phone).kind).toBe('recommend');
    expect((await savedOn(phone.guest()!)).records.map((r) => r.merchant)).toEqual(['카페']);
  });
});
