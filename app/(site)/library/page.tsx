import type { Metadata } from 'next';
import { ToolBrowser } from '@/components/ToolBrowser';
import { cardMaker } from '@/lib/cards';
import { getCategories, getTools } from '@/lib/data';
import { socialMeta } from '@/lib/site';

export const revalidate = 3600;

const description =
  'Search and filter every verified AI model, app and API: free or paid, no sign-up, open source, online demo or API. Direct links and honest pricing.';

export const metadata: Metadata = {
  title: 'The library — every verified AI tool',
  description,
  alternates: { canonical: '/library' },
  ...socialMeta({ title: 'The library · aivo', description, path: '/library' }),
};

export default async function LibraryPage() {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  return (
    <div className="container page">
      <header className="page-head">
        <p className="eyebrow">Library</p>
        <h1 className="h1">Every verified tool</h1>
        <p className="lede">
          {tools.length} AI models, apps and APIs across {cats.length} categories. Filter by price, sign-up, openness or whether there’s an
          online demo.
        </p>
      </header>
      <ToolBrowser
        tools={tools.map(cardMaker(cats))}
        categories={cats.map((c) => ({ id: c.id, name: c.name, short: c.short, icon: c.icon, count: c.count }))}
      />
    </div>
  );
}
