import type { Metadata } from 'next';
import { DatabaseError, NoDatabase } from '@/components/admin/Notice';
import { ImportForm } from '@/components/admin/ImportForm';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { listCategories } from '@/lib/store';
import type { Category } from '@/lib/types';

export const metadata: Metadata = { title: 'Bulk add models' };

export default async function ImportPage() {
  await requireAdminPage('/admin/import');
  const head = (
    <div className="admin-head">
      <div>
        <h1>Bulk add models</h1>
        <p>Paste Hugging Face model links. The details are read from Hugging Face itself, and each model is added as a draft for you to review.</p>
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
  const fallback = cats.find((c) => c.id === 'open-source-models')?.id ?? cats[0]?.id ?? '';
  return (
    <main className="admin-main container" id="main">
      {head}
      <ImportForm categories={cats.map((c) => ({ id: c.id, name: c.name }))} defaultCategory={fallback} />
    </main>
  );
}
