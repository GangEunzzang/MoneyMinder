/**
 * 결제 알림을 읽는 규칙. 코드가 아니라 데이터다 — 카드사가 문구를 바꾸면 여기만 고친다.
 *
 * `confirmed` 는 그 경로의 실제 문구를 고정 입력(parse.fixtures.ts)으로 갖고 있는지다.
 * false 인 경로는 일반 규칙으로 풀리길 기대할 뿐이고, 실기기에서 모은 문구로 확인해야 한다.
 */

export type IssuerId =
  | 'shinhan'
  | 'samsung'
  | 'hyundai'
  | 'kb'
  | 'lotte'
  | 'woori'
  | 'hana'
  | 'nh'
  | 'bc'
  | 'toss'
  | 'kakaopay'
  | 'kakaobank'
  | 'naverpay';

export type IssuerPattern = {
  id: IssuerId;
  /** 결제수단 이름과 맞춰 볼 때 쓰는 짧은 이름. */
  label: string;
  /**
   * 문구 머리의 카드사 표기. 뒤에 카드임을 알리는 글자가 따라올 때만 카드사로 본다 —
   * `하나로마트`·`우리동물병원` 같은 가맹점을 카드사로 읽지 않기 위해서다.
   */
  names: string[];
  /** Android 알림을 띄우는 앱. 카드·은행·간편결제 앱만 적는다. 문자·메신저 앱은 적지 않는다. */
  packages: string[];
  confirmed: { sms: boolean; push: boolean };
};

