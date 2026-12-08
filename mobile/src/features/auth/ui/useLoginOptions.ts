import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { appleSignInAvailable } from '../application/live';
import { type LoginOption, loginOptionsFor } from './providerBrand';

/** iOS 는 Apple 칸을 먼저 그려 두고, 쓸 수 없다고 확인되면 뺀다. 칸이 나중에 생겨 화면이 밀리지 않게 한다. */
export function useLoginOptions(): LoginOption[] {
  const [apple, setApple] = useState(Platform.OS === 'ios');

  useEffect(() => {
    if (Platform.OS !== 'ios') return;

    let live = true;
    appleSignInAvailable().then((available) => {
      if (live) setApple(available);
    });

    return () => {
      live = false;
    };
  }, []);

  return loginOptionsFor(apple);
}
