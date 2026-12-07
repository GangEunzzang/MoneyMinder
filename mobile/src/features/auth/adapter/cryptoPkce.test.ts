import { base64Url } from './cryptoPkce';

jest.mock('expo-crypto', () => ({}));

describe('base64Url', () => {
  it('서버가 받는 모양으로 바꾼다 — 더하기 · 빗금 · 채움 문자가 없다', () => {
    expect(base64Url('ab+/cd==')).toBe('ab-_cd');
    expect(base64Url('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw+cM=')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});
