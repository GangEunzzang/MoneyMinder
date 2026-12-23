import { ALL_TINTS, type ColorName, softOf } from '@/shared/theme/tokens';

/** shared/ui/icons 의 아이콘 키. 화면은 이 키로 아이콘을 고른다. */
export type IconKey =
  | 'cafe'
  | 'utensils'
  | 'bus'
  | 'bag'
  | 'repeat'
  | 'wallet'
  | 'tv'
  | 'film'
  | 'health'
  | 'book'
  | 'house'
  | 'phone'
  | 'scissors'
  | 'plane';

export type Category = {
  id: string;
  label: string;
  icon: IconKey;
  tint: ColorName;
  tintSoft: ColorName;
  /** 수입 카테고리는 지출 목록·통계에서 빠진다. */
  income?: boolean;
  /** 답을 잃고 다시 올려도 하나만 생기게 하는 키. 이 폰에서 만든 것에만 있다. */
  clientKey?: string;
};

/** 카테고리를 만들 때 고를 수 있는 색. 팔레트에서 서로 구분되는 것만 골랐다. */
export const CATEGORY_TINTS: { tint: ColorName; tintSoft: ColorName }[] = [
  { tint: 'violet', tintSoft: 'violetSoft' },
  { tint: 'peach', tintSoft: 'peachSoft' },
  { tint: 'mint', tintSoft: 'mintSoft' },
  { tint: 'red', tintSoft: 'redSoft' },
  { tint: 'violetDeep', tintSoft: 'violetSoft' },
  { tint: 'smoke', tintSoft: 'surface2' },
];

/** 화면 읽기 프로그램이 읽는 이름. 아이콘 · 색 키는 영어 코드라 그대로 읽히면 뜻을 모른다. */
export const ICON_NAME: Record<IconKey, string> = {
  cafe: '커피',
  utensils: '수저',
  bus: '버스',
  bag: '쇼핑백',
  repeat: '반복',
  wallet: '지갑',
  tv: '텔레비전',
  film: '영화',
  health: '하트',
  book: '책',
  house: '집',
  phone: '휴대폰',
  scissors: '가위',
  plane: '비행기',
};

export const TINT_NAME: Partial<Record<ColorName, string>> = {
  violet: '보라',
  violetDeep: '진한 보라',
  peach: '주황',
  mint: '초록',
  red: '빨강',
  smoke: '회색',
  mist: '회색',
};

export const CATEGORY_ICONS: IconKey[] = [
  'utensils',
  'cafe',
  'bus',
  'bag',
  'film',
  'health',
  'book',
  'house',
  'phone',
  'scissors',
  'plane',
  'tv',
  'repeat',
  'wallet',
];

/** 첫 실행 시드. 사용자가 지우거나 이름을 바꿀 수 있다. */
export const SEED_CATEGORIES: readonly Category[] = [
  { id: 'food', label: '식비', icon: 'utensils', tint: 'violet', tintSoft: 'violetSoft' },
  { id: 'cafe', label: '카페·간식', icon: 'cafe', tint: 'peach', tintSoft: 'peachSoft' },
  { id: 'transport', label: '교통', icon: 'bus', tint: 'mint', tintSoft: 'mintSoft' },
  { id: 'shopping', label: '쇼핑', icon: 'bag', tint: 'violetDeep', tintSoft: 'violetSoft' },
  { id: 'culture', label: '문화', icon: 'film', tint: 'violet', tintSoft: 'violetSoft' },
  { id: 'health', label: '의료', icon: 'health', tint: 'red', tintSoft: 'redSoft' },
  { id: 'education', label: '교육', icon: 'book', tint: 'mint', tintSoft: 'mintSoft' },
  { id: 'living', label: '생활', icon: 'house', tint: 'peach', tintSoft: 'peachSoft' },
  { id: 'telecom', label: '통신', icon: 'phone', tint: 'violetDeep', tintSoft: 'violetSoft' },
  { id: 'beauty', label: '미용', icon: 'scissors', tint: 'violet', tintSoft: 'violetSoft' },
  { id: 'travel', label: '여행', icon: 'plane', tint: 'mint', tintSoft: 'mintSoft' },
  { id: 'subscription', label: '구독', icon: 'tv', tint: 'violetDeep', tintSoft: 'violetSoft' },
  { id: 'salary', label: '수입', icon: 'wallet', tint: 'mint', tintSoft: 'mintSoft', income: true },
  { id: 'etc', label: '기타', icon: 'wallet', tint: 'smoke', tintSoft: 'surface2' },
] as const;

/** 지워진 카테고리를 참조하는 옛 기록이 화면을 깨뜨리지 않도록 여기로 떨어뜨린다. */
export const FALLBACK: Category = {
  id: 'etc',
  label: '기타',
  icon: 'wallet',
  tint: 'smoke',
  tintSoft: 'surface2',
};

export function findCategory(list: readonly Category[], id: string): Category {
  return list.find((c) => c.id === id) ?? FALLBACK;
}

export function expenseCategories(list: readonly Category[]): Category[] {
  return list.filter((c) => !c.income);
}

export function incomeCategories(list: readonly Category[]): Category[] {
  return list.filter((c) => c.income || c.id === 'etc');
}

export const TINT_CHOICES: ColorName[] = ALL_TINTS;

export function tintPair(tint: ColorName): { tint: ColorName; tintSoft: ColorName } {
  return CATEGORY_TINTS.find((t) => t.tint === tint) ?? { tint, tintSoft: softOf(tint) };
}
