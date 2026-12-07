import type { ColorName } from '@/shared/theme';

import type { Provider } from '../port/AuthGateway';

/** 화면에 그릴 수 있는 로그인 방법. apple 은 iOS 출시 때 붙는다 — 지금은 그리기만 한다. */
export type LoginOption = Provider | 'apple';

export const PROVIDER_NAME: Record<LoginOption, string> = {
  kakao: '카카오',
  naver: '네이버',
  google: 'Google',
  apple: 'Apple',
};

/** 문구와 색은 각 제공자의 로그인 버튼 가이드를 따른다. 「카카오로 시작하기」는 카카오싱크용 문구라 쓰지 않는다. */
export const PROVIDER_BUTTON: Record<
  LoginOption,
  { label: string; fill: ColorName; ink: ColorName; line?: ColorName }
> = {
  kakao: { label: '카카오 로그인', fill: 'kakao', ink: 'kakaoInk' },
  naver: { label: '네이버 로그인', fill: 'naver', ink: 'onColor' },
  google: { label: 'Google로 계속하기', fill: 'googleFill', ink: 'googleInk', line: 'googleLine' },
  apple: { label: 'Apple로 로그인', fill: 'apple', ink: 'onColor', line: 'appleLine' },
};

/** 격자는 이름만 적은 짧은 버튼, 세로는 문구를 다 적은 긴 버튼이다. */
export type ProviderLayout = 'grid' | 'stacked';
