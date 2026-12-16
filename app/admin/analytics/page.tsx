import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Notice } from '@/components/admin/Notice';
import { RankList, type RankItem } from '@/components/admin/RankList';
import { TrendChart } from '@/components/admin/TrendChart';
import { DEFAULT_CATEGORIES } from '@/lib/categories';
import { addDays } from '@/lib/analytics-core';
import { analyticsEnabled, readStats, statsTimeZone, statsToday, type StatsReport } from '@/lib/analytics-db';
import { requireAdminPage } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { listCategories, listToolRecords } from '@/lib/store';
import { SEED_TOOLS } from '@/data';

export const metadata: Metadata = { title: 'Analytics' };

const RANGES = {
  today: { label: 'Today', days: 1, offset: 0, prev: 'the day before' },
  yesterday: { label: 'Yesterday', days: 1, offset: 1, prev: 'the day before' },
  '7d': { label: '7 days', days: 7, offset: 0, prev: 'the 7 days before' },
  '30d': { label: '30 days', days: 30, offset: 0, prev: 'the 30 days before' },
  '90d': { label: '90 days', days: 90, offset: 0, prev: 'the 90 days before' },
} as const;
type RangeId = keyof typeof RANGES;

const EVENT_LABELS: Record<string, string> = {
  gate_shown: 'Follow screen shown',
  follow_click: 'Tapped “Follow”',
  unlock: 'Unlocked the library',
};

