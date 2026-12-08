import * as Crypto from 'expo-crypto';

import type { Nonce } from '../port/AuthGateway';
import { cryptoPkce } from './cryptoPkce';

export const cryptoNonce: Nonce = {
  raw: () => cryptoPkce.verifier(),

  // 서버는 소문자 16진수 SHA-256 으로 대조한다
  hash: (raw) =>
    Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw, { encoding: Crypto.CryptoEncoding.HEX }),
};
