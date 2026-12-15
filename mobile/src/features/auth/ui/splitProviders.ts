import type { ProviderLayout } from './providerBrand';

/** 글자를 키워 쓰는 사람에게 반 칸의 문구는 잘린다. 그때는 긴 버튼으로 돌아간다. 아이콘 줄은 글자가 없어 그대로 둔다. */
export const GRID_FONT_LIMIT = 1.2;

export function layoutFor(wanted: ProviderLayout, fontScale: number): ProviderLayout {
  return wanted === 'grid' && fontScale > GRID_FONT_LIMIT ? 'stacked' : wanted;
}

export function gridRows<T>(providers: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < providers.length; i += 2) rows.push(providers.slice(i, i + 2));
  return rows;
}
