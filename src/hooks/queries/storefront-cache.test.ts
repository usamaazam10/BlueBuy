import { afterEach, describe, expect, it } from 'vitest';
import {
  STOREFRONT_STALE_MS,
  isStorefrontRoute,
  seedUpdatedAt,
  storefrontCacheOptions,
} from './storefront-cache';

function at(pathname: string) {
  (globalThis as unknown as { window: unknown }).window = { location: { pathname } };
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('storefront read budget', () => {
  it('treats shop pages as storefront: long cache, fresh seed', () => {
    for (const path of ['/', '/products/', '/product/butterfly-ring-trio/', '/checkout/']) {
      at(path);
      expect(isStorefrontRoute()).toBe(true);
      expect(storefrontCacheOptions()).toEqual({ staleTime: STOREFRONT_STALE_MS });
      expect(seedUpdatedAt()).toBeGreaterThan(0);
    }
  });

  it('keeps the admin and login on live data', () => {
    for (const path of ['/admin/', '/admin/cms/', '/login/']) {
      at(path);
      expect(isStorefrontRoute()).toBe(false);
      expect(storefrontCacheOptions()).toEqual({});
      expect(seedUpdatedAt()).toBe(0);
    }
  });

  it('is not storefront during the build (no window)', () => {
    expect(isStorefrontRoute()).toBe(false);
    expect(seedUpdatedAt()).toBe(0);
  });
});
