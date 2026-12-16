'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { flush, setTracking, trackOutbound, trackPageview } from '@/lib/track';

/**
 * Counts page views and clicks on tool links for the site's own statistics.
 * Rendered only when analytics is set up. Respects Do Not Track and Global Privacy Control,
 * and skips automated browsers. Sends at most one small beacon every few seconds.
 */
export function Analytics() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    const optedOut = nav.doNotTrack === '1' || nav.globalPrivacyControl === true || nav.webdriver === true;
    setTracking(!optedOut);
    if (optedOut) return;

    // Clicks on links that leave the site. Runs after the follow gate, which may cancel a click.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || (e.type === 'auxclick' && e.button !== 1)) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute('data-follow') || a.hasAttribute('data-share')) return;
      if (!/^https?:$/.test(a.protocol) || a.host === location.host) return;
      trackOutbound(a.dataset.out ?? '');
      if (a.target !== '_blank') flush();
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('auxclick', onClick);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('auxclick', onClick);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  useEffect(() => {
    if (!pathname) return;
    if (first.current) {
      first.current = false;
      const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const fresh = !navEntry || navEntry.type === 'navigate';
      // Only the referring site's address is sent, never the page or search it came from.
      let referrer = '';
      let external = true;
      try {
        if (document.referrer) {
          const r = new URL(document.referrer);
          external = r.host !== location.host;
          referrer = `${r.protocol}//${r.host}`;
        }
      } catch {
        referrer = '';
      }
      // A visit starts when someone arrives from outside (not on a reload or back/forward).
      const landing = fresh && external ? { referrer, utm: new URLSearchParams(location.search).get('utm_source') } : undefined;
      trackPageview(pathname, landing);
      return;
    }
    trackPageview(pathname);
  }, [pathname]);

  return null;
}
