import type { ColorName } from '@/shared/theme';

import type { Provider } from '../port/AuthGateway';

/** 로그인 화면에 늘 그리는 네 가지. apple 은 서버가 아직 받지 않는다(#117). */
export type LoginOption = Provider | 'apple';

export const LOGIN_OPTIONS: LoginOption[] = ['kakao', 'naver', 'google', 'apple'];

/** 서버가 로그인을 받는 제공자. 여기 없는 것은 브라우저를 열지 않고 준비 중이라고 말한다. */
export const SERVER_PROVIDERS: readonly Provider[] = ['kakao', 'naver', 'google'];

export function isServerProvider(option: LoginOption): option is Provider {
  return (SERVER_PROVIDERS as readonly string[]).includes(option);
}

export const PROVIDER_NAME: Record<LoginOption, string> = {
  kakao: '카카오',
  naver: '네이버',
  google: 'Google',
  apple: 'Apple',
};

/** 문구와 색은 각 제공자의 로그인 버튼 가이드를 따른다. 「카카오로 시작하기」는 카카오싱크용 문구라 쓰지 않는다. */
export const PROVIDER_BUTTON: Record<LoginOption, { label: string; fill: ColorName; ink: ColorName; line?: ColorName }> =
  {
    kakao: { label: '카카오 로그인', fill: 'kakao', ink: 'kakaoInk' },
    naver: { label: '네이버 로그인', fill: 'naver', ink: 'onColor' },
    google: { label: 'Google로 계속하기', fill: 'googleFill', ink: 'googleInk', line: 'googleLine' },
    apple: { label: 'Apple로 로그인', fill: 'apple', ink: 'appleInk' },
  };

/** 격자는 두 칸씩 두 줄, 세로는 한 줄에 하나다. */
export type ProviderLayout = 'grid' | 'stacked';
