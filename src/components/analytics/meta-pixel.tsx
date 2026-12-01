'use client';

import * as React from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { META_PIXEL_ID, META_PIXEL_SCRIPT_SRC, trackMetaEvent } from '@/lib/analytics/meta-pixel';

/**
 * Loads the Meta Pixel and sends a `PageView` on every storefront navigation.
 *
 * Meta's base code only fires `PageView` on a full page load; this app navigates
 * client-side, so the event is sent from an effect keyed on the pathname
 * instead. Mounted inside `SiteChrome`, so `/admin` and `/login` are never
 * tracked. The `lastPath` ref stops React's dev-mode double effect from
 * double-counting.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const lastPath = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!pathname || lastPath.current === pathname) return;
    lastPath.current = pathname;
    trackMetaEvent('PageView');
  }, [pathname]);

  return (
    <>
      <Script id="meta-pixel" src={META_PIXEL_SCRIPT_SRC} strategy="afterInteractive" />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element -- Meta's no-JS fallback beacon */}
        <img
          height="1"
          width="1"
          alt=""
          style={{ display: 'none' }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
