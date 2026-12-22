import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { api, DEMO } from '@/shared/lib/api';

import { appleSignInAvailable } from '../application/live';
import { DEFAULT_PROVIDERS, type LoginOption, loginOptionsFor, openProvidersOf } from './providerBrand';

/** iOS 는 Apple 칸을 먼저 그려 두고, 쓸 수 없다고 확인되면 뺀다. 칸이 나중에 생겨 화면이 밀리지 않게 한다. */
export function useLoginOptions(): LoginOption[] {
  const [apple, setApple] = useState(Platform.OS === 'ios' || DEMO);
  const [open, setOpen] = useState(DEFAULT_PROVIDERS);

  useEffect(() => {
    if (DEMO) return;

    let live = true;
    api.auth
      .providers()
      .then((body) => {
        const providers = openProvidersOf(body);

        if (live && providers) setOpen(providers);
      })
      .catch(() => undefined);

    if (Platform.OS === 'ios') {
      appleSignInAvailable().then((available) => {
        if (live) setApple(available);
      });
    }

    return () => {
      live = false;
    };
  }, []);

  return loginOptionsFor(open, apple);
}
