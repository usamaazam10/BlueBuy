'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import type { StoreProduct } from '@/types/store';
import { useStoreProducts } from '@/hooks/queries';
import { useCart } from '@/context/cart-context';
import { useCurrency } from '@/hooks/use-currency';
import { optimizeImageUrl } from '@/services/cloudinary';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/product/product-image';

/** Only small-ticket items are offered, so the add-on never feels like an upsell push. */
const MAX_ADD_ON_PRICE = 400;
const MAX_ADD_ONS = 2;

/**
 * Pick add-on candidates: in-stock, single (non-bundle) products priced at or
 * under {@link MAX_ADD_ON_PRICE} that are not already in the cart, most units
 * in stock first — so the slowest-moving small stock is offered first.
 */
export function pickAddOns(
  catalogue: StoreProduct[],
  inCart: ReadonlySet<string>,
  limit = MAX_ADD_ONS
): StoreProduct[] {
  return catalogue
    .filter(
      (product) =>
        !product.isBundle &&
        product.stock > 0 &&
        product.price <= MAX_ADD_ON_PRICE &&
        !inCart.has(product.id)
    )
    .sort((a, b) => b.stock - a.stock || a.price - b.price)
    .slice(0, limit);
}

interface CartAddOnsProps {
  className?: string;
}

/**
 * "Add to your order": one-tap small extras in the cart. A PKR 199 item rarely
 * sells alone once the flat delivery charge is added, but rides along on an
 * order that already pays it — the extra ships in the same parcel at no extra
 * delivery cost. Renders nothing when the cart is empty or nothing qualifies.
 */
export function CartAddOns({ className }: CartAddOnsProps) {
  const { data: catalogue } = useStoreProducts();
  const { items, isEmpty, addItem } = useCart();
  const { formatPrice } = useCurrency();

  const addOns = React.useMemo(
    () => pickAddOns(catalogue, new Set(items.map((item) => item.id))),
    [catalogue, items]
  );

  if (isEmpty || addOns.length === 0) return null;

  return (
    <section
      aria-labelledby="cart-add-ons-heading"
      className={cn('flex flex-col gap-3', className)}
    >
      <div>
        <h3 id="cart-add-ons-heading" className="text-sm font-semibold">
          Add to your order
        </h3>
        <p className="text-muted-foreground text-xs">
          Ships in the same parcel — no extra delivery charge.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {addOns.map((product) => {
          const image = product.images[0];
          return (
            <li
              key={product.id}
              className="border-border flex items-center gap-3 rounded-2xl border p-2"
            >
              <span className="bg-secondary size-12 shrink-0 overflow-hidden rounded-xl">
                <ProductImage
                  src={
                    image?.publicId ? optimizeImageUrl(image.publicId, { width: 120 }) : image?.url
                  }
                  alt=""
                  seed={product.id}
                  accent={product.accent}
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-1 text-xs font-medium">{product.title}</span>
                <span className="flex items-baseline gap-1.5 text-xs">
                  <span className="font-semibold">{formatPrice(product.price)}</span>
                  {product.compareAtPrice && (
                    <span className="text-muted-foreground line-through">
                      {formatPrice(product.compareAtPrice)}
                    </span>
                  )}
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addItem(product, 1)}
                aria-label={`Add ${product.title} to your order`}
                className="h-11 shrink-0 sm:h-9"
              >
                <Plus aria-hidden />
                Add
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
