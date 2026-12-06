import type { ImageSourcePropType } from 'react-native';

import { CATEGORY_TINTS } from '@/entities/category/model';

export type MerchantLogo = { words: readonly string[]; source: ImageSourcePropType };

/** 가맹점 로고 표. words 중 하나가 결제처 이름에 들어 있으면 그 로고를 쓴다. */
export const MERCHANT_LOGOS: readonly MerchantLogo[] = [];

const CORPORATE = /^(\(주\)|㈜|주식회사|\(유\)|유한회사)/;
const LETTER = /[가-힣A-Za-z0-9]/;

function normalize(name: string): string {
  return name.replace(/\s+/g, '').toUpperCase();
}

function stripCorporate(name: string): string {
  let rest = name.trim();

  while (CORPORATE.test(rest)) rest = rest.replace(CORPORATE, '').trim();

  return rest;
}

export function findMerchantLogo(
  merchant: string,
  logos: readonly MerchantLogo[] = MERCHANT_LOGOS,
): ImageSourcePropType | null {
  const name = normalize(merchant);
  if (!name) return null;

  return logos.find((l) => l.words.some((w) => name.includes(normalize(w))))?.source ?? null;
}

export function merchantLetter(merchant: string): string | null {
  const letter = stripCorporate(merchant).match(LETTER)?.[0];

  return letter ? letter.toUpperCase() : null;
}

/** 같은 결제처는 언제나 같은 색이다. 색은 카테고리가 쓰는 조합에서만 고른다. */
export function merchantTint(merchant: string) {
  const name = normalize(stripCorporate(merchant));
  let hash = 0;

  for (const ch of name) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) % 1_000_003;

  return CATEGORY_TINTS[hash % CATEGORY_TINTS.length];
}