const fmt = (n: number) => n.toLocaleString('en');
const prettyDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Names for tool slugs and category ids, including tools that are drafts or in the bin. */
async function loadNames(): Promise<{ tools: Map<string, string>; cats: Map<string, string> }> {
  if (!hasDatabase()) {
    return { tools: new Map(SEED_TOOLS.map((t) => [t.slug, t.name])), cats: new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.name])) };
  }
  const [live, binned, cats] = await Promise.all([listToolRecords(), listToolRecords({ deleted: true }), listCategories()]);
  return {
    tools: new Map([...live, ...binned].map((r) => [r.tool.slug, r.tool.name])),
    cats: new Map(cats.map((c) => [c.id, c.name])),
  };
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdminPage('/admin/analytics');
  const { range: rawRange } = await searchParams;
  const range: RangeId = rawRange && rawRange in RANGES ? (rawRange as RangeId) : '7d';
  const cfg = RANGES[range];

  if (!analyticsEnabled()) {
    return (
      <main className="admin-main container" id="main">
        <Head />
        <Notice tone="warn">
          <p>
            <strong>Visitor statistics are not set up yet</strong>, so nothing is being counted. No numbers are shown until real visits are
            recorded.
          </p>
          <ol className="setup-steps">
            <li>
              In Vercel, open Integrations → Neon → Manage, and under More Products click Install on the Neon card. Auth and Realtime can
              stay off.
            </li>
            <li>
              Connect the new database to this project with only Production ticked and the Custom Prefix <code>ANALYTICS</code>. That
              creates the setting <code>ANALYTICS_DATABASE_URL</code>. A separate database keeps busy traffic from using up the main
              database’s free monthly allowance.
            </li>
            <li>Redeploy. Counting starts with the next visit.</li>
            <li>Step-by-step: the setup guide, step 6.</li>
          </ol>
        </Notice>
      </main>
    );
  }

  const today = statsToday();
  const to = addDays(today, -cfg.offset);
  const from = addDays(to, -(cfg.days - 1));

  let report: StatsReport;
  let names: Awaited<ReturnType<typeof loadNames>>;
  try {
    [report, names] = await Promise.all([readStats(from, to), loadNames()]);
  } catch (err) {
    const tablesMissing = (err as { code?: string } | null)?.code === '42P01';
    return (
      <main className="admin-main container" id="main">
        <Head />
        <RangeTabs current={range} />
        <Notice tone="bad">
          {tablesMissing ? (
            <p>
              <strong>The statistics tables were not found</strong>, probably because the statistics database was reset or replaced. They
              are created again automatically: reload this page. Counts stored before the reset are gone.
            </p>
          ) : (
            <p>
              <strong>The statistics database could not be reached.</strong> The site keeps working, but visits made while this lasts are
              not counted, and the numbers cannot be shown. Reload in a minute. If it keeps happening late in a busy month, the database’s
              free monthly allowance may be used up; it resets at the start of the next month (Vercel → Storage shows the usage).
            </p>
          )}
          <p className="small mono">{(err instanceof Error ? err.message : String(err)).slice(0, 300)}</p>
        </Notice>
      </main>
    );
  }

  const { totals, previous, lists, firstDay } = report;
  const multiDay = cfg.days > 1;
  const nothingYet = !firstDay;
  const toolName = (slug: string) => names.tools.get(slug) ?? slug;
  const catName = (id: string) => names.cats.get(id) ?? id;
  const countryName = (() => {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return (code: string) => {
      try {
        return dn.of(code) ?? code;
      } catch {
        return code;
      }
    };
  })();

  const pageLabel = (path: string): RankItem['label'] => {
    const fixed: Record<string, string> = { '/': 'Home', '/library': 'Library', '/categories': 'All categories', '/about': 'About' };
    const tool = path.match(/^\/tools\/(.+)$/)?.[1];
    const cat = path.match(/^\/category\/(.+)$/)?.[1];
    return fixed[path] ?? (tool ? toolName(tool) : cat ? `${catName(cat)} (category)` : path);
  };

  const pages: RankItem[] = lists.pv.map((r) => ({
    key: r.key,
    label: (
      <a href={r.key} target="_blank" rel="noopener">
        {pageLabel(r.key)}
      </a>
    ),
    sub: <span className="mono">{r.key}</span>,
    count: r.count,
  }));
  const toolLink = (slug: string) => (
    <Link href={`/admin/tools/${slug}`}>{toolName(slug)}</Link>
  );
  const viewedTools: RankItem[] = lists.tool.map((r) => ({ key: r.key, label: toolLink(r.key), count: r.count }));
  const clickedTools: RankItem[] = lists.out.filter((r) => r.key).map((r) => ({ key: r.key, label: toolLink(r.key), count: r.count }));
  const otherOut = lists.out.find((r) => r.key === '')?.count ?? 0;
  const categories: RankItem[] = lists.cat.map((r) => ({ key: r.key, label: catName(r.key), count: r.count }));
  const sources: RankItem[] = lists.src.map((r) => ({ key: r.key, label: r.key, count: r.count }));
  const countries: RankItem[] = lists.cty.map((r) => ({ key: r.key, label: countryName(r.key), sub: r.key, count: r.count }));
  const devices: RankItem[] = lists.dev.map((r) => ({ key: r.key, label: r.key[0].toUpperCase() + r.key.slice(1), count: r.count }));
  const ev = new Map(lists.ev.map((r) => [r.key, r.count]));
  const funnel: RankItem[] = ['gate_shown', 'follow_click', 'unlock'].map((k) => ({ key: k, label: EVENT_LABELS[k], count: ev.get(k) ?? 0 }));
  const shares = ev.get('share') ?? 0;
  const copies = ev.get('copy') ?? 0;

  return (
    <main className="admin-main container" id="main">
      <Head />
      <RangeTabs current={range} />

      {nothingYet ? (
        <Notice>
          <p>
            <strong>No visits recorded yet.</strong> Statistics are set up and counting; numbers appear here after the first visit to the
            public site. Visits while you are signed in as an admin are not counted, so open the site in a private tab to try it.
          </p>
        </Notice>
      ) : null}

      <div className="stat-grid stat-grid-analytics">
        <Stat label="Visitors" value={totals.uv} prev={previous?.uv} prevLabel={cfg.prev} note={multiDay ? 'Each person counted once per day' : 'Unique people'} />
        <Stat label="Page views" value={totals.pv} prev={previous?.pv} prevLabel={cfg.prev} note="Pages opened on the site" />
        <Stat label="Visits" value={totals.visit} prev={previous?.visit} prevLabel={cfg.prev} note="Arrivals from outside the site" />
        <Stat
          label="Tool link clicks"
          value={totals.toolOut}
          prev={previous?.toolOut}
          prevLabel={cfg.prev}
          note={`${fmt(totals.out - totals.toolOut)} other outbound link${totals.out - totals.toolOut === 1 ? '' : 's'}`}
        />
      </div>

      {multiDay && report.daily.length > 1 ? (
        <section className="admin-section" aria-label="Trend">
          <TrendChart points={report.daily.map((d) => ({ day: d.day, pv: d.pv, uv: d.uv, recorded: d.recorded }))} />
        </section>
      ) : null}

      <div className="rank-grid">
        <RankList title="Top pages" items={pages} />
        <RankList title="Sources" items={sources} empty="No visits from outside the site in this period." />
        <RankList title="Most viewed tools" items={viewedTools} />
        <RankList
          title="Most clicked tools"
          items={clickedTools}
          footer={otherOut ? `${fmt(otherOut)} click${otherOut === 1 ? '' : 's'} on other outbound links (for example sources).` : undefined}
        />
        <RankList title="Categories" items={categories} footer="Views of a category page or of a tool in it." />
        <RankList title="Countries" items={countries} empty="No country information in this period." />
        <RankList title="Devices" items={devices} />
        <RankList
          title="Follow screen"
          items={funnel}
          ordered
          scaleTo={funnel[0].count || undefined}
          empty="The follow screen was not shown in this period."
          footer={`Shared a tool: ${fmt(shares)} · Copied a command or text: ${fmt(copies)}`}
        />
      </div>

      <p className="small muted analytics-foot">
        Days run midnight to midnight, {statsTimeZone() === 'UTC' ? 'UTC' : statsTimeZone().replace(/_/g, ' ')} time.
        {firstDay ? ` Counting since ${prettyDay(firstDay)}.` : ''} Not counted: bots, visitors who turned on “Do Not Track” or Global
        Privacy Control, and you while signed in. No cookies are used and no IP addresses are stored.
      </p>
    </main>
  );
}

