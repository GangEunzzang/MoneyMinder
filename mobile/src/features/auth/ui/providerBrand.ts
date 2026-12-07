import type { ColorName } from '@/shared/theme';

import type { Provider } from '../port/AuthGateway';

export const PROVIDER_NAME: Record<Provider, string> = {
  kakao: '카카오',
  naver: '네이버',
  google: 'Google',
};

/** 문구와 색은 각 제공자의 로그인 버튼 가이드를 따른다. 「카카오로 시작하기」는 카카오싱크용 문구라 쓰지 않는다. */
export const PROVIDER_BUTTON: Record<
  Provider,
  { label: string; fill: ColorName; ink: ColorName; line?: ColorName }
> = {
  kakao: { label: '카카오 로그인', fill: 'kakao', ink: 'kakaoInk' },
  naver: { label: '네이버 로그인', fill: 'naver', ink: 'onColor' },
  google: { label: 'Google로 계속하기', fill: 'googleFill', ink: 'googleInk', line: 'googleLine' },
};
