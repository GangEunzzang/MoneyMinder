import { Person, Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import {
  capture,
  dayOf,
  foreignSms,
  ledger,
  methodNamed,
  only,
  opened,
  paste,
  pendings,
  shortcut,
  signedIn,
  sms,
  spent,
} from './helpers';

describe('결제 자동기록 · 계정', () => {
  it('해외 결제를 원화로 넣지 않은 채 로그아웃하면 막아 주거나, 다시 로그인했을 때 그대로 있다 (#316)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    await paste(phone, sms().replace('12,000원', 'USD 42.50'));
    expect(pendings(phone)).toHaveLength(1);

    if ((await phone.logout()) > 0) return;
    await phone.login(person);
    expect(pendings(phone)).toHaveLength(1);
  });

  it('자동기록을 지운 뒤 같은 문자가 다시 와도, 로그아웃했다 돌아와서 와도 되살아나지 않는다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    const body = sms();
    await paste(phone, body);
    phone.app.ledger.useLedger.getState().remove(only(phone).id);
    await phone.quiet();
    await paste(phone, body);
    expect(phone.merchants).toEqual([]);

    expect(await phone.logout()).toBe(0);
    await phone.login(person);
    await paste(phone, body);
    await phone.open();

    expect(phone.merchants).toEqual([]);
    expect((await savedOn(person.account!)).records).toEqual([]);
  });

  it('로그아웃한 동안 받은 단축어 결제는 다시 로그인한 계정에 한 번만 들어간다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    expect(await phone.logout()).toBe(0);
    await shortcut(phone, sms());
    await phone.open();
    await phone.login(person);
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('로그아웃한 동안 받은 단축어 결제는 다른 계정으로 로그인하면 그 계정 한 곳에만 들어간다', async () => {
    const first = new Person();
    const phone = await signedIn(first);
    expect(await phone.logout()).toBe(0);
    await shortcut(phone, sms());
    const second = new Person();
    await phone.login(second);
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(second.account!)).records).toHaveLength(1);
    expect((await savedOn(first.account!)).records).toEqual([]);
  });

  it('다른 계정으로 바꾼 뒤 받은 단축어 결제는 지금 계정에만 들어간다', async () => {
    const first = new Person();
    const second = new Person();
    const phone = await signedIn(first);
    await paste(phone, sms({ shop: '김밥천국', amount: 7000 }));
    expect(await phone.logout()).toBe(0);
    await phone.login(second);
    await shortcut(phone, sms());
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(second.account!)).records.map((r) => r.merchant)).toEqual(['스타벅스']);
    expect((await savedOn(first.account!)).records.map((r) => r.merchant)).toEqual(['김밥천국']);
  });

  it('가게 이름을 고친 자동기록은 다시 로그인한 뒤 같은 문자를 붙여도 두 건으로 보이지 않는다 (#313)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    const body = sms();
    await paste(phone, body);
    phone.app.ledger.useLedger.getState().update(only(phone).id, { merchant: '팀 회의' });
    await phone.quiet();
    expect(await phone.logout()).toBe(0);
    await phone.login(person);
    await paste(phone, body);

    expect((await savedOn(person.account!)).records.map((r) => r.merchant)).toEqual(['팀 회의']);
    expect(phone.merchants).toEqual(['팀 회의']);
  });

  it('알림 자동기록을 켜 둔 사람은 로그아웃했다 다시 로그인해도 켜져 있다 (#316)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    phone.app.capture.useCapture.getState().agree();
    phone.app.capture.useCapture.getState().setEnabled(true);
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(phone.app.capture.useCapture.getState().enabled).toBe(true);
  });

  it('알림 자동기록을 켜 둔 사람이 로그아웃하고 다른 사람이 들어오면 꺼져 있고, 다시 돌아와도 스스로 켜지지 않는다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    capture(phone).agree();
    capture(phone).setEnabled(true);
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());
    expect(capture(phone)).toMatchObject({ enabled: false, disclosed: false, resume: null });
    expect(await phone.logout()).toBe(0);
    await phone.login(person);

    expect(capture(phone).enabled).toBe(false);
  });

  it('게스트로 자동기록하던 사람이 새 소셜 계정을 연결하면 기록 · 확인함 · 카드 연결이 그대로 이어진다', async () => {
    const phone = await opened();
    const body = sms({ card: '삼성카드(5678)' });
    await paste(phone, body);
    await paste(phone, foreignSms());
    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await phone.quiet();
    const person = new Person();
    await phone.login(person);
    await paste(phone, body);

    expect(phone.merchants).toEqual(['스타벅스']);
    expect(pendings(phone)).toMatchObject([{ reason: 'foreign' }]);
    expect(methodNamed(phone, '국민카드').captureAlias).toBe('삼성 5678');
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('이미 있던 계정의 기록을 쓰기로 한 뒤 같은 문자를 붙이면 그 계정에 한 건 들어간다', async () => {
    const person = await Person.joined();
    const phone = await opened();
    const body = sms();
    await paste(phone, body);
    await phone.login(person);
    expect(phone.merchants).toEqual([]);
    await paste(phone, body);
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('로그아웃하고 다른 사람이 로그인하면 앞사람이 받은 결제 글 · 확인함 · 카드가 보이지 않는다', async () => {
    const phone = await signedIn(new Person());
    await shortcut(phone, sms({ card: '삼성카드(5678)' }));
    await paste(phone, sms({ shop: '김밥천국', what: '승인취소' }));
    expect(pendings(phone)).toHaveLength(1);
    expect(await phone.logout()).toBe(0);
    await phone.login(new Person());
    await phone.open();

    expect(capture(phone)).toMatchObject({ shortcutLog: [], pending: [], unlinked: {}, seenKeys: [], autoCount: 0 });
    expect(phone.disk.get('moneyminder.capture.v1')).not.toContain('5678');
    expect(phone.merchants).toEqual([]);
  });

  it('탈퇴하면 받은 결제 글과 확인함이 지워지고, 같은 문자는 새 가계부에 새로 들어간다', async () => {
    const phone = await opened();
    const body = sms();
    await shortcut(phone, body);
    await paste(phone, foreignSms());
    await phone.withdraw();
    expect(capture(phone)).toMatchObject({ shortcutLog: [], pending: [], seenKeys: [] });

    await phone.open();
    await paste(phone, body);
    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('앱을 지웠다 깔고 옛 문자를 다시 붙여도 있던 기록은 한 건이고 지운 기록은 살아나지 않는다', async () => {
    const phone = await opened();
    const [kept, removed] = [sms(), sms({ shop: '김밥천국', amount: 7000 })];
    await paste(phone, kept);
    await paste(phone, removed);
    ledger(phone).remove(spent(phone).find((t) => t.merchant === '김밥천국')!.id);
    await phone.quiet();
    phone.reinstall();
    await phone.open();
    await paste(phone, kept);
    await paste(phone, removed);
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('앱을 지웠다 깔아도 확인이 필요한 기록은 확인함에 남고 취소 문자로 지워진다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '큐브릿지' }));
    phone.reinstall();
    await phone.open();
    expect(only(phone).needsReview).toBe(true);

    await paste(phone, sms({ shop: '큐브릿지', what: '승인취소', ago: 1 }));
    expect(phone.merchants).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toEqual([]);
  });

  it('아직 연결하지 않은 카드는 로그아웃했다 돌아와도 연결할 카드로 남고, 연결하면 앞 기록에 채워진다 (#316)', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    await paste(phone, sms({ card: '삼성카드(5678)' }));
    expect(await phone.logout()).toBe(0);
    await phone.login(person);
    expect(Object.keys(capture(phone).unlinked)).toEqual(['삼성 5678']);

    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '국민카드').id);
  });

  it('다른 계정의 번호가 남은 폰에서도 기록을 지우고, 읽어 온 결제를 확인 완료할 수 있다', async () => {
    const before = await opened();
    await before.record({ amount: 4500, merchant: '예전카페', paymentMethodId: methodNamed(before, '신한체크').id });
    before.close();
    const phone = new Phone();
    before.disk.forEach((value, key) => phone.disk.set(key, value));
    const me = await Person.joined();
    const { accessToken, refreshToken } = (await signInTo(me.account!))!;
    await call(
      'POST',
      '/api/v1/account-books',
      { amount: 7000, categoryCode: 'DC006', transactionDate: `${dayOf(0).slice(0, 7)}-01`, memo: '', merchant: '내기록', paymentMethodId: null },
      accessToken,
    );
    phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken, provider: 'kakao' }));
    await phone.open();

    ledger(phone).remove(only(phone).id);
    const id = await phone.record({ amount: 6000, merchant: '문자결제', source: 'shortcut', captureKey: `k-${Date.now()}`, needsReview: true });
    ledger(phone).markReviewed(phone.records.find((t) => t.merchant === '문자결제')?.id ?? id);
    await phone.quiet();
    await phone.open();

    expect((await savedOn(me.account!)).records.map((r) => [r.merchant, r.needsReview])).toEqual([['문자결제', false]]);
    expect(phone.merchants).toEqual(['문자결제']);
  });
});
