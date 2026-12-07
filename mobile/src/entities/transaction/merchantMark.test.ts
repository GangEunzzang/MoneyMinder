import { CATEGORY_TINTS } from '@/entities/category/model';

import { findMerchant, findMerchantLogo, merchantLetter, merchantTint, MERCHANT_LOGOS } from './merchantMark';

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

  it('영문 낱말은 다른 낱말의 일부일 때 맞지 않는다', () => {
    const cu = { uri: 'test://cu' };
    const short = [{ words: ['CU', 'APPLE'], source: cu }];

    expect(findMerchantLogo('CU 역삼점', short)).toBe(cu);
    expect(findMerchantLogo('cu역삼점', short)).toBe(cu);
    expect(findMerchantLogo('CUSTOM COFFEE', short)).toBeNull();
    expect(findMerchantLogo('PINEAPPLE', short)).toBeNull();
    expect(findMerchantLogo('APPLE.COM/BILL', short)).toBe(cu);
  });

  it('& 로 이어진 다른 회사 이름에는 맞지 않는다', () => {
    const kt = { uri: 'test://kt' };
    const short = [{ words: ['KT'], source: kt }];

    expect(findMerchantLogo('KT 통신요금', short)).toBe(kt);
    expect(findMerchantLogo('KT&G 상상마당', short)).toBeNull();
    expect(findMerchantLogo('KTX 승차권', short)).toBeNull();
  });
});

describe('MERCHANT_LOGOS', () => {
  const logo = (name: string) => findMerchantLogo(name);

  it('자주 쓰는 결제처를 찾는다', () => {
    expect(logo('스타벅스코리아')).not.toBeNull();
    expect(logo('(주)비지에프리테일 CU 강남점')).not.toBeNull();
    expect(logo('GS25 역삼점')).not.toBeNull();
    expect(logo('NETFLIX.COM')).not.toBeNull();
    expect(logo('NH농협카드')).not.toBeNull();
  });

  it('더 긴 이름이 먼저 맞는다', () => {
    expect(logo('유튜브뮤직')).not.toBe(logo('유튜브프리미엄'));
    expect(logo('GOOGLE PLAY')).not.toBe(logo('GOOGLE'));
  });

  it('비슷한 글자가 든 다른 가게에는 붙지 않는다', () => {
    expect(logo('이삭토스트')).toBeNull();
    expect(logo('애플망고빙수')).toBeNull();
    expect(logo('동네 미용실')).toBeNull();
  });

  it('새로 넣은 한국 결제처를 찾는다', () => {
    expect(logo('아성다이소 강남점')).not.toBeNull();
    expect(logo('KB국민카드')).toBe(logo('국민은행'));
    expect(logo('우리카드')).not.toBeNull();
    expect(logo('KT 통신요금 자동납부')).not.toBeNull();
    expect(logo('티빙 정기결제')).not.toBeNull();
    expect(logo('카카오뱅크')).not.toBe(logo('카카오페이'));
  });

  it('짧은 낱말은 다른 가게에 붙지 않는다', () => {
    expect(logo('KT&G')).toBeNull();
    expect(logo('우리집밥상')).toBeNull();
    expect(logo('KBS 수신료')).toBeNull();
  });

  it('바탕을 가리는 마크만 정해진 바탕을 쓴다', () => {
    const tone = (name: string) => findMerchant(name, MERCHANT_LOGOS)?.tone;

    expect(tone('넷플릭스')).toBe('any');
    expect(tone('APPLE.COM/BILL')).toBe('ink');
    expect(tone('우버 택시')).toBe('ink');
    expect(tone('카카오뱅크')).toBe('ink');
    expect(tone('카카오톡 선물하기')).toBe('dark');
    expect(tone('쿠팡')).toBe('full');
    expect(tone('쏘카')).toBe('any');
    expect(tone('스타벅스 강남점')).toBe('light');
    expect(tone('KT 통신요금')).toBe('light');
  });

  it('이름이 겹치는 한국 결제처를 서로 가른다', () => {
    const all = [
      ['쿠팡', '쿠팡이츠', '쿠팡플레이'],
      ['이마트 성수점', '이마트24 역삼점', 'SSG.COM'],
      ['신한카드', '신한은행'],
      ['롯데마트 잠실점', '롯데리아 강남점', '롯데카드', '롯데시네마', '롯데ON'],
      ['카카오', '카카오페이', '카카오페이지', '카카오T 택시', '카카오뱅크'],
      ['네이버', '네이버페이', '네이버웹툰'],
      ['하나카드', '하나은행'],
      ['현대카드', '현대백화점'],
      ['메가커피 강남점', '메가박스 코엑스'],
      ['KT 통신요금', 'SKT 통신요금', '케이뱅크'],
    ];

    for (const names of all) {
      const found = names.map(logo);

      expect(found).not.toContain(null);
      expect(new Set(found).size).toBe(names.length);
    }
  });

  it('흔한 한국 결제처를 찾는다', () => {
    for (const name of [
      '우아한형제들', '요기요', '홈플러스', '코스트코코리아', 'CJ올리브영', '무신사', '마켓컬리', '컴포즈커피 역삼점',
      '이디야커피', '파리바게뜨', '뚜레쥬르', '배스킨라빈스', '교보문고', 'YES24', '당근페이', 'DISNEY PLUS', 'WAVVE',
      '멜론 정기결제', '티머니 충전', '삼성카드', '맘스터치', '교촌치킨', 'BHC 역삼점', '써브웨이', '11번가', 'G마켓',
      '오늘의집', '야놀자', '여기어때', '쏘카', '코레일', 'SRT 승차권', 'CGV 용산', 'KFC',
    ]) {
      expect([name, logo(name) !== null]).toEqual([name, true]);
    }
  });

  it('흔한 낱말이 든 다른 가게에는 붙지 않는다', () => {
    for (const name of ['하나로마트', '브로컬리 식당', '코리안 BBQ', '헤어 웨이브', '당근 한 봉지', 'KBANKING', '리디아 꽃집']) {
      expect([name, logo(name)]).toEqual([name, null]);
    }
  });

  it('같은 낱말이 두 줄에 있지 않다', () => {
    const words = MERCHANT_LOGOS.flatMap((l) => l.words);

    expect(new Set(words).size).toBe(words.length);
  });
});

