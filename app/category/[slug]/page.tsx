import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryIcon } from '@/components/icons';
import { ToolBrowser } from '@/components/ToolBrowser';
import { getCategories, getCategory, getTools, toCard } from '@/lib/data';
import type { CategoryId } from '@/lib/types';

export const revalidate = 3600;

export async function generateStaticParams() {
  const cats = await getCategories();
  return cats.map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategory(slug);
  if (!cat) return { title: 'Category not found' };
  return {
    title: `${cat.name} — ${cat.count} verified tools`,
    description: cat.description,
    alternates: { canonical: `/category/${cat.id}` },
    openGraph: { title: `${cat.name} · aivo`, description: cat.description, url: `/category/${cat.id}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [cat, cats, tools] = await Promise.all([getCategory(slug), getCategories(), getTools()]);
  if (!cat) notFound();
  const inCat = tools.filter((t) => t.category === cat.id);
  const others = cats.filter((c) => c.id !== cat.id);

  return (
    <div className="container page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/categories">Categories</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{cat.short}</span>
      </nav>
      <header className="page-head page-head-cat">
        <span className="cat-icon cat-icon-lg" aria-hidden="true">
          <CategoryIcon icon={cat.icon} size={26} />
        </span>
        <div>
          <h1 className="h1">{cat.name}</h1>
          <p className="lede">{cat.description}</p>
        </div>
      </header>
      <ToolBrowser tools={inCat.map(toCard)} categories={[]} lockedCategory={cat.id as CategoryId} />
      {others.length ? (
        <aside className="other-cats" aria-label="Other categories">
          <h2 className="h3">Other categories</h2>
          <div className="chip-row chip-row-wrap">
            {others.map((c) => (
              <Link key={c.id} href={`/category/${c.id}`} className="chip">
                <CategoryIcon icon={c.icon} size={14} />
                {c.short} <span className="chip-count">{c.count}</span>
              </Link>
            ))}
          </div>
        </aside>
      ) : null}
    </div>
  );
}
