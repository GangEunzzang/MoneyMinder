import * as Crypto from 'expo-crypto';

import type { Pkce } from '../port/AuthGateway';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function base64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const cryptoPkce: Pkce = {
  // 64글자 알파벳이라 바이트를 그대로 나눠도 치우치지 않는다
  verifier: async () =>
    Array.from(await Crypto.getRandomBytesAsync(64), (b) => ALPHABET[b % ALPHABET.length]).join(''),

  challenge: async (verifier) =>
    base64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      }),
    ),
};
