/**
 * The short-link table for the built-in tools (data/). Server and build only: it reads the
 * whole catalogue, so client components get what they need as props instead.
 * Relative imports, because next.config.ts loads this file too.
 */
import { SEED_TOOLS } from '../data';
import { LEGACY_REDIRECTS } from './legacy';
import { RESERVED_PATHS, SHORT_ALIASES } from './short-aliases';

const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function buildTable() {
  const slugs = new Set(SEED_TOOLS.map((t) => t.slug));
  /** Every code that works, and the tool it opens. */
  const codeToSlug = new Map<string, string>();
  /** The code the share buttons use for each tool. */
  const preferred = new Map<string, string>();
  // An old link (lib/legacy.ts) keeps going where it always went, so it is never a new code.
  const free = (code: string) => CODE_RE.test(code) && !RESERVED_PATHS.has(code) && !(code in LEGACY_REDIRECTS);

  for (const [alias, slug] of Object.entries(SHORT_ALIASES)) {
    if (!slugs.has(slug) || !free(alias) || (slugs.has(alias) && alias !== slug)) continue;
    codeToSlug.set(alias, slug);
    if (!preferred.has(slug)) preferred.set(slug, alias);
  }
  for (const slug of slugs) {
    if (free(slug) && !codeToSlug.has(slug)) codeToSlug.set(slug, slug);
    // A slug that is also an old link to its own page already works through that redirect.
    const works = codeToSlug.get(slug) === slug || LEGACY_REDIRECTS[slug] === `/tools/${slug}`;
    if (!preferred.has(slug) && works) preferred.set(slug, slug);
  }
  return { codeToSlug, preferred };
}

const TABLE = buildTable();

/** Redirects for next.config.ts: `/<code>` → `/tools/<slug>`. */
export const SHORT_REDIRECTS: { source: string; destination: string }[] = [...TABLE.codeToSlug].map(([code, slug]) => ({
  source: `/${code}`,
  destination: `/tools/${slug}`,
}));

/** The short path for a tool, e.g. /zword. Tools added later in the admin keep their full path. */
export function shortPath(slug: string): string {
  const code = TABLE.preferred.get(slug);
  return code ? `/${code}` : `/tools/${slug}`;
}

/** The aliases of the given tools (code → slug), for the old-style /#code links on the home page. */
export function aliasesFor(slugs: Iterable<string>): Record<string, string> {
  const wanted = new Set(slugs);
  const out: Record<string, string> = {};
  for (const [code, slug] of TABLE.codeToSlug) if (code !== slug && wanted.has(slug)) out[code] = slug;
  return out;
}
