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
const JOINS = /[가-힣A-Za-z0-9]/;

/** 영문 낱말은 앞뒤가 글자로 이어지면 안 맞는다. 「CU」가 「CUSTOM」에, 「APPLE」이 「PINEAPPLE」에 걸리지 않게 한다. */
function hasAsciiWord(upper: string, word: string): boolean {
  const escaped = word.toUpperCase().replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');

  return new RegExp(`(?<![A-Z0-9&])${escaped}(?![A-Z0-9&])`).test(upper);
}

type Compact = { text: string; starts: boolean[] };

/** 띄어쓰기를 뺀 이름과, 글자마다 「앞 글자에서 이어지지 않는 자리인가」. */
function compact(name: string): Compact {
  const starts: boolean[] = [];
  let text = '';
  let previous = '';

  for (const ch of name) {
    if (!/\s/.test(ch)) {
      text += ch.toUpperCase();
      for (let i = starts.length; i < text.length; i += 1) starts.push(!JOINS.test(previous));
    }
    previous = ch;
  }

  return { text, starts };
}

/**
 * 한글 낱말은 이름이나 낱말의 첫머리에서만 맞는다. 「하이마트」는 「이마트」가 아니다.
 * 「스타 벅스」처럼 낱말 안의 띄어쓰기는 무시한다.
 */
function hasKoreanWord({ text, starts }: Compact, word: string): boolean {
  const target = normalize(word);

  for (let at = text.indexOf(target); at >= 0; at = text.indexOf(target, at + 1)) {
    if (starts[at]) return true;
  }

  return false;
}

function stripCorporate(name: string): string {
  let rest = name.trim();

  while (CORPORATE.test(rest)) rest = rest.replace(CORPORATE, '').trim();

  return rest;
}

/** 여러 브랜드가 맞으면 가장 긴 낱말이 이긴다. 「이마트24」는 「이마트」가 아니다. */
export function findMerchant<T extends Pick<MerchantLogo, 'words'>>(merchant: string, logos: readonly T[]): T | null {
  const name = stripCorporate(merchant);
  if (!normalize(name)) return null;

  const upper = name.toUpperCase();
  const packed = compact(name);
  let best: T | null = null;
  let bestLength = 0;

  for (const logo of logos) {
    for (const word of logo.words) {
      const length = normalize(word).length;
      if (length <= bestLength) continue;

      if (ASCII_WORD.test(word) ? hasAsciiWord(upper, word) : hasKoreanWord(packed, word)) {
        best = logo;
        bestLength = length;
      }
    }
  }

  return best;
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
