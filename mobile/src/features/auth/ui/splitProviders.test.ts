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
  it('누구나 로그인되는 제공자만 그린다 — Apple 을 쓸 수 있으면 카카오 옆에 Apple', () => {
    expect(gridRows(loginOptionsFor(true))).toEqual([['kakao', 'apple']]);
  });

  it('Apple 을 쓸 수 없으면 카카오만 남는다', () => {
    expect(loginOptionsFor(false)).toEqual(['kakao']);
  });
});

describe('layoutFor', () => {
  it('글자를 크게 쓰면 격자 대신 긴 버튼으로 돌아간다', () => {
    expect(layoutFor('grid', 1)).toBe('grid');
    expect(layoutFor('grid', 1.2)).toBe('grid');
    expect(layoutFor('grid', 1.35)).toBe('stacked');
    expect(layoutFor('stacked', 1)).toBe('stacked');
  });

  it('아이콘 줄은 글자가 없어 글씨를 키워도 그대로다', () => {
    expect(layoutFor('icons', 2)).toBe('icons');
  });
});
