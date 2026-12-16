import type { Category, Tool } from './types';

/** The slimmed-down fields that tool cards and the search page send to the browser. */
export interface ToolCardData {
  slug: string;
  name: string;
  creator: string;
  category: string;
  categoryName: string;
  categoryShort: string;
  categoryIcon: string;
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

type CategoryInfo = Pick<Category, 'id' | 'name' | 'short' | 'icon'>;

/** Returns a function that turns a tool into card data, using the given categories for labels and icons. */
export function cardMaker(categories: readonly CategoryInfo[]): (t: Tool) => ToolCardData {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return (t) => {
    const cat = byId.get(t.category);
    return {
      slug: t.slug,
      name: t.name,
      creator: t.creator,
      category: t.category,
      categoryName: cat?.name ?? t.category,
      categoryShort: cat?.short ?? t.category,
      categoryIcon: cat?.icon ?? '',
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
  };
}
