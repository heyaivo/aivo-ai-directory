import type { Metadata } from 'next';
import { DatabaseError, NoDatabase } from '@/components/admin/Notice';
import { ToolForm } from '@/components/admin/ToolForm';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { listCategories } from '@/lib/store';
import type { Category, Tool } from '@/lib/types';
import { todayIso } from '@/lib/validate';

export const metadata: Metadata = { title: 'Add a tool' };

export default async function NewToolPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  await requireAdminPage('/admin/tools/new');
  const { category } = await searchParams;
  const head = (
    <div className="admin-head">
      <div>
        <h1>Add a tool</h1>
        <p>Only add what you have checked yourself on the official site. To add Hugging Face models, Bulk add fills everything in for you.</p>
      </div>
    </div>
  );
  if (!hasDatabase()) {
    return (
      <main className="admin-main container" id="main">
        {head}
        <NoDatabase />
      </main>
    );
  }
  let cats: Category[];
  try {
    cats = await listCategories();
  } catch (err) {
    return (
      <main className="admin-main container" id="main">
        {head}
        <DatabaseError message={err instanceof Error ? err.message : String(err)} />
      </main>
    );
  }
  const today = todayIso();
  const blank: Tool = {
    slug: '',
    name: '',
    creator: '',
    category: cats.some((c) => c.id === category) ? (category as string) : '',
    tags: [],
    kind: 'web-app',
    summary: '',
    description: '',
    primary: { kind: 'website', label: '', url: '' },
    links: [],
    pricing: 'unknown',
    signup: 'unknown',
    openness: 'unknown',
    api: 'unknown',
    usage: [],
    limitations: [],
    verifiedAt: today,
    verifiedVia: [],
    sources: [],
    featured: false,
    published: false,
    addedAt: today,
  };
  return (
    <main className="admin-main container" id="main">
      {head}
      <ToolForm mode="create" initial={blank} categories={cats.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))} />
    </main>
  );
}
