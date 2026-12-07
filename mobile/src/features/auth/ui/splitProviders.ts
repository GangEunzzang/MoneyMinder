import type { ProviderLayout } from './providerBrand';

/** 글자를 키워 쓰는 사람에게 좁은 칸의 이름은 잘린다. 그때는 긴 버튼으로 돌아간다. */
export const GRID_FONT_LIMIT = 1.2;

export function layoutFor(wanted: ProviderLayout, fontScale: number): ProviderLayout {
  return fontScale > GRID_FONT_LIMIT ? 'stacked' : wanted;
}

/** 셋까지는 한 줄, 넷부터는 두 칸씩 접는다. */
export function gridRows<T>(providers: T[]): T[][] {
  if (providers.length <= 3) return providers.length > 0 ? [providers] : [];

  const rows: T[][] = [];
  for (let i = 0; i < providers.length; i += 2) rows.push(providers.slice(i, i + 2));
  return rows;
}
