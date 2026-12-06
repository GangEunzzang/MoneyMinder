import type { ImageSourcePropType } from 'react-native';

import { CATEGORY_TINTS } from '@/entities/category/model';

import { MERCHANT_LOGOS, type MerchantLogo } from './merchantLogos';

export { MERCHANT_LOGOS, type MerchantLogo };

const CORPORATE = /^(\(주\)|㈜|주식회사|\(유\)|유한회사)/;
const LETTER = /[가-힣A-Za-z0-9]/;

function normalize(name: string): string {
  return name.replace(/\s+/g, '').toUpperCase();
}

const ASCII_WORD = /^[\x20-\x7E]+$/;

/** 영문 낱말은 앞뒤가 글자로 이어지면 안 맞는다. 「CU」가 「CUSTOM」에, 「APPLE」이 「PINEAPPLE」에 걸리지 않게 한다. */
function hasWord(name: string, upper: string, word: string): boolean {
  if (!ASCII_WORD.test(word)) return name.includes(normalize(word));

  const escaped = word.toUpperCase().replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');

  return new RegExp(`(?<![A-Z0-9&])${escaped}(?![A-Z0-9&])`).test(upper);
}

function stripCorporate(name: string): string {
  let rest = name.trim();

  while (CORPORATE.test(rest)) rest = rest.replace(CORPORATE, '').trim();

  return rest;
}

export function findMerchant<T extends Pick<MerchantLogo, 'words'>>(merchant: string, logos: readonly T[]): T | null {
  const name = normalize(merchant);
  if (!name) return null;

  const upper = merchant.toUpperCase();

  return logos.find((l) => l.words.some((w) => hasWord(name, upper, w))) ?? null;
}

export function findMerchantLogo(
  merchant: string,
  logos: readonly Pick<MerchantLogo, 'words' | 'source'>[] = MERCHANT_LOGOS,
): ImageSourcePropType | null {
  return findMerchant(merchant, logos)?.source ?? null;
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
