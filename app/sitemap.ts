import type { MetadataRoute } from 'next';
import { getCategories, getTools } from '@/lib/data';
import { absoluteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const latest = tools.reduce((max, t) => ((t.updatedAt ?? t.verifiedAt) > max ? (t.updatedAt ?? t.verifiedAt) : max), '');
  return [
    { url: absoluteUrl('/'), lastModified: latest, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/library'), lastModified: latest, changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/categories'), lastModified: latest, changeFrequency: 'weekly', priority: 0.6 },
    { url: absoluteUrl('/about'), changeFrequency: 'monthly', priority: 0.4 },
    ...cats.map((c) => ({
      url: absoluteUrl(`/category/${c.id}`),
      lastModified: latest,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...tools.map((t) => ({
      url: absoluteUrl(`/tools/${t.slug}`),
      lastModified: t.updatedAt ?? t.verifiedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
