// RN 커스텀 폰트는 fontWeight 로 굵기가 안 바뀐다. 굵기마다 패밀리를 따로 싣는다.
export const fontAssets = {
  'Pretendard-Regular': require('../../../assets/fonts/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('../../../assets/fonts/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('../../../assets/fonts/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('../../../assets/fonts/Pretendard-Bold.otf'),
};

const FAMILY: Record<string, string> = {
  '400': 'Pretendard-Regular',
  '500': 'Pretendard-Medium',
  '600': 'Pretendard-SemiBold',
  '700': 'Pretendard-Bold',
};

export function fontFamilyFor(weight: string | number | undefined): string {
  return FAMILY[String(weight ?? '400')] ?? FAMILY['400'];
}
