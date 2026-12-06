import { CATEGORY_TINTS } from '@/entities/category/model';

import { findMerchantLogo, merchantLetter, merchantTint, MERCHANT_LOGOS } from './merchantMark';

describe('merchantLetter', () => {
  it.each([
    ['스타벅스 강남점', '스'],
    ['coupang', 'C'],
    ['(주)이마트', '이'],
    ['주식회사 아성다이소', '아'],
    ['㈜ 우아한형제들', '우'],
    ['  7-ELEVEN', '7'],
    ['🍕 피자스쿨', '피'],
    ['*네이버페이', '네'],
  ])('%s → %s', (name, letter) => {
    expect(merchantLetter(name)).toBe(letter);
  });

  it.each(['', '   ', '🍕', '***', '(주)'])('글자가 없으면 null: "%s"', (name) => {
    expect(merchantLetter(name)).toBeNull();
  });
});

describe('merchantTint', () => {
  it('같은 결제처는 같은 색을 받는다', () => {
    expect(merchantTint('스타벅스')).toBe(merchantTint('스타벅스'));
    expect(merchantTint('(주)이마트')).toBe(merchantTint('이마트'));
    expect(merchantTint('Coupang')).toBe(merchantTint('COUPANG'));
  });

  it('카테고리 색 조합 안에서만 고른다', () => {
    for (const name of ['스타벅스', '쿠팡', '이마트', 'GS25', '넷플릭스', '올리브영']) {
      expect(CATEGORY_TINTS).toContain(merchantTint(name));
    }
  });
});

describe('findMerchantLogo', () => {
  const source = { uri: 'test://logo' };
  const logos = [{ words: ['스타벅스', 'STARBUCKS'], source }];

  it('이름에 낱말이 들어 있으면 로고를 준다', () => {
    expect(findMerchantLogo('스타벅스 강남점', logos)).toBe(source);
    expect(findMerchantLogo('starbucks coffee', logos)).toBe(source);
    expect(findMerchantLogo('스타 벅스', logos)).toBe(source);
  });

  it('없는 결제처와 빈 이름은 null', () => {
    expect(findMerchantLogo('이디야', logos)).toBeNull();
    expect(findMerchantLogo('', logos)).toBeNull();
  });

  it('로고 표는 비어 있다', () => {
    expect(MERCHANT_LOGOS).toHaveLength(0);
    expect(findMerchantLogo('스타벅스')).toBeNull();
  });
});
