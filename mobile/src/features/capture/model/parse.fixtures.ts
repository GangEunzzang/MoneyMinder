import type { IssuerId } from './patterns';

/**
 * 파서의 고정 입력. 형식(줄 순서·구분자·괄호·공백)은 출처의 문구 그대로 두고,
 * 이름·카드 끝자리·가맹점·금액은 가짜로 바꿨다.
 *
 * 출처
 *  K — kakao/credit-card-sms-parser 테스트 (BSD-3, 2015~2016 문구)
 *      https://github.com/kakao/credit-card-sms-parser/blob/master/test/test_credit_card_sms_parser.rb
 *  D — boeing00/dulssencard 회귀 코퍼스 (2026 실측을 익명화한 것)
 *      https://github.com/boeing00/dulssencard/tree/main/app/src/test/resources/corpus
 *  I — Giheon-Jeon/card-recommend 이슈 #114 의 예시
 *      https://github.com/Giheon-Jeon/card-recommend/issues/114
 *  P — push-log.com 의 카드 앱 푸시 예시 (2026 수집, iPhone 단축어 알림 트리거가 넘기는 제목 + 본문)
 *      https://www.push-log.com/tags/card
 *  G — 출처 없음. 일반 규칙이 풀어내길 기대하는 추정 문구다. 실기기 수집 전에는 믿지 않는다.
 */
export type Fixture = {
  id: string;
  source: 'K' | 'D' | 'I' | 'P' | 'G';
  sender?: string;
  title?: string;
  body: string;
  /** 받은 시각. 문구의 월·일에 해를 붙이는 기준이다. */
  receivedAt: string;
  expect: {
    issuer: IssuerId;
    kind?: 'approval' | 'cancel';
    amount: number | null;
    merchant: string;
    cardSuffix?: string | null;
    occurredAt?: string;
    timeEstimated?: boolean;
    installmentMonths?: number;
    foreign?: { currency: string; amount: number };
    confidence?: 'high' | 'low';
  };
};

