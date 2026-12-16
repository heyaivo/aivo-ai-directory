// Sanity checks for the seed data. Run from the project root with: npx --yes tsx scripts/check-data.mts
import { SEED_TOOLS } from '../data/index';
import { DEFAULT_CATEGORIES } from '../lib/categories';
import { validateTool } from '../lib/validate';
import config from '../next.config';

const problems: string[] = [];
const slugs = new Set(SEED_TOOLS.map((t) => t.slug));
const names = new Map<string, string>();
const primaries = new Map<string, string>();
const categories = DEFAULT_CATEGORIES.map((c) => c.id);

for (const t of SEED_TOOLS) {
  // The same rules the admin form uses.
  const { errors } = validateTool(t, { categories });
  for (const [field, message] of Object.entries(errors)) problems.push(`${t.slug} · ${field}: ${message}`);
  // Extra rules for the hand-written seed.
  const n = t.name.toLowerCase();
  if (names.has(n)) problems.push(`duplicate name ${t.name}: ${t.slug} & ${names.get(n)}`);
  names.set(n, t.slug);
  const p = t.primary.url.replace(/\/$/, '');
  if (primaries.has(p)) problems.push(`same primary URL ${p}: ${t.slug} & ${primaries.get(p)}`);
  primaries.set(p, t.slug);
}

const cfg = (config as unknown as { default?: typeof config }).default ?? config;
const redirects = await cfg.redirects!();
for (const r of redirects) {
  const m = r.destination.match(/^\/tools\/(.+)$/);
  if (m && !slugs.has(m[1])) problems.push(`redirect target missing: ${r.destination}`);
}

const byCat: Record<string, number> = {};
for (const t of SEED_TOOLS) byCat[t.category] = (byCat[t.category] ?? 0) + 1;
console.log('tools:', SEED_TOOLS.length, byCat);
console.log(
  'featured:',
  SEED_TOOLS.filter((t) => t.featured)
    .map((t) => t.slug)
    .join(', '),
);
console.log(problems.length ? `PROBLEMS (${problems.length}):\n` + problems.join('\n') : 'no problems');
