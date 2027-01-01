import { Person, Phone } from '../phone';
import { call, newAccount, savedOn, signInTo } from '../server';
import {
  androidOpened,
  appears,
  capture,
  foreignSms,
  methodNamed,
  mockOutsideOf,
  paste,
  shortcut,
  signedIn,
  sms,
  turnOnNotifications,
} from './helpers';

const BOOKS = '/api/v1/account-books';
const captured = (over: Record<string, unknown> = {}) => ({
  amount: 4500,
  categoryCode: 'DC006',
  transactionDate: '2026-12-01',
  memo: '',
  merchant: '카페',
  source: 'SHORTCUT',
  captureKey: 'k-1',
  ...over,
});

async function join() {
  const account = await newAccount();
  const { accessToken } = (await signInTo(account))!;

  return {
    account,
    ask: (method: string, path: string, body?: unknown) => call<{ accountId: number }>(method, BOOKS + path, body, accessToken),
  };
}

class SpiedPhone extends Phone {
  readonly bodies: string[] = [];

  override request(method: string, path: string, init?: RequestInit): Promise<Response> {
    this.bodies.push(`${path} ${String(init?.body ?? '')}`);

    return super.request(method, path, init);
  }
}

describe('결제 자동기록 · 권한', () => {
  it('로그인하지 않으면 자동기록을 넣거나 확인 · 취소할 수 없다', async () => {
    const got = [
      await call('POST', BOOKS, captured()),
      await call('GET', `${BOOKS}?needsReview=true`),
      await call('PUT', `${BOOKS}/1/reviewed`),
      await call('POST', `${BOOKS}/captures/cancel`, { captureKey: 'k' }),
    ];

    expect(got.map((g) => g.status)).toEqual([401, 401, 401, 401]);
  });

  it('남이 넣은 자동기록은 같은 키 · 같은 금액으로도 취소하지 못한다', async () => {
    const [owner, stranger] = [await join(), await join()];
    await owner.ask('POST', '', captured({ captureKey: 'same-key' }));
    const got = [
      await stranger.ask('POST', '/captures/cancel', { captureKey: 'same-key' }),
      await stranger.ask('POST', '/captures/cancel', { amount: 4500, transactionDate: '2026-12-01', merchant: '카페' }),
    ];
    const mine = await stranger.ask('POST', '', captured({ captureKey: 'same-key' }));

    expect(got.map((g) => g.status)).toEqual([404, 404]);
    expect(mine.status).toBe(200);
    expect((await savedOn(owner.account)).records).toHaveLength(1);
    expect((await savedOn(stranger.account)).records).toHaveLength(1);
  });

  it('남의 확인 필요한 기록을 확인 완료로 바꿀 수 없다', async () => {
    const [owner, stranger] = [await join(), await join()];
    const { data } = await owner.ask('POST', '', captured({ needsReview: true }));

    expect((await stranger.ask('PUT', `/${data.accountId}/reviewed`)).status).toBe(403);
    expect((await savedOn(owner.account)).records).toMatchObject([{ needsReview: true }]);
  });

  it('모르는 출처 · 고정지출인 척하는 출처 · 101자 키는 거절하고 아무것도 남기지 않는다', async () => {
    const me = await join();
    const got = [
      await me.ask('POST', '', captured({ source: 'KAKAOTALK' })),
      await me.ask('POST', '', captured({ source: 'RECURRING' })),
      await me.ask('POST', '', captured({ captureKey: 'k'.repeat(101) })),
    ];

    expect(got.map((g) => g.status)).toEqual([400, 400, 400]);
    expect((await savedOn(me.account)).records).toEqual([]);
  });

  it('취소 요청은 짝이 없으면 404, 여럿이면 409 이고 손으로 적은 기록은 지우지 않는다', async () => {
    const me = await join();
    const cancel = () => me.ask('POST', '/captures/cancel', { amount: 4500, transactionDate: '2026-12-01' });
    const { source: _s, captureKey: _k, ...manual } = captured();
    await me.ask('POST', '', manual);
    expect((await cancel()).status).toBe(404);
    await me.ask('POST', '', captured({ captureKey: 'a' }));
    await me.ask('POST', '', captured({ captureKey: 'b' }));
    expect((await cancel()).status).toBe(409);
    expect((await savedOn(me.account)).records).toHaveLength(3);
  });

  it('지운 자동기록을 같은 키로 다시 넣으면 410 으로 거절한다', async () => {
    const me = await join();
    const { data } = await me.ask('POST', '', captured());
    await me.ask('DELETE', `/${data.accountId}`);

    expect((await me.ask('POST', '', captured())).status).toBe(410);
    expect((await savedOn(me.account)).records).toEqual([]);
  });

  it('Android 알림 읽기는 동의하고 켜기 전과 끈 뒤에는 아무것도 읽지 않는다', async () => {
    const phone = await androidOpened();
    await appears(phone, sms());
    await turnOnNotifications(phone);
    expect(phone.merchants).toEqual([]);
    await appears(phone, sms({ shop: '김밥천국', amount: 7000 }));
    capture(phone).setEnabled(false);
    await phone.quiet();
    await appears(phone, sms({ shop: '투썸' }));
    await phone.open();

    expect(phone.merchants).toEqual(['김밥천국']);
  });

  it('켜 두어도 정해 둔 카드 · 은행 앱이 아닌 앱의 알림은 읽지 않는다', async () => {
    const phone = await androidOpened();
    await turnOnNotifications(phone);
    await appears(phone, sms(), { packageName: 'com.kakao.talk' });
    await appears(phone, sms(), { packageName: 'com.google.android.apps.messaging' });

    expect(phone.merchants).toEqual([]);
    expect(mockOutsideOf(phone).packages).toContain('com.shcard.smartpay');
  });

  it('받은 문자 원문과 이름은 어떤 요청에도 실려 나가지 않는다', async () => {
    const phone = new SpiedPhone();
    await phone.open();
    await shortcut(phone, `${sms({ card: '삼성카드(5678)' })} 누적1,234,567원`);
    await paste(phone, foreignSms());
    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await phone.quiet();
    await phone.open();

    const sent = phone.bodies.join('\n');
    expect(sent).toContain('스타벅스');
    for (const secret of ['홍*동', 'Web발신', '승인', '누적', '1,234,567', 'USD']) expect(sent).not.toContain(secret);
  });

  it('로그인이 풀린 폰이 받은 결제는 게스트 계정으로 새지 않고, 다시 로그인하면 그 계정에 들어간다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    phone.close();
    phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken: 'expired', provider: 'kakao' }));
    await phone.open();
    expect(phone.account.kind).toBe('expired');
    await shortcut(phone, sms());
    expect((await savedOn(person.account!)).records).toEqual([]);
    await phone.login(person);

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });
});
