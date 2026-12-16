// Sanity checks for the seed data. Run from the project root with: npx --yes tsx scripts/check-data.mts
import { SEED_TOOLS } from '../data/index';
import { CATEGORY_IDS } from '../lib/types';
import config from '../next.config';

const problems: string[] = [];
const slugs = new Set(SEED_TOOLS.map((t) => t.slug));
const names = new Map<string, string>();
const primaries = new Map<string, string>();

for (const t of SEED_TOOLS) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)) problems.push(`bad slug ${t.slug}`);
  if (!CATEGORY_IDS.includes(t.category)) problems.push(`bad category ${t.slug}`);
  if (t.summary.length > 140) problems.push(`summary ${t.summary.length} chars: ${t.slug}`);
  if (t.description.length < 40) problems.push(`short description: ${t.slug}`);
  const n = t.name.toLowerCase();
  if (names.has(n)) problems.push(`duplicate name ${t.name}: ${t.slug} & ${names.get(n)}`);
  names.set(n, t.slug);
  const p = t.primary.url.replace(/\/$/, '');
  if (primaries.has(p)) problems.push(`same primary URL ${p}: ${t.slug} & ${primaries.get(p)}`);
  primaries.set(p, t.slug);
  for (const l of [t.primary, ...t.links]) {
    if (!/^https:\/\/[^\s]+$/.test(l.url)) problems.push(`bad url ${l.url} in ${t.slug}`);
  }
  const urls = [t.primary, ...t.links].map((l) => l.url);
  if (new Set(urls).size !== urls.length) problems.push(`duplicate link in ${t.slug}`);
  if (!t.verifiedVia.length) problems.push(`no verifiedVia: ${t.slug}`);
  if (!t.sources.length) problems.push(`no sources: ${t.slug}`);
  if (!t.usage.length) problems.push(`no usage: ${t.slug}`);
  if (t.pricing === 'free' && !t.pricingNote) problems.push(`free without note: ${t.slug}`);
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
