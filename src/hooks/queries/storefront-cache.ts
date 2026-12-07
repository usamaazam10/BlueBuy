/**
 * Storefront read budget.
 *
 * Every storefront page ships the catalogue and CMS content baked in at build
 * time (the site rebuilds hourly), and Firestore's free plan has a fixed daily
 * read allowance that checkout also depends on. So on the storefront the baked
 * data is treated as fresh and re-read at most every {@link STOREFRONT_STALE_MS}
 * — browsing costs no reads, and the allowance is left for orders. Stock shown
 * may be up to an hour old; checkout still re-checks live stock inside its
 * transaction, so nothing can be oversold.
 *
 * The admin is excluded on purpose: it must always see live data, or an editor
 * could save over newer content with an old copy.
 */
import { env } from '@/lib/env';

export const STOREFRONT_STALE_MS = 30 * 60_000;

/** True on storefront routes in the browser (false in the admin and on the server). */
export function isStorefrontRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.slice(env.basePath.length) || '/';
  return !path.startsWith('/admin') && !path.startsWith('/login');
}

/** Query options for catalogue/CMS reads: long-lived on the storefront, default elsewhere. */
export function storefrontCacheOptions(): { staleTime?: number } {
  return isStorefrontRoute() ? { staleTime: STOREFRONT_STALE_MS } : {};
}

/**
 * `updatedAt` for seeding build-time data: "now" on the storefront (fresh, no
 * read), 0 in the admin (stale, so it is refetched immediately).
 */
export function seedUpdatedAt(): number {
  return isStorefrontRoute() ? Date.now() : 0;
}
