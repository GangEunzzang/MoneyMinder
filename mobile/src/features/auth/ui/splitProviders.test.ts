import { loginOptionsFor, openProvidersOf } from './providerBrand';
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
  it('연 제공자를 그리고 Apple 을 쓸 수 있으면 끝에 Apple', () => {
    expect(loginOptionsFor(['kakao', 'google'], true)).toEqual(['kakao', 'google', 'apple']);
    expect(loginOptionsFor(['kakao', 'google'], false)).toEqual(['kakao', 'google']);
  });
});

describe('openProvidersOf', () => {
  it('서버가 준 순서대로 쓰고 모르는 이름은 버린다', () => {
    expect(openProvidersOf({ providers: ['naver', 'kakao', 'line', 'toString', 1] })).toEqual(['naver', 'kakao']);
    expect(openProvidersOf({ providers: [] })).toEqual([]);
  });

  it('모양이 다르면 답으로 보지 않는다', () => {
    expect(openProvidersOf(null)).toBeNull();
    expect(openProvidersOf({ providers: 'kakao' })).toBeNull();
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
