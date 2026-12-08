import { isServerProvider, LOGIN_OPTIONS } from './providerBrand';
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

describe('LOGIN_OPTIONS', () => {
  it('어느 기기에서나 카카오 · 네이버 · Google · Apple 넷을 그린다', () => {
    expect(LOGIN_OPTIONS).toEqual(['kakao', 'naver', 'google', 'apple']);
  });

  it('서버가 받지 않는 Apple 은 서버 제공자가 아니다', () => {
    expect(LOGIN_OPTIONS.filter(isServerProvider)).toEqual(['kakao', 'naver', 'google']);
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
