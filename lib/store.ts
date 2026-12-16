import 'server-only';
import { createHash } from 'node:crypto';
import type postgres from 'postgres';
import { ensureDatabase, sql } from './db';
import type { Category, Tool } from './types';

/** Every read and write the admin and the public pages make against the database. */

type Json = postgres.JSONValue;
const asJson = (v: unknown) => sql().json(v as Json);

export interface ToolRecord {
  tool: Tool;
  position: number;
  version: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

interface ToolRow {
  slug: string;
  data: Tool;
  category: string;
  published: boolean;
  featured: boolean;
  position: number;
  version: number;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
  updated_by: string | null;
}

function toRecord(row: ToolRow): ToolRecord {
  return {
    tool: { ...row.data, slug: row.slug, category: row.category, published: row.published, featured: row.featured },
    position: row.position,
    version: row.version,
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    updatedBy: row.updated_by,
  };
}

export class StoreError extends Error {
  constructor(
    message: string,
    readonly code: 'not-found' | 'conflict' | 'exists' | 'in-use',
  ) {
    super(message);
  }
}

/* ───────────── public catalogue ───────────── */

/** All tools that are not in the bin (published or not), in curated order, plus every category. */
export async function readCatalog(): Promise<{ tools: Tool[]; categories: Category[] }> {
  await ensureDatabase();
  const db = sql();
  const [rows, cats] = await Promise.all([
    db<ToolRow[]>`select * from aivo_tools where deleted_at is null order by position, slug`,
    db<{ data: Category }[]>`select data from aivo_categories`,
  ]);
  return { tools: rows.map((r) => toRecord(r).tool), categories: cats.map((c) => c.data) };
}

/* ───────────── tools ───────────── */

export async function listToolRecords(opts: { deleted?: boolean } = {}): Promise<ToolRecord[]> {
  await ensureDatabase();
  const db = sql();
  const rows = opts.deleted
    ? await db<ToolRow[]>`select * from aivo_tools where deleted_at is not null order by deleted_at desc`
    : await db<ToolRow[]>`select * from aivo_tools where deleted_at is null order by position, slug`;
  return rows.map(toRecord);
}

export async function getToolRecord(slug: string): Promise<ToolRecord | null> {
  await ensureDatabase();
  const [row] = await sql()<ToolRow[]>`select * from aivo_tools where slug = ${slug}`;
  return row ? toRecord(row) : null;
}

export async function createTool(tool: Tool, actor: string): Promise<ToolRecord> {
  await ensureDatabase();
  const db = sql();
  const now = new Date().toISOString();
  const data: Tool = { ...tool, updatedAt: now.slice(0, 10) };
  const rows = await db<ToolRow[]>`
    insert into aivo_tools (slug, data, category, published, featured, position, updated_by)
    values (${tool.slug}, ${asJson(data)}, ${tool.category}, ${tool.published}, ${tool.featured},
            (select coalesce(max(position), 0) + 10 from aivo_tools), ${actor})
    on conflict (slug) do nothing
    returning *`;
  if (!rows.length) {
    const existing = await getToolRecord(tool.slug);
    throw new StoreError(
      existing?.deletedAt
        ? `A tool with the slug "${tool.slug}" is in the bin. Restore it instead, or pick another slug.`
        : `A tool with the slug "${tool.slug}" already exists.`,
      'exists',
    );
  }
  await audit(actor, 'tool.create', tool.slug, { name: tool.name, published: tool.published });
  return toRecord(rows[0]);
}

/** Saves an edited tool. `version` must match the stored one, so two devices can't overwrite each other. */
export async function updateTool(tool: Tool, version: number, actor: string): Promise<ToolRecord> {
  await ensureDatabase();
  const db = sql();
  const data: Tool = { ...tool, updatedAt: new Date().toISOString().slice(0, 10) };
  const rows = await db<ToolRow[]>`
    update aivo_tools set
      data = ${asJson(data)}, category = ${tool.category}, published = ${tool.published}, featured = ${tool.featured},
      version = version + 1, updated_at = now(), updated_by = ${actor}
    where slug = ${tool.slug} and version = ${version} and deleted_at is null
    returning *`;
  if (!rows.length) {
    const existing = await getToolRecord(tool.slug);
    if (!existing || existing.deletedAt) throw new StoreError('This tool no longer exists (it may have been moved to the bin).', 'not-found');
    throw new StoreError('This tool was changed on another device after you opened it. Reload the page to get the latest version, then make your change again.', 'conflict');
  }
  await audit(actor, 'tool.update', tool.slug, { name: tool.name });
  return toRecord(rows[0]);
}

export async function setToolFlags(slug: string, flags: { published?: boolean; featured?: boolean }, actor: string): Promise<ToolRecord> {
  await ensureDatabase();
  const db = sql();
  const rows = await db<ToolRow[]>`
    update aivo_tools set
      published = coalesce(${flags.published ?? null}::boolean, published),
      featured = coalesce(${flags.featured ?? null}::boolean, featured),
      version = version + 1, updated_at = now(), updated_by = ${actor}
    where slug = ${slug} and deleted_at is null
    returning *`;
  if (!rows.length) throw new StoreError('Tool not found.', 'not-found');
  await audit(actor, 'tool.flags', slug, flags);
  return toRecord(rows[0]);
}

export async function trashTool(slug: string, actor: string): Promise<void> {
  await ensureDatabase();
  const rows = await sql()`
    update aivo_tools set deleted_at = now(), published = false, version = version + 1, updated_at = now(), updated_by = ${actor}
    where slug = ${slug} and deleted_at is null returning slug`;
  if (!rows.length) throw new StoreError('Tool not found.', 'not-found');
  await audit(actor, 'tool.trash', slug);
}

/** Brings a tool back from the bin as an unpublished draft. */
export async function restoreTool(slug: string, actor: string): Promise<void> {
  await ensureDatabase();
  const rows = await sql()`
    update aivo_tools set deleted_at = null, published = false, version = version + 1, updated_at = now(), updated_by = ${actor}
    where slug = ${slug} and deleted_at is not null returning slug`;
  if (!rows.length) throw new StoreError('That tool is not in the bin.', 'not-found');
  await audit(actor, 'tool.restore', slug);
}

/* ───────────── categories ───────────── */

export async function listCategories(): Promise<Category[]> {
  await ensureDatabase();
  const rows = await sql()<{ data: Category }[]>`select data from aivo_categories`;
  return rows.map((r) => r.data).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export async function categoryToolCounts(): Promise<Record<string, { live: number; published: number; binned: number }>> {
  await ensureDatabase();
  const rows = await sql()<{ category: string; live: number; published: number; binned: number }[]>`
    select category,
      count(*) filter (where deleted_at is null)::int as live,
      count(*) filter (where deleted_at is null and published)::int as published,
      count(*) filter (where deleted_at is not null)::int as binned
    from aivo_tools group by category`;
  return Object.fromEntries(rows.map((r) => [r.category, { live: r.live, published: r.published, binned: r.binned }]));
}

export async function saveCategory(cat: Category, opts: { isNew: boolean }, actor: string): Promise<void> {
  await ensureDatabase();
  const db = sql();
  if (opts.isNew) {
    const rows = await db`insert into aivo_categories (id, data) values (${cat.id}, ${asJson(cat)}) on conflict (id) do nothing returning id`;
    if (!rows.length) throw new StoreError(`A category with the id "${cat.id}" already exists.`, 'exists');
    await audit(actor, 'category.create', cat.id, { name: cat.name });
  } else {
    const rows = await db`update aivo_categories set data = ${asJson(cat)}, updated_at = now() where id = ${cat.id} returning id`;
    if (!rows.length) throw new StoreError('Category not found.', 'not-found');
    await audit(actor, 'category.update', cat.id, { name: cat.name, visible: cat.visible });
  }
}

export async function deleteCategory(id: string, actor: string): Promise<void> {
  await ensureDatabase();
  const db = sql();
  const [{ n }] = await db<{ n: number }[]>`select count(*)::int as n from aivo_tools where category = ${id}`;
  if (n > 0) throw new StoreError(`${n} tool${n === 1 ? '' : 's'} (including any in the bin) still use this category. Move them first.`, 'in-use');
  const rows = await db`delete from aivo_categories where id = ${id} returning id`;
  if (!rows.length) throw new StoreError('Category not found.', 'not-found');
  await audit(actor, 'category.delete', id);
}

/* ───────────── media ───────────── */

export async function saveMedia(bytes: Uint8Array, mime: string, size: { width: number; height: number }, actor: string): Promise<string> {
  await ensureDatabase();
  const id = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
  await sql()`
    insert into aivo_media (id, mime, bytes, size, width, height, created_by)
    values (${id}, ${mime}, ${Buffer.from(bytes)}, ${bytes.byteLength}, ${size.width}, ${size.height}, ${actor})
    on conflict (id) do nothing`;
  await audit(actor, 'media.upload', id, { mime, bytes: bytes.byteLength });
  return id;
}

export async function getMedia(id: string): Promise<{ mime: string; bytes: Buffer } | null> {
  await ensureDatabase();
  const [row] = await sql()<{ mime: string; bytes: Buffer }[]>`select mime, bytes from aivo_media where id = ${id}`;
  return row ?? null;
}

/* ───────────── audit log & settings ───────────── */

export interface AuditEntry {
  id: number;
  at: string;
  actor: string;
  action: string;
  target: string | null;
}

export async function audit(actor: string, action: string, target?: string, detail?: unknown): Promise<void> {
  await sql()`insert into aivo_audit (actor, action, target, detail) values (${actor}, ${action}, ${target ?? null}, ${detail === undefined ? null : asJson(detail)})`;
}

export async function recentAudit(limit = 12): Promise<AuditEntry[]> {
  await ensureDatabase();
  const rows = await sql()<{ id: string; at: Date; actor: string; action: string; target: string | null }[]>`
    select id, at, actor, action, target from aivo_audit order by at desc, id desc limit ${limit}`;
  return rows.map((r) => ({ id: Number(r.id), at: r.at.toISOString(), actor: r.actor, action: r.action, target: r.target }));
}

export async function getMeta<T>(key: string): Promise<T | null> {
  await ensureDatabase();
  const [row] = await sql()<{ value: T }[]>`select value from aivo_meta where key = ${key}`;
  return row ? row.value : null;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await ensureDatabase();
  await sql()`
    insert into aivo_meta (key, value) values (${key}, ${asJson(value)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}
