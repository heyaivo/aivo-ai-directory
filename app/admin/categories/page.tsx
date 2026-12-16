import type { Metadata } from 'next';
import { CategoryManager } from '@/components/admin/CategoryManager';
import { DatabaseError, NoDatabase } from '@/components/admin/Notice';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { categoryToolCounts, listCategories } from '@/lib/store';

export const metadata: Metadata = { title: 'Categories' };

export default async function CategoriesAdmin() {
  await requireAdminPage('/admin/categories');
  const head = (
    <div className="admin-head">
      <div>
        <h1>Categories</h1>
        <p>Rename, reorder, hide or add categories. A category only appears on the site once it has at least one published tool.</p>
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
  try {
    const [cats, counts] = await Promise.all([listCategories(), categoryToolCounts()]);
    const rows = cats.map((c) => ({ ...c, ...(counts[c.id] ?? { live: 0, published: 0, binned: 0 }) }));
    return (
      <main className="admin-main container" id="main">
        {head}
        <CategoryManager initial={rows} />
      </main>
    );
  } catch (err) {
    return (
      <main className="admin-main container" id="main">
        {head}
        <DatabaseError message={err instanceof Error ? err.message : String(err)} />
      </main>
    );
  }
}
