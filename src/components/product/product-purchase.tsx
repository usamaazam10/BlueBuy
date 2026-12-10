'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { StoreProduct } from '@/types/store';
import { useCart } from '@/context/cart-context';
import { QuantitySelector } from './quantity-selector';
import { AddToCartButton } from './add-to-cart-button';
import { Button } from '@/components/ui/button';

interface ProductPurchaseProps {
  product: StoreProduct;
}

/**
 * "Buy it now" is add-to-cart plus an immediate jump to checkout — it skips
 * the cart drawer rather than bypassing the cart, so pricing and stock
 * decrementing still flow through the normal order path. Shared by the main
 * purchase box, the closing call to action and the sticky mobile bar.
 */
export function useBuyNow(product: StoreProduct) {
  const router = useRouter();
  const { addItem } = useCart();
  const [buyingNow, setBuyingNow] = React.useState(false);
  const outOfStock = product.stock <= 0;

  const buyNow = React.useCallback(
    (quantity = 1) => {
      if (outOfStock || buyingNow) return;
      addItem(product, quantity);
      setBuyingNow(true);
      router.push('/checkout');
    },
    [addItem, buyingNow, outOfStock, product, router]
  );

  return { buyNow, buyingNow, outOfStock };
}

/** Quantity + purchase controls (add to cart, buy now) for the details page. */
export function ProductPurchase({ product }: ProductPurchaseProps) {
  const [quantity, setQuantity] = React.useState(1);
  const { buyNow, buyingNow, outOfStock } = useBuyNow(product);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium">Quantity</span>
        <QuantitySelector
          value={quantity}
          onChange={setQuantity}
          max={Math.max(1, product.stock)}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <AddToCartButton
          product={product}
          quantity={quantity}
          outOfStock={outOfStock}
          openDrawerOnAdd
          variant="brand"
          size="lg"
          className="w-full sm:flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => buyNow(quantity)}
          disabled={outOfStock || buyingNow}
          className="w-full sm:flex-1"
        >
          {buyingNow ? 'Redirecting…' : 'Buy it now'}
        </Button>
      </div>
    </div>
  );
}
