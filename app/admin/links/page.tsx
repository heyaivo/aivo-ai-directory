import type { Metadata } from 'next';
import { LinkChecker } from '@/components/admin/LinkChecker';
import { DatabaseError, NoDatabase } from '@/components/admin/Notice';
import type { LinkReport } from '@/lib/admin-types';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { getMeta, listToolRecords } from '@/lib/store';

export const metadata: Metadata = { title: 'Link check' };
export const maxDuration = 60;

export default async function LinksPage() {
  await requireAdminPage('/admin/links');
  const head = (
    <div className="admin-head">
      <div>
        <h1>Link check</h1>
        <p>Makes sure every link still opens, so visitors never land on a dead page.</p>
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
    const [records, last] = await Promise.all([listToolRecords(), getMeta<LinkReport>('link_report')]);
    const tools = records.map((r) => ({ slug: r.tool.slug, name: r.tool.name, links: 1 + r.tool.links.length }));
    return (
      <main className="admin-main container" id="main">
        {head}
        <LinkChecker tools={tools} last={last} />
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
