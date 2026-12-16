'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { CATEGORY_ICON_NAMES } from '@/components/icons';
import type { ActionResult, LinkReport } from '@/lib/admin-types';
import { AuthError, requireAdmin } from '@/lib/auth';
import { CATALOG_TAG } from '@/lib/data';
import { hasDatabase } from '@/lib/db';
import { buildModelDraft, fetchHfStats, hfIdsOf, loadImportContext, type DraftResult } from '@/lib/hf';
import { checkUrl, pool, type LinkCheck } from '@/lib/linkcheck';
import type { AdminSession } from '@/lib/session';
import {
  createTool,
  deleteCategory,
  getToolRecord,
  listCategories,
  listToolRecords,
  restoreTool,
  saveCategory,
  saveMedia,
  setMeta,
  setToolFlags,
  StoreError,
  trashTool,
  updateTool,
} from '@/lib/store';
import type { HfMeta } from '@/lib/types';
import { todayIso, validateCategory, validateTool } from '@/lib/validate';

/* Every action checks the admin session itself (lib/auth.ts) before touching data. */

async function run<T>(fn: (admin: AdminSession) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const admin = await requireAdmin();
    if (!hasDatabase()) return { ok: false, error: 'No database is connected yet, so changes cannot be saved. See the setup guide.' };
    return { ok: true, data: await fn(admin) };
  } catch (err) {
    if (err instanceof AuthError || err instanceof StoreError) return { ok: false, error: err.message };
    if (err instanceof FieldErrors) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: err.fields };
    console.error('[admin action]', err);
    return { ok: false, error: 'Something went wrong on the server. Nothing was changed — please try again.' };
  }
}

class FieldErrors extends Error {
  constructor(readonly fields: Record<string, string>) {
    super('validation');
  }
}

