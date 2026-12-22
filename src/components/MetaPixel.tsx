'use client';

import { Suspense, useEffect } from 'react';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { META_PIXEL_ID, trackMetaPageView } from '@/lib/meta-pixel';

let lastTrackedUrl: string | null = null;
let initialPageViewHandled = false;

function MetaPixelPageTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? '';

  useEffect(() => {
    if (!META_PIXEL_ID || !pathname || pathname.startsWith('/admin')) return;
    const url = search ? `${pathname}?${search}` : pathname;

    // The base snippet already fires PageView on the first non-admin load.
    if (!initialPageViewHandled) {
      initialPageViewHandled = true;
      lastTrackedUrl = url;
      return;
    }

    if (lastTrackedUrl === url) return;
    lastTrackedUrl = url;
    trackMetaPageView();
  }, [pathname, search]);

  return null;
}

export function MetaPixel() {
  const pathname = usePathname();

  if (!META_PIXEL_ID || pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <>
      <Script
        id="meta-pixel-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState = true;
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');
window.dispatchEvent(new Event('dd-meta-pixel-ready'));`,
        }}
      />
      <noscript>
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
      <Suspense fallback={null}>
        <MetaPixelPageTracker />
      </Suspense>
    </>
  );
}
