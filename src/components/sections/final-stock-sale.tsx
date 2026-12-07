'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Gift, Tag, Truck } from 'lucide-react';
import { useStoreProducts } from '@/hooks/queries';
import { discountPercent } from '@/lib/product-deals';
import { FINAL_STOCK_SALE } from '@/constants/campaign';
import { CHECKOUT_PRICING_CONFIG } from '@/lib/order';
import { useCurrency } from '@/hooks/use-currency';
import { Container } from '@/components/layout/container';
import { Button } from '@/components/ui/button';
import { ShelfHeader } from '@/components/common/shelf-header';
import { ProductShelf } from '@/components/product/product-shelf';

/**
 * The Final Stock Sale, first thing on the homepage: the headline offer on a
 * real photo of the stock, then every in-stock combo deal (biggest saving
 * first). Every figure is derived from the live catalogue — the "up to" saving
 * is the largest real discount, and nothing renders when the campaign is off.
 */
export function FinalStockSale() {
  const { data } = useStoreProducts();
  const { formatPrice } = useCurrency();
  const delivery = CHECKOUT_PRICING_CONFIG.shipping?.flatRate ?? null;

  const inStock = React.useMemo(() => data.filter((product) => product.stock > 0), [data]);
  const bestDiscount = React.useMemo(
    () => Math.max(0, ...inStock.map((product) => discountPercent(product) ?? 0)),
    [inStock]
  );
  const combos = React.useMemo(
    () =>
      inStock
        .filter((product) => product.isBundle)
        .sort(
          (a, b) =>
            (b.compareAtPrice ?? b.price) - b.price - ((a.compareAtPrice ?? a.price) - a.price)
        ),
    [inStock]
  );

  if (!FINAL_STOCK_SALE.active) return null;

  return (
    <section aria-labelledby="final-stock-sale" className="pt-4 pb-2 sm:pt-6">
      <Container>
        <div className="bg-brand text-brand-foreground grid overflow-hidden rounded-3xl lg:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col justify-center gap-4 p-6 sm:p-10">
            <span className="bg-brand-foreground/15 w-fit rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              {FINAL_STOCK_SALE.eyebrow} · Limited stock
            </span>
            <h2
              id="final-stock-sale"
              className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-5xl"
            >
              {FINAL_STOCK_SALE.title}
            </h2>
            <p className="text-brand-foreground/90 text-base sm:text-lg">
              {FINAL_STOCK_SALE.subtitle}
            </p>
            <p className="text-brand-foreground/75 text-sm">{FINAL_STOCK_SALE.body}</p>

            <ul className="flex flex-wrap gap-2 text-sm font-medium">
              {bestDiscount > 0 && (
                <li className="bg-background text-brand flex items-center gap-1.5 rounded-full px-3 py-1.5">
                  <Tag className="size-4" aria-hidden /> Up to {bestDiscount}% off
                </li>
              )}
              {combos.length > 0 && (
                <li className="bg-brand-foreground/15 flex items-center gap-1.5 rounded-full px-3 py-1.5">
                  <Gift className="size-4" aria-hidden /> {combos.length} combo deals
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
                  Shop the sale <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              {combos.length > 0 && (
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-brand-foreground/40 text-brand-foreground hover:bg-brand-foreground/10 bg-transparent"
                >
                  <a href="#combo-deals">See combo deals</a>
                </Button>
              )}
            </div>
          </div>

          {/* A real photo of the stock on sale — trust beats a stock image. */}
          <div className="relative min-h-56 sm:min-h-72">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized local asset */}
            <img
              src={FINAL_STOCK_SALE.image}
              alt={FINAL_STOCK_SALE.imageAlt}
              width={1800}
              height={613}
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>

        {combos.length > 0 && (
          <div id="combo-deals" className="scroll-mt-24 pt-8">
            <ShelfHeader
              icon={
                <span className="bg-brand text-brand-foreground flex size-8 items-center justify-center rounded-lg">
                  <Gift className="size-[18px]" aria-hidden />
                </span>
              }
              title="Combo deals"
              description="Buy together and pay less than buying each item separately."
              href="/products/"
              className="mb-5"
            />
            <ProductShelf products={combos} />
          </div>
        )}
      </Container>
    </section>
  );
}
