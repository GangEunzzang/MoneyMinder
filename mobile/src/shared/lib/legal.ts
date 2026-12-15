import { type Href, router } from 'expo-router';

export type LegalSlug = 'privacy' | 'terms' | 'delete-account' | 'support';

export function legalHref(slug: LegalSlug): Href {
  return { pathname: '/legal/[slug]', params: { slug } };
}

export function openLegal(slug: LegalSlug): void {
  router.push(legalHref(slug));
}
