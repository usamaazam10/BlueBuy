/**
 * Bundles: a product sold as a fixed set of other products.
 *
 * A bundle is an ordinary `products` document with `bundleItems` set. It holds
 * no stock of its own — every unit sold, cancelled or returned moves the stock
 * of its components instead, so a bundle and its parts can never be oversold
 * against each other (a Butterfly Ring sold alone and a Ring Trio draw from the
 * same 35 rings). Its sellable quantity is derived from the components.
 *
 * Pure functions only (no Firestore, no React) so the checkout transaction, the
 * ledger, the cancellation path and the storefront all share one definition.
 */
import type { BundleItem, Product } from '@/types/models';

/** Whether a product is a bundle (has at least one component). */
export function isBundle(product: Pick<Product, 'bundleItems'>): boolean {
  return Array.isArray(product.bundleItems) && product.bundleItems.length > 0;
}

/**
 * How many complete bundles the components' stock can make right now.
 * A component that is missing (deleted, or hidden from the storefront list)
 * makes the bundle unavailable rather than guessing.
 */
export function bundleAvailableStock(
  bundleItems: BundleItem[],
  stockById: ReadonlyMap<string, number>
): number {
  if (bundleItems.length === 0) return 0;
  let available = Number.POSITIVE_INFINITY;
  for (const component of bundleItems) {
    const stock = stockById.get(component.productId);
    if (stock === undefined || component.quantity <= 0) return 0;
    available = Math.min(available, Math.floor(Math.max(stock, 0) / component.quantity));
  }
  return Number.isFinite(available) ? available : 0;
}

/** A line as sold: a product id and how many units of it. */
export interface SoldLine {
  productId: string;
  quantity: number;
}

/** One physical product's total movement, and which sold lines caused it. */
export interface PhysicalLine {
  productId: string;
  quantity: number;
  /** Ids of the bundles that contributed to this line (empty when sold alone). */
  viaBundles: string[];
}

/**
 * Turn sold lines into the physical stock they move: a bundle line becomes its
 * components × the bundle quantity, a plain line stays itself, and the same
 * product reached more than once (a ring alone plus a Ring Trio) is summed into
 * one line so a stock check sees the real combined demand.
 *
 * `productsById` must hold every sold product; a line whose product is absent
 * is skipped (the caller decides whether that is an error).
 */
export function expandToPhysicalLines(
  lines: SoldLine[],
  productsById: ReadonlyMap<string, Pick<Product, 'bundleItems'>>
): PhysicalLine[] {
  const totals = new Map<string, PhysicalLine>();
  const add = (productId: string, quantity: number, viaBundle: string | null) => {
    const current = totals.get(productId) ?? { productId, quantity: 0, viaBundles: [] };
    current.quantity += quantity;
    if (viaBundle && !current.viaBundles.includes(viaBundle)) current.viaBundles.push(viaBundle);
    totals.set(productId, current);
  };

  for (const line of lines) {
    const product = productsById.get(line.productId);
    if (!product) continue;
    if (isBundle(product)) {
      for (const component of product.bundleItems ?? []) {
        add(component.productId, component.quantity * line.quantity, line.productId);
      }
    } else {
      add(line.productId, line.quantity, null);
    }
  }
  return [...totals.values()];
}
