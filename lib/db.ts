import 'server-only';
import postgres from 'postgres';
import { SEED_TOOLS } from '@/data';
import { DEFAULT_CATEGORIES } from './categories';

/**
 * Postgres connection (Neon on Vercel, or any Postgres). Set DATABASE_URL to turn it on.
 * Without it the site runs read-only from the verified seed files in /data.
 *
 * Tables (all prefixed aivo_ so they can live in a shared database):
 *   aivo_tools       one row per tool, the full entry as JSON + indexed columns
 *   aivo_categories  one row per category
 *   aivo_media       uploaded thumbnails (small WebP/PNG/JPEG files)
 *   aivo_audit       who changed what, and when
 *   aivo_meta        settings and one-off markers (seed version, admin ids, last link check)
 */

/** Bump when data/ gains new entries that existing databases should receive. */
export const SEED_VERSION = 1;

type Sql = postgres.Sql;
const g = globalThis as unknown as { __aivoSql?: Sql; __aivoReady?: Promise<void> };

export function databaseUrl(): string {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
}

export function hasDatabase(): boolean {
  return databaseUrl() !== '';
}

export function sql(): Sql {
  if (!g.__aivoSql) {
    const url = databaseUrl();
    if (!url) throw new Error('DATABASE_URL is not set.');
    g.__aivoSql = postgres(url, {
      // Neon's pooled connection runs in transaction mode, where prepared statements are not supported.
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {},
      connection: { application_name: 'aivo' },
    });
  }
  return g.__aivoSql;
}

const SCHEMA = [
  `create table if not exists aivo_meta (
     key text primary key,
     value jsonb not null,
     updated_at timestamptz not null default now()
   )`,
  `create table if not exists aivo_categories (
     id text primary key,
     data jsonb not null,
     updated_at timestamptz not null default now()
   )`,
  `create table if not exists aivo_tools (
     slug text primary key,
     data jsonb not null,
     category text not null,
     published boolean not null default false,
     featured boolean not null default false,
     position integer not null default 0,
     version integer not null default 1,
     deleted_at timestamptz,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     updated_by text
   )`,
  `create index if not exists aivo_tools_live on aivo_tools (category, position) where deleted_at is null`,
  `create table if not exists aivo_media (
     id text primary key,
     mime text not null,
     bytes bytea not null,
     size integer not null,
     width integer,
     height integer,
     created_at timestamptz not null default now(),
     created_by text
   )`,
  `create table if not exists aivo_audit (
     id bigserial primary key,
     at timestamptz not null default now(),
     actor text not null,
     action text not null,
     target text,
     detail jsonb
   )`,
  `create index if not exists aivo_audit_at on aivo_audit (at desc)`,
];

async function migrateAndSeed(): Promise<void> {
  const db = sql();
  await db.begin(async (tx) => {
    // One process at a time: builds and serverless functions can start in parallel.
    await tx`select pg_advisory_xact_lock(hashtext('aivo-schema'))`;
    for (const statement of SCHEMA) await tx.unsafe(statement);

    const [row] = await tx<{ value: number }[]>`select value from aivo_meta where key = 'seed_version'`;
    const current = typeof row?.value === 'number' ? row.value : 0;
    if (current >= SEED_VERSION) return;

    for (const c of DEFAULT_CATEGORIES) {
      await tx`insert into aivo_categories (id, data) values (${c.id}, ${tx.json(c as unknown as postgres.JSONValue)}) on conflict (id) do nothing`;
    }
    // Existing rows (edited or deleted by an admin) are never overwritten.
    let position = 0;
    for (const t of SEED_TOOLS) {
      position += 1;
      await tx`
        insert into aivo_tools (slug, data, category, published, featured, position, updated_by)
        values (${t.slug}, ${tx.json(t as unknown as postgres.JSONValue)}, ${t.category}, ${t.published}, ${t.featured}, ${position * 10}, 'seed')
        on conflict (slug) do nothing`;
    }
    await tx`
      insert into aivo_meta (key, value) values ('seed_version', ${tx.json(SEED_VERSION)})
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
    await tx`insert into aivo_audit (actor, action, target, detail) values ('system', 'seed.import', ${`v${SEED_VERSION}`}, ${tx.json({ tools: SEED_TOOLS.length, categories: DEFAULT_CATEGORIES.length })})`;
  });
}

/** Creates the tables and imports the seed on first use. Safe to call on every request. */
export function ensureDatabase(): Promise<void> {
  if (!g.__aivoReady) {
    g.__aivoReady = migrateAndSeed().catch((err) => {
      g.__aivoReady = undefined;
      throw err;
    });
  }
  return g.__aivoReady;
}
