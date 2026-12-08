import { type Href, router } from 'expo-router';

export type LegalSlug = 'terms' | 'privacy';

/** 약관 화면의 주소가 한 곳에만 있게 한다. 화면은 약관 작업(#112)이 넣는다. */
export function legalHref(slug: LegalSlug): Href {
  return `/legal/${slug}` as Href;
}

export function openLegal(slug: LegalSlug): void {
  router.push(legalHref(slug));
}
