export const SITE = {
  name: 'aivo',
  title: 'aivo — the verified AI tools index',
  tagline: 'Find the AI tool that actually works.',
  description:
    'A hand-verified directory of AI models, apps and APIs: uncensored and open models, free APIs, image and video generators. Direct links, honest pricing labels and how to use each one.',
  xHandle: 'heyAivo',
  xUrl: 'https://x.com/heyAivo',
  repoUrl: 'https://github.com/heyAivo/aivo-ai-directory',
  /** How long after a page opens the follow screen appears. */
  gateDelayMs: 2000,
} as const;

/** The public address of the site, without a trailing slash. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`.replace(/\/$/, '');
  return 'http://localhost:3000';
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
