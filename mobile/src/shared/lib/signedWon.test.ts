import { signedWon, wonUnit } from './format';

describe('금액 표기', () => {
  it('목록 줄은 부호와 원을 함께 쓴다', () => {
    expect(signedWon(-4_500)).toBe('-4,500원');
    expect(signedWon(3_000)).toBe('+3,000원');
  });

  it('머리 숫자 · 문장은 부호 없이 원까지 쓴다', () => {
    expect(wonUnit(-1_189_621)).toBe('1,189,621원');
  });
});
