/**
 * The current BlueBuy offers campaign.
 *
 * One switch for the whole campaign: set `active` to false when it ends and the
 * homepage offers band and the products-page offers heading disappear, leaving
 * the storefront exactly as it was. Prices and combos live in Firestore (see
 * scripts/clearance-catalogue.cjs), not here.
 *
 * Copy rule: lead with value — special prices, bundle savings — and keep any
 * urgency honest ("limited quantities"). Never word it as a closing-down or
 * leftovers sale: that cheapens the brand and makes shoppers doubt the goods.
 */
export const OFFERS_CAMPAIGN = {
  active: true,
  eyebrow: 'Limited-time offers',
  title: 'Special prices on BlueBuy favourites',
  subtitle: 'Handpicked gadgets, jewellery and cleaning essentials at our best prices.',
  body: 'Bundle & save even more with our combo deals — limited quantities available.',
  productsTitle: 'Special offers',
  productsSubtitle:
    'Our best prices on handpicked gadgets, jewellery and cleaning essentials. Bundle deals first — buy together and save.',
} as const;
