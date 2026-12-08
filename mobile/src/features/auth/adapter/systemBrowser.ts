import * as WebBrowser from 'expo-web-browser';

import type { AuthBrowser } from '../port/AuthGateway';

export const systemBrowser: AuthBrowser = {
  open: async (url, returnUrl) => {
    const result = await WebBrowser.openAuthSessionAsync(url, returnUrl);

    return result.type === 'success' ? { type: 'returned', url: result.url } : { type: 'dismissed' };
  },
};