export const PAYMENTS: readonly Fixture[] = [
  {
    id: 'shinhan-sms-one-line',
    source: 'K',
    body: '[Web발신]\n신한카드승인 홍*동(1*3*) 04/27 21:31 (일시불)39,500원 (주)한빛상사 누적688,800원',
    receivedAt: '2026-04-27T21:32:00',
    expect: {
      issuer: 'shinhan',
      kind: 'approval',
      amount: 39_500,
      merchant: '(주)한빛상사',
      cardSuffix: '1*3*',
      occurredAt: '2026-04-27T21:31:00',
      timeEstimated: false,
      confidence: 'high',
    },
  },
  {
    id: 'shinhan-sms-suffix-first',
    source: 'I',
    body: '신한카드(1234)승인 홍*동 12,000원(일시불)10/28 14:30 스타벅스 누적1,234,567원',
    receivedAt: '2026-10-28T14:31:00',
    expect: {
      issuer: 'shinhan',
      amount: 12_000,
      merchant: '스타벅스',
      cardSuffix: '1234',
      occurredAt: '2026-10-28T14:30:00',
    },
  },
  {
    id: 'shinhan-sms-overseas',
    source: 'D',
    body: '신한카드(1234)해외승인\nUSD 42.50\n09/07 03:20\nAMAZON MKTPLACE',
    receivedAt: '2026-09-07T03:21:00',
    expect: {
      issuer: 'shinhan',
      amount: null,
      foreign: { currency: 'USD', amount: 42.5 },
      merchant: 'AMAZON MKTPLACE',
      cardSuffix: '1234',
      confidence: 'low',
    },
  },
  {
    id: 'kb-sms-multiline',
    source: 'K',
    body: '[Web발신]\nKB국민카드 1*3*\n홍*동님\n03/25 09:30\n2,200원\n햇살편의점역삼점\n누적 97,440원',
    receivedAt: '2026-03-25T09:31:00',
    expect: {
      issuer: 'kb',
      kind: 'approval',
      amount: 2_200,
      merchant: '햇살편의점역삼점',
      cardSuffix: '1*3*',
      occurredAt: '2026-03-25T09:30:00',
    },
  },
  {
    id: 'kb-sms-one-line',
    source: 'I',
    body: '[Web발신] KB국민카드1*3*승인 홍*동 4,500원 일시불 10/28 09:12 GS25역삼점 누적 523,000원',
    receivedAt: '2026-10-28T09:13:00',
    expect: { issuer: 'kb', amount: 4_500, merchant: 'GS25역삼점', cardSuffix: '1*3*' },
  },
  {
    id: 'kb-sms-check-used',
    source: 'K',
    body: '[Web발신]\nKB국민체크(1*3*)\n***님\n04/24 12:13\n20,000원\n한빛식당역삼점 사용',
    receivedAt: '2026-04-24T12:14:00',
    expect: { issuer: 'kb', amount: 20_000, merchant: '한빛식당역삼점', cardSuffix: '1*3*' },
  },
  {
    id: 'kb-sms-check-two-digit',
    source: 'K',
    body: '[Web발신]\nKB국민체크(17)\n홍*동님\n04/30 22:34\n87,000원\n푸른　역삼점 사용',
    receivedAt: '2026-04-30T22:35:00',
    expect: { issuer: 'kb', amount: 87_000, merchant: '푸른 역삼점', cardSuffix: null },
  },
  {
    id: 'kb-sms-debit-withdrawal',
    source: 'K',
    body: '[Web발신]\n[KB]05/17 12:33\n123456**789\n햇살할인마트\n체크카드출금\n4,350\n잔액3,172,018',
    receivedAt: '2026-05-17T12:34:00',
    expect: {
      issuer: 'kb',
      kind: 'approval',
      amount: 4_350,
      merchant: '햇살할인마트',
      cardSuffix: null,
      occurredAt: '2026-05-17T12:33:00',
    },
  },
  {
    id: 'kb-sms-cancel',
    source: 'K',
    body: '[Web발신]\nKB*카드\n홍길동님\n05/29 20:52\n320,000원\n우리사랑동물병원 취소\n누적 560,060원',
    receivedAt: '2026-05-29T20:53:00',
    expect: { issuer: 'kb', kind: 'cancel', amount: 320_000, merchant: '우리사랑동물병원' },
  },
  {
    id: 'kb-sms-overseas',
    source: 'K',
    body: '[Web발신]\nKB국민카드\n홍*동님\n10/16 04:39\n475.54(US$)\n미국   GOOGLE * 승인',
    receivedAt: '2026-10-16T04:40:00',
    expect: {
      issuer: 'kb',
      amount: null,
      foreign: { currency: 'USD', amount: 475.54 },
      merchant: '미국 GOOGLE',
      confidence: 'low',
    },
  },
  {
    id: 'samsung-sms-suffix-after-word',
    source: 'K',
    body: '[Web발신]\n삼성가족카드승인5678\n03/24 18:45\n10,000원\n일시불\n한빛우동',
    receivedAt: '2026-03-24T18:46:00',
    expect: { issuer: 'samsung', amount: 10_000, merchant: '한빛우동', cardSuffix: '5678' },
  },
  {
    id: 'samsung-kakao-family-suffix',
    source: 'D',
    title: '삼성카드',
    body: '삼성가족2468승인 홍*동\n54,000원 일시불\n09/07 11:04\n(주)한빛상사',
    receivedAt: '2026-09-07T11:05:00',
    expect: {
      issuer: 'samsung',
      amount: 54_000,
      merchant: '(주)한빛상사',
      cardSuffix: '2468',
      occurredAt: '2026-09-07T11:04:00',
    },
  },
  {
    id: 'samsung-sms-corporate-no-direction-word',
    source: 'K',
    body: '[Web발신]\n홍*동님\n삼성법인4321\n04/22 19:56\n한빛찌개\n16,000원\n일시불\n잔액\n4,968,160원',
    receivedAt: '2026-04-22T19:57:00',
    expect: { issuer: 'samsung', kind: 'approval', amount: 16_000, merchant: '한빛찌개', cardSuffix: '4321' },
  },
  {
    id: 'hyundai-sms-no-timestamp',
    source: 'D',
    body: '[Web발신]\n[현대카드]-승인\n홍길*님\n1,500원(일시불)\n한빛익스프레스역삼\n누적:354,220원',
    receivedAt: '2026-09-08T12:30:00',
    expect: {
      issuer: 'hyundai',
      amount: 1_500,
      merchant: '한빛익스프레스역삼',
      cardSuffix: null,
      occurredAt: '2026-09-08T12:30:00',
      timeEstimated: true,
      confidence: 'high',
    },
  },
  {
    id: 'hyundai-sms-merchant-with-symbol',
    source: 'K',
    body: '[Web발신]\n[현대카드]-승인\n홍길*님\n699,200원(일시불)\nBSP한빛항공(￦)\n누적:844,350원',
    receivedAt: '2026-09-08T12:30:00',
    expect: { issuer: 'hyundai', amount: 699_200, merchant: 'BSP한빛항공(￦)' },
  },
  {
    id: 'hana-sms-slashes',
    source: 'K',
    body: '[Web발신]\n하나(1*3*)홍*동님 04/06 15:26 씨유역삼 일시불/3,500원/누적-4,645원',
    receivedAt: '2026-04-06T15:27:00',
    expect: {
      issuer: 'hana',
      amount: 3_500,
      merchant: '씨유역삼',
      cardSuffix: '1*3*',
      occurredAt: '2026-04-06T15:26:00',
    },
  },
  {
    id: 'hana-sms-keb-three-lines',
    source: 'K',
    body: '[Web발신]\nKEB하나 홍길*님 1*3*\n일시불 30,000원\n(주)한빛 03/23 09:58\n누적 2,368,397원',
    receivedAt: '2026-03-23T10:00:00',
    expect: { issuer: 'hana', amount: 30_000, merchant: '(주)한빛', cardSuffix: '1*3*' },
  },
  {
    id: 'hana-sms-keb-one-line-open-paren',
    source: 'K',
    body: '[Web발신]\nKEB하나  홍길*님 1*3* 일시불     10,000원 롯데쇼핑( 04/18 18:49',
    receivedAt: '2026-04-18T18:50:00',
    expect: { issuer: 'hana', amount: 10_000, merchant: '롯데쇼핑', cardSuffix: '1*3*' },
  },
  {
    id: 'woori-kakao-fullwidth-space',
    source: 'D',
    sender: undefined,
    title: '우리카드',
    body: '[우리카드 이용 안내]\n우리(4321)승인\n홍*동님\n16,000원 일시불\n09/07 21:18\n푸른들컨트리클럽　주식\n누적1,234,567원\n채널 추가하고 이 채널의 마케팅 메시지 등을 카카오톡으로 받기',
    receivedAt: '2026-09-07T21:19:00',
    expect: {
      issuer: 'woori',
      amount: 16_000,
      merchant: '푸른들컨트리클럽 주식',
      cardSuffix: '4321',
      occurredAt: '2026-09-07T21:18:00',
    },
  },
  {
    id: 'nh-sms-nonghyup-bc',
    source: 'K',
    body: '[Web발신]\n농협BC(1*3*)홍*동님.\n04/14 11:51.\n일시불81,400원.\n누적금액679,780원.\n버거킹 역삼한빛점',
    receivedAt: '2026-04-14T11:52:00',
    expect: { issuer: 'nh', amount: 81_400, merchant: '버거킹 역삼한빛점', cardSuffix: '1*3*' },
  },
  {
    id: 'bc-sms-citi-header-tag',
    source: 'K',
    body: '[체크.승인]\n22,000원\n씨티BC(1*3*)홍*동님\n01/23 12:34\n한빛식당',
    receivedAt: '2026-01-23T12:35:00',
    expect: { issuer: 'bc', amount: 22_000, merchant: '한빛식당', cardSuffix: '1*3*' },
  },
  {
    id: 'lotte-sms-guess',
    source: 'G',
    body: '[Web발신]\n롯데카드(1*3*) 승인 홍*동님 8,900원 일시불 12/06 12:10 한빛김밥',
    receivedAt: '2026-12-06T12:11:00',
    expect: { issuer: 'lotte', amount: 8_900, merchant: '한빛김밥', cardSuffix: '1*3*', confidence: 'low' },
  },
  {
    id: 'installment-three-months',
    source: 'G',
    body: '신한카드(1234)승인 홍*동 360,000원(3개월)12/06 15:02 한빛가전 누적1,594,567원',
    receivedAt: '2026-12-06T15:03:00',
    expect: { issuer: 'shinhan', amount: 360_000, merchant: '한빛가전', installmentMonths: 3 },
  },
  {
    id: 'kb-pay-push-amount-in-title',
    source: 'P',
    title: '17,000원 결제',
    body: 'KB국민카드 ⎸ 한빛스트리밍서비스(일시불)',
    receivedAt: '2026-12-16T21:00:00',
    expect: { issuer: 'kb', kind: 'approval', amount: 17_000, merchant: '한빛스트리밍서비스', timeEstimated: true },
  },
  {
    id: 'hyundai-push-card-name-before-issuer',
    source: 'P',
    title: '현대카드',
    body: '홍길동 님, 배민현대카드 승인 9,200원 일시불, 3/1 18:30 한빛생활산업 누적287,514원',
    receivedAt: '2026-03-01T18:31:00',
    expect: { issuer: 'hyundai', amount: 9_200, merchant: '한빛생활산업', occurredAt: '2026-03-01T18:30:00' },
  },
  {
    id: 'toss-push-shortcut-app-hint',
    source: 'G',
    sender: 'viva.republica.toss',
    body: '한빛커피에서 4,800원 결제했어요',
    receivedAt: '2026-12-06T09:02:00',
    expect: { issuer: 'toss', amount: 4_800, merchant: '한빛커피', timeEstimated: true },
  },
  {
    id: 'toss-push-guess',
    source: 'G',
    sender: 'viva.republica.toss',
    title: '토스뱅크 체크카드',
    body: '한빛커피에서 4,800원 결제했어요',
    receivedAt: '2026-12-06T09:02:00',
    expect: {
      issuer: 'toss',
      amount: 4_800,
      merchant: '한빛커피',
      occurredAt: '2026-12-06T09:02:00',
      timeEstimated: true,
      confidence: 'low',
    },
  },
  {
    id: 'kakaopay-push-guess',
    source: 'G',
    sender: 'com.kakaopay.app',
    title: '카카오페이',
    body: '결제 완료\n한빛마트 12,300원',
    receivedAt: '2026-12-06T19:40:00',
    expect: { issuer: 'kakaopay', amount: 12_300, merchant: '한빛마트', confidence: 'low' },
  },
  {
    id: 'shinhan-push-guess',
    source: 'G',
    sender: 'com.shcard.smartpay',
    title: '신한카드 승인',
    body: '홍*동님 12,000원 일시불 12/06 14:30 스타벅스',
    receivedAt: '2026-12-06T14:30:20',
    expect: {
      issuer: 'shinhan',
      amount: 12_000,
      merchant: '스타벅스',
      occurredAt: '2026-12-06T14:30:00',
      confidence: 'low',
    },
  },
];

