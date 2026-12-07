'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/keys';
import type { Brand, Category, Product } from '@/types/models';

interface CatalogSeedProps {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  children: React.ReactNode;
}

/**
 * Seeds the catalogue read at build time into React Query, so `useStoreProducts`
 * has data on the first client render instead of waiting for Firestore's first
 * response (several seconds on mobile data).
 *
 * Mirrors the CMS seeding in `QueryProvider`: `updatedAt: 0` marks the snapshot
 * stale, so the browser refetches on mount and live stock/prices replace the
 * baked values as soon as they arrive. Data already in the cache (e.g. after
 * client-side navigation) is newer than the build and is never overwritten.
 *
 * Two passes, because the header search and WhatsApp button subscribe to the
 * products query before this renders: a query nobody has created yet is seeded
 * during render (no observers to notify), while one that exists but is still
 * waiting for Firestore is filled in a layout effect — still before first paint
 * — since notifying another component's observers mid-render is not allowed.
 */
export function CatalogSeed({ products, categories, brands, children }: CatalogSeedProps) {
  const client = useQueryClient();
  const entries = React.useMemo<[readonly unknown[], unknown][]>(
    () => [
      [queryKeys.products, products],
      [queryKeys.categories, categories],
      [queryKeys.brands, brands],
    ],
    [products, categories, brands]
  );

  React.useState(() => {
    for (const [key, value] of entries) {
      if (!client.getQueryState(key)) client.setQueryData(key, value, { updatedAt: 0 });
    }
    return null;
  });

  React.useLayoutEffect(() => {
    for (const [key, value] of entries) {
      if (client.getQueryData(key) === undefined) {
        client.setQueryData(key, value, { updatedAt: 0 });
      }
    }
  }, [client, entries]);

  return <>{children}</>;
}
