'use client';

import * as React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { StoreProduct } from '@/types/store';
import { useCurrency } from '@/hooks/use-currency';
import { Button } from '@/components/ui/button';
import { useBuyNow } from './product-purchase';

interface StickyBuyBarProps {
  product: StoreProduct;
  /** The main purchase box; the bar shows only while it is scrolled out of view. */
  targetRef: React.RefObject<HTMLElement | null>;
}

/**
 * Mobile-only bottom bar with the price and "Buy it now", so the call to action
 * stays one tap away while the shopper reads the details. Hidden on large
 * screens, when out of stock, and whenever the main purchase box is visible.
 * Leaves room on the right for the floating WhatsApp button.
 */
export function StickyBuyBar({ product, targetRef }: StickyBuyBarProps) {
  const { formatPrice } = useCurrency();
  const { buyNow, buyingNow, outOfStock } = useBuyNow(product);
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const target = targetRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      // Show once the purchase box has scrolled up past the viewport.
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetRef]);

  if (outOfStock) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={reduceMotion ? false : { y: '100%' }}
          animate={{ y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { y: '100%' }}
          transition={{ duration: 0.2 }}
          className="bg-background/95 border-border fixed inset-x-0 bottom-0 z-30 border-t pt-3 pr-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-4 backdrop-blur lg:hidden"
        >
          <div className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-xs font-medium">{product.title}</span>
              <span className="flex items-baseline gap-2">
                <span className="font-semibold">{formatPrice(product.price)}</span>
                {product.compareAtPrice && (
                  <span className="text-muted-foreground text-xs line-through">
                    {formatPrice(product.compareAtPrice)}
                  </span>
                )}
              </span>
            </div>
            <Button
              type="button"
              variant="brand"
              onClick={() => buyNow(1)}
              disabled={buyingNow}
              className="shrink-0"
            >
              {buyingNow ? 'Redirecting…' : 'Buy it now'}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
