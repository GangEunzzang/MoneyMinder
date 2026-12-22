import { parseCheck } from '@/features/app-update/model/decide';

import { savedOn } from '../server';
import { billIn, Handset, leaveBudget, VERSION_CHECK } from './helpers';

describe('알림 · 앱 버전 · 테마 · 약관 · 오프라인', () => {
  it.each([
    ['끊겨도', 'drop'],
    ['응답을 잃어도', 'lostReply'],
    ['500 이어도', 500],
    ['404 여도', 404],
  ] as const)('버전 확인만 %s 앱을 막지 않고 서버와 맞춘다', async (_, fault) => {
    const phone = new Handset({ version: '0.0.1' });
    phone.network = (_method, path) => (path.startsWith(VERSION_CHECK) ? fault : null);
    await phone.open();
    await phone.record({ amount: 4500, merchant: '카페' });

    expect(phone.update).toMatchObject({ check: null, asked: true });
    expect(phone.connected).toBe(true);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('버전 확인의 답이 엉뚱한 모양이면 없는 것으로 치고 앱을 막지 않는다', () => {
    for (const odd of [null, 'FORCE', [], {}, { status: 'BLOCK' }, { status: 1 }]) expect(parseCheck(odd)).toBeNull();
    expect(parseCheck({ status: 'FORCE', storeUrl: 'javascript:alert(1)', message: ' ' })).toEqual({
      status: 'FORCE',
      latestVersion: null,
      storeUrl: null,
      message: null,
    });
  });

  it('막힌 채 연결이 끊겨도 계속 막혀 있고, 껐다 켜면 서버 답을 받을 때까지는 쓸 수 있다', async () => {
    const phone = new Handset({ version: '0.0.1' });
    const connected = await phone.openBlocked();
    void connected;
    phone.network = 'off';
    await phone.comeBack();
    expect(phone.update.check?.status).toBe('FORCE');

    await phone.open();
    expect(phone.update).toMatchObject({ check: null, asked: true });
    await phone.record({ amount: 4500, merchant: '카페' });
    expect(phone.merchants).toEqual(['카페']);
  });

  it('오프라인으로 켠 폰도 연결된 뒤 돌아오면 막아야 할 버전을 막는다', async () => {
    const phone = new Handset({ version: '0.0.1' });
    phone.network = 'off';
    await phone.open();
    expect(phone.update.check).toBeNull();
    phone.network = 'on';
    await phone.comeBack();

    expect(phone.update.check?.status).toBe('FORCE');
  });

  it('연결이 끊긴 채 적은 지출도 예산 초과와 큰 지출을 바로 알린다', async () => {
    const phone = await Handset.on();
    phone.settings.setNotify('bigSpend', true);
    await leaveBudget(phone, 100_000);
    phone.network = 'off';
    await phone.spend(150_000);

    expect(phone.alerts).toEqual(['큰 지출이 기록됐어요', '이번 달 예산을 넘었어요']);
  });

  it('연결이 끊긴 채 바꾼 알림 · 테마 설정은 다시 연결돼도 되돌아가지 않는다', async () => {
    const phone = await Handset.on();
    phone.network = 'off';
    phone.settings.setNotify('weekly', true);
    phone.settings.setAccent('purple');
    phone.app.mission.useMissions.getState().configure({ remindHour: 8 });
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    expect(phone.settings.accent).toBe('purple');
    expect(phone.planned).toEqual(
      expect.arrayContaining(['오늘 기록을 남겨 주세요 | 매일 8시', '지난주 소비 리포트 | 매주 2 9시']),
    );
  });

  it('첫 실행부터 오프라인이어도 리마인더와 고정지출 알림이 예약된다', async () => {
    const phone = new Handset();
    phone.network = 'off';
    await phone.open();
    phone.app.recurring.useRecurring.getState().add(billIn(10));
    await phone.quiet();

    expect(phone.planned.join()).toContain('오늘 기록을 남겨 주세요');
    expect(phone.planned.join()).toContain('월세 결제가 다가와요');
  });
});
