import { api, ApiError, authorizationUrl } from '@/shared/lib/api';

import type { AuthGateway, DeviceCredential } from '../port/AuthGateway';

function isMissingAccount(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 404);
}

async function deviceToken(device: DeviceCredential): Promise<string | null> {
  try {
    return (await api.login(device.email, device.password)).accessToken;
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
      ...(linkTicket ? { link_ticket: linkTicket } : {}),
    }),

  exchange: (code, verifier) => api.auth.exchange(code, verifier),

  reissue: (refreshToken) => api.auth.reissue(refreshToken),

  logout: (accessToken, refreshToken) => api.auth.logout(accessToken, refreshToken),

  linkTicket: async (device) => {
    const token = await deviceToken(device);

    return token ? (await api.auth.linkTicket(token)).ticket : null;
  },

  withdraw: (accessToken) => api.auth.withdraw(accessToken),

  withdrawDevice: async (device) => {
    const token = await deviceToken(device);

    if (token) await api.auth.withdraw(token);
  },
};
