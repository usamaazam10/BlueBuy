/**
 * The current BlueBuy offers campaign.
 *
 * One switch for the whole campaign: set `active` to false when it ends and the
 * homepage offers band and the products-page offers heading disappear, leaving
 * the storefront exactly as it was. Prices and combos live in Firestore (see
 * scripts/clearance-catalogue.cjs), not here.
 *
 * Copy rule: lead with value — special prices, bundle savings, free gifts.
 * No scarcity or stock-ending wording at all (owner's rule, 9 Dec 2026): no
 * "limited time", "while stocks last", "only N left" or clearance language —
 * it cheapens the brand and makes shoppers doubt the goods.
 */
export const OFFERS_CAMPAIGN = {
  active: true,
  eyebrow: 'Special offers',
  title: 'Special prices on BlueBuy favourites',
  subtitle: 'Handpicked gadgets, jewellery and cleaning essentials at our best prices.',
  body: 'Bundle & save with our combo deals — plus free gifts with jewellery and gadgets.',
  productsTitle: 'Special offers',
  productsSubtitle:
    'Our best prices on handpicked gadgets, jewellery and cleaning essentials. Bundle deals first — buy together and save.',
} as const;
