import type { Metadata } from 'next';
import { Notice } from '@/components/admin/Notice';
import { ShareKit } from '@/components/admin/ShareKit';
import { requireAdminPage } from '@/lib/auth';
import { getCategories, getTools } from '@/lib/data';
import { shortPath } from '@/lib/shortlinks';
import { SITE, siteUrl } from '@/lib/site';

export const metadata: Metadata = { title: 'Share kit' };

/** Ready-made X posts with links to tool pages. Uses what is live on the site, so every link works. */
export default async function SharePage() {
  await requireAdminPage('/admin/share');
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const names = new Map(cats.map((c) => [c.id, c.name]));
  const base = siteUrl();
  const items = tools.map((t) => ({
    slug: t.slug,
    name: t.name,
    category: t.category,
    categoryName: names.get(t.category) ?? t.category,
    url: `${base}${shortPath(t.slug)}`,
    featured: t.featured,
  }));
  return (
    <main className="admin-main container" id="main">
      <div className="admin-head">
        <div>
          <h1>Share kit</h1>
          <p>Every tool has its own short link (like /zword), which opens its page. Tick the ones for your next post on X and copy the text, or open it straight in X.</p>
        </div>
      </div>
      {base.startsWith('http://localhost') ? (
        <Notice tone="warn">
          <p>The site address is not set, so these links point to localhost. On Vercel they use the real address automatically.</p>
        </Notice>
      ) : null}
      <ShareKit items={items} handle={SITE.xHandle} siteUrl={base} />
    </main>
  );
}
