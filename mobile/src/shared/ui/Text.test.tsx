import { scaledLineHeight } from './Text';

describe('scaledLineHeight', () => {
  it('기본 배율이면 그대로 둔다', () => {
    expect(scaledLineHeight(24, 1)).toBe(24);
  });

  it('글씨 배율만큼 줄 높이를 키운다', () => {
    expect(scaledLineHeight(24, 3.1)).toBeCloseTo(74.4);
  });

  it('작게 줄인 배율에서는 줄 높이를 줄이지 않는다', () => {
    expect(scaledLineHeight(24, 0.8)).toBe(24);
  });

  it('배율 상한이 있으면 그 상한까지만 키운다', () => {
    expect(scaledLineHeight(24, 3, true, 1.5)).toBe(36);
  });

  it('글씨 배율을 끈 글자는 그대로 둔다', () => {
    expect(scaledLineHeight(24, 3, false)).toBe(24);
  });

  it('줄 높이가 없으면 없는 채로 둔다', () => {
    expect(scaledLineHeight(undefined, 2)).toBeUndefined();
  });
});
