import { api, ApiError, authorizationUrl } from '@/shared/lib/api';

import { enterAsGuest, guestToken } from '@/entities/session/guestCredential';

import type { AuthGateway, GuestCredential } from '../port/AuthGateway';

function isMissingAccount(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

async function tokenOf(guest: GuestCredential): Promise<string | null> {
  try {
    return (await guestToken(guest)).accessToken;
  } catch (error) {
    if (isMissingAccount(error)) return null;

    throw error;
  }
}

export const serverGateway: AuthGateway = {
  startUrl: ({ provider, challenge, returnUrl, linkTicket }) =>
    authorizationUrl(provider, {
      frontend_redirect_uri: returnUrl,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(linkTicket ? { link_ticket: linkTicket } : {}),
    }),

  exchange: (code, verifier) => api.auth.exchange(code, verifier),

  apple: async (request) => {
    try {
      const { accessToken, refreshToken, link } = await api.auth.apple(request);

      return { kind: 'tokens', tokens: { accessToken, refreshToken }, link };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        return { kind: 'refused', reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN' };
      }
      if (error instanceof ApiError && error.status === 401) return { kind: 'refused', reason: 'APPLE_IDENTITY_INVALID' };

      throw error;
    }
  },

  reissue: (refreshToken) => api.auth.reissue(refreshToken),

  logout: (accessToken, refreshToken) => api.auth.logout(accessToken, refreshToken),

  linkTicket: async (guest) => {
    // 서버에 닿은 적 없는 게스트다. 계정이 있어야 폰의 기록을 소셜 계정에 붙일 수 있다.
    const token = (await tokenOf(guest)) ?? (await enterAsGuest());

    return (await api.auth.linkTicket(token)).ticket;
  },

  withdraw: (accessToken) => api.auth.withdraw(accessToken),

  withdrawGuest: async (guest) => {
    const token = await tokenOf(guest);

    if (token) await api.auth.withdraw(token);
  },

  moveGroups: async (guest, accessToken) => {
    const token = await tokenOf(guest);
    if (!token) return;

    const { ticket } = await api.auth.linkTicket(token);
    await api.sharing.transfer(ticket, accessToken);
  },

  guestAssetCount: async (guest) => {
    const token = await tokenOf(guest);

    return token ? api.auth.assetCount(token) : 0;
  },

  recordCount: (accessToken) => api.auth.recordCount(accessToken),
};
