'use client';

import { Check, ChevronDown, MessageCircle } from 'lucide-react';
import type { StoreProduct } from '@/types/store';
import type { ProductContent } from '@/lib/product-content';
import { useCurrency } from '@/hooks/use-currency';
import { buildProductMessage, useWhatsApp } from '@/hooks/use-whatsapp';
import { Button } from '@/components/ui/button';
import { useBuyNow } from './product-purchase';

interface ProductStoryProps {
  product: StoreProduct;
  content: ProductContent;
}

/**
 * The landing-page half of a product page: the description's sections as
 * cards, its Q&A as an accordion, then one closing call to action. Used only
 * when the description is structured (see `parseProductContent`).
 */
export function ProductStory({ product, content }: ProductStoryProps) {
  const { formatPrice } = useCurrency();
  const { enabled: whatsAppEnabled, buildUrl } = useWhatsApp();
  const { buyNow, buyingNow, outOfStock } = useBuyNow(product);

  return (
    <div className="mt-16 flex flex-col gap-16">
      {(content.intro.length > 0 || content.sections.length > 0) && (
        <section aria-labelledby="details-heading">
          <h2 id="details-heading" className="text-xl font-semibold">
            Product details
          </h2>
          {content.intro.map((paragraph) => (
            <p key={paragraph} className="text-muted-foreground mt-3 max-w-3xl text-pretty">
              {paragraph}
            </p>
          ))}
          {content.sections.length > 0 && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {content.sections.map((section) => (
                <div key={section.title} className="bg-card rounded-2xl border p-5">
                  <h3 className="font-semibold">{section.title}</h3>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="text-muted-foreground mt-2 text-sm text-pretty">
                      {paragraph}
                    </p>
                  ))}
                  {section.bullets.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-2">
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex gap-2.5 text-sm">
                          <Check aria-hidden className="text-brand mt-0.5 size-4 shrink-0" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          {content.notes.map((note) => (
            <p key={note} className="text-muted-foreground mt-4 text-sm">
              {note}
            </p>
          ))}
        </section>
      )}

      {content.faqs.length > 0 && (
        <section aria-labelledby="faq-heading" className="max-w-3xl">
          <h2 id="faq-heading" className="text-xl font-semibold">
            {content.faqTitle ?? 'Questions & answers'}
          </h2>
          <div className="divide-border border-border mt-4 divide-y rounded-2xl border">
            {content.faqs.map((faq) => (
              <details key={faq.question} className="group px-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <ChevronDown
                    aria-hidden
                    className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="text-muted-foreground pb-4 text-sm text-pretty">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {!outOfStock && (
        <section
          aria-label="Order now"
          className="bg-secondary/60 flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-semibold">{product.title}</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {formatPrice(product.price)}
              {product.compareAtPrice ? (
                <>
                  {' '}
                  <span className="line-through">{formatPrice(product.compareAtPrice)}</span>
                </>
              ) : null}{' '}
              · Cash on delivery
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              type="button"
              variant="brand"
              size="lg"
              onClick={() => buyNow(1)}
              disabled={buyingNow}
            >
              {buyingNow ? 'Redirecting…' : 'Buy it now'}
            </Button>
            {whatsAppEnabled && (
              <Button asChild variant="outline" size="lg">
                <a
                  href={buildUrl(buildProductMessage(product.title))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle aria-hidden />
                  Ask on WhatsApp
                </a>
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
