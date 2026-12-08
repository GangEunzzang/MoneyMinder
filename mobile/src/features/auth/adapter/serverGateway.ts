import { api, ApiError, authorizationUrl } from '@/shared/lib/api';

import { guestToken } from '@/entities/session/guestCredential';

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

  reissue: (refreshToken) => api.auth.reissue(refreshToken),

  logout: (accessToken, refreshToken) => api.auth.logout(accessToken, refreshToken),

  linkTicket: async (guest) => {
    const token = await tokenOf(guest);

    return token ? (await api.auth.linkTicket(token)).ticket : null;
  },

  withdraw: (accessToken) => api.auth.withdraw(accessToken),

  withdrawGuest: async (guest) => {
    const token = await tokenOf(guest);

    if (token) await api.auth.withdraw(token);
  },

  recordCount: (accessToken) => api.auth.recordCount(accessToken),
};