describe('브랜드 낱말이 맞는 자리', () => {
  const brand = (name: string) => findMerchant(name, MERCHANT_LOGOS)?.words[0] ?? null;

  it('한글 낱말은 다른 낱말 속에 들어 있으면 맞지 않는다', () => {
    expect(brand('하이마트')).toBeNull();
    expect(brand('롯데하이마트 잠실점')).toBeNull();
    expect(brand('성공차량정비')).toBeNull();
    expect(brand('워터멜론주스')).toBeNull();
    expect(brand('코나이키즈')).toBeNull();
  });

  it('이름이나 낱말의 첫머리에서는 맞는다', () => {
    expect(brand('이마트 성수점')).toBe('이마트');
    expect(brand('성수 이마트')).toBe('이마트');
    expect(brand('(주)이마트')).toBe('이마트');
    expect(brand('주식회사이마트')).toBe('이마트');
    expect(brand('롯데쇼핑(주)롯데마트')).toBe('롯데마트');
    expect(brand('스타 벅스')).toBe('스타벅스');
  });

  it('여러 브랜드가 맞으면 가장 긴 낱말이 이긴다', () => {
    expect(brand('이마트24 성수점')).toBe('이마트24');
    expect(brand('이마트 24')).toBe('이마트24');
    expect(brand('쿠팡이츠')).toBe('쿠팡이츠');
    expect(brand('카카오뱅크')).toBe('카카오뱅크');
    expect(brand('신한카드')).toBe('신한카드');
    expect(brand('신한은행')).toBe('신한');
    expect(brand('GOOGLE PLAY')).toBe('구글플레이');
  });

  it('앞에 회사 이름이 붙어 찍히는 결제처는 적어 둔 꼴로 찾는다', () => {
    expect(brand('아성다이소 강남점')).toBe('다이소');
    expect(brand('CJ올리브영')).toBe('올리브영');
    expect(brand('LG유플러스')).toBe('유플러스');
    expect(brand('한국맥도날드(유)')).toBe('맥도날드');
    expect(brand('신세계이마트')).toBe('이마트');
  });

  it('같은 글자로 시작하는 다른 회사에는 붙지 않는다', () => {
    for (const name of ['GS칼텍스', 'SK주유소', '현대오일뱅크', '삼성전자', '삼성화재', '롯데백화점', '국민건강보험']) {
      expect(brand(name)).toBeNull();
    }
  });

  it('적어 둔 낱말은 모두 제 브랜드를 찾는다', () => {
    for (const logo of MERCHANT_LOGOS) {
      for (const word of logo.words) expect([word, findMerchant(word, MERCHANT_LOGOS)]).toEqual([word, logo]);
    }
  });
});