export const ISSUERS: readonly IssuerPattern[] = [
  {
    id: 'shinhan',
    label: '신한',
    names: ['신한'],
    packages: ['com.shcard.smartpay'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'samsung',
    label: '삼성',
    names: ['삼성'],
    packages: ['net.ib.android.smcard'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'hyundai',
    label: '현대',
    names: ['현대'],
    packages: ['com.hyundaicard.appcard'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'kb',
    label: '국민',
    names: ['KB국민', 'KB\\*', 'KB', '국민'],
    packages: ['com.kbcard.cxh.appcard'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'lotte',
    label: '롯데',
    names: ['롯데'],
    packages: ['com.lcacApp'],
    confirmed: { sms: false, push: false },
  },
  {
    id: 'woori',
    label: '우리',
    names: ['우리'],
    packages: ['com.wooricard.smartapp'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'hana',
    label: '하나',
    names: ['KEB하나', '하나'],
    packages: ['com.hanaskcard.paycla'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'nh',
    label: '농협',
    names: ['NH농협', '농협', 'NH'],
    packages: ['nh.smart.nhallonepay'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'bc',
    label: 'BC',
    names: ['씨티BC', 'BC', '비씨'],
    packages: ['kvp.jjy.MispAndroid320'],
    confirmed: { sms: true, push: false },
  },
  {
    id: 'toss',
    label: '토스',
    names: ['토스뱅크', '토스'],
    packages: ['viva.republica.toss'],
    confirmed: { sms: false, push: false },
  },
  {
    id: 'kakaopay',
    label: '카카오페이',
    names: ['카카오페이'],
    packages: ['com.kakaopay.app'],
    confirmed: { sms: false, push: false },
  },
  {
    id: 'kakaobank',
    label: '카카오뱅크',
    names: ['카카오뱅크'],
    packages: ['com.kakaobank.channel'],
    confirmed: { sms: false, push: false },
  },
  {
    id: 'naverpay',
    label: '네이버페이',
    names: ['네이버페이'],
    packages: ['com.naverfin.payapp'],
    confirmed: { sms: false, push: false },
  },
];

/** 카드사 이름 바로 뒤에 올 수 있는 것. 이게 없으면 가맹점 이름의 일부로 본다. */
export const ISSUER_TAIL =
  '(?=\\s*(?:카드|체크|가족|법인|BC|페이|뱅크|\\(|\\[|\\]|[\\d*]{2,4}(?![\\d,.]*\\s*원)|(?:해외)?승인|취소|결제|$)|\\s+\\S{1,4}님)';

/** 카드사 이름에 붙어 다니는 말. 가맹점을 찾기 전에 카드사 이름과 함께 지운다. */
export const ISSUER_ATTACHED = '(?:가족카드|법인카드|체크카드|카드|체크|가족|법인|BC|페이|뱅크)+';
export const ISSUER_SUFFIX = '(?:\\s*(?:가족카드|법인카드|체크카드|카드|체크|가족|법인|BC|페이|뱅크))*';

/** 결제가 아닌 알림. 하나라도 걸리면 읽지 않는다. */
export const REJECT: readonly { id: string; pattern: string }[] = [
  { id: 'otp', pattern: '인증번호|인증 번호|본인확인|본인 확인|OTP|일회용 비밀번호|비밀번호' },
  { id: 'ad', pattern: '\\(광고\\)|\\[광고\\]|수신거부|무료거부|이벤트|쿠폰|캐시백|혜택|추첨|응모|프로모션' },
  { id: 'declined', pattern: '승인\\s*거절|거절|한도\\s*초과|결제\\s*실패|승인\\s*실패|잔액\\s*부족' },
  { id: 'transfer', pattern: '이체|송금|환전|입금|ATM|현금서비스|카드론' },
  { id: 'billing', pattern: '결제\\s*예정|청구|명세서|결제일|연체|이용대금|출금\\s*예정' },
  { id: 'order', pattern: '주문\\s*완료|배송|발송' },
];

/** 출금은 계좌에서 빠져나간 모든 것이라 결제가 아닐 수 있다. 체크카드 출금만 결제다. */
export const DEBIT_CARD_WITHDRAWAL = '체크카드\\s*출금';
export const PLAIN_WITHDRAWAL = '출금';

/** 홀로 선 「취소」만 취소로 읽는다. 「취소가게」 같은 가맹점 이름 속 글자는 아니다. */
const CANCEL_END = '(?=되|됐|됨|완료|처리|[^가-힣]|$)';
export const BARE_CANCEL = `취소${CANCEL_END}`;
/** 낱말 사이는 같은 줄의 공백만 잇는다. 줄을 넘겨 이으면 「승인 … 취소가게」 가 「승인취소」 로 읽힌다. */
export const CANCEL_WORDS = `(?:승인|결제|매출)[ \\t]*취소${CANCEL_END}|${BARE_CANCEL}`;
export const APPROVAL_WORDS = '해외\\s*승인|승인|결제|사용|체크카드\\s*출금|일시불|할부|\\d{1,2}\\s*개월';

/** 결제 금액이 아닌 숫자. 결제 금액을 찾기 전에 지운다. */
export const NOT_THE_AMOUNT =
  '(?:누적\\s*금액|누적|잔액|잔여\\s*한도|잔여|한도|이용\\s*가능\\s*금액|포인트|적립)\\s*[:：\\-]?\\s*-?[\\d,]+\\s*원?';

export const FOREIGN_CURRENCIES = ['USD', 'US\\$', 'JPY', 'EUR', 'CNY', 'GBP', 'THB', 'VND'] as const;

/** 가맹점 줄이 아닌 것으로 보는 꼬리 문구. 알림톡 하단에 붙는다. */
export const FOOTER_NOISE = '받기|채널|문의|고객센터|바로가기|자세히|http|www\\.|앱에서|확인하기';

/**
 * 앱 푸시의 문장형 문구에서 가맹점에 붙어 나오는 말. 실제 푸시 문구를 모으기 전의 추정이다.
 */
export const SENTENCE_NOISE = '(?:결제\\s*)?(?:되었습니다|됐습니다|됐어요|했어요|했습니다|완료)[.!]?';

export function issuerByPackage(sender: string | null | undefined): IssuerPattern | null {
  if (!sender) return null;

  return ISSUERS.find((issuer) => issuer.packages.includes(sender)) ?? null;
}

/** Android 리스너가 읽어도 되는 앱. 이 목록 밖의 알림은 네이티브에서 버린다. */
export const ALLOWED_PACKAGES: readonly string[] = ISSUERS.flatMap((issuer) => issuer.packages);
