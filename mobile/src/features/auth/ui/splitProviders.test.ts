import { loginOptionsFor } from './providerBrand';
import { gridRows, layoutFor } from './splitProviders';

describe('gridRows', () => {
  it('넷은 두 칸씩 두 줄로 접는다', () => {
    expect(gridRows(['kakao', 'naver', 'google', 'apple'])).toEqual([
      ['kakao', 'naver'],
      ['google', 'apple'],
    ]);
    expect(gridRows([])).toEqual([]);
  });
});

describe('loginOptionsFor', () => {
  it('카카오 · 네이버 · Google 을 그리고 Apple 을 쓸 수 있으면 끝에 Apple', () => {
    expect(gridRows(loginOptionsFor(true))).toEqual([['kakao', 'naver'], ['google', 'apple']]);
  });

  it('Apple 을 쓸 수 없으면 셋만 남는다', () => {
    expect(loginOptionsFor(false)).toEqual(['kakao', 'naver', 'google']);
  });
});

describe('layoutFor', () => {
  it('글자를 크게 쓰면 격자 대신 긴 버튼으로 돌아간다', () => {
    expect(layoutFor('grid', 1)).toBe('grid');
    expect(layoutFor('grid', 1.2)).toBe('grid');
    expect(layoutFor('grid', 1.35)).toBe('stacked');
    expect(layoutFor('stacked', 1)).toBe('stacked');
  });

  it('아이콘 줄은 글씨를 키워도 한 줄을 유지한다', () => {
    expect(layoutFor('icons', 2)).toBe('icons');
  });
});
