import type { ColorName } from '@/shared/theme';

import type { BrowserProvider, Provider } from '../port/AuthGateway';

export type LoginOption = Provider;

/** 서버가 답하기 전이나 답하지 못할 때 보이는 것. 네이버는 검수 전이라 서버가 열었다고 할 때만 보인다. */
export const DEFAULT_PROVIDERS: BrowserProvider[] = ['kakao', 'google'];

const BROWSER_PROVIDERS: Record<BrowserProvider, true> = { kakao: true, naver: true, google: true };

/** 앱이 모르는 이름은 버린다. 모양이 다르면 null. */
export function openProvidersOf(body: unknown): BrowserProvider[] | null {
  const names = (body as { providers?: unknown } | null)?.providers;
  if (!Array.isArray(names)) return null;

  return names.filter((name): name is BrowserProvider => typeof name === 'string' && Object.hasOwn(BROWSER_PROVIDERS, name));
}

/** Apple 은 iOS 에서만 그린다. */
export function loginOptionsFor(open: BrowserProvider[], appleAvailable: boolean): LoginOption[] {
  return appleAvailable ? [...open, 'apple'] : open;
}

export const PROVIDER_SHORT: Record<LoginOption, string> = {
  kakao: '카카오',
  naver: '네이버',
  google: '구글',
  apple: '애플',
};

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

export type ProviderLayout = 'grid' | 'stacked' | 'icons';
