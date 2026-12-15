import { SymbolView } from 'expo-symbols';
import Svg, { Path } from 'react-native-svg';

import { useColors } from '@/shared/theme';

import type { LoginOption } from './providerBrand';

const SIZE = 18;

export function ProviderMark({ provider, size = SIZE }: { provider: LoginOption; size?: number }) {
  const c = useColors();

  if (provider === 'kakao') {
    return (
      <Svg width={size} height={size} viewBox="0 0 18 18">
        <Path
          fill={c.kakaoSymbol}
          d="M9 1.2C4.36 1.2.6 4.13.6 7.74c0 2.3 1.53 4.33 3.84 5.49l-.94 3.45c-.08.31.27.55.54.37l4.12-2.72c.28.03.56.04.84.04 4.64 0 8.4-2.93 8.4-6.63S13.64 1.2 9 1.2Z"
        />
      </Svg>
    );
  }

  // 애플 로고는 직접 그리지 않는다(HIG). 시스템 심볼을 쓴다
  if (provider === 'apple') {
    return <SymbolView name="apple.logo" size={size} tintColor={c.appleInk} />;
  }

  if (provider === 'naver') {
    return (
      <Svg width={size - 2} height={size - 2} viewBox="0 0 20 20">
        <Path fill={c.onColor} d="M13.56 10.7 6.17 0H0v20h6.44V9.3L13.83 20H20V0h-6.44v10.7Z" />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill={c.googleRed}
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill={c.google}
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill={c.googleYellow}
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill={c.googleGreen}
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}
