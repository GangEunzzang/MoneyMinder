import { clip } from './clip';

describe('clip', () => {
  it('한도까지는 그대로 두고 넘으면 자른다', () => {
    expect(clip('가나다', 3)).toBe('가나다');
    expect(clip('가나다라', 3)).toBe('가나다');
  });

  it('한도에 걸린 이모지는 반으로 자르지 않는다', () => {
    expect(clip('가나😀', 3)).toBe('가나');
    expect(clip('가😀', 3)).toBe('가😀');
  });
});
