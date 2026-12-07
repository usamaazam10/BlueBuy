'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Gift, Tag, Truck } from 'lucide-react';
import { useStoreProducts } from '@/hooks/queries';
import { discountPercent } from '@/lib/product-deals';
import { OFFERS_CAMPAIGN } from '@/constants/campaign';
import { CHECKOUT_PRICING_CONFIG } from '@/lib/order';
import { useCurrency } from '@/hooks/use-currency';
import type { StoreProduct } from '@/types/store';
import { Container } from '@/components/layout/container';
import { Button } from '@/components/ui/button';
import { ShelfHeader } from '@/components/common/shelf-header';
import { ProductShelf } from '@/components/product/product-shelf';
import { ProductImage } from '@/components/product/product-image';

/** Saving in currency units (compare-at minus price); 0 when not discounted. */
const saving = (product: StoreProduct) =>
  Math.max(0, (product.compareAtPrice ?? product.price) - product.price);

/**
 * The offers campaign, first thing on the homepage: the headline offer beside a
 * grid of the products on offer, then every in-stock bundle (biggest saving
 * first). Every figure comes from the live catalogue — "up to X% off" is the
 * largest real discount — and nothing renders when the campaign is off.
 */
export function SpecialOffers() {
  const { data } = useStoreProducts();
  const { formatPrice } = useCurrency();
  const delivery = CHECKOUT_PRICING_CONFIG.shipping?.flatRate ?? null;

  const inStock = React.useMemo(() => data.filter((product) => product.stock > 0), [data]);
  const bestDiscount = React.useMemo(
    () => Math.max(0, ...inStock.map((product) => discountPercent(product) ?? 0)),
    [inStock]
  );
  const bundles = React.useMemo(
    () => inStock.filter((product) => product.isBundle).sort((a, b) => saving(b) - saving(a)),
    [inStock]
  );
  // Showcase: bundles first (their covers show what is inside), then the
  // biggest single-item savings — always real products with real photos.
  const showcase = React.useMemo(
    () =>
      [...bundles, ...inStock.filter((p) => !p.isBundle).sort((a, b) => saving(b) - saving(a))]
        .filter((product) => product.images.length > 0)
        .slice(0, 4),
    [bundles, inStock]
  );

  if (!OFFERS_CAMPAIGN.active) return null;

  return (
    <section aria-labelledby="special-offers" className="pt-4 pb-2 sm:pt-6">
      <Container>
        <div className="bg-brand text-brand-foreground grid gap-6 overflow-hidden rounded-3xl p-6 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div className="flex flex-col gap-4">
            <span className="bg-brand-foreground/15 w-fit rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              {OFFERS_CAMPAIGN.eyebrow}
            </span>
            <h2
              id="special-offers"
              className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-5xl"
            >
              {OFFERS_CAMPAIGN.title}
            </h2>
            <p className="text-brand-foreground/90 text-base sm:text-lg">
              {OFFERS_CAMPAIGN.subtitle}
            </p>
            <p className="text-brand-foreground/75 text-sm">{OFFERS_CAMPAIGN.body}</p>

            <ul className="flex flex-wrap gap-2 text-sm font-medium">
              {bestDiscount > 0 && (
                <li className="bg-background text-brand flex items-center gap-1.5 rounded-full px-3 py-1.5">
                  <Tag className="size-4" aria-hidden /> Up to {bestDiscount}% off
                </li>
              )}
              {bundles.length > 0 && (
                <li className="bg-brand-foreground/15 flex items-center gap-1.5 rounded-full px-3 py-1.5">
                  <Gift className="size-4" aria-hidden /> {bundles.length} bundle deals
                </li>
              )}
              {delivery && (
                <li className="bg-brand-foreground/15 flex items-center gap-1.5 rounded-full px-3 py-1.5">
                  <Truck className="size-4" aria-hidden /> {formatPrice(delivery)} delivery · Cash
                  on delivery
                </li>
              )}
            </ul>

            <div className="mt-2 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-background text-brand hover:bg-background/90">
                <Link href="/products/">
                  Shop the offers <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              {bundles.length > 0 && (
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-brand-foreground/40 text-brand-foreground hover:bg-brand-foreground/10 bg-transparent"
                >
                  <a href="#bundle-deals">See bundle deals</a>
                </Button>
              )}
            </div>
          </div>

          {showcase.length > 0 && (
            <ul className="grid grid-cols-2 gap-3" aria-label="Products on offer">
              {showcase.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/product/${product.slug}`}
                    className="bg-background ring-brand-foreground/20 block aspect-square overflow-hidden rounded-2xl ring-1 transition-transform hover:-translate-y-0.5"
                  >
                    <ProductImage
                      src={product.images[0].url}
                      alt={product.images[0].alt || product.title}
                      seed={product.slug}
                      accent={product.accent}
                      className="size-full object-cover"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {bundles.length > 0 && (
          <div id="bundle-deals" className="scroll-mt-24 pt-8">
            <ShelfHeader
              icon={
                <span className="bg-brand text-brand-foreground flex size-8 items-center justify-center rounded-lg">
                  <Gift className="size-[18px]" aria-hidden />
                </span>
              }
              title="Bundle & save"
              description="Buy together and pay less than buying each item separately."
              href="/products/"
              className="mb-5"
            />
            <ProductShelf products={bundles} />
          </div>
        )}
      </Container>
    </section>
  );
}
