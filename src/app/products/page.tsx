import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Container } from '@/components/layout/container';
import { ProductsView } from '@/components/product/products-view';
import { CatalogSeed } from '@/components/product/catalog-seed';
import { ProductsStaticList } from '@/components/product/products-static-list';
import { getRawCatalog, getStoreCatalog } from '@/lib/server/catalog';
import { sortProducts } from '@/lib/catalog-sort';
import { absoluteUrl } from '@/lib/seo';
import { FINAL_STOCK_SALE } from '@/constants/campaign';

export const metadata: Metadata = {
  title: 'Products',
  description:
    'Browse every product in the BlueBuy catalogue — filter by category or brand, or shop the BlueBuy Collection.',
  alternates: { canonical: absoluteUrl('/products/') },
};

export default async function ProductsPage() {
  // Read once per build (memoised) and shared with the product pages.
  const [raw, catalog] = await Promise.all([getRawCatalog(), getStoreCatalog()]);

  return (
    <Container className="py-12 sm:py-16">
      <header className="mb-10 flex max-w-2xl flex-col gap-3">
        <span className="text-brand text-sm font-semibold tracking-wide uppercase">
          {FINAL_STOCK_SALE.active ? `${FINAL_STOCK_SALE.eyebrow} · Limited stock` : 'Shop'}
        </span>
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          {FINAL_STOCK_SALE.active ? FINAL_STOCK_SALE.title : 'All products'}
        </h1>
        <p className="text-muted-foreground text-lg">
          {FINAL_STOCK_SALE.active
            ? `${FINAL_STOCK_SALE.subtitle} Combo deals first — buy together and save.`
            : 'Search the catalogue, or narrow it down by category and brand.'}
        </p>
      </header>

      <CatalogSeed products={raw.products} categories={raw.categories} brands={raw.brands}>
        <Suspense fallback={<ProductsStaticList products={sortProducts(catalog, 'featured')} />}>
          <ProductsView />
        </Suspense>
      </CatalogSeed>
    </Container>
  );
}