/** 결제가 아니라 읽으면 안 되는 문구. */
export const NOT_PAYMENTS: readonly { id: string; source: 'D' | 'K' | 'G'; sender?: string; title?: string; body: string }[] = [
  { id: 'otp', source: 'G', body: '[Web발신]\n[신한카드] 인증번호 [123456]를 입력해 주세요.' },
  { id: 'otp-with-amount', source: 'G', body: '[KB국민카드] 12,000원 결제 본인확인 인증번호 482913' },
  { id: 'ad', source: 'G', body: '(광고)[현대카드] 홍길동님 12월 이벤트! 5만원 결제 시 5,000원 캐시백\n무료거부 0801234567' },
  {
    id: 'ad-push-without-marker',
    source: 'G',
    sender: 'com.shcard.smartpay',
    title: '신한 SOL페이',
    body: '지금 결제하면 3,000원 캐시백 이벤트',
  },
  { id: 'declined', source: 'G', body: '[Web발신]\n신한카드(1234) 승인거절 홍*동 50,000원 한도초과 12/06 10:00 한빛마트' },
  { id: 'fx-exchange', source: 'D', title: '우리카드', body: '우리카드\n환전주머니 자동\n5,000,000원\n09/08 11:00' },
  { id: 'transfer-with-card-name', source: 'D', body: '우리카드 승인\n계좌이체\n500,000원\n09/08 15:02' },
  { id: 'remittance', source: 'D', body: '우리카드 승인\n송금\n500,000원\n09/08 15:02' },
  { id: 'bank-deposit', source: 'G', body: '[Web발신]\n[KB]12/06 09:00\n123456**789\n홍길동\n입금\n2,500,000\n잔액3,172,018' },
  { id: 'bank-withdrawal', source: 'G', body: '[Web발신]\n[KB]12/06 09:00\n123456**789\n관리비\n출금\n150,000\n잔액3,022,018' },
  { id: 'billing-notice', source: 'G', body: '[삼성카드] 홍*동님 12월 결제예정금액 1,234,560원 결제일 12/14' },
  { id: 'shop-order', source: 'K', body: '[Web발신]\n[SSG.COM 주문완료]\n▶상품명:한빛콜라 1.8L*12...\n▶결제금액:28,680원' },
  { id: 'no-issuer', source: 'G', body: '한빛식당 12,000원 결제 12/06 12:30' },
  { id: 'issuer-word-inside-merchant', source: 'G', body: '하나로마트 영수증 12,000원 12/06 12:30' },
  { id: 'card-name-only', source: 'G', body: '신한카드 홍*동님 50,000원 한도 상향 안내' },
  { id: 'empty', source: 'G', body: '   ' },
];
