import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { metaCommerceParams, trackMetaEvent } from './meta-pixel';

describe('meta pixel', () => {
  let calls: unknown[][];

  beforeEach(() => {
    calls = [];
    const fbq = (...args: unknown[]) => {
      calls.push(args);
    };
    (globalThis as unknown as { window: unknown }).window = { fbq, _fbq: fbq };
  });

  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('builds standard commerce params from order lines', () => {
    const params = metaCommerceParams(
      [
        { id: 'ring', quantity: 3, item_price: 149 },
        { id: 'spray', quantity: 1, item_price: 199 },
      ],
      646,
      'PKR'
    );
    expect(params).toEqual({
      content_type: 'product',
      content_ids: ['ring', 'spray'],
      contents: [
        { id: 'ring', quantity: 3, item_price: 149 },
        { id: 'spray', quantity: 1, item_price: 199 },
      ],
      num_items: 4,
      value: 646,
      currency: 'PKR',
    });
  });

  it('sends Purchase with the order number as the dedup eventID', () => {
    trackMetaEvent('Purchase', { value: 646, currency: 'PKR' }, 'BB-261207-AB12');
    const purchase = calls.find((call) => call[1] === 'Purchase');
    expect(purchase).toEqual([
      'track',
      'Purchase',
      { value: 646, currency: 'PKR' },
      { eventID: 'BB-261207-AB12' },
    ]);
  });

  it('never throws when the pixel itself fails', () => {
    (globalThis as unknown as { window: unknown }).window = {
      fbq: () => {
        throw new Error('blocked');
      },
    };
    expect(() => trackMetaEvent('AddToCart', { value: 1 })).not.toThrow();
  });
});
