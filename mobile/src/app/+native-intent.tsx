import { protectCaptureLink } from '@/features/capture';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  // 로그인 복귀 주소는 화면이 아니다. 브라우저 창이 닫히면서 로그인 화면이 코드를 받는다.
  if (/^(moneyminder:\/\/)?\/?oauth(\?|$)/.test(path)) return '/login';

  return protectCaptureLink(path);
}
