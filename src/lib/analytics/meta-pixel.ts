/**
 * Meta (Facebook) Pixel.
 *
 * Unlike the first-party tracker in `./tracker.ts`, this is a third-party,
 * cross-site pixel: events go to Meta for ad attribution and audiences. It
 * follows the same safety rules though — it never throws, and it is only
 * mounted on the storefront (`SiteChrome` skips `/admin` and `/login`).
 *
 * The pixel id is public by design (it ships in every visitor's HTML), so it
 * lives here rather than in a secret.
 */

export const META_PIXEL_ID = '1662533515596469';

export const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

let initialised = false;

/**
 * Installs Meta's queueing `fbq` stub (the same one their base code creates) and
 * calls `init` once. Calls made before `fbevents.js` finishes loading are queued
 * and replayed by the library, so callers never need to wait for the script.
 */
function ensurePixel(): Fbq | null {
  if (typeof window === 'undefined') return null;
  if (!window.fbq) {
    const stub = function (...args: unknown[]) {
      if (stub.callMethod) stub.callMethod(...args);
      else stub.queue.push(args);
    } as Fbq;
    stub.queue = [];
    stub.push = stub;
    stub.loaded = true;
    stub.version = '2.0';
    window.fbq = stub;
    if (!window._fbq) window._fbq = stub;
  }
  if (!initialised) {
    window.fbq('init', META_PIXEL_ID);
    initialised = true;
  }
  return window.fbq;
}

/**
 * Sends a standard Meta event (`PageView`, `ViewContent`, `AddToCart`, …).
 * Fire-and-forget: any failure is swallowed so it can never break the page.
 *
 * `eventId` is Meta's deduplication key — pass something stable (e.g. the order
 * number for `Purchase`) so a repeated call is counted once.
 */
export function trackMetaEvent(
  event: string,
  params?: Record<string, unknown>,
  eventId?: string
): void {
  try {
    const fbq = ensurePixel();
    if (!fbq) return;
    if (eventId) fbq('track', event, params ?? {}, { eventID: eventId });
    else if (params) fbq('track', event, params);
    else fbq('track', event);
  } catch {
    // Tracking must never break the storefront.
  }
}

/** A cart/catalogue line in Meta's `contents` shape. */
interface MetaContent {
  id: string;
  quantity: number;
  item_price?: number;
}

/**
 * Standard e-commerce parameters for Meta events. `content_ids` match the
 * Firestore product id, so a Meta catalogue keyed on the same ids can match
 * events to products for dynamic ads. Carries no personal data.
 */
export function metaCommerceParams(
  contents: MetaContent[],
  value: number,
  currency: string
): Record<string, unknown> {
  return {
    content_type: 'product',
    content_ids: contents.map((line) => line.id),
    contents,
    num_items: contents.reduce((sum, line) => sum + line.quantity, 0),
    value,
    currency,
  };
}
