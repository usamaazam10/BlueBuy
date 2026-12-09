'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { StoreProduct } from '@/types/store';
import { useCurrency } from '@/hooks/use-currency';
import { optimizeImageUrl } from '@/services/cloudinary';
import { ProductImage } from './product-image';

interface BundleContentsProps {
  bundle: StoreProduct;
  /** The cached catalogue, used to resolve the bundle's parts. */
  catalogue: StoreProduct[];
}

/**
 * "What's in this combo": each part with its photo and its own price (the
 * struck-through price beside the combo price is their total). Renders nothing
 * for a product that is not a bundle or whose parts are not in the catalogue.
 */
export function BundleContents({ bundle, catalogue }: BundleContentsProps) {
  const { formatPrice } = useCurrency();
  const parts = bundle.bundleItems
    .map((item) => ({
      quantity: item.quantity,
      product: catalogue.find((candidate) => candidate.id === item.productId),
    }))
    .filter((part): part is { quantity: number; product: StoreProduct } => Boolean(part.product));

  if (parts.length === 0) return null;

  return (
    <section aria-labelledby="bundle-contents-heading" className="bg-card rounded-2xl border p-4">
      <h2 id="bundle-contents-heading" className="text-sm font-semibold">
        What&apos;s in this combo
      </h2>
      <ul className="mt-3 flex items-stretch gap-2">
        {parts.map((part, index) => {
          const image = part.product.images[0];
          return (
            <li key={part.product.id} className="flex flex-1 items-center gap-2">
              {index > 0 && <Plus aria-hidden className="text-muted-foreground size-4 shrink-0" />}
              <Link
                href={`/product/${part.product.slug}`}
                className="hover:bg-secondary flex flex-1 items-center gap-3 rounded-xl p-1.5 transition-colors"
              >
                <span className="bg-secondary size-14 shrink-0 overflow-hidden rounded-xl">
                  <ProductImage
                    src={
                      image?.publicId
                        ? optimizeImageUrl(image.publicId, { width: 160 })
                        : image?.url
                    }
                    alt=""
                    seed={part.product.id}
                    accent={part.product.accent}
                  />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="line-clamp-2 text-xs leading-snug font-medium">
                    {part.quantity} × {part.product.title}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {formatPrice(part.product.price * part.quantity)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
