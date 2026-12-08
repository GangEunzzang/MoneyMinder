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
  it('Apple 로그인을 쓸 수 있는 iOS 는 넷을 두 줄로 그린다', () => {
    expect(gridRows(loginOptionsFor(true))).toEqual([
      ['kakao', 'naver'],
      ['google', 'apple'],
    ]);
  });

  it('안드로이드는 Apple 을 빼고, Google 이 둘째 줄을 혼자 채운다', () => {
    expect(gridRows(loginOptionsFor(false))).toEqual([['kakao', 'naver'], ['google']]);
  });
});

describe('layoutFor', () => {
  it('글자를 크게 쓰면 격자 대신 긴 버튼으로 돌아간다', () => {
    expect(layoutFor('grid', 1)).toBe('grid');
    expect(layoutFor('grid', 1.2)).toBe('grid');
    expect(layoutFor('grid', 1.35)).toBe('stacked');
    expect(layoutFor('stacked', 1)).toBe('stacked');
  });
});
