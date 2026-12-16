import type { HfMeta, LinkKind, Openness, Pricing, Signup, Tool, ToolKind, ToolLink, ToolStatus } from './types';

/**
 * One set of rules for every tool, wherever it comes from: the seed files, the admin
 * form or the Hugging Face importer. validateTool() returns a clean Tool (unknown
 * fields dropped, text trimmed) or a list of problems keyed by field.
 */

export const LIMITS = {
  slug: 80,
  name: 80,
  creator: 80,
  summary: 140,
  description: 1500,
  modelType: 60,
  note: 300,
  label: 80,
  url: 600,
  links: 15,
  usage: 15,
  usageLine: 500,
  limitations: 10,
  limitationLine: 300,
  tags: 12,
  tag: 30,
  verifiedVia: 8,
  verifiedViaLine: 120,
  sources: 12,
  license: 60,
  statusNote: 140,
} as const;

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MEDIA_URL_RE = /^\/media\/[a-f0-9]{24}$/;

export const TOOL_KINDS: readonly ToolKind[] = ['model', 'web-app', 'api', 'software'];
export const PRICINGS: readonly Pricing[] = ['free', 'freemium', 'credits', 'paid', 'usage', 'unknown'];
export const SIGNUPS: readonly Signup[] = ['none', 'optional', 'required', 'unknown'];
export const OPENNESS: readonly Openness[] = ['open-source', 'open-weights', 'source-available', 'proprietary', 'unknown'];
export const LINK_KINDS: readonly LinkKind[] = ['website', 'app', 'demo', 'model', 'api', 'docs', 'repo', 'download', 'pricing'];
export const API_VALUES: readonly Tool['api'][] = ['yes', 'no', 'unknown'];

/** A public https address (no spaces, no user:password@, a real host name). */
export function isHttpsUrl(value: string): boolean {
  if (!value || value.length > LIMITS.url || /\s/.test(value)) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname.includes('.') && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "Qwen4 35B-A3B (GGUF)" → "qwen4-35b-a3b-gguf" */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITS.slug)
    .replace(/-+$/, '');
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface ValidationResult {
  tool: Tool | null;
  errors: Record<string, string>;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : '');

