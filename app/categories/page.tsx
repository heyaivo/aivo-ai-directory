import type { Metadata } from 'next';
import { CategoryGrid } from '@/components/CategoryGrid';
import { getCategories } from '@/lib/data';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Categories',
  description:
    'Uncensored and open-source models, chat apps, image and video generation, agents, APIs, free APIs, developer tools and more.',
  alternates: { canonical: '/categories' },
};

export default async function CategoriesPage() {
  const cats = await getCategories();
  return (
    <div className="container page">
      <header className="page-head">
        <p className="eyebrow">Categories</p>
        <h1 className="h1">Browse by category</h1>
        <p className="lede">Each category only lists tools we could verify. Empty categories stay hidden until they have entries.</p>
      </header>
      <CategoryGrid categories={cats} />
    </div>
  );
}
