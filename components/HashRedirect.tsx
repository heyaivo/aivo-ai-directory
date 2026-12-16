'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LEGACY_REDIRECTS } from '@/lib/legacy';

/** The first version of the site linked to tools as /#slug. Send those visitors to the right page. */
export function HashRedirect({ slugs }: { slugs: string[] }) {
  const router = useRouter();
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!hash || !/^[a-z0-9-]+$/.test(hash)) return;
    if (slugs.includes(hash)) router.replace(`/tools/${hash}`);
    else if (LEGACY_REDIRECTS[hash]) router.replace(LEGACY_REDIRECTS[hash]);
  }, [router, slugs]);
  return null;
}
