import 'server-only';
import { randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { MAX_HITS_PER_VISITOR_DAY, addDays, dayIn, validTimeZone, type CountRow, type Metric } from './analytics-core';

/**
 * Visitor statistics live in their own database (ANALYTICS_DATABASE_URL), separate from the
 * catalogue. Every visit wakes the database it writes to, and Neon's free plan gives each
 * project its own monthly compute allowance; keeping them apart means a busy month can at worst
 * pause the statistics, never the admin or the catalogue.
 *
 * Tables:
 *   aivo_stats           daily totals: (day, metric, key) → count. Kept for good; tiny.
 *   aivo_stats_visitors  today's and yesterday's anonymous visitor hashes, for counting unique
 *                        visitors and capping abuse. Older days are deleted.
 *   aivo_stats_salts     the secret salt for each day's hashes. Older days are deleted, which
 *                        makes old hashes impossible to recompute or link.
 *   aivo_stats_meta      small settings (first day of recording).
 */

type Sql = postgres.Sql;
const g = globalThis as unknown as {
  __aivoStatsSql?: Sql;
  __aivoStatsReady?: Promise<void>;
  __aivoStatsSalt?: { day: string; salt: Buffer };
  __aivoStatsCleanup?: { day: string; at: number };
  __aivoStatsFirstDay?: boolean;
};

export function analyticsUrl(): string {
  return (process.env.ANALYTICS_DATABASE_URL || '').trim();
}

export function analyticsEnabled(): boolean {
  return analyticsUrl() !== '';
}

/** Days are counted midnight to midnight in this zone (STATS_TIME_ZONE, default UTC). */
export function statsTimeZone(): string {
  return validTimeZone(process.env.STATS_TIME_ZONE?.trim());
}

export function statsToday(): string {
  return dayIn(statsTimeZone());
}

function asql(): Sql {
  if (!g.__aivoStatsSql) {
    const url = analyticsUrl();
    if (!url) throw new Error('ANALYTICS_DATABASE_URL is not set.');
    g.__aivoStatsSql = postgres(url, {
      prepare: false,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {},
      connection: { application_name: 'aivo-stats' },
    });
  }
  return g.__aivoStatsSql;
}

const SCHEMA = [
  `create table if not exists aivo_stats (
     day date not null,
     metric text not null,
     key text not null default '',
     count integer not null default 0,
     primary key (day, metric, key)
   )`,
  `create table if not exists aivo_stats_visitors (
     day date not null,
     hash bytea not null,
     hits integer not null default 0,
     primary key (day, hash)
   )`,
  `create table if not exists aivo_stats_salts (
     day date primary key,
     salt bytea not null
   )`,
  `create table if not exists aivo_stats_meta (
     key text primary key,
     value jsonb not null
   )`,
];

export function ensureAnalytics(): Promise<void> {
  if (!g.__aivoStatsReady) {
    g.__aivoStatsReady = asql()
      .begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(727274)`;
        for (const statement of SCHEMA) await tx.unsafe(statement);
      })
      .then(() => undefined)
      .catch((err) => {
        g.__aivoStatsReady = undefined;
        throw err;
      });
  }
  return g.__aivoStatsReady;
}

/**
 * Runs a database task. If it fails because a table is missing (the database was reset while this
 * server was running), this server forgets what it remembered about the tables, so the next call
 * creates them again instead of failing until the next deploy.
 */
async function guarded<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (err) {
    if ((err as { code?: string } | null)?.code === '42P01') {
      g.__aivoStatsReady = undefined;
      g.__aivoStatsSalt = undefined;
      g.__aivoStatsFirstDay = undefined;
    }
    throw err;
  }
}

/** The secret salt for a day, created on first use. Cached per server instance. */
export async function dailySalt(day: string): Promise<Buffer> {
  if (g.__aivoStatsSalt?.day === day) return g.__aivoStatsSalt.salt;
  return guarded(async () => {
    await ensureAnalytics();
    const db = asql();
    const fresh = randomBytes(32);
    const rows = await db<{ salt: Buffer }[]>`
      with ins as (
        insert into aivo_stats_salts (day, salt) values (${day}, ${fresh})
        on conflict (day) do nothing
        returning salt
      )
      select salt from ins
      union all
      select salt from aivo_stats_salts where day = ${day}
      limit 1`;
    // Another server may have created the salt a moment ago, after this statement's snapshot.
    const salt = rows[0]?.salt ?? (await db<{ salt: Buffer }[]>`select salt from aivo_stats_salts where day = ${day}`)[0]?.salt;
    if (!salt) throw new Error('Could not create the daily salt.');
    g.__aivoStatsSalt = { day, salt: Buffer.from(salt) };
    return g.__aivoStatsSalt.salt;
  });
}

/**
 * Adds one beacon's counts. Returns false when the visitor is over the daily cap (counts dropped).
 * `hits` is the number of events in the batch.
 */
export function recordBatch(day: string, hash: Buffer, rows: CountRow[], hits: number): Promise<boolean> {
  return guarded(async () => {
    await ensureAnalytics();
    const db = asql();
    // One transaction: the visitor's row for the day and the counters are saved together or not at
    // all, so a failed write can never count a visit in one place and lose it in another.
    const recorded = await db.begin(async (tx) => {
      const [v] = await tx<{ hits: number; inserted: boolean }[]>`
        insert into aivo_stats_visitors (day, hash, hits) values (${day}, ${hash}, ${hits})
        on conflict (day, hash) do update set hits = aivo_stats_visitors.hits + excluded.hits
        returning hits, (xmax = 0) as inserted`;
      if (!v || v.hits > MAX_HITS_PER_VISITOR_DAY) return false;
      const all: CountRow[] = v.inserted ? [...rows, { metric: 'uv', key: '', count: 1 }] : rows;
      if (all.length) {
        await tx`
          insert into aivo_stats (day, metric, key, count)
          select ${day}::date, m, k, c
          from unnest(${all.map((r) => r.metric)}::text[], ${all.map((r) => r.key)}::text[], ${all.map((r) => r.count)}::int[]) as t(m, k, c)
          on conflict (day, metric, key) do update set count = aivo_stats.count + excluded.count`;
      }
      return true;
    });
    if (recorded && !g.__aivoStatsFirstDay) {
      await db`
        insert into aivo_stats_meta (key, value) values ('first_day', ${db.json(day)})
        on conflict (key) do nothing`;
      g.__aivoStatsFirstDay = true;
    }
    return recorded;
  });
}

/** Deletes visitor hashes and salts older than yesterday. Runs at most once an hour per instance. */
export async function cleanupOldVisitors(today: string): Promise<void> {
  const last = g.__aivoStatsCleanup;
  if (last && last.day === today && Date.now() - last.at < 3_600_000) return;
  g.__aivoStatsCleanup = { day: today, at: Date.now() };
  await guarded(async () => {
    await ensureAnalytics();
    const db = asql();
    const keepFrom = addDays(today, -1);
    await db`delete from aivo_stats_visitors where day < ${keepFrom}`;
    await db`delete from aivo_stats_salts where day < ${keepFrom}`;
  });
}

/* ───────────────────────────── reading, for the admin ───────────────────────────── */

export const LIST_METRICS = ['pv', 'tool', 'cat', 'out', 'src', 'cty', 'dev', 'ev'] as const satisfies readonly Metric[];
type ListMetric = (typeof LIST_METRICS)[number];

export interface StatsTotals {
  pv: number;
  visit: number;
  uv: number;
  /** Clicks on any link that leaves the site (follow and share buttons excluded). */
  out: number;
  /** The part of `out` that went to a tool listed in the directory. */
  toolOut: number;
}

export interface StatsReport {
  from: string;
  to: string;
  totals: StatsTotals;
  previous: StatsTotals | null;
  /** One entry per day since recording started. `recorded` is false when nothing at all was stored
   *  that day: nobody visited, or counting was paused (for example, the database was unreachable). */
  daily: { day: string; pv: number; uv: number; visit: number; recorded: boolean }[];
  lists: Record<ListMetric, { key: string; count: number }[]>;
  firstDay: string | null;
}

async function totalsFor(db: Sql, from: string, to: string): Promise<StatsTotals> {
  const [row] = await db<StatsTotals[]>`
    select
      coalesce(sum(count) filter (where metric = 'pv'), 0)::int as pv,
      coalesce(sum(count) filter (where metric = 'visit'), 0)::int as visit,
      coalesce(sum(count) filter (where metric = 'uv'), 0)::int as uv,
      coalesce(sum(count) filter (where metric = 'out'), 0)::int as out,
      coalesce(sum(count) filter (where metric = 'out' and key <> ''), 0)::int as "toolOut"
    from aivo_stats
    where day between ${from} and ${to} and metric in ('pv', 'visit', 'uv', 'out')`;
  return row ?? { pv: 0, visit: 0, uv: 0, out: 0, toolOut: 0 };
}

/** Everything the analytics page shows for the days from..to (inclusive), straight from the counters. */
export function readStats(from: string, to: string, listLimit = 50): Promise<StatsReport> {
  return guarded(() => readStatsNow(from, to, listLimit));
}

async function readStatsNow(from: string, to: string, listLimit: number): Promise<StatsReport> {
  await ensureAnalytics();
  const db = asql();
  const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(from, -span);

  const [totals, dailyRows, listRows, meta] = await Promise.all([
    totalsFor(db, from, to),
    db<{ day: string; metric: 'pv' | 'uv' | 'visit'; c: number }[]>`
      select day::text as day, metric, sum(count)::int as c from aivo_stats
      where day between ${from} and ${to} and metric in ('pv', 'uv', 'visit')
      group by day, metric`,
    db<{ metric: ListMetric; key: string; c: number }[]>`
      select metric, key, c from (
        select metric, key, sum(count)::int as c,
               row_number() over (partition by metric order by sum(count) desc, key) as rn
        from aivo_stats
        where day between ${from} and ${to} and metric in ${db(LIST_METRICS as unknown as string[])}
        group by metric, key
      ) ranked
      where rn <= ${listLimit}
      order by metric, c desc, key`,
    db<{ value: string }[]>`select value from aivo_stats_meta where key = 'first_day'`,
  ]);

  const firstDay = typeof meta[0]?.value === 'string' ? meta[0].value : null;
  // Compare with the previous period only when it was fully recorded.
  const previous = firstDay && firstDay <= prevFrom ? await totalsFor(db, prevFrom, prevTo) : null;

  const byDay = new Map<string, { pv: number; uv: number; visit: number }>();
  for (const r of dailyRows) {
    const d = byDay.get(r.day) ?? { pv: 0, uv: 0, visit: 0 };
    d[r.metric] = r.c;
    byDay.set(r.day, d);
  }
  const daily: StatsReport['daily'] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (firstDay && day < firstDay) continue; // not recording yet: no zeros invented
    const stored = byDay.get(day);
    daily.push({ day, ...(stored ?? { pv: 0, uv: 0, visit: 0 }), recorded: Boolean(stored) });
  }

  const lists = Object.fromEntries(LIST_METRICS.map((m) => [m, [] as { key: string; count: number }[]])) as StatsReport['lists'];
  for (const r of listRows) lists[r.metric].push({ key: r.key, count: r.c });

  return { from, to, totals, previous, daily: firstDay ? daily : [], lists, firstDay };
}
