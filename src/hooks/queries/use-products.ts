'use client';

/** Raw active-products query. Prefer `useStoreProducts` for UI consumption. */
import { useQuery } from '@tanstack/react-query';
import { ProductRepository } from '@/repositories';
import type { Product } from '@/types/models';
import { queryKeys } from './keys';
import { storefrontCacheOptions } from './storefront-cache';

export function useProductsQuery() {
  return useQuery<Product[]>({
    queryKey: queryKeys.products,
    ...storefrontCacheOptions(),
    queryFn: () => ProductRepository.listActive(),
  });
}
