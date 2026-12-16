import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DatabaseError, NoDatabase, Notice } from '@/components/admin/Notice';
import { ToolForm } from '@/components/admin/ToolForm';
import { timeAgo } from '@/lib/admin-format';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { getToolRecord, listCategories, type ToolRecord } from '@/lib/store';
import type { Category } from '@/lib/types';

export const metadata: Metadata = { title: 'Edit tool' };

export default async function EditToolPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ created?: string }> }) {
  const { slug } = await params;
  const { created } = await searchParams;
  await requireAdminPage(`/admin/tools/${slug}`);
  if (!hasDatabase()) {
    return (
      <main className="admin-main container" id="main">
        <NoDatabase />
      </main>
    );
  }
  let rec: ToolRecord | null, cats: Category[];
  try {
    [rec, cats] = await Promise.all([getToolRecord(slug), listCategories()]);
  } catch (err) {
    return (
      <main className="admin-main container" id="main">
        <DatabaseError message={err instanceof Error ? err.message : String(err)} />
      </main>
    );
  }
  if (!rec || rec.deletedAt) notFound();

  return (
    <main className="admin-main container" id="main">
      <div className="admin-head">
        <div>
          <p className="eyebrow">
            <Link href="/admin/tools">Tools</Link> / edit
          </p>
          <h1>{rec.tool.name}</h1>
          <p>
            {rec.tool.published ? 'Published' : 'Draft'} · last saved {timeAgo(rec.updatedAt)}
            {rec.updatedBy ? ` by ${rec.updatedBy === 'seed' ? 'the verified import' : `@${rec.updatedBy}`}` : ''}
          </p>
        </div>
      </div>
      {created ? (
        <Notice tone="ok">
          <p>
            <strong>Created.</strong>{' '}
            {rec.tool.published ? 'It is live on the site.' : 'It is a draft: tick Published and save when it is ready to go live.'}
          </p>
        </Notice>
      ) : null}
      <ToolForm mode="edit" initial={rec.tool} version={rec.version} categories={cats.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))} />
    </main>
  );
}
