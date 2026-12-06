import type { ImageSourcePropType } from 'react-native';

/**
 * any: 어느 바탕에서도 보인다. ink: 한 가지 색 마크라 글자색으로 칠한다.
 * light · dark: 색을 바꿀 수 없는 마크라 테마와 상관없이 그 바탕에 올린다.
 */
export type MerchantTone = 'any' | 'ink' | 'light' | 'dark';

export type MerchantLogo = { words: readonly string[]; source: ImageSourcePropType; tone: MerchantTone };

/** 앞에 있는 줄이 먼저 맞는다. 「유튜브뮤직」처럼 더 긴 이름을 위에 둔다. */
export const MERCHANT_LOGOS: readonly MerchantLogo[] = [
  { words: ['스타벅스', 'STARBUCKS'], source: require('../../../assets/images/merchants/starbucks.png'), tone: 'light' },
  { words: ['투썸', 'TWOSOME'], source: require('../../../assets/images/merchants/twosome.png'), tone: 'any' },
  { words: ['넷플릭스', 'NETFLIX'], source: require('../../../assets/images/merchants/netflix.png'), tone: 'any' },
  { words: ['유튜브뮤직', 'YOUTUBE MUSIC', 'YOUTUBEMUSIC'], source: require('../../../assets/images/merchants/youtubemusic.png'), tone: 'any' },
  { words: ['유튜브', 'YOUTUBE'], source: require('../../../assets/images/merchants/youtube.png'), tone: 'any' },
  { words: ['스포티파이', 'SPOTIFY'], source: require('../../../assets/images/merchants/spotify.png'), tone: 'any' },
  { words: ['애플뮤직', 'APPLE MUSIC'], source: require('../../../assets/images/merchants/applemusic.png'), tone: 'any' },
  { words: ['애플페이', 'APPLE PAY'], source: require('../../../assets/images/merchants/applepay.png'), tone: 'ink' },
  { words: ['애플코리아', '애플스토어', 'APPLE'], source: require('../../../assets/images/merchants/apple.png'), tone: 'ink' },
  { words: ['구글플레이', 'GOOGLE PLAY', 'GOOGLEPLAY'], source: require('../../../assets/images/merchants/googleplay.png'), tone: 'ink' },
  { words: ['구글페이', 'GOOGLE PAY'], source: require('../../../assets/images/merchants/googlepay.png'), tone: 'any' },
  { words: ['구글', 'GOOGLE'], source: require('../../../assets/images/merchants/google.png'), tone: 'any' },
  { words: ['맥도날드', 'MCDONALD', 'MCDONALDS'], source: require('../../../assets/images/merchants/mcdonalds.png'), tone: 'any' },
  { words: ['버거킹', 'BURGER KING', 'BURGERKING'], source: require('../../../assets/images/merchants/burgerking.png'), tone: 'any' },
  { words: ['네이버', 'NAVER', 'NAVERPAY'], source: require('../../../assets/images/merchants/naver.png'), tone: 'any' },
  { words: ['카카오뱅크', 'KAKAOBANK', 'KAKAO BANK'], source: require('../../../assets/images/merchants/kakaobank.png'), tone: 'ink' },
  { words: ['카카오', 'KAKAO', 'KAKAOPAY', 'KAKAOT'], source: require('../../../assets/images/merchants/kakao.png'), tone: 'dark' },
  { words: ['삼성페이', 'SAMSUNG PAY', 'SAMSUNGPAY'], source: require('../../../assets/images/merchants/samsungpay.png'), tone: 'ink' },
  { words: ['토스페이', '토스뱅크', '토스증권', '비바리퍼블리카', 'TOSS'], source: require('../../../assets/images/merchants/toss.png'), tone: 'any' },
  { words: ['우버', 'UBER'], source: require('../../../assets/images/merchants/uber.png'), tone: 'ink' },
  { words: ['이케아', 'IKEA'], source: require('../../../assets/images/merchants/ikea.png'), tone: 'light' },
  { words: ['나이키', 'NIKE'], source: require('../../../assets/images/merchants/nike.png'), tone: 'ink' },
  { words: ['아디다스', 'ADIDAS'], source: require('../../../assets/images/merchants/adidas.png'), tone: 'ink' },
  { words: ['유니클로', 'UNIQLO'], source: require('../../../assets/images/merchants/uniqlo.png'), tone: 'any' },
  { words: ['자라리테일', 'ZARA'], source: require('../../../assets/images/merchants/zara.png'), tone: 'ink' },
  { words: ['STEAM', 'STEAMGAMES'], source: require('../../../assets/images/merchants/steam.png'), tone: 'ink' },
  { words: ['플레이스테이션', 'PLAYSTATION'], source: require('../../../assets/images/merchants/playstation.png'), tone: 'any' },
  { words: ['에어비앤비', 'AIRBNB'], source: require('../../../assets/images/merchants/airbnb.png'), tone: 'any' },
  { words: ['씨유', 'BGF리테일', 'CU'], source: require('../../../assets/images/merchants/cu.png'), tone: 'any' },
  { words: ['세븐일레븐', '코리아세븐', '7-ELEVEN', '7ELEVEN'], source: require('../../../assets/images/merchants/seveneleven.png'), tone: 'any' },
  { words: ['지에스25', 'GS25'], source: require('../../../assets/images/merchants/gs25.png'), tone: 'any' },
  { words: ['유플러스', 'LG U+', 'LGU+'], source: require('../../../assets/images/merchants/lguplus.png'), tone: 'any' },
  { words: ['농협', 'NH'], source: require('../../../assets/images/merchants/nh.png'), tone: 'any' },
  { words: ['비씨카드', 'BC카드', 'BC'], source: require('../../../assets/images/merchants/bc.png'), tone: 'any' },
  { words: ['다이소', 'DAISO'], source: require('../../../assets/images/merchants/daiso.png'), tone: 'any' },
  { words: ['국민카드', '국민은행', 'KB국민', 'KB카드', 'KB'], source: require('../../../assets/images/merchants/kb.png'), tone: 'any' },
  { words: ['우리카드', '우리은행', '우리금융', 'WOORI'], source: require('../../../assets/images/merchants/woori.png'), tone: 'any' },
  { words: ['케이티', 'KT'], source: require('../../../assets/images/merchants/kt.png'), tone: 'light' },
  { words: ['티빙', 'TVING'], source: require('../../../assets/images/merchants/tving.png'), tone: 'any' },
];
