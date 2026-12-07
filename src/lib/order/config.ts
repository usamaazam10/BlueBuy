/**
 * Checkout pricing configuration.
 *
 * The cart ships subtotal-only (see `@/lib/cart/config`); anything added on top
 * is resolved *at checkout* using this config, fed through the same pure pricing
 * engine (`@/lib/cart/pricing`). Keeping it here means the money math an order
 * stores is identical to what the customer sees on the checkout summary — one
 * engine, one config, no drift.
 *
 * **Delivery is a flat PKR 250**, in the store's own currency, with no
 * free-delivery threshold — BlueBuy does not offer free delivery. (An earlier
 * demo default of 6.95 free over 75 advertised "Shipping: Free" on every PKR
 * order, which is why the threshold is deliberately absent.) The checkout
 * summary renders the row automatically and the order stores it as `shipping`;
 * the cart, which is subtotal-only, tells shoppers the amount up front.
 */
import type { PricingConfig } from '@/types/cart';

/**
 * Pricing rules applied on the checkout page and stored on the order.
 * Tax is intentionally left off (this flow is cash-on-delivery / manual
 * fulfilment); enable it here later if needed — the engine already supports it.
 */
export const CHECKOUT_PRICING_CONFIG: PricingConfig = {
  discount: null,
  // Flat PKR 250 delivery on every order, charged separately from product
  // prices. No free-delivery threshold: free delivery is not offered.
  shipping: { label: 'Delivery', flatRate: 250 },
  tax: null,
};
