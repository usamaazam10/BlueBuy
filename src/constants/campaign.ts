import { env } from '@/lib/env';

/**
 * The temporary BlueBuy Final Stock Sale.
 *
 * One switch for the whole campaign: set `active` to false when the sale ends
 * and the homepage sale band and the products-page sale heading disappear,
 * leaving the storefront exactly as it was. Prices and combos live in Firestore
 * (see scripts/clearance-catalogue.cjs), not here.
 */
export const FINAL_STOCK_SALE = {
  active: true,
  eyebrow: 'Final Stock Sale',
  title: 'BlueBuy Final Stock Sale',
  subtitle: 'Special prices on our remaining collection. Limited quantities available.',
  body: 'Gadgets, jewellery and cleaning essentials — once sold, they will not be restocked.',
  /** A real photo of the stock on sale (not a stock image). */
  image: `${env.basePath}/images/final-stock-sale.jpg`,
  imageAlt:
    'The actual Final Stock Sale items: LCD writing tablet, bubble gun, power bank, car phone holder, necklace sets, cleaning sprays and butterfly rings',
} as const;