function Head() {
  return (
    <div className="admin-head">
      <div>
        <h1>Analytics</h1>
        <p>Real visits to the public site, counted without cookies. Nothing here is estimated or made up.</p>
      </div>
    </div>
  );
}

function RangeTabs({ current }: { current: RangeId }) {
  return (
    <nav className="chip-row chip-row-wrap range-tabs" aria-label="Time period">
      {(Object.keys(RANGES) as RangeId[]).map((id) => (
        <Link key={id} className="chip" href={`/admin/analytics?range=${id}`} aria-current={id === current ? 'true' : undefined}>
          {RANGES[id].label}
        </Link>
      ))}
    </nav>
  );
}

function Stat({ label, value, note, prev, prevLabel }: { label: string; value: number; note: string; prev?: number; prevLabel: string }) {
  let delta: React.ReactNode = null;
  if (typeof prev === 'number') {
    if (prev === 0 && value === 0) delta = null;
    else if (prev === 0) delta = <span className="delta delta-up">New · none {prevLabel}</span>;
    else {
      const pct = Math.round(((value - prev) / prev) * 100);
      const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
      const tone = pct > 0 ? 'delta-up' : pct < 0 ? 'delta-down' : 'delta-flat';
      delta = (
        <span className={`delta ${tone}`}>
          <Icon size={14} aria-hidden="true" />
          {pct > 0 ? '+' : ''}
          {pct}% vs {prevLabel} ({fmt(prev)})
        </span>
      );
    }
  }
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{fmt(value)}</span>
      {delta}
      <span className="stat-note">{note}</span>
    </div>
  );
}

