import type { ColorName } from '@/shared/theme';

import type { Provider } from '../port/AuthGateway';

export type LoginOption = Provider;

// Google 동의 화면은 테스트, 네이버 앱은 개발 중이라 등록한 계정만 로그인된다. 게시 · 검수가 끝나면 다시 넣는다.
const OPEN_PROVIDERS: LoginOption[] = ['kakao'];

/** Apple 은 iOS 에서만 그린다. */
export function loginOptionsFor(appleAvailable: boolean): LoginOption[] {
  return appleAvailable ? [...OPEN_PROVIDERS, 'apple'] : OPEN_PROVIDERS;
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

/** 격자는 두 칸씩 두 줄, 세로는 한 줄에 하나, 아이콘은 글자 없는 원 한 줄이다. */
export type ProviderLayout = 'grid' | 'stacked' | 'icons';
