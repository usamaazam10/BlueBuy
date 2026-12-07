import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/seo';
import { Hero } from '@/components/sections/hero';
import { FeaturedCategories } from '@/components/sections/featured-categories';
import { FeaturedProducts } from '@/components/sections/featured-products';
import { CollectionShowcase } from '@/components/sections/collection-showcase';
import { FeaturedBrands } from '@/components/sections/featured-brands';
import { TrustStrip } from '@/components/sections/trust-strip';
import { DealsShelf } from '@/components/sections/deals-shelf';
import { CategoryShelves } from '@/components/sections/category-shelves';
import { CtaBanner } from '@/components/sections/cta-banner';
import { HomepageSeo } from '@/components/sections/homepage-seo';
import { OrganizationJsonLd } from '@/components/sections/organization-jsonld';
import { SpecialOffers } from '@/components/sections/special-offers';
import { CatalogSeed } from '@/components/product/catalog-seed';
import { getRawCatalog } from '@/lib/server/catalog';

export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/') },
};

export default async function HomePage() {
  // Baked into the page (and refreshed live) so the offers band, bundles and deals
  // render on first paint instead of waiting for Firestore.
  const raw = await getRawCatalog();
  return (
    <CatalogSeed products={raw.products} categories={raw.categories} brands={raw.brands}>
      <OrganizationJsonLd />
      <HomepageSeo />
      {/* Offers first while the offers campaign runs (it renders nothing when
          the campaign is off), then deals, the photo slideshow, categories and
          product shelves, with brand story and reassurance further down. */}
      <SpecialOffers />
      <DealsShelf />
      <Hero />
      <TrustStrip />
      <FeaturedCategories />
      <FeaturedProducts />
      <CategoryShelves />
      <CollectionShowcase />
      <FeaturedBrands />
      <CtaBanner />
    </CatalogSeed>
  );
}
