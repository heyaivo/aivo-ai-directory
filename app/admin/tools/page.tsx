import type { Metadata } from 'next';
import Link from 'next/link';
import { ListPlus, Plus } from 'lucide-react';
import { DatabaseError, NoDatabase } from '@/components/admin/Notice';
import { ToolTable, type AdminToolRow } from '@/components/admin/ToolTable';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { listCategories, listToolRecords, type ToolRecord } from '@/lib/store';
import type { Category } from '@/lib/types';

export const metadata: Metadata = { title: 'Tools' };

export default async function AdminTools({ searchParams }: { searchParams: Promise<{ show?: string; cat?: string }> }) {
  await requireAdminPage('/admin/tools');
  const { show, cat } = await searchParams;
  const head = (
    <div className="admin-head">
      <div>
        <h1>Tools</h1>
        <p>Publish, feature, edit or remove entries. Drafts and the bin are never shown on the site.</p>
      </div>
      <div className="row" style={{ margin: 0 }}>
        <Link className="btn" href="/admin/import">
          <ListPlus size={16} aria-hidden="true" /> Bulk add
        </Link>
        <Link className="btn btn-primary" href="/admin/tools/new">
          <Plus size={16} aria-hidden="true" /> Add a tool
        </Link>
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

  let records: ToolRecord[], binned: ToolRecord[], cats: Category[];
  try {
    [records, binned, cats] = await Promise.all([listToolRecords(), listToolRecords({ deleted: true }), listCategories()]);
  } catch (err) {
    return (
      <main className="admin-main container" id="main">
        {head}
        <DatabaseError message={err instanceof Error ? err.message : String(err)} />
      </main>
    );
  }
  const byId = new Map(cats.map((c) => [c.id, c]));
  const toRow = (r: ToolRecord): AdminToolRow => ({
    slug: r.tool.slug,
    name: r.tool.name,
    creator: r.tool.creator,
    category: r.tool.category,
    categoryName: byId.get(r.tool.category)?.name ?? r.tool.category,
    categoryIcon: byId.get(r.tool.category)?.icon ?? '',
    published: r.tool.published,
    featured: r.tool.featured,
    issue: r.tool.status?.state === 'issue',
    thumbnailUrl: r.tool.thumbnailUrl,
    updatedAt: r.updatedAt,
    deletedAt: r.deletedAt,
  });

  return (
    <main className="admin-main container" id="main">
      {head}
      <ToolTable
        rows={records.map(toRow)}
        bin={binned.map(toRow)}
        categories={cats.map((c) => ({ id: c.id, name: c.name }))}
        initialShow={show}
        initialCat={cat}
      />
    </main>
  );
}