export function validateTool(raw: unknown, ctx: { categories: readonly string[] }): ValidationResult {
  const errors: Record<string, string> = {};
  const r: Obj = isObj(raw) ? raw : {};
  const fail = (key: string, message: string) => {
    if (!errors[key]) errors[key] = message;
  };

  const str = (key: string, opts: { required?: boolean; max: number; min?: number; label: string }): string | undefined => {
    const v = text(r[key]);
    if (!v) {
      if (opts.required) fail(key, `${opts.label} is required.`);
      return undefined;
    }
    if (v.length > opts.max) fail(key, `${opts.label} must be ${opts.max} characters or fewer (now ${v.length}).`);
    if (opts.min && v.length < opts.min) fail(key, `${opts.label} needs at least ${opts.min} characters.`);
    return v;
  };

  const pick = <T extends string>(key: string, allowed: readonly T[], label: string): T => {
    const v = text(r[key]) as T;
    if (!allowed.includes(v)) {
      fail(key, `Choose a ${label}.`);
      return allowed[allowed.length - 1];
    }
    return v;
  };

  const list = (key: string, opts: { max: number; maxLen: number; label: string; min?: number }): string[] => {
    const v = r[key];
    const items = (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map(text).filter(Boolean);
    if (items.length > opts.max) fail(key, `${opts.label}: at most ${opts.max} lines.`);
    const long = items.findIndex((x) => x.length > opts.maxLen);
    if (long >= 0) fail(key, `${opts.label}: line ${long + 1} is longer than ${opts.maxLen} characters.`);
    if (opts.min && items.length < opts.min) fail(key, `${opts.label}: add at least ${opts.min}.`);
    return items.slice(0, opts.max);
  };

  const parseLink = (v: unknown, path: string): ToolLink | null => {
    if (!isObj(v)) {
      fail(path, 'Link is missing.');
      return null;
    }
    const kind = text(v.kind) as LinkKind;
    const label = text(v.label);
    const url = text(v.url);
    const note = text(v.note);
    if (!LINK_KINDS.includes(kind)) fail(`${path}.kind`, 'Choose what kind of link this is.');
    if (!label) fail(`${path}.label`, 'Give the link a label.');
    else if (label.length > LIMITS.label) fail(`${path}.label`, `Label must be ${LIMITS.label} characters or fewer.`);
    if (!isHttpsUrl(url)) fail(`${path}.url`, 'Use a full https:// address.');
    if (note.length > LIMITS.note) fail(`${path}.note`, `Note must be ${LIMITS.note} characters or fewer.`);
    const link: ToolLink = { kind, label, url };
    if (note) link.note = note;
    return link;
  };

  // ── identity
  const slug = text(r.slug);
  if (!slug) fail('slug', 'Slug is required.');
  else if (slug.length > LIMITS.slug || !SLUG_RE.test(slug)) fail('slug', 'Use lowercase letters, numbers and single dashes, e.g. "my-tool".');

  const name = str('name', { required: true, max: LIMITS.name, label: 'Name' });
  const creator = str('creator', { required: true, max: LIMITS.creator, label: 'Creator' });
  const category = text(r.category);
  if (!ctx.categories.includes(category)) fail('category', 'Choose a category.');
  const kind = pick('kind', TOOL_KINDS, 'type');
  const tags = list('tags', { max: LIMITS.tags, maxLen: LIMITS.tag, label: 'Tags' }).map((t) => t.toLowerCase());

  // ── copy
  const summary = str('summary', { required: true, max: LIMITS.summary, min: 10, label: 'Summary' });
  const description = str('description', { required: true, max: LIMITS.description, min: 40, label: 'Description' });
  const modelType = str('modelType', { max: LIMITS.modelType, label: 'Model type' });

  // ── links
  const primary = parseLink(r.primary, 'primary');
  const rawLinks = Array.isArray(r.links) ? r.links : [];
  if (rawLinks.length > LIMITS.links) fail('links', `At most ${LIMITS.links} extra links.`);
  const links = rawLinks
    .slice(0, LIMITS.links)
    .map((l, i) => parseLink(l, `links.${i}`))
    .filter((l): l is ToolLink => !!l);
  const seen = new Set<string>();
  [primary, ...links].forEach((l, i) => {
    if (!l) return;
    const key = l.url.replace(/\/$/, '');
    if (seen.has(key)) fail(i === 0 ? 'primary.url' : `links.${i - 1}.url`, 'This address is already listed.');
    seen.add(key);
  });

  // ── access & pricing
  const pricing = pick('pricing', PRICINGS, 'pricing');
  const pricingNote = str('pricingNote', { max: LIMITS.note, label: 'Pricing note' });
  if (pricing === 'free' && !pricingNote) fail('pricingNote', 'Say what is free (and where you checked) before labelling it Free.');
  const signup = pick('signup', SIGNUPS, 'sign-up option');
  const signupNote = str('signupNote', { max: LIMITS.note, label: 'Sign-up note' });
  const openness = pick('openness', OPENNESS, 'openness');
  const license = str('license', { max: LIMITS.license, label: 'Licence' });
  const api = pick('api', API_VALUES, 'API option');
  const apiNote = str('apiNote', { max: LIMITS.note, label: 'API note' });

  // ── how-to
  const usage = list('usage', { max: LIMITS.usage, maxLen: LIMITS.usageLine, label: 'How to start', min: 1 });
  const limitations = list('limitations', { max: LIMITS.limitations, maxLen: LIMITS.limitationLine, label: 'Limitations' });

  // ── verification
  const verifiedVia = list('verifiedVia', { max: LIMITS.verifiedVia, maxLen: LIMITS.verifiedViaLine, label: 'How it was checked', min: 1 });
  const sources = list('sources', { max: LIMITS.sources, maxLen: LIMITS.url, label: 'Sources', min: 1 });
  const badSource = sources.findIndex((s) => !isHttpsUrl(s));
  if (badSource >= 0) fail('sources', `Sources: line ${badSource + 1} is not a full https:// address.`);

  const verifiedAt = text(r.verifiedAt);
  if (!isValidDate(verifiedAt)) fail('verifiedAt', 'Use a date like 2026-12-16.');
  const addedAt = text(r.addedAt) || todayIso();
  if (!isValidDate(addedAt)) fail('addedAt', 'Use a date like 2026-12-16.');
  const releasedAt = text(r.releasedAt);
  if (releasedAt && !isValidDate(releasedAt)) fail('releasedAt', 'Use a date like 2026-12-16, or leave it empty.');
  const updatedAt = text(r.updatedAt);

  let status: ToolStatus | undefined;
  if (isObj(r.status) && text(r.status.state)) {
    const state = text(r.status.state);
    const note = text(r.status.note);
    const checkedAt = text(r.status.checkedAt) || verifiedAt;
    if (state !== 'ok' && state !== 'issue') fail('status.state', 'Choose Working or Has a problem.');
    if (note.length > LIMITS.statusNote) fail('status.note', `Status note must be ${LIMITS.statusNote} characters or fewer.`);
    if (!isValidDate(checkedAt)) fail('status.checkedAt', 'Use a date like 2026-12-16.');
    status = { state: state === 'issue' ? 'issue' : 'ok', checkedAt };
    if (note) status.note = note;
  }

  let hf: HfMeta | undefined;
  if (isObj(r.hf) && typeof r.hf.id === 'string' && r.hf.id) {
    const h = r.hf;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
    hf = { id: text(h.id).slice(0, 200), likes: num(h.likes), downloads: num(h.downloads), checkedAt: text(h.checkedAt) || verifiedAt };
    if (text(h.params)) hf.params = text(h.params).slice(0, 20);
    if (text(h.pipeline)) hf.pipeline = text(h.pipeline).slice(0, 60);
    if (h.gated === 'auto' || h.gated === 'manual') hf.gated = h.gated;
    else hf.gated = false;
    if (h.gguf === true) hf.gguf = true;
    if (Array.isArray(h.providers)) hf.providers = h.providers.map(text).filter(Boolean).slice(0, 30);
  }

  const thumbnailUrl = text(r.thumbnailUrl);
  if (thumbnailUrl && !MEDIA_URL_RE.test(thumbnailUrl)) fail('thumbnailUrl', 'Upload the image here instead of linking to another site.');

  if (Object.keys(errors).length) return { tool: null, errors };

  const tool: Tool = {
    slug,
    name: name!,
    creator: creator!,
    category,
    tags: Array.from(new Set(tags)),
    kind,
    summary: summary!,
    description: description!,
    primary: primary!,
    links,
    pricing,
    signup,
    openness,
    api,
    usage,
    limitations,
    verifiedAt,
    verifiedVia,
    sources: Array.from(new Set(sources)),
    featured: r.featured === true,
    published: r.published === true,
    addedAt,
  };
  if (modelType) tool.modelType = modelType;
  if (pricingNote) tool.pricingNote = pricingNote;
  if (signupNote) tool.signupNote = signupNote;
  if (license) tool.license = license;
  if (apiNote) tool.apiNote = apiNote;
  if (hf) tool.hf = hf;
  if (status) tool.status = status;
  if (releasedAt) tool.releasedAt = releasedAt;
  if (updatedAt) tool.updatedAt = updatedAt;
  if (thumbnailUrl) tool.thumbnailUrl = thumbnailUrl;
  return { tool, errors };
}

export interface CategoryValidation {
  category: import('./types').Category | null;
  errors: Record<string, string>;
}

export function validateCategory(raw: unknown, iconNames: readonly string[]): CategoryValidation {
  const errors: Record<string, string> = {};
  const r: Obj = isObj(raw) ? raw : {};
  const id = text(r.id);
  const name = text(r.name);
  const short = text(r.short);
  const description = text(r.description);
  const icon = text(r.icon);
  const order = Number(r.order);
  if (!id || id.length > 60 || !SLUG_RE.test(id)) errors.id = 'Use lowercase letters, numbers and single dashes, e.g. "ai-music".';
  if (!name) errors.name = 'Name is required.';
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.';
  if (!short) errors.short = 'Short name is required.';
  else if (short.length > 24) errors.short = 'Short name must be 24 characters or fewer.';
  if (!description) errors.description = 'Description is required.';
  else if (description.length > 300) errors.description = 'Description must be 300 characters or fewer.';
  if (!iconNames.includes(icon)) errors.icon = 'Choose an icon.';
  if (!Number.isInteger(order) || order < 0 || order > 999) errors.order = 'Order must be a whole number from 0 to 999.';
  if (Object.keys(errors).length) return { category: null, errors };
  return { category: { id, name, short, description, icon, order, visible: r.visible !== false }, errors };
}
