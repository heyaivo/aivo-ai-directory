'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LEGACY_REDIRECTS } from '@/lib/legacy';

const NO_ALIASES: Record<string, string> = {};
// Own keys only, so a hash like #constructor matches nothing. (Works in older phone browsers too.)
const has = (map: Record<string, string>, key: string) => Object.prototype.hasOwnProperty.call(map, key);

/** The text after # in the address, or '' when it is not valid percent-encoding (e.g. /#%). */
function readHash(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Links like /#zword or /#claudeultra (the style the first version of the site used) open the tool's page.
 * `aliases` maps short names (lib/short-aliases.ts) to tool slugs.
 */
export function HashRedirect({ slugs, aliases = NO_ALIASES }: { slugs: string[]; aliases?: Record<string, string> }) {
  const router = useRouter();
  useEffect(() => {
    const hash = readHash();
    if (!hash || !/^[a-z0-9-]+$/.test(hash)) return;
    if (slugs.includes(hash)) router.replace(`/tools/${hash}`);
    else if (has(aliases, hash)) router.replace(`/tools/${aliases[hash]}`);
    else if (has(LEGACY_REDIRECTS, hash)) router.replace(LEGACY_REDIRECTS[hash]);
  }, [router, slugs, aliases]);
  return null;
}
