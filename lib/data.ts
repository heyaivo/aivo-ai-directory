import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { SEED_TOOLS } from '@/data';
import { DEFAULT_CATEGORIES } from './categories';
import { hasDatabase } from './db';
import { readCatalog } from './store';
import type { Category, CategoryWithCount, Tool } from './types';

/**
 * The one place public pages read tools and categories from.
 * With DATABASE_URL set, the data comes from Postgres (edited in /admin) and is cached
 * under the "catalog" tag until an admin change or an hourly refresh.
 * Without a database, the verified seed files in /data are used as they are.
 */

export const CATALOG_TAG = 'catalog';

interface Catalog {
  tools: Tool[];
  categories: Category[];
}

const SEED_CATALOG: Catalog = { tools: SEED_TOOLS, categories: DEFAULT_CATEGORIES };

const loadDbCatalog = unstable_cache(readCatalog, ['aivo-catalog-v1'], { tags: [CATALOG_TAG], revalidate: 3600 });

const getCatalog = cache(async (): Promise<Catalog> => (hasDatabase() ? loadDbCatalog() : SEED_CATALOG));

/** Published tools in recommended order: by category, featured first, then curated order. */
export async function getTools(): Promise<Tool[]> {
  const { tools, categories } = await getCatalog();
  const order = new Map(categories.filter((c) => c.visible).map((c) => [c.id, c.order]));
  const indexed = tools.filter((t) => t.published && order.has(t.category)).map((t, i) => ({ t, i }));
  indexed.sort(
    (a, b) =>
      (order.get(a.t.category) ?? 999) - (order.get(b.t.category) ?? 999) ||
      Number(b.t.featured) - Number(a.t.featured) ||
      a.i - b.i,
  );
  return indexed.map((x) => x.t);
}

export async function getTool(slug: string): Promise<Tool | null> {
  const tools = await getTools();
  return tools.find((t) => t.slug === slug) ?? null;
}

/** Visible categories that have at least one published tool (empty ones are never shown). */
export async function getCategories(): Promise<CategoryWithCount[]> {
  const [tools, { categories }] = await Promise.all([getTools(), getCatalog()]);
  const counts = new Map<string, number>();
  for (const t of tools) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
  return categories
    .filter((c) => c.visible && (counts.get(c.id) ?? 0) > 0)
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }));
}

export async function getCategory(id: string): Promise<CategoryWithCount | null> {
  const cats = await getCategories();
  return cats.find((c) => c.id === id) ?? null;
}

/** Up to `n` other tools from the same category, featured first. */
export function relatedTools(tool: Tool, all: Tool[], n = 4): Tool[] {
  return all
    .filter((t) => t.category === tool.category && t.slug !== tool.slug)
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, n);
}

/** Newest model and tool releases (by release date, not by when we added them). */
export function newestReleases(all: Tool[], n = 6): Tool[] {
  return all
    .filter((t) => t.releasedAt)
    .sort((a, b) => (b.releasedAt ?? '').localeCompare(a.releasedAt ?? ''))
    .slice(0, n);
}

export interface SiteStats {
  tools: number;
  categories: number;
  free: number;
  noSignup: number;
  open: number;
  lastVerified: string;
}

export function siteStats(all: Tool[], cats: CategoryWithCount[]): SiteStats {
  return {
    tools: all.length,
    categories: cats.length,
    free: all.filter((t) => t.pricing === 'free').length,
    noSignup: all.filter((t) => t.signup === 'none').length,
    open: all.filter((t) => t.openness === 'open-source' || t.openness === 'open-weights').length,
    lastVerified: all.reduce((max, t) => (t.verifiedAt > max ? t.verifiedAt : max), ''),
  };
}
