import { useColorScheme } from 'react-native';

import { create } from 'zustand';

import { type Accent, DEFAULT_ACCENT, palettes, type Palette } from './tokens';

export * from './fonts';
export * from './tokens';

/** 화면이 읽는 테마 색. 저장은 앱 설정 스토어가 하고 루트 레이아웃이 여기로 옮겨 준다. */
export const useAccent = create<{ accent: Accent; setAccent: (accent: Accent) => void }>()((set) => ({
  accent: DEFAULT_ACCENT,
  setAccent: (accent) => set({ accent }),
}));

export function usePalette(dark: boolean): Palette {
  return palettes[useAccent((s) => s.accent)][dark ? 'dark' : 'light'];
}

export function useColors(): Palette {
  return usePalette(useColorScheme() === 'dark');
}

/** 지출은 ink(검정), 수입만 mintText. 부호가 아니라 의미로 색을 정한다. */
export function amountColor(c: Palette, type: 'expense' | 'income') {
  return type === 'income' ? c.mintText : c.ink;
}

/** 증감률 색: 지출이 늘면 red, 줄면 mintText. 변화가 없으면 색을 얹지 않는다. */
export function deltaColor(c: Palette, delta: number) {
  if (delta === 0) return c.smoke;

  return delta > 0 ? c.red : c.mintText;
}
