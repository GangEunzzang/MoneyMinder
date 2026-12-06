import { NOT_PAYMENTS, PAYMENTS } from './parse.fixtures';
import { captureKeyOf, parsePayment, splitMessages } from './parse';
import { ALLOWED_PACKAGES, ISSUERS } from './patterns';

function parse(body: string, receivedAt = '2026-12-06T12:00:00', extra: object = {}) {
  const result = parsePayment({ body, receivedAt: new Date(receivedAt), ...extra });
  if (!result.ok) throw new Error(`읽지 못했다: ${result.reason} ${result.rule ?? ''}`);

  return result.payment;
}

describe('parsePayment — 고정 입력', () => {
  it.each(PAYMENTS.map((f) => [f.id, f] as const))('%s', (_id, fixture) => {
    const result = parsePayment({
      sender: fixture.sender,
      title: fixture.title,
      body: fixture.body,
      receivedAt: new Date(fixture.receivedAt),
      receivedAtExact: fixture.sender != null,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { payment } = result;
    const { expect: want } = fixture;

    expect(payment.issuer).toBe(want.issuer);
    expect(payment.amount).toBe(want.amount);
    expect(payment.merchant).toBe(want.merchant);

    if (want.kind) expect(payment.kind).toBe(want.kind);
    if (want.cardSuffix !== undefined) expect(payment.cardSuffix).toBe(want.cardSuffix);
    if (want.occurredAt) expect(payment.occurredAt).toBe(want.occurredAt);
    if (want.timeEstimated !== undefined) expect(payment.timeEstimated).toBe(want.timeEstimated);
    if (want.installmentMonths !== undefined) expect(payment.installmentMonths).toBe(want.installmentMonths);
    if (want.foreign) expect(payment.foreign).toEqual(want.foreign);
    if (want.confidence) expect(payment.confidence).toBe(want.confidence);
  });

  it.each(NOT_PAYMENTS.map((f) => [f.id, f] as const))('결제가 아니다 — %s', (_id, fixture) => {
    const result = parsePayment({
      sender: fixture.sender,
      title: fixture.title,
      body: fixture.body,
      receivedAt: new Date('2026-12-06T12:00:00'),
    });

    expect(result.ok).toBe(false);
  });
});

describe('parsePayment — 금액', () => {
  it('누적·잔액을 결제 금액으로 읽지 않는다', () => {
    expect(parse('신한카드(1234)승인 홍*동 누적1,234,567원 12,000원(일시불)12/06 14:30 스타벅스').amount).toBe(12_000);
    expect(parse('[KB]12/06 12:33\n123456**789\n한빛마트\n체크카드출금\n4,350\n잔액3,172,018').amount).toBe(4_350);
    expect(parse('김*호님\n삼성법인4321\n12/06 19:56\n한빛찌개\n16,000원\n일시불\n잔액\n4,968,160원').amount).toBe(16_000);
  });

  it('원화가 같이 오는 해외 결제는 원화를 쓴다', () => {
    const payment = parse('신한카드(1234)해외승인 홍*동 USD 10.00 13,800원 12/06 03:20 APPLE.COM');

    expect(payment.amount).toBe(13_800);
    expect(payment.foreign).toBeNull();
  });

  it('원화가 없는 해외 결제는 금액을 비우고 외화를 남긴다', () => {
    const payment = parse('신한카드(1234)해외승인\nJPY 1,200\n12/06 03:20\nLAWSON');

    expect(payment.amount).toBeNull();
    expect(payment.foreign).toEqual({ currency: 'JPY', amount: 1_200 });
    expect(payment.confidence).toBe('low');
  });

  describe('결제 낱말이 든 가맹점 이름', () => {
    const formats: [string, (merchant: string) => string][] = [
      ['한 줄 문자', (m) => `신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 ${m}`],
      ['여러 줄 문자', (m) => `[Web발신]\nKB국민카드1*2*승인\n홍*동님\n12,000원 일시불\n12/06 14:30\n${m}\n누적34,000원`],
      ['문장형 푸시', (m) => `삼성카드 ${m}에서 12,000원 결제되었습니다`],
    ];
    const merchants = [
      '취소가게',
      '결제대행사',
      '승인제과',
      '카드나라',
      '사용자마트',
      '한국결제',
      '동네카드',
      '무료사용',
      '현대백화점',
      '삼성전자',
    ];

    it.each(formats.flatMap(([label, build]) => merchants.map((m) => [label, m, build(m)] as const)))(
      '%s · %s',
      (_label, merchant, body) => {
        const payment = parse(body);

        expect(payment.kind).toBe('approval');
        expect(payment.merchant).toBe(merchant);
        expect(payment.amount).toBe(12_000);
      },
    );

    it('홀로 선 취소·승인취소는 취소다', () => {
      expect(parse('신한카드(1234)취소 홍*동 12,000원 12/06 14:30 스타벅스').kind).toBe('cancel');
      expect(parse('신한카드(1234)승인취소 홍*동 12,000원 12/06 14:30 스타벅스').merchant).toBe('스타벅스');
      expect(parse('신한카드 스타벅스 12,000원 결제가 취소되었습니다').kind).toBe('cancel');
    });

    it('가맹점 뒤에 붙은 취소는 취소로 읽는다 — 「예약취소」 같은 이름과 구분할 수 없다', () => {
      const payment = parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 예약취소');

      expect(payment.kind).toBe('cancel');
      expect(payment.merchant).toBe('예약');
    });
  });

  it('금액이 없으면 결제가 아니다', () => {
    expect(parsePayment({ body: '신한카드(1234)승인 홍*동 12/06 14:30 스타벅스', receivedAt: new Date() })).toEqual({
      ok: false,
      reason: 'no-amount',
    });
  });

  it('0원은 금액이 아니다', () => {
    expect(parsePayment({ body: '신한카드(1234)승인 0원 12/06 14:30 스타벅스', receivedAt: new Date() }).ok).toBe(false);
  });
});

describe('parsePayment — 할부와 취소', () => {
  it('일시불과 체크는 할부 0개월이다', () => {
    expect(parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스').installmentMonths).toBe(0);
    expect(parse('NH카드1*3*승인\n홍*동\n12,000원 체크\n12/06 14:30\n스타벅스').installmentMonths).toBe(0);
  });

  it('할부 개월 수를 읽는다', () => {
    expect(parse('삼성1234승인 홍*동\n240,000원 12개월\n12/06 14:30 한빛가전').installmentMonths).toBe(12);
  });

  it('승인취소는 취소다', () => {
    const payment = parse('신한카드(1234)승인취소 홍*동 12,000원(일시불)12/06 14:35 스타벅스');

    expect(payment.kind).toBe('cancel');
    expect(payment.merchant).toBe('스타벅스');
  });

  it('승인과 취소는 키가 다르다', () => {
    const approval = parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스');
    const cancel = parse('신한카드(1234)승인취소 홍*동 12,000원(일시불)12/06 14:30 스타벅스');

    expect(approval.captureKey).not.toBe(cancel.captureKey);
  });
});

describe('parsePayment — 가린 이름', () => {
  it.each(['홍*동', '홍*동님', '홍길*님', '***님', '홍길동님', '남궁*수님', '남궁*수'])('%s 은 가맹점이 아니다', (name) => {
    expect(parse(`신한카드(1234)승인 ${name} 12,000원(일시불)12/06 14:30 스타벅스`).merchant).toBe('스타벅스');
  });
});

describe('parsePayment — 카드사', () => {
  it('가맹점 이름에 든 카드사 글자는 카드사가 아니다', () => {
    const payment = parse('[Web발신]\nKEB하나 홍*동님 1*3*\n일시불 30,000원\n우리동물병원 12/06 09:58');

    expect(payment.issuer).toBe('hana');
    expect(payment.merchant).toBe('우리동물병원');
  });

  it('먼저 나온 카드사를 고른다', () => {
    expect(parse('농협BC(1*3*)홍*동님.\n12/06 11:51.\n일시불81,400원.\n한빛버거').issuer).toBe('nh');
  });

  it('알림을 띄운 앱이 카드사를 정한다', () => {
    const payment = parse('한빛식당에서 9,000원 결제했어요', '2026-12-06T12:00:00', {
      sender: 'viva.republica.toss',
    });

    expect(payment.issuer).toBe('toss');
    expect(payment.merchant).toBe('한빛식당');
  });

  it('확인하지 못한 경로는 확신이 낮다', () => {
    const push = parse('홍*동님 12,000원 일시불 12/06 14:30 스타벅스', '2026-12-06T14:31:00', {
      sender: 'com.shcard.smartpay',
    });
    const sms = parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스');

    expect(push.confidence).toBe('low');
    expect(sms.confidence).toBe('high');
  });

  it('가맹점을 못 찾으면 확신이 낮다', () => {
    expect(parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30').confidence).toBe('low');
  });

  it('허용 목록은 카드·은행·간편결제 앱뿐이다', () => {
    expect(ALLOWED_PACKAGES).not.toContain('com.kakao.talk');
    expect(ALLOWED_PACKAGES).not.toContain('com.samsung.android.messaging');
    expect(ALLOWED_PACKAGES).not.toContain('com.google.android.apps.messaging');
    expect(new Set(ALLOWED_PACKAGES).size).toBe(ALLOWED_PACKAGES.length);
    expect(ISSUERS.every((issuer) => issuer.packages.length > 0)).toBe(true);
  });
});

describe('parsePayment — 시각', () => {
  it('문구의 월·일에 받은 해를 붙인다', () => {
    expect(parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스').occurredAt).toBe('2026-12-06T14:30:00');
  });

  it('해가 바뀐 뒤 받은 12월 결제는 작년이다', () => {
    const payment = parse('신한카드(1234)승인 홍*동 12,000원(일시불)12/31 23:58 스타벅스', '2027-01-01T00:01:00');

    expect(payment.occurredAt).toBe('2026-12-31T23:58:00');
  });

  it('시각만 있으면 받은 날에 붙인다', () => {
    const payment = parse('신한카드(1234)승인 홍*동 12,000원(일시불) 14:30 스타벅스', '2026-12-06T14:31:00');

    expect(payment.occurredAt).toBe('2026-12-06T14:30:00');
    expect(payment.timeEstimated).toBe(false);
  });

  it('없는 날짜는 시각으로 읽지 않는다', () => {
    const payment = parse('신한카드(1234)승인 홍*동 12,000원(일시불) 13/45 99:99 스타벅스', '2026-12-06T14:31:00');

    expect(payment.timeEstimated).toBe(true);
  });
});

describe('captureKey', () => {
  const body = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스 누적1,234,567원';

  it('같은 문구는 언제 읽어도 같은 키다', () => {
    expect(parse(body, '2026-12-06T14:31:00').captureKey).toBe(parse(body, '2026-12-09T08:00:00').captureKey);
  });

  it('누적액이 달라도 같은 결제다', () => {
    expect(parse(body).captureKey).toBe(parse(body.replace('1,234,567', '9,999,999')).captureKey);
  });

  it('금액·시각·가맹점·카드가 다르면 다른 키다', () => {
    const key = parse(body).captureKey;

    expect(parse(body.replace('12,000원', '12,100원')).captureKey).not.toBe(key);
    expect(parse(body.replace('14:30', '14:31')).captureKey).not.toBe(key);
    expect(parse(body.replace('스타벅스', '투썸')).captureKey).not.toBe(key);
    expect(parse(body.replace('1234', '5678')).captureKey).not.toBe(key);
  });

  it('서버가 받는 길이를 넘지 않는다', () => {
    const long = parse(`신한카드(1234)승인 홍*동 999,999,999원(일시불)12/06 14:30 ${'가'.repeat(40)}`);

    expect(long.captureKey.length).toBeLessThanOrEqual(100);
    expect(long.captureKey).toMatch(/^[a-z0-9.*A-Z]+$/);
  });

  it('시각 없는 문구를 붙여넣으면 날짜까지만 키에 넣는다', () => {
    const noTime = '[현대카드]-승인\n홍길*님\n1,500원(일시불)\n한빛익스프레스역삼\n누적:354,220원';

    expect(parse(noTime, '2026-12-06T09:00:00').captureKey).toBe(parse(noTime, '2026-12-06T21:00:00').captureKey);
    expect(parse(noTime, '2026-12-06T09:00:00').captureKey).not.toBe(parse(noTime, '2026-12-07T09:00:00').captureKey);
  });

  it('알림으로 받은 시각 없는 문구는 받은 분까지 키에 넣는다', () => {
    const at = (iso: string) =>
      parse('한빛커피에서 4,800원 결제했어요', iso, { sender: 'viva.republica.toss', receivedAtExact: true }).captureKey;

    expect(at('2026-12-06T09:02:10')).toBe(at('2026-12-06T09:02:50'));
    expect(at('2026-12-06T09:02:10')).not.toBe(at('2026-12-06T15:40:00'));
  });

  it('외화 결제도 키가 선다', () => {
    const payment = parse('신한카드(1234)해외승인\nUSD 42.50\n12/06 03:20\nAMAZON MKTPLACE');

    expect(payment.captureKey).toContain('USD4250');
    expect(captureKeyOf(payment, false)).toBe(payment.captureKey);
  });
});

describe('splitMessages', () => {
  const one = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스';
  const two = '신한카드(1234)승인 홍*동 4,500원(일시불)12/06 18:10 한빛편의점';
  const multi = '[Web발신]\nKB국민카드 1*3*\n홍*동님\n12/06 09:30\n2,200원\n햇살편의점역삼점\n누적 97,440원';

  it('빈 줄로 가른다', () => {
    expect(splitMessages(`${one}\n\n${multi}`)).toHaveLength(2);
  });

  it('[Web발신] 으로 가른다', () => {
    expect(splitMessages(`[Web발신]\n${one}\n${multi}`)).toHaveLength(2);
  });

  it('한 줄짜리 문자를 이어 붙였으면 줄마다 가른다', () => {
    expect(splitMessages(`${one}\n${two}`)).toEqual([one, two]);
  });

  it('여러 줄짜리 한 건은 쪼개지 않는다', () => {
    expect(splitMessages(multi)).toHaveLength(1);
  });

  it('빈 글은 0건이다', () => {
    expect(splitMessages(' \n \n')).toEqual([]);
  });
});
