import type { StoreProduct } from '@/types/store';

/**
 * Storefront catalogue sorting, shared by the interactive products view and the
 * build-time product list on `/products`, so the prerendered order matches what
 * the live view shows once it hydrates.
 */
export type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc';

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

/** Sort a copy of the list by the selected key (never mutates the input). */
export function sortProducts(products: StoreProduct[], sort: SortKey): StoreProduct[] {
  const sorted = [...products];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      sorted.sort((a, b) => b.createdAtMs - a.createdAtMs);
      break;
    case 'featured':
      sorted.sort(
        (a, b) => Number(b.featured) - Number(a.featured) || b.createdAtMs - a.createdAtMs
      );
      break;
  }
  return sorted;
}
