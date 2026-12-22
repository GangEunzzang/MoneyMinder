import { Person, Phone, until } from '../phone';
import { savedOn } from '../server';
import {
  androidOpened,
  appears,
  foreignSms,
  ledger,
  methodNamed,
  mockOutsideOf,
  only,
  opened,
  paste,
  pause,
  pendings,
  reopened,
  shortcut,
  signedIn,
  SlowPhone,
  sms,
  turnOnNotifications,
} from './helpers';

describe('결제 자동기록 · 오프라인', () => {
  it('처음 깐 폰이 첫 맞추기를 하는 중에 단축어가 와도 한 건이고 결제수단이 남는다', async () => {
    const phone = new Phone();
    const opening = phone.open();
    await until(() => phone.requests.some((r) => r.method === 'POST' && r.path === '/api/v1/payment-methods'), '첫 올리기');
    await shortcut(phone, sms());
    await opening;
    await phone.open();

    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '신한체크').id);
    const { records } = await savedOn(phone.guest()!);
    expect(records).toHaveLength(1);
    expect(records[0].paymentMethodId).not.toBeNull();
  });

  it.failing('연결이 끊긴 채 확인한 기록도 다시 연결되면 확인한 채로 있다 (#312)', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '큐브릿지' }));
    phone.network = 'off';
    phone.app.ingest.confirmReview(only(phone).id, only(phone).captureKey);
    await phone.quiet();
    await reopened(phone);

    expect(only(phone).needsReview).toBe(false);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ needsReview: false }]);
  });

  it.failing('연결이 끊긴 채 카드를 연결해도 다시 연결되면 기록과 결제수단에 남아 있다 (#312)', async () => {
    const phone = await opened();
    await paste(phone, sms({ card: '삼성카드(5678)' }));
    phone.network = 'off';
    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await phone.quiet();
    await reopened(phone);

    expect(methodNamed(phone, '국민카드').captureAlias).toBe('삼성 5678');
    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '국민카드').id);
  });

  it.failing('저장 응답을 못 받은 자동기록을 지우면 다시 켜도 되살아나지 않는다 (#316)', async () => {
    const phone = await opened();
    phone.network = (method, path) => (method === 'POST' && path === '/api/v1/account-books' ? 'lostReply' : null);
    await paste(phone, sms());
    phone.app.ledger.useLedger.getState().remove(only(phone).id);
    await phone.quiet();
    await reopened(phone);

    expect(phone.merchants).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toEqual([]);
  });

  it('저장 응답을 못 받은 자동기록은 다시 켜도 한 건이다', async () => {
    const phone = await opened();
    phone.network = (method, path) => (method === 'POST' && path === '/api/v1/account-books' ? 'lostReply' : null);
    await paste(phone, sms());
    await reopened(phone);

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('오프라인에서 받은 단축어 결제는 바로 보이고, 연결되면 서버에 한 건으로 올라간다', async () => {
    const phone = await opened();
    phone.network = 'off';
    await shortcut(phone, sms());
    expect(phone.merchants).toEqual(['스타벅스']);
    await phone.open();
    expect(phone.merchants).toEqual(['스타벅스']);
    await reopened(phone);

    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '신한체크').id);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('오프라인에서 승인과 취소를 모두 받으면 연결된 뒤에도 아무것도 남지 않는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '김밥천국', amount: 7000 }));
    phone.network = 'off';
    await shortcut(phone, sms());
    await shortcut(phone, sms({ what: '승인취소', ago: 1 }));
    await shortcut(phone, sms({ shop: '김밥천국', amount: 7000, what: '승인취소', ago: 1 }));
    await reopened(phone);

    expect(phone.merchants).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toEqual([]);
  });

  it('앱을 켜며 서버와 맞추는 중에 단축어가 와도 화면과 서버에 한 건이다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '김밥천국', amount: 7000 }));

    for (const step of ['/api/v1/recurrings', '/api/v1/account-books', '/api/v1/budgets']) {
      phone.requests.length = 0;
      const opening = phone.open();
      await until(() => phone.requests.some((r) => r.path.startsWith(step)), step);
      await shortcut(phone, sms({ shop: `가게${step.length}`, amount: 1000 + step.length }));
      await opening;
    }

    expect(phone.merchants).toHaveLength(4);
    expect(new Set(phone.merchants).size).toBe(4);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(4);
  });

  it('연결이 끊긴 채 넣은 결제를 그 자리에서 확인하고 카드까지 연결해도 연결되면 그대로 올라간다', async () => {
    const phone = await opened();
    phone.network = 'off';
    await paste(phone, sms({ shop: '큐브릿지' }));
    phone.app.ingest.confirmReview(only(phone).id, only(phone).captureKey);
    await reopened(phone);

    expect(only(phone).needsReview).toBe(false);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ merchant: '큐브릿지', needsReview: false }]);
  });

  it('연결이 끊긴 채 원화를 적어 넣은 해외 결제도 연결되면 한 건으로 올라간다', async () => {
    const phone = await opened();
    phone.network = 'off';
    await paste(phone, foreignSms());
    phone.app.ingest.acceptPending(pendings(phone)[0], 58_000);
    await phone.open();
    await reopened(phone);
    await phone.open();

    expect(pendings(phone)).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ amount: 58_000, memo: 'USD 42.5' }]);
  });

  it('첫 실행부터 오프라인이던 폰에서 연결한 카드와 그 카드의 기록이 연결된 뒤에도 이어져 있다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    await paste(phone, sms({ card: '삼성카드(5678)' }));
    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await reopened(phone);

    const card = methodNamed(phone, '국민카드');
    expect(card.captureAlias).toBe('삼성 5678');
    expect(only(phone).paymentMethodId).toBe(card.id);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ paymentMethodId: Number(card.id) }]);
  });

  it.failing('첫 실행부터 오프라인이던 폰에서 확인함에 둔 결제를 연결된 뒤 넣어도 결제수단이 남는다 (#327)', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    await paste(phone, foreignSms());
    await reopened(phone);
    phone.app.ingest.acceptPending(pendings(phone)[0], 58_000);
    await phone.quiet();

    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '신한체크').id);
  });

  it('서버가 잠깐 멈춰(500) 거절한 자동기록도 다음에 켜면 한 건으로 올라간다', async () => {
    const phone = await opened();
    phone.network = (method, path) => (method === 'POST' && path === '/api/v1/account-books' ? 500 : null);
    await shortcut(phone, sms());
    expect(phone.merchants).toEqual(['스타벅스']);
    await reopened(phone);

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('올리지 못한 자동기록이 있으면 로그아웃을 막고, 연결되면 올린 뒤 로그아웃된다', async () => {
    const person = new Person();
    const phone = await signedIn(person);
    phone.network = 'off';
    await shortcut(phone, sms());
    expect(await phone.logout()).toBeGreaterThan(0);
    expect(phone.merchants).toEqual(['스타벅스']);

    phone.network = 'on';
    expect(await phone.logout()).toBe(0);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('가게 낱말표를 받지 못해도 앱에 든 표로 카테고리를 정한다', async () => {
    const phone = new Phone();
    phone.network = (_, path) => (path.startsWith('/api/v1/category-keywords') ? 500 : null);
    await phone.open();
    await paste(phone, sms());

    expect(only(phone)).toMatchObject({ categoryId: 'cafe', needsReview: false });
  });

  /** 내역이 많아 다른 저장분보다 늦게 읽히는 폰. */
  const readsLedgerLate = (phone: Phone) => {
    const get = phone.disk.get.bind(phone.disk);
    phone.disk.get = (key) => {
      const value = get(key);

      return key === 'moneyminder.ledger.v2' ? (pause(80).then(() => value) as unknown as string) : value;
    };
  };

  it('내역이 늦게 읽히는 iPhone 을 오프라인으로 켜도 꺼져 있던 동안 받은 단축어 결제가 남는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '김밥천국', amount: 7000 }));
    phone.close();
    await until(() => mockOutsideOf(phone).wake.size === 0, '앱이 완전히 꺼지기');
    await shortcut(phone, sms());
    readsLedgerLate(phone);
    phone.network = 'off';
    await phone.open();
    await until(() => ledger(phone).hydrated, '내역 읽기');

    expect(phone.merchants).toEqual(['김밥천국', '스타벅스']);
  });

  it.failing('내역이 늦게 읽히는 Android 를 오프라인으로 켜도 꺼져 있던 동안 뜬 결제 알림이 남는다 (#327)', async () => {
    const phone = await androidOpened();
    await turnOnNotifications(phone);
    await appears(phone, sms({ shop: '김밥천국', amount: 7000 }));
    phone.close();
    await until(() => mockOutsideOf(phone).notified.size === 0, '앱이 완전히 꺼지기');
    await appears(phone, sms());
    readsLedgerLate(phone);
    phone.network = 'off';
    await phone.open();
    await until(() => ledger(phone).hydrated, '내역 읽기');

    expect(phone.merchants).toEqual(['김밥천국', '스타벅스']);
  });

  it('받은 결제를 답이 오기 전에 확인해도 확인 완료로 남는다', async () => {
    const phone = new SlowPhone();
    await phone.open();
    phone.hold = (method, path) => `${method} ${path}` === 'POST /api/v1/account-books';
    phone.app.ingest.ingest({ body: sms({ shop: '큐브릿지' }), receivedAt: new Date() }, 'shortcut');
    await until(() => phone.waiting.length > 0, '붙잡은 응답');
    phone.app.ingest.confirmReview(only(phone).id, only(phone).captureKey);
    phone.release();
    await phone.quiet();
    expect(only(phone).needsReview).toBe(false);
    await phone.open();

    expect(only(phone).needsReview).toBe(false);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ needsReview: false }]);
  });

  it('받은 결제는 답이 오기 전에 앱이 꺼져도 한 건이다', async () => {
    const phone = new SlowPhone();
    await phone.open();
    phone.hold = (method, path) => `${method} ${path}` === 'POST /api/v1/account-books';
    phone.app.ingest.ingest({ body: sms(), receivedAt: new Date() }, 'shortcut');
    await until(() => phone.waiting.length > 0, '붙잡은 응답');
    phone.close();
    phone.release();
    await phone.open();

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });
});
