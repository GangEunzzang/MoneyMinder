import { gridRows, layoutFor } from './splitProviders';

describe('gridRows', () => {
  it('셋까지는 한 줄에 둔다', () => {
    expect(gridRows(['kakao', 'naver', 'google'])).toEqual([['kakao', 'naver', 'google']]);
    expect(gridRows(['kakao'])).toEqual([['kakao']]);
    expect(gridRows([])).toEqual([]);
  });

  it('넷은 두 칸씩 두 줄로 접는다', () => {
    expect(gridRows(['kakao', 'naver', 'google', 'apple'])).toEqual([
      ['kakao', 'naver'],
      ['google', 'apple'],
    ]);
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
