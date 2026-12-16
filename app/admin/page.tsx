import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { DatabaseError, NoDatabase, Notice } from '@/components/admin/Notice';
import { addDays } from '@/lib/analytics-core';
import { analyticsEnabled, readStats, statsToday } from '@/lib/analytics-db';
import { daysSince, describeAction, timeAgo } from '@/lib/admin-format';
import type { LinkReport } from '@/lib/admin-types';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { categoryToolCounts, getMeta, listCategories, listToolRecords, recentAudit } from '@/lib/store';

export const metadata: Metadata = { title: 'Overview' };

const STALE_DAYS = 90;

export default async function AdminHome() {
  const admin = await requireAdminPage('/admin');
  if (!hasDatabase()) {
    return (
      <main className="admin-main container" id="main">
        <Head login={admin.login} />
        <NoDatabase />
      </main>
    );
  }

  let data;
  try {
    const [records, binned, cats, counts, activity, linkReport] = await Promise.all([
      listToolRecords(),
      listToolRecords({ deleted: true }),
      listCategories(),
      categoryToolCounts(),
      recentAudit(12),
      getMeta<LinkReport>('link_report'),
    ]);
    data = { records, binned, cats, counts, activity, linkReport };
  } catch (err) {
    return (
      <main className="admin-main container" id="main">
        <Head login={admin.login} />
        <DatabaseError message={err instanceof Error ? err.message : String(err)} />
      </main>
    );
  }

  const { records, binned, cats, counts, activity, linkReport } = data;
  const tools = records.map((r) => r.tool);
  const published = tools.filter((t) => t.published);
  const drafts = records.filter((r) => !r.tool.published);
  const issues = records.filter((r) => r.tool.status?.state === 'issue');
  const stale = records.filter((r) => r.tool.published && daysSince(r.tool.verifiedAt) > STALE_DAYS);
  const visibleCats = cats.filter((c) => c.visible && (counts[c.id]?.published ?? 0) > 0);

  return (
    <main className="admin-main container" id="main">
      <Head login={admin.login} />

      <div className="stat-grid">
        <Stat label="Published" value={published.length} note={`${tools.length} in total`} href="/admin/tools?show=published" />
        <Stat label="Drafts" value={drafts.length} note="Not visible on the site" href="/admin/tools?show=drafts" />
        <Stat label="Editor’s picks" value={published.filter((t) => t.featured).length} note="Featured on the home page" href="/admin/tools?show=featured" />
        <Stat label="Categories shown" value={visibleCats.length} note={`${cats.length} in total`} href="/admin/categories" />
      </div>

      <Traffic />

      <section className="admin-section" aria-labelledby="attention">
        <h2 id="attention">Needs attention</h2>
        {drafts.length + issues.length + stale.length === 0 ? (
          <Notice tone="ok">
            <p>Nothing to do: no drafts, no reported problems, and every published tool was checked in the last {STALE_DAYS} days.</p>
          </Notice>
        ) : (
          <ul className="admin-list">
            {drafts.slice(0, 8).map((r) => (
              <li key={`d-${r.tool.slug}`}>
                <span className="pill pill-warn">Draft</span>
                <span className="grow">
                  <Link className="title" href={`/admin/tools/${r.tool.slug}`}>
                    {r.tool.name}
                  </Link>
                  <span className="sub">Review it, then publish · added {timeAgo(r.createdAt)}</span>
                </span>
              </li>
            ))}
            {issues.slice(0, 8).map((r) => (
              <li key={`i-${r.tool.slug}`}>
                <span className="pill pill-bad">Problem</span>
                <span className="grow">
                  <Link className="title" href={`/admin/tools/${r.tool.slug}`}>
                    {r.tool.name}
                  </Link>
                  <span className="sub">{r.tool.status?.note ?? 'Marked as having a problem'}</span>
                </span>
              </li>
            ))}
            {stale.slice(0, 8).map((r) => (
              <li key={`s-${r.tool.slug}`}>
                <span className="pill">Re-check</span>
                <span className="grow">
                  <Link className="title" href={`/admin/tools/${r.tool.slug}`}>
                    {r.tool.name}
                  </Link>
                  <span className="sub">Last checked {daysSince(r.tool.verifiedAt)} days ago</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-section" aria-labelledby="links">
        <h2 id="links">Links</h2>
        {linkReport ? (
          <Notice tone={linkReport.broken ? 'bad' : linkReport.blocked || linkReport.error || linkReport.moved ? 'warn' : 'ok'}>
            <p>
              Last check {timeAgo(linkReport.at)}: {linkReport.checked} links · {linkReport.ok} working · {linkReport.broken} broken ·{' '}
              {linkReport.moved} moved · {linkReport.blocked + linkReport.error} to check by hand. <Link href="/admin/links">Open the link check</Link>
            </p>
          </Notice>
        ) : (
          <Notice>
            <p>
              The links have not been checked from here yet. <Link href="/admin/links">Run a link check</Link>
            </p>
          </Notice>
        )}
      </section>

      <section className="admin-section" aria-labelledby="by-cat">
        <h2 id="by-cat">By category</h2>
        <ul className="admin-list">
          {cats.map((c) => {
            const n = counts[c.id] ?? { live: 0, published: 0, binned: 0 };
            return (
              <li key={c.id}>
                <span className="grow">
                  <Link className="title" href={`/admin/tools?cat=${c.id}`}>
                    {c.name}
                  </Link>
                  <span className="sub">
                    {n.published} published · {n.live - n.published} draft{n.live - n.published === 1 ? '' : 's'}
                    {!c.visible ? ' · hidden' : n.published === 0 ? ' · hidden until it has a published tool' : ''}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="admin-section" aria-labelledby="activity">
        <h2 id="activity">Recent activity</h2>
        {activity.length ? (
          <ul className="admin-list">
            {activity.map((a) => (
              <li key={a.id}>
                <span className="grow">
                  <span className="title">
                    {a.actor === 'system' ? 'System' : `@${a.actor}`} {describeAction(a.action)}
                    {a.target && !a.action.startsWith('seed') && a.action !== 'media.upload' && a.action !== 'admin.sign-in' ? ` ${a.target}` : ''}
                  </span>
                  <span className="sub">{timeAgo(a.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No activity yet.</p>
        )}
        <p className="small muted" style={{ marginTop: 10 }}>
          {binned.length} tool{binned.length === 1 ? '' : 's'} in the bin.
        </p>
      </section>
    </main>
  );
}

/** Today's and this week's real visits, or a pointer to set statistics up. Never invents numbers. */
async function Traffic() {
  if (!analyticsEnabled()) {
    return (
      <section className="admin-section" aria-labelledby="traffic">
        <h2 id="traffic">Visitors</h2>
        <Notice>
          <p>
            Visitor statistics are not set up yet. <Link href="/admin/analytics">See how to turn them on</Link>
          </p>
        </Notice>
      </section>
    );
  }
  const today = statsToday();
  let week;
  try {
    week = await readStats(addDays(today, -6), today, 1);
  } catch {
    return (
      <section className="admin-section" aria-labelledby="traffic">
        <h2 id="traffic">Visitors</h2>
        <Notice tone="warn">
          <p>
            The statistics database could not be reached just now. <Link href="/admin/analytics">Open analytics</Link>
          </p>
        </Notice>
      </section>
    );
  }
  const t = week.daily.find((d) => d.day === today) ?? { pv: 0, uv: 0, visit: 0 };
  return (
    <section className="admin-section" aria-labelledby="traffic">
      <h2 id="traffic">Visitors</h2>
      <div className="stat-grid">
        <Stat label="Visitors today" value={t.uv} note={`${t.pv.toLocaleString('en')} page views`} href="/admin/analytics?range=today" />
        <Stat label="Visitors, 7 days" value={week.totals.uv} note="Each person once per day" href="/admin/analytics?range=7d" />
        <Stat label="Page views, 7 days" value={week.totals.pv} note={`${week.totals.visit.toLocaleString('en')} visits`} href="/admin/analytics?range=7d" />
        <Stat label="Tool link clicks, 7 days" value={week.totals.toolOut} note="Clicks to tools’ own sites" href="/admin/analytics?range=7d" />
      </div>
    </section>
  );
}

function Head({ login }: { login: string }) {
  return (
    <div className="admin-head">
      <div>
        <h1>Hello, {login}</h1>
        <p>Everything you change here goes live on the site within a few seconds.</p>
      </div>
      <Link className="btn btn-primary" href="/admin/tools/new">
        <Plus size={16} aria-hidden="true" /> Add a tool
      </Link>
    </div>
  );
}

function Stat({ label, value, note, href }: { label: string; value: number; note: string; href: string }) {
  return (
    <Link className="stat" href={href}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value.toLocaleString('en')}</span>
      <span className="stat-note">{note}</span>
    </Link>
  );
}