function sameUrl(a: string, b: string): boolean {
  const norm = (u: string) => {
    try {
      const x = new URL(u);
      return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}${x.search}`.toLowerCase();
    } catch {
      return u.toLowerCase();
    }
  };
  return norm(a) === norm(b);
}

/** Public pages pick up the change on their next visit. */
function refreshPublicPages() {
  updateTag(CATALOG_TAG);
  revalidatePath('/', 'layout');
}

/* ───────────── tools ───────────── */

export async function saveToolAction(
  input: unknown,
  mode: { kind: 'create' } | { kind: 'update'; version: number },
): Promise<ActionResult<{ slug: string; version: number }>> {
  return run(async (admin) => {
    const categories = (await listCategories()).map((c) => c.id);
    const { tool, errors } = validateTool(input, { categories });
    if (!tool) throw new FieldErrors(errors);
    // No duplicate entries: another tool (even one in the bin) must not already use the same main link.
    const all = (await listToolRecords()).concat(await listToolRecords({ deleted: true }));
    const same = all.find((r) => r.tool.slug !== tool.slug && sameUrl(r.tool.primary.url, tool.primary.url));
    if (same) throw new FieldErrors({ 'primary.url': `“${same.tool.name}” already uses this link${same.deletedAt ? ' (it is in the bin)' : ''}. Edit that entry instead.` });
    const saved = mode.kind === 'create' ? await createTool(tool, admin.login) : await updateTool(tool, mode.version, admin.login);
    refreshPublicPages();
    return { slug: saved.tool.slug, version: saved.version };
  });
}

export async function setToolFlagsAction(
  slug: string,
  flags: { published?: boolean; featured?: boolean },
): Promise<ActionResult<{ published: boolean; featured: boolean; version: number }>> {
  return run(async (admin) => {
    const clean: { published?: boolean; featured?: boolean } = {};
    if (typeof flags?.published === 'boolean') clean.published = flags.published;
    if (typeof flags?.featured === 'boolean') clean.featured = flags.featured;
    const rec = await setToolFlags(String(slug), clean, admin.login);
    refreshPublicPages();
    return { published: rec.tool.published, featured: rec.tool.featured, version: rec.version };
  });
}

export async function trashToolAction(slug: string): Promise<ActionResult> {
  return run(async (admin) => {
    await trashTool(String(slug), admin.login);
    refreshPublicPages();
    return null;
  });
}

export async function restoreToolAction(slug: string): Promise<ActionResult> {
  return run(async (admin) => {
    await restoreTool(String(slug), admin.login);
    refreshPublicPages();
    return null;
  });
}

/** Updates likes, downloads and providers from Hugging Face without touching anything else. */
export async function refreshHfAction(slug: string): Promise<ActionResult<{ hf: HfMeta; version: number }>> {
  return run(async (admin) => {
    const rec = await getToolRecord(String(slug));
    if (!rec || rec.deletedAt) throw new StoreError('Tool not found.', 'not-found');
    if (!rec.tool.hf) throw new StoreError('This tool is not linked to a Hugging Face model.', 'not-found');
    const stats = await fetchHfStats(rec.tool.hf.id);
    if (!stats) throw new StoreError('Could not read this model from Hugging Face right now. Try again later.', 'not-found');
    const hf: HfMeta = { ...rec.tool.hf, ...stats, checkedAt: todayIso() };
    if (!hf.providers?.length) delete hf.providers;
    const saved = await updateTool({ ...rec.tool, hf }, rec.version, admin.login);
    refreshPublicPages();
    return { hf, version: saved.version };
  });
}

const IMAGE_TYPES: { mime: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: 'image/webp', test: (b) => b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' },
  { mime: 'image/png', test: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
];
const MAX_IMAGE_BYTES = 400 * 1024;

export async function uploadThumbnailAction(form: FormData): Promise<ActionResult<{ url: string }>> {
  return run(async (admin) => {
    const file = form.get('file');
    if (!(file instanceof File)) throw new StoreError('No image was sent.', 'not-found');
    if (file.size > MAX_IMAGE_BYTES) throw new StoreError('The image is too large even after resizing. Try a smaller picture.', 'in-use');
    const bytes = new Uint8Array(await file.arrayBuffer());
    // Trust the file's contents, not its name: only real WebP, PNG or JPEG images are kept.
    const type = IMAGE_TYPES.find((t) => t.test(bytes));
    if (!type) throw new StoreError('Only PNG, JPEG or WebP images can be uploaded.', 'in-use');
    const dim = (key: string) => Math.min(Math.max(Number(form.get(key)) || 0, 0), 4096);
    const id = await saveMedia(bytes, type.mime, { width: dim('width'), height: dim('height') }, admin.login);
    return { url: `/media/${id}` };
  });
}

/* ───────────── categories ───────────── */

export async function saveCategoryAction(input: unknown, isNew: boolean): Promise<ActionResult<{ id: string }>> {
  return run(async (admin) => {
    const { category, errors } = validateCategory(input, CATEGORY_ICON_NAMES);
    if (!category) throw new FieldErrors(errors);
    await saveCategory(category, { isNew: isNew === true }, admin.login);
    refreshPublicPages();
    return { id: category.id };
  });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  return run(async (admin) => {
    await deleteCategory(String(id), admin.login);
    refreshPublicPages();
    return null;
  });
}

/* ───────────── bulk add from Hugging Face ───────────── */

const MAX_IMPORT = 20;

async function drafts(lines: unknown, category: unknown): Promise<DraftResult[]> {
  const list = (Array.isArray(lines) ? lines : [])
    .map((l) => String(l).trim())
    .filter(Boolean)
    .slice(0, MAX_IMPORT);
  if (!list.length) throw new StoreError('Paste at least one Hugging Face model link or id.', 'not-found');
  const cats = (await listCategories()).map((c) => c.id);
  const cat = String(category);
  if (!cats.includes(cat)) throw new FieldErrors({ category: 'Choose a category.' });
  const all = (await listToolRecords()).concat(await listToolRecords({ deleted: true }));
  const taken = new Set(all.map((r) => r.tool.slug));
  const known = new Map<string, string>();
  for (const r of all) for (const id of hfIdsOf(r.tool)) if (!known.has(id)) known.set(id, r.tool.name);
  const ctx = await loadImportContext();
  const seen = new Set<string>();
  return pool(list, 4, async (line) => {
    const result = await buildModelDraft(line, cat, ctx, taken, known);
    if (result.ok && result.tool) {
      const key = result.id?.toLowerCase() ?? result.tool.slug;
      if (seen.has(key) || seen.has(result.tool.slug)) return { input: line, id: result.id, ok: false, error: 'Listed twice.' };
      seen.add(key);
      seen.add(result.tool.slug);
    }
    return result;
  });
}

/** Looks the models up on Hugging Face and shows what would be added. Saves nothing. */
export async function previewImportAction(lines: string[], category: string): Promise<ActionResult<DraftResult[]>> {
  return run(async () => drafts(lines, category));
}

/** Looks the models up again (the server never trusts drafts sent from the browser) and saves them unpublished. */
export async function importDraftsAction(lines: string[], category: string): Promise<ActionResult<DraftResult[]>> {
  return run(async (admin) => {
    const results = await drafts(lines, category);
    const categories = (await listCategories()).map((c) => c.id);
    for (const r of results) {
      if (!r.ok || !r.tool) continue;
      const { tool, errors } = validateTool(r.tool, { categories });
      if (!tool) {
        r.ok = false;
        r.error = `Could not build a valid entry: ${Object.values(errors)[0]}`;
        continue;
      }
      try {
        await createTool(tool, admin.login);
      } catch (err) {
        r.ok = false;
        r.error = err instanceof StoreError ? err.message : 'Could not save this one.';
      }
    }
    refreshPublicPages();
    return results;
  });
}

/* ───────────── link checker ───────────── */

export async function checkLinksAction(slugs: string[]): Promise<ActionResult<LinkCheck[]>> {
  return run(async () => {
    const wanted = new Set((Array.isArray(slugs) ? slugs : []).slice(0, 12).map(String));
    const records = (await listToolRecords()).filter((r) => wanted.has(r.tool.slug));
    const jobs = records.flatMap((r) =>
      [r.tool.primary, ...r.tool.links].map((l) => ({ slug: r.tool.slug, name: r.tool.name, label: l.label, url: l.url })),
    );
    return pool(jobs, 6, async (job) => ({ ...job, ...(await checkUrl(job.url)) }));
  });
}

export async function saveLinkReportAction(report: LinkReport): Promise<ActionResult> {
  return run(async () => {
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
    const clean: LinkReport = {
      at: new Date().toISOString(),
      checked: n(report?.checked),
      ok: n(report?.ok),
      moved: n(report?.moved),
      broken: n(report?.broken),
      blocked: n(report?.blocked),
      error: n(report?.error),
      problems: (Array.isArray(report?.problems) ? report.problems : []).slice(0, 150).map((p) => ({
        slug: String(p.slug).slice(0, 80),
        name: String(p.name).slice(0, 80),
        label: String(p.label).slice(0, 80),
        url: String(p.url).slice(0, 600),
        status: n(p.status),
        verdict: (['ok', 'moved', 'broken', 'blocked', 'error'] as const).includes(p.verdict) ? p.verdict : 'error',
        detail: p.detail ? String(p.detail).slice(0, 120) : undefined,
      })),
    };
    await setMeta('link_report', clean);
    return null;
  });
}
