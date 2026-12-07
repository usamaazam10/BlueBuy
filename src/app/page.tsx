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

export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/') },
};

export default function HomePage() {
  // The catalogue is seeded for every page by the root layout, so the offers
  // band, bundles and deals render on first paint without a Firestore read.
  return (
    <>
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
    </>
  );
}
