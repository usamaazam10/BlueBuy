import { Search } from 'lucide-react';
import type { StoreProduct } from '@/types/store';
import { ProductCard } from './product-card';

/**
 * The `/products` list as plain prerendered HTML.
 *
 * `ProductsView` reads the URL's filters (`useSearchParams`), which a static
 * export cannot know at build time, so it renders only in the browser. This is
 * its Suspense fallback: the same toolbar footprint and the same cards, baked
 * in at build time, so visitors, link previews and crawlers see real products
 * instead of a loading message while the JavaScript starts up.
 */
export function ProductsStaticList({ products }: { products: StoreProduct[] }) {
  return (
    <div className="flex flex-col gap-8">
      <div
        aria-hidden="true"
        className="border-border bg-background flex h-12 items-center gap-3 rounded-full border px-5"
      >
        <Search className="text-muted-foreground size-4 shrink-0" />
        <span className="text-muted-foreground text-sm">Search products…</span>
      </div>
      <div aria-hidden="true" className="h-10" />
      <p className="text-muted-foreground text-sm">
        {products.length} {products.length === 1 ? 'product' : 'products'}
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((product) => (
          <div key={product.id} className="flex">
            <ProductCard product={product} className="w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
