import { SEED_TOOLS } from '@/data';
import { CATEGORIES, CATEGORY_BY_ID } from './categories';
import type { Category, CategoryId, CategoryWithCount, Tool } from './types';

/**
 * The one place pages read tools and categories from.
 * Today the data comes from the verified seed files in /data; when a database is
 * connected (see lib/db.ts) the same functions read from it instead.
 */

export interface ToolSource {
  tools(): Promise<Tool[]>;
  categories(): Promise<Category[]>;
}

const seedSource: ToolSource = {
  async tools() {
    return SEED_TOOLS;
  },
  async categories() {
    return CATEGORIES;
  },
};

let source: ToolSource = seedSource;

/** Lets the database layer replace the seed source at start-up. */
export function setToolSource(next: ToolSource) {
  source = next;
}

const categoryOrder = (id: CategoryId, cats: Category[]) => cats.find((c) => c.id === id)?.order ?? 99;

/** Published tools in recommended order: by category, featured first, then curated order. */
export async function getTools(): Promise<Tool[]> {
  const [tools, cats] = await Promise.all([source.tools(), source.categories()]);
  const visible = new Set(cats.filter((c) => c.visible).map((c) => c.id));
  const indexed = tools.filter((t) => t.published && visible.has(t.category)).map((t, i) => ({ t, i }));
  indexed.sort(
    (a, b) =>
      categoryOrder(a.t.category, cats) - categoryOrder(b.t.category, cats) || Number(b.t.featured) - Number(a.t.featured) || a.i - b.i,
  );
  return indexed.map((x) => x.t);
}

export async function getTool(slug: string): Promise<Tool | null> {
  const tools = await getTools();
  return tools.find((t) => t.slug === slug) ?? null;
}

/** Visible categories that have at least one published tool (empty ones are never shown). */
export async function getCategories(): Promise<CategoryWithCount[]> {
  const [tools, cats] = await Promise.all([getTools(), source.categories()]);
  const counts = new Map<CategoryId, number>();
  for (const t of tools) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
  return cats
    .filter((c) => c.visible && (counts.get(c.id) ?? 0) > 0)
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }));
}

export async function getCategory(id: string): Promise<CategoryWithCount | null> {
  const cats = await getCategories();
  return cats.find((c) => c.id === id) ?? null;
}

export function categoryName(id: CategoryId): string {
  return CATEGORY_BY_ID[id]?.name ?? id;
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

/** The slimmed-down fields the search page sends to the browser. */
export interface ToolCardData {
  slug: string;
  name: string;
  creator: string;
  category: CategoryId;
  tags: string[];
  kind: Tool['kind'];
  summary: string;
  modelType?: string;
  primary: Tool['primary'];
  pricing: Tool['pricing'];
  signup: Tool['signup'];
  openness: Tool['openness'];
  api: Tool['api'];
  demo: boolean;
  featured: boolean;
  addedAt: string;
  releasedAt?: string;
  likes?: number;
  downloads?: number;
  thumbnailUrl?: string;
}

export function toCard(t: Tool): ToolCardData {
  return {
    slug: t.slug,
    name: t.name,
    creator: t.creator,
    category: t.category,
    tags: t.tags,
    kind: t.kind,
    summary: t.summary,
    modelType: t.modelType,
    primary: t.primary,
    pricing: t.pricing,
    signup: t.signup,
    openness: t.openness,
    api: t.api,
    demo: [t.primary, ...t.links].some((l) => l.kind === 'demo'),
    featured: t.featured,
    addedAt: t.addedAt,
    releasedAt: t.releasedAt,
    likes: t.hf?.likes,
    downloads: t.hf?.downloads,
    thumbnailUrl: t.thumbnailUrl,
  };
}
