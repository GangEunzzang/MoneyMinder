import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import type { AppleAuthenticator } from '../port/AuthGateway';

function isCancel(error: unknown): boolean {
  return typeof error === 'object' && error != null && (error as { code?: unknown }).code === 'ERR_REQUEST_CANCELED';
}

export const nativeApple: AppleAuthenticator = {
  available: async () => Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync()),

  signIn: async (hashedNonce) => {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        nonce: hashedNonce,
      });

      if (!credential.identityToken) throw new Error('APPLE_IDENTITY_TOKEN_MISSING');

      // 이름은 처음 로그인할 때만 온다
      const fullName = credential.fullName ? AppleAuthentication.formatFullName(credential.fullName) : '';

      return {
        identityToken: credential.identityToken,
        authorizationCode: credential.authorizationCode,
        fullName: fullName.trim() || null,
      };
    } catch (error) {
      if (isCancel(error)) return null;

      throw error;
    }
  },
};
