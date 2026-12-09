import { describe, expect, it } from 'vitest';
import type { StoreProduct } from '@/types/store';
import { pickAddOns } from './cart-add-ons';

const product = (id: string, price: number, stock: number, isBundle = false) =>
  ({ id, price, stock, isBundle }) as StoreProduct;

describe('pickAddOns', () => {
  const catalogue = [
    product('ring', 199, 35),
    product('spray', 199, 9),
    product('clock', 399, 3),
    product('tablet', 549, 4),
    product('trio', 449, 10, true),
    product('sold-out', 199, 0),
  ];

  it('offers cheap, in-stock single items, most stock first', () => {
    expect(pickAddOns(catalogue, new Set()).map((p) => p.id)).toEqual(['ring', 'spray']);
  });

  it('skips what is already in the cart', () => {
    expect(pickAddOns(catalogue, new Set(['ring'])).map((p) => p.id)).toEqual(['spray', 'clock']);
  });
});
