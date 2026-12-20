import type { Metadata } from 'next';

export const SITE = {
  name: 'aivo',
  title: 'aivo — the verified AI tools index',
  tagline: 'Find the AI tool that actually works.',
  description:
    'A hand-verified directory of AI models, apps and APIs: uncensored and open models, free APIs, image and video generators. Direct links, honest pricing labels and how to use each one.',
  /** The site's main address. Share links, page addresses for search engines and share images use it. */
  url: 'https://heyaivo.vercel.app',
  xHandle: 'heyAivo',
  xUrl: 'https://x.com/heyAivo',
  /** The X profile picture, in two sizes (public/). */
  avatar: '/heyaivo-96.webp',
  avatarLarge: '/heyaivo-256.webp',
  repoUrl: 'https://github.com/heyAivo/aivo-ai-directory',
  /** How long after a page opens the follow screen appears. */
  gateDelayMs: 2000,
} as const;

/** The public address of the site, without a trailing slash. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  // On Vercel (the live site and its previews) every link points to the main address. The first
  // address, aivo-ai-directory.vercel.app, redirects there (set in Vercel), so links shared before keep working.
  if (process.env.VERCEL) return SITE.url;
  return 'http://localhost:3000';
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

/** The site-wide share image (app/opengraph-image.tsx). */
export const SHARE_IMAGE = { url: '/opengraph-image', width: 1200, height: 630, alt: `aivo — ${SITE.tagline}` };

/**
 * Open Graph and X card metadata for a page. Next merges metadata shallowly, so a page that sets
 * `openGraph` or `twitter` replaces the layout's whole object: building both here keeps the large
 * card, the site name and an image on every page. Pages with their own opengraph-image file pass
 * `ownImage` so that file is used; the others get the site-wide image.
 */
export function socialMeta({
  title,
  description,
  path,
  type = 'website',
  ownImage = false,
}: {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'article';
  ownImage?: boolean;
}): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type,
      siteName: SITE.name,
      locale: 'en_US',
      title,
      description,
      ...(path ? { url: path } : {}),
      ...(ownImage ? {} : { images: [SHARE_IMAGE] }),
    },
    twitter: { card: 'summary_large_image', site: `@${SITE.xHandle}`, creator: `@${SITE.xHandle}`, title, description },
  };
}
