import { describe, expect, it } from 'vitest';
import { bundleAvailableStock, expandToPhysicalLines, isBundle } from './bundles';
import type { BundleItem } from '@/types/models';

const kidsCombo: BundleItem[] = [
  { productId: 'gun', quantity: 1 },
  { productId: 'tablet', quantity: 1 },
];
const ringTrio: BundleItem[] = [{ productId: 'ring', quantity: 3 }];

const products = new Map<string, { bundleItems?: BundleItem[] }>([
  ['gun', {}],
  ['tablet', {}],
  ['ring', {}],
  ['kids', { bundleItems: kidsCombo }],
  ['trio', { bundleItems: ringTrio }],
]);

describe('bundles', () => {
  it('recognises a bundle only when it has components', () => {
    expect(isBundle({ bundleItems: ringTrio })).toBe(true);
    expect(isBundle({ bundleItems: [] })).toBe(false);
    expect(isBundle({})).toBe(false);
  });

  it('derives availability from the scarcest component', () => {
    const stock = new Map([
      ['gun', 4],
      ['tablet', 2],
      ['ring', 35],
    ]);
    expect(bundleAvailableStock(kidsCombo, stock)).toBe(2);
    expect(bundleAvailableStock(ringTrio, stock)).toBe(11); // floor(35 / 3)
  });

  it('is unavailable when a component is missing or out of stock', () => {
    expect(bundleAvailableStock(kidsCombo, new Map([['gun', 4]]))).toBe(0);
    expect(
      bundleAvailableStock(
        kidsCombo,
        new Map([
          ['gun', 4],
          ['tablet', 0],
        ])
      )
    ).toBe(0);
  });

  it('expands bundles into components and sums shared products', () => {
    const lines = expandToPhysicalLines(
      [
        { productId: 'ring', quantity: 1 },
        { productId: 'trio', quantity: 2 },
        { productId: 'kids', quantity: 1 },
      ],
      products
    );
    const byId = Object.fromEntries(lines.map((line) => [line.productId, line]));
    expect(byId.ring).toEqual({ productId: 'ring', quantity: 7, viaBundles: ['trio'] });
    expect(byId.gun).toEqual({ productId: 'gun', quantity: 1, viaBundles: ['kids'] });
    expect(byId.tablet).toEqual({ productId: 'tablet', quantity: 1, viaBundles: ['kids'] });
    expect(byId.trio).toBeUndefined();
    expect(byId.kids).toBeUndefined();
  });

  it('skips lines whose product is unknown', () => {
    expect(expandToPhysicalLines([{ productId: 'gone', quantity: 1 }], products)).toEqual([]);
  });
});
