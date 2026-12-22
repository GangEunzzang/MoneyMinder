import type * as Keywords from '@/features/capture/lib/keywords';
import { protectCaptureLink, readSharedText } from '@/features/capture/lib/shared-text';

import { Phone, until } from '../phone';
import { savedOn } from '../server';
import {
  androidOpened,
  appears,
  capture,
  dayOf,
  foreignSms,
  ledger,
  methodNamed,
  minutesAgo,
  mockOutsideOf,
  notify,
  only,
  opened,
  paste,
  pasteAll,
  pendings,
  shortcut,
  sms,
  spent,
  stampOf,
  turnOnNotifications,
} from './helpers';

describe('결제 자동기록 · 기본 흐름', () => {
  it('결제 문자를 붙여넣으면 한 건으로 기록되고 카드 이름이 맞는 결제수단에 붙는다', async () => {
    const phone = await opened();
    await paste(phone, sms());

    expect(only(phone)).toMatchObject({ merchant: '스타벅스', amount: 12_000, categoryId: 'cafe', source: 'paste' });
    expect(only(phone).paymentMethodId).toBe(methodNamed(phone, '신한체크').id);
    const saved = await savedOn(phone.guest()!);
    expect(saved.records).toMatchObject([{ merchant: '스타벅스', amount: 12_000, source: 'PASTE' }]);
    expect(saved.records[0].paymentMethodId).not.toBeNull();
  });

  it('앱을 꺼 둔 동안 단축어가 받은 결제 두 건은 앱을 열면 모두 들어오고 건수를 알려 준다', async () => {
    const phone = await opened();
    phone.close();
    await until(() => mockOutsideOf(phone).wake.size === 0, '앱이 완전히 꺼지기');
    await shortcut(phone, sms());
    await shortcut(phone, sms({ shop: '김밥천국', amount: 7000, ago: 2 }));
    await phone.open();

    expect(phone.merchants).toEqual(['김밥천국', '스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
    expect(phone.app.session.useSession.getState().flash?.message).toContain('결제 2건을 기록했어요');
    await phone.open();
    expect(phone.merchants).toHaveLength(2);
  });

  it('같은 결제가 문자와 알림 두 통로로 와도 한 건이다', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await notify(phone, sms({ ago: 4 }));
    await shortcut(phone, sms());

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it('손으로 적은 지출과 겹쳐 보이면 넣지 않고 물어보고, 따로 기록을 고르면 두 건이 된다', async () => {
    const phone = await opened();
    await phone.record({ amount: 12_000, merchant: '스타벅스', date: dayOf(5) });
    await paste(phone, sms());

    expect(phone.merchants).toEqual(['스타벅스']);
    expect(pendings(phone)).toMatchObject([{ reason: 'duplicate', amount: 12_000 }]);

    phone.app.ingest.acceptPending(pendings(phone)[0]);
    await phone.quiet();
    await phone.open();
    expect(phone.merchants).toEqual(['스타벅스', '스타벅스']);
    expect(pendings(phone)).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
  });

  it('승인 뒤 취소 문자가 오면 기록이 화면과 서버에서 사라지고 다시 켜도 돌아오지 않는다', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await shortcut(phone, sms({ what: '승인취소', ago: 1 }));
    await phone.open();
    await paste(phone, sms());

    expect(phone.merchants).toEqual([]);
    expect(pendings(phone)).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toEqual([]);
  });

  it('승인 없이 온 취소 문자는 다른 기록을 건드리지 않고 확인함에 남으며, 치우면 다시 묻지 않는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '김밥천국', amount: 7000 }));
    const cancel = sms({ what: '승인취소' });
    await paste(phone, cancel);

    expect(phone.merchants).toEqual(['김밥천국']);
    expect(pendings(phone)).toMatchObject([{ reason: 'cancel-unmatched' }]);
    phone.app.ingest.dismissPending(pendings(phone)[0]);
    await paste(phone, cancel);
    expect(pendings(phone)).toEqual([]);
  });

  it('같은 가게 같은 금액이 두 건이면 취소 문자가 아무거나 지우지 않고 확인함에 남는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ ago: 60 }));
    await paste(phone, sms({ ago: 5 }));
    await paste(phone, sms({ what: '승인취소', ago: 1 }));

    expect(phone.merchants).toEqual(['스타벅스', '스타벅스']);
    expect(pendings(phone)).toMatchObject([{ reason: 'cancel-unmatched' }]);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
  });

  it('신용카드 문자는 체크카드에 붙이지 않고, 체크카드 문자만 체크카드에 붙인다', async () => {
    const phone = await opened();
    await paste(phone, sms({ pay: '(일시불)' }));
    await paste(phone, sms({ card: '신한체크(9876)', shop: '김밥천국', amount: 7000 }));

    const byShop = new Map(phone.records.map((t) => [t.merchant, t.paymentMethodId]));
    expect(byShop.get('스타벅스')).toBeNull();
    expect(byShop.get('김밥천국')).toBe(methodNamed(phone, '신한체크').id);
  });

  it('모르는 카드를 있던 결제수단에 연결하면 앞서 들어온 기록과 다음 기록에 모두 채워진다', async () => {
    const phone = await opened();
    await paste(phone, sms({ card: '삼성카드(5678)' }));
    expect(only(phone).paymentMethodId).toBeNull();

    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await phone.quiet();
    await paste(phone, sms({ card: '삼성카드(5678)', shop: '김밥천국', amount: 7000 }));
    await phone.open();

    const { id } = methodNamed(phone, '국민카드');
    expect(spent(phone).map((t) => t.paymentMethodId)).toEqual([id, id]);
    expect((await savedOn(phone.guest()!)).records.map((r) => r.paymentMethodId)).toEqual([Number(id), Number(id)]);
    expect(methodNamed(phone, '국민카드').captureAlias).toBe('삼성 5678');
  });

  it.failing('모르는 카드를 새 결제수단으로 만들어 연결해도 앞 기록에 채워지고 연결이 남는다 (#316)', async () => {
    const phone = await opened();
    await paste(phone, sms({ card: '삼성카드(5678)' }));

    // payment-method/new.tsx 의 저장과 같은 순서
    phone.app.method.usePaymentMethods
      .getState()
      .add({ id: 'pm-new', name: '여행카드', kind: 'card', color: 'violet', billingDay: null, captureAlias: null });
    phone.app.ingest.linkCard('삼성 5678', 'pm-new');
    await phone.quiet();
    await phone.open();

    const card = methodNamed(phone, '여행카드');
    expect(card.captureAlias).toBe('삼성 5678');
    expect(only(phone).paymentMethodId).toBe(card.id);
    expect((await savedOn(phone.guest()!)).records[0].paymentMethodId).toBe(Number(card.id));
  });

  it('해외 결제는 원화를 물어보고, 적은 금액으로 한 건만 들어간다', async () => {
    const phone = await opened();
    const body = foreignSms();
    await paste(phone, body);
    expect(phone.merchants).toEqual([]);
    expect(pendings(phone)).toMatchObject([{ reason: 'foreign', foreign: { currency: 'USD', amount: 42.5 } }]);

    await phone.open();
    phone.app.ingest.acceptPending(pendings(phone)[0], 58_000);
    await phone.quiet();
    await paste(phone, body);
    await phone.open();

    expect(only(phone)).toMatchObject({ merchant: 'AMAZON MKTPLACE', amount: 58_000 });
    expect(pendings(phone)).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ amount: 58_000 }]);
  });

  it('확인이 필요한 기록을 확인하면 서버에도 남아 다시 켜도 또 묻지 않는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '큐브릿지' }));
    expect(only(phone).needsReview).toBe(true);

    phone.app.ingest.confirmReview(only(phone).id, only(phone).captureKey);
    await phone.quiet();
    await phone.open();

    expect(only(phone).needsReview).toBe(false);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ needsReview: false }]);
  });

  it('문자 여러 건을 한꺼번에 붙이면 건마다 기록되고, 그 안의 취소 문자는 짝을 지운다', async () => {
    const phone = await opened();
    await pasteAll(phone, [sms(), sms({ shop: '김밥천국', amount: 7000 }), sms({ what: '승인취소', ago: 1 })].join('\n'));

    expect(phone.merchants).toEqual(['김밥천국']);
    expect(pendings(phone)).toEqual([]);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ merchant: '김밥천국', amount: 7000 }]);
  });

  it('할부 결제는 전체 금액 한 건으로 들어가고 개월 수가 메모에 남는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '하이마트', amount: 600_000, pay: '(3개월)' }));
    await phone.open();

    expect(only(phone)).toMatchObject({ merchant: '하이마트', amount: 600_000, memo: '3개월 할부' });
  });

  it('카테고리를 고쳐 준 가게는 다음 결제부터 그 카테고리로 바로 들어간다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '큐브릿지', ago: 60 }));
    ledger(phone).update(only(phone).id, { categoryId: 'education' });
    await phone.quiet();
    await phone.open();
    await paste(phone, sms({ shop: '큐브릿지', amount: 9000 }));

    expect(spent(phone).find((t) => t.amount === 9000)).toMatchObject({ categoryId: 'education', needsReview: false });
  });

  it('서버의 가게 낱말표를 받아 두고, 그 표로 카테고리를 정한다', async () => {
    const phone = new Phone();
    phone.extras.keywords = () => require('@/features/capture/lib/keywords');
    await phone.open();
    const { useCategoryKeywords } = phone.extra<typeof Keywords>('keywords');
    const { version, groups } = useCategoryKeywords.getState();
    expect(version).toBeTruthy();
    expect(groups).not.toHaveLength(0);

    useCategoryKeywords.setState({ groups: [{ categoryId: 'culture', labels: [], words: ['큐브릿지'] }] });
    await paste(phone, sms({ shop: '큐브릿지' }));
    expect(only(phone)).toMatchObject({ categoryId: 'culture', needsReview: false });
  });

  it('고정지출이 자동으로 적은 결제와 겹치면 물어보고, 같은 결제라고 하면 한 건으로 남고 다시 묻지 않는다', async () => {
    const phone = await opened();
    phone.app.recurring.useRecurring.getState().add({
      id: 'gas',
      name: '도시가스',
      amount: 43_210,
      cycleDay: new Date().getDate(),
      categoryId: 'living',
      paymentMethodId: null,
      autoRecord: true,
      remindBeforeDays: 0,
      lastRecordedMonth: null,
    });
    await phone.quiet();
    await phone.open();
    const body = sms({ shop: '도시가스공사', amount: 43_210 });
    await paste(phone, body);
    expect(pendings(phone)).toMatchObject([{ reason: 'duplicate' }]);

    phone.app.ingest.dismissPending(pendings(phone)[0]);
    await paste(phone, body);
    await phone.open();
    expect(pendings(phone)).toEqual([]);
    expect(phone.records.filter((t) => t.amount === 43_210)).toHaveLength(1);
  });

  it('카드 연결을 다른 결제수단으로 옮기면 다음 결제부터 옮긴 쪽에 붙고 앞 기록은 그대로다', async () => {
    const phone = await opened();
    const link = async (name: string) => {
      phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, name).id);
      await phone.quiet();
    };
    await link('국민카드');
    await paste(phone, sms({ card: '삼성카드(5678)' }));
    await link('카카오뱅크');
    await paste(phone, sms({ card: '삼성카드(5678)', shop: '김밥천국', amount: 7000 }));
    await phone.open();

    const by = new Map(phone.records.map((t) => [t.merchant, t.paymentMethodId]));
    expect(by.get('스타벅스')).toBe(methodNamed(phone, '국민카드').id);
    expect(by.get('김밥천국')).toBe(methodNamed(phone, '카카오뱅크').id);
    expect(phone.methods.filter((m) => m.captureAlias === '삼성 5678').map((m) => m.name)).toEqual(['카카오뱅크']);
  });

  it('카드사 이름이 없는 알림은 단축어에서 고른 카드 앱으로 읽고, 고르지 않았으면 못 읽은 이유를 남긴다', async () => {
    const phone = await opened();
    await shortcut(phone, '스타벅스에서 4,800원 결제했어요');
    expect(phone.merchants).toEqual([]);
    expect(capture(phone).shortcutLog).toMatchObject([{ outcome: 'unread', reason: 'no-issuer' }]);

    await shortcut(phone, '스타벅스에서 4,800원 결제했어요', 'toss');
    expect(only(phone)).toMatchObject({ merchant: '스타벅스', amount: 4800, source: 'shortcut', needsReview: true });
  });

  it('단축어로 받은 글마다 기록 · 확인 필요 · 이미 기록 · 취소 · 못 읽음이 남고, 첫 결제를 받으면 연결된 것으로 본다', async () => {
    const phone = await opened();
    capture(phone).markShortcutReady();
    expect(capture(phone).autoLastAt).toBeNull();
    await shortcut(phone, sms());
    await shortcut(phone, sms({ shop: '큐브릿지' }));
    await shortcut(phone, sms());
    await shortcut(phone, sms({ what: '승인취소', ago: 1 }));
    await shortcut(phone, '인증번호 482913');
    await phone.open();

    expect(capture(phone).shortcutLog.map((l) => l.outcome).reverse()).toEqual(['recorded', 'review', 'duplicate', 'cancelled', 'unread']);
    expect(capture(phone)).toMatchObject({ autoCount: 5, autoLastAt: expect.any(Number) });
    expect(phone.app.session.useSession.getState().flash?.message ?? '').not.toContain('인증번호');
  });

  it('앱을 꺼 둔 동안 취소만 받았으면 열 때 취소를 반영했다고 알려 준다', async () => {
    const phone = await opened();
    await paste(phone, sms());
    phone.close();
    await until(() => mockOutsideOf(phone).wake.size === 0, '앱이 완전히 꺼지기');
    await shortcut(phone, sms({ what: '승인취소', ago: 1 }));
    await phone.open();

    expect(phone.merchants).toEqual([]);
    expect(phone.app.session.useSession.getState().flash?.message).toBe('결제 취소 1건을 반영했어요');
  });

  it('Android 는 앱을 꺼 둔 동안 뜬 결제 알림도 열면 한 번만 들어온다', async () => {
    const phone = await androidOpened();
    await turnOnNotifications(phone);
    await appears(phone, sms({ shop: '김밥천국', amount: 7000 }));
    expect(phone.merchants).toEqual(['김밥천국']);

    phone.close();
    await until(() => mockOutsideOf(phone).notified.size === 0, '앱이 완전히 꺼지기');
    await appears(phone, sms());
    await phone.open();
    await phone.open();

    expect(phone.merchants).toEqual(['김밥천국', '스타벅스']);
    expect((await savedOn(phone.guest()!)).records.map((r) => r.source)).toEqual(['NOTIFICATION', 'NOTIFICATION']);
    expect(capture(phone).autoCount).toBe(2);
  });

  it('Android 가 내용을 가린 결제 알림은 기록하지 않고 못 읽은 건수로 센다', async () => {
    const phone = await androidOpened();
    await turnOnNotifications(phone);
    await appears(phone, 'Sensitive notification content hidden', { redacted: true });
    await phone.open();

    expect(phone.merchants).toEqual([]);
    expect(capture(phone).hiddenCount).toBe(1);
  });

  it('링크로 넘어온 여러 줄 문자는 줄바꿈과 + 를 잃지 않고 단축어 기록으로 들어간다', async () => {
    const phone = await opened();
    const body = `신한카드(1234)승인\n12,000원\n${stampOf(minutesAgo(5))}\nLGU+ 강남점`;
    const link = protectCaptureLink(`capture/paste?text=${encodeURIComponent(body)}&auto=1`);
    const b64 = /b64=([^&]*)/.exec(link)![1];
    phone.app.ingest.ingest({ body: readSharedText({ b64 }), receivedAt: new Date() }, 'shortcut');
    await phone.quiet();

    expect(only(phone)).toMatchObject({ merchant: 'LGU+ 강남점', amount: 12_000, source: 'shortcut' });
  });

  it.failing('같은 취소가 문자와 알림 두 통로로 와도 기록만 지우고 확인함에 묻지 않는다 (#327)', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await paste(phone, sms({ what: '승인취소', ago: 2 }));
    await notify(phone, sms({ what: '승인취소', ago: 1 }));

    expect(phone.merchants).toEqual([]);
    expect(pendings(phone)).toEqual([]);
  });

  it.failing('손으로 적은 지출과 겹친 결제가 문자와 알림 두 통로로 와도 한 번만 묻는다 (#327)', async () => {
    const phone = await opened();
    await phone.record({ amount: 12_000, merchant: '스타벅스', date: dayOf(5) });
    await paste(phone, sms({ ago: 5 }));
    await notify(phone, sms({ ago: 4 }));

    expect(pendings(phone)).toHaveLength(1);
  });
});
