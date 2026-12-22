import { savedOn } from '../server';
import {
  capture,
  dayOf,
  foreignSms,
  methodNamed,
  minutesAgo,
  only,
  opened,
  paste,
  pendings,
  shortcut,
  sms,
  spent,
  stampOf,
} from './helpers';

describe('결제 자동기록 · 경계', () => {
  it('같은 문자를 앱을 껐다 켜고 또 붙여도 한 건이다', async () => {
    const phone = await opened();
    const body = sms();
    await paste(phone, body);
    await paste(phone, body);
    await phone.open();
    await paste(phone, body);

    expect(phone.merchants).toEqual(['스타벅스']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
  });

  it.failing('같은 가게에서 2분 뒤 같은 금액을 또 결제하면 두 번째도 기록하거나 겹치는지 물어본다 (#316)', async () => {
    const phone = await opened();
    await paste(phone, sms({ ago: 5 }));
    await paste(phone, sms({ ago: 3 }));

    expect(spent(phone).length + pendings(phone).length).toBe(2);
  });

  it.each([
    ['인증번호', '[Web발신]\n신한카드 인증번호 482913 를 입력해 주세요. 12,000원 결제'],
    ['광고', '(광고) 신한카드 12,000원 결제하면 커피 쿠폰'],
    ['승인 거절', '신한카드(1234)승인거절 홍*동 12,000원 한도초과 스타벅스'],
    ['계좌 입금', '[Web발신]\n신한 12/06 14:30 입금 12,000원 홍길동'],
    ['청구 안내', '신한카드 12월 결제예정금액 412,000원'],
    ['일반 문자', '저녁에 스타벅스에서 볼까? 12,000원만 보내 줘'],
    ['0원 승인', '신한카드(1234)승인 홍*동 0원 12/06 14:30 스타벅스'],
    ['빈 글', '  \n '],
  ])('결제가 아닌 %s 문자는 기록에도 확인함에도 남지 않는다', async (_, body) => {
    const phone = await opened();
    expect((await paste(phone, body)).ok).toBe(false);

    expect(phone.merchants).toEqual([]);
    expect(pendings(phone)).toEqual([]);
  });

  it('시각이 없는 문자는 오늘로 넣되 확인을 청하고, 또 붙여도 한 건이다', async () => {
    const phone = await opened();
    const body = '신한카드(1234)승인 홍*동 12,000원 스타벅스';
    const day = dayOf(0);
    await paste(phone, body);
    await paste(phone, body);

    expect(only(phone)).toMatchObject({ date: day, needsReview: true });
    expect(capture(phone).reviewReasons[only(phone).captureKey!]).toBe('time-guessed');
  });

  it('새해 첫날 붙인 12월 31일 결제는 작년 12월에 들어간다', async () => {
    const phone = await opened();
    await paste(phone, '신한카드(1234)승인 홍*동 12,000원 12/31 23:50 스타벅스', new Date(2027, 0, 1, 0, 5));
    await phone.open();

    expect(only(phone).date).toBe('2026-12-31');
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ transactionDate: '2026-12-31' }]);
  });

  it('다음 달 1일에 붙인 지난달 말일 결제는 지난달에 들어간다', async () => {
    const phone = await opened();
    await paste(phone, '신한카드(1234)승인 홍*동 12,000원 04/30 23:59 스타벅스', new Date(2026, 4, 1, 0, 1));

    expect(only(phone)).toMatchObject({ date: '2026-04-30', occurredAt: '2026-04-30T23:59:00' });
  });

  it('윤년 2월 29일 결제는 2월 29일로 들어간다', async () => {
    const phone = await opened();
    await paste(phone, '신한카드(1234)승인 홍*동 12,000원 02/29 12:00 스타벅스', new Date(2028, 1, 29, 12, 1));

    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ transactionDate: '2028-02-29' }]);
  });

  it('1원과 9억 원대 결제도 적힌 금액 그대로 남는다', async () => {
    const phone = await opened();
    await paste(phone, sms({ amount: 1 }));
    await paste(phone, sms({ amount: 999_999_999, shop: '김밥천국' }));
    await phone.open();

    expect((await savedOn(phone.guest()!)).records.map((r) => r.amount).sort((a, b) => a - b)).toEqual([1, 999_999_999]);
    expect(spent(phone)).toHaveLength(2);
  });

  it('누적 금액이 같이 적힌 문자는 결제 금액만 읽는다', async () => {
    const phone = await opened();
    await paste(phone, `${sms({ amount: 4500 })} 누적1,234,567원`);

    expect(only(phone).amount).toBe(4500);
  });

  it('가게 이름이 없거나 40자를 넘으면 가게를 비우고 확인을 청한다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '' }));
    await paste(phone, sms({ shop: '아주긴가게이름'.repeat(6), amount: 7000 }));

    expect(spent(phone).map((t) => [t.merchant, t.needsReview])).toEqual([['', true], ['', true]]);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
  });

  it('가게 이름에 「취소」가 들어 있어도 승인 문자면 지출로 들어간다', async () => {
    const phone = await opened();
    await paste(phone, sms({ shop: '취소가게' }));

    expect(only(phone)).toMatchObject({ merchant: '취소가게', amount: 12_000 });
  });

  it('같은 순간 같은 금액이어도 가게가 다르면 두 건이다', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await paste(phone, sms({ shop: '김밥천국' }));

    expect(phone.merchants).toEqual(['김밥천국', '스타벅스']);
  });

  it('같은 가게에서 4분 뒤 같은 금액을 또 결제하면 두 건이다', async () => {
    const phone = await opened();
    await paste(phone, sms({ ago: 9 }));
    await paste(phone, sms({ ago: 5 }));

    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
  });

  it.failing('같은 가게에서 카드 두 장으로 똑같이 나눠 내면 두 건 다 기록하거나 겹치는지 물어본다 (#327)', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await paste(phone, sms({ card: '삼성카드(5678)' }));

    expect(spent(phone).length + pendings(phone).length).toBe(2);
  });

  it('일부만 취소한 문자는 기록을 지우지 않고 확인함에서 알려 준다', async () => {
    const phone = await opened();
    await paste(phone, sms());
    await paste(phone, sms({ what: '승인취소', amount: 5000, ago: 1 }));

    expect(only(phone).amount).toBe(12_000);
    expect(pendings(phone)).toMatchObject([{ reason: 'cancel-unmatched', amount: 5000 }]);
  });

  it('60일 전 결제까지는 취소 문자로 지우고, 그보다 오래된 결제는 확인함에 묻는다', async () => {
    const phone = await opened();
    const DAY = 1440;
    await paste(phone, sms({ ago: 60 * DAY + 5 }));
    await paste(phone, sms({ ago: 61 * DAY + 5, shop: '김밥천국' }));
    await paste(phone, sms({ what: '승인취소' }));
    await paste(phone, sms({ what: '승인취소', shop: '김밥천국' }));

    expect(phone.merchants).toEqual(['김밥천국']);
    expect(pendings(phone)).toMatchObject([{ merchant: '김밥천국', reason: 'cancel-unmatched' }]);
  });

  it('취소 문자가 승인 문자보다 먼저 와도 확인함에 취소가 남아 알 수 있다', async () => {
    const phone = await opened();
    await paste(phone, sms({ what: '승인취소', ago: 1 }));
    await paste(phone, sms());

    expect(phone.merchants).toEqual(['스타벅스']);
    expect(pendings(phone)).toMatchObject([{ reason: 'cancel-unmatched', merchant: '스타벅스' }]);
  });

  it('취소 문자는 손으로 적은 지출을 지우지 않는다', async () => {
    const phone = await opened();
    await phone.record({ amount: 12_000, merchant: '스타벅스', date: dayOf(5) });
    await paste(phone, sms({ what: '승인취소', ago: 1 }));

    expect(phone.merchants).toEqual(['스타벅스']);
    expect(pendings(phone)).toMatchObject([{ reason: 'cancel-unmatched' }]);
  });

  it('끝자리가 가려진 문자도 연결해 둔 카드에 붙고, 끝자리가 다른 카드에는 붙지 않는다', async () => {
    const phone = await opened();
    phone.app.ingest.linkCard('삼성 5678', methodNamed(phone, '국민카드').id);
    await phone.quiet();
    await paste(phone, sms({ card: '삼성카드(5*7*)' }));
    await paste(phone, sms({ card: '삼성카드(9999)', shop: '김밥천국', amount: 7000 }));

    const by = new Map(phone.records.map((t) => [t.merchant, t.paymentMethodId]));
    expect(by.get('스타벅스')).toBe(methodNamed(phone, '국민카드').id);
    expect(by.get('김밥천국')).toBeNull();
    expect(Object.keys(capture(phone).unlinked)).toEqual(['삼성 9999']);
  });

  it('해외 결제에 원화를 0원으로 넣으면 들어가지 않고 그대로 기다린다', async () => {
    const phone = await opened();
    await paste(phone, foreignSms());
    phone.app.ingest.acceptPending(pendings(phone)[0], 0);

    expect(phone.merchants).toEqual([]);
    expect(pendings(phone)).toHaveLength(1);
  });

  it('원화가 같이 적힌 해외 결제는 묻지 않고 원화로 들어간다', async () => {
    const phone = await opened();
    await paste(phone, `신한카드(1234)해외승인 USD 42.50 58,900원 ${stampOf(minutesAgo(5))} AMAZON`);

    expect(only(phone)).toMatchObject({ amount: 58_900, merchant: 'AMAZON' });
    expect(pendings(phone)).toEqual([]);
  });

  it('단축어로 받은 글은 최근 10건만 폰에 남는다', async () => {
    const phone = await opened();
    for (let i = 1; i <= 12; i += 1) await shortcut(phone, sms({ shop: `가게${i}`, amount: 1000 + i }));
    await phone.open();

    expect(capture(phone).shortcutLog).toHaveLength(10);
    expect(capture(phone).shortcutLog[0].text).toContain('가게12');
    expect(phone.merchants).toHaveLength(12);
  });

  it('기타 카테고리를 지운 사람의 모르는 가게 결제도 남아 있는 지출 카테고리로 들어간다', async () => {
    const phone = await opened();
    phone.app.category.useCategoryStore.setState((s) => ({ categories: s.categories.filter((c) => c.id !== 'etc') }));
    await paste(phone, sms({ shop: '큐브릿지' }));

    const { categories } = phone.app.category.useCategoryStore.getState();
    expect(categories.find((c) => c.id === only(phone).categoryId)?.income ?? false).toBe(false);
    expect(categories.map((c) => c.id)).toContain(only(phone).categoryId);
    expect((await savedOn(phone.guest()!)).records).toMatchObject([{ needsReview: true }]);
  });
});
