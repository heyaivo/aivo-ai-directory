'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ImagePlus, LoaderCircle, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { refreshHfAction, saveToolAction, trashToolAction, uploadThumbnailAction } from '@/app/admin/actions';
import { CategoryIcon } from '@/components/icons';
import { formatCount, KIND_LABEL, LINK_KIND_LABEL, OPENNESS_HELP, OPENNESS_LABEL, PRICING_HELP, PRICING_LABEL, SIGNUP_LABEL } from '@/lib/format';
import type { HfMeta, LinkKind, Tool } from '@/lib/types';
import { API_VALUES, LIMITS, LINK_KINDS, OPENNESS, PRICINGS, SIGNUPS, slugify, TOOL_KINDS } from '@/lib/validate';

interface LinkRow {
  key: number;
  kind: LinkKind;
  label: string;
  url: string;
  note: string;
}

interface FormState {
  slug: string;
  name: string;
  creator: string;
  category: string;
  kind: Tool['kind'];
  modelType: string;
  tags: string;
  summary: string;
  description: string;
  primary: Omit<LinkRow, 'key'>;
  links: LinkRow[];
  pricing: Tool['pricing'];
  pricingNote: string;
  signup: Tool['signup'];
  signupNote: string;
  openness: Tool['openness'];
  license: string;
  api: Tool['api'];
  apiNote: string;
  usage: string;
  limitations: string;
  thumbnailUrl: string;
  verifiedAt: string;
  verifiedVia: string;
  sources: string;
  statusState: '' | 'ok' | 'issue';
  statusNote: string;
  statusCheckedAt: string;
  releasedAt: string;
  addedAt: string;
  featured: boolean;
  published: boolean;
  hf?: HfMeta;
}

let linkKey = 0;

function toState(t: Tool): FormState {
  return {
    slug: t.slug,
    name: t.name,
    creator: t.creator,
    category: t.category,
    kind: t.kind,
    modelType: t.modelType ?? '',
    tags: t.tags.join(', '),
    summary: t.summary,
    description: t.description,
    primary: { kind: t.primary.kind, label: t.primary.label, url: t.primary.url, note: t.primary.note ?? '' },
    links: t.links.map((l) => ({ key: ++linkKey, kind: l.kind, label: l.label, url: l.url, note: l.note ?? '' })),
    pricing: t.pricing,
    pricingNote: t.pricingNote ?? '',
    signup: t.signup,
    signupNote: t.signupNote ?? '',
    openness: t.openness,
    license: t.license ?? '',
    api: t.api,
    apiNote: t.apiNote ?? '',
    usage: t.usage.join('\n'),
    limitations: t.limitations.join('\n'),
    thumbnailUrl: t.thumbnailUrl ?? '',
    verifiedAt: t.verifiedAt,
    verifiedVia: t.verifiedVia.join('\n'),
    sources: t.sources.join('\n'),
    statusState: t.status?.state ?? '',
    statusNote: t.status?.note ?? '',
    statusCheckedAt: t.status?.checkedAt ?? '',
    releasedAt: t.releasedAt ?? '',
    addedAt: t.addedAt,
    featured: t.featured,
    published: t.published,
    hf: t.hf,
  };
}

const lines = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

/** Turns the form into the shape the server validates. Empty extra-link rows are skipped. */
function toPayload(f: FormState): { payload: Record<string, unknown>; linkKeys: number[] } {
  const kept = f.links.filter((l) => l.label.trim() || l.url.trim() || l.note.trim());
  const payload: Record<string, unknown> = {
    slug: f.slug,
    name: f.name,
    creator: f.creator,
    category: f.category,
    kind: f.kind,
    modelType: f.modelType,
    tags: f.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    summary: f.summary,
    description: f.description,
    primary: f.primary,
    links: kept.map(({ kind, label, url, note }) => ({ kind, label, url, note })),
    pricing: f.pricing,
    pricingNote: f.pricingNote,
    signup: f.signup,
    signupNote: f.signupNote,
    openness: f.openness,
    license: f.license,
    api: f.api,
    apiNote: f.apiNote,
    usage: lines(f.usage),
    limitations: lines(f.limitations),
    thumbnailUrl: f.thumbnailUrl,
    verifiedAt: f.verifiedAt,
    verifiedVia: lines(f.verifiedVia),
    sources: lines(f.sources),
    status: f.statusState ? { state: f.statusState, note: f.statusNote, checkedAt: f.statusCheckedAt || f.verifiedAt } : undefined,
    releasedAt: f.releasedAt,
    addedAt: f.addedAt,
    featured: f.featured,
    published: f.published,
    hf: f.hf,
  };
  return { payload, linkKeys: kept.map((l) => l.key) };
}

/** Shrinks a picture to a 256×256 WebP (PNG where the browser can't make WebP) before upload. */
async function squareThumbnail(file: File, size = 256): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (!blob) throw new Error('encode failed');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ToolForm({
  mode,
  initial,
  version: initialVersion,
  categories,
}: {
  mode: 'create' | 'edit';
  initial: Tool;
  version?: number;
  categories: { id: string; name: string; icon: string }[];
}) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(() => toState(initial));
  const [version, setVersion] = useState(initialVersion ?? 0);
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [linkErrors, setLinkErrors] = useState<Record<number, Record<string, string>>>({});
  const [status, setStatus] = useState<{ text: string; tone?: 'ok' | 'bad' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setF((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'name' && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    setDirty(true);
  };
  const setPrimary = (key: keyof FormState['primary'], value: string) => {
    setF((prev) => ({ ...prev, primary: { ...prev.primary, [key]: value } }));
    setDirty(true);
  };
  const setLink = (k: number, key: keyof Omit<LinkRow, 'key'>, value: string) => {
    setF((prev) => ({ ...prev, links: prev.links.map((l) => (l.key === k ? { ...l, [key]: value } : l)) }));
    setDirty(true);
  };

  const cat = useMemo(() => categories.find((c) => c.id === f.category), [categories, f.category]);

  async function save() {
    setSaving(true);
    setStatus({ text: 'Saving…' });
    const { payload, linkKeys } = toPayload(f);
    const res = await saveToolAction(payload, mode === 'create' ? { kind: 'create' } : { kind: 'update', version }).catch(() => null);
    setSaving(false);
    if (!res) {
      setStatus({ text: 'Could not reach the server. Check your connection — nothing was saved.', tone: 'bad' });
      return;
    }
    if (!res.ok) {
      const fe = res.fieldErrors ?? {};
      const top: Record<string, string> = {};
      const perLink: Record<number, Record<string, string>> = {};
      for (const [k, v] of Object.entries(fe)) {
        const m = k.match(/^links\.(\d+)\.(\w+)$/);
        if (m) {
          const key = linkKeys[Number(m[1])];
          perLink[key] = { ...perLink[key], [m[2]]: v };
        } else top[k] = v;
      }
      setErrors(top);
      setLinkErrors(perLink);
      setStatus({ text: res.error, tone: 'bad' });
      const first = document.querySelector('.field.has-error, .link-row.has-error');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setErrors({});
    setLinkErrors({});
    setDirty(false);
    if (mode === 'create') {
      router.replace(`/admin/tools/${res.data.slug}?created=1`);
      return;
    }
    setVersion(res.data.version);
    setStatus({ text: f.published ? 'Saved. The change is live on the site.' : 'Saved as a draft (not visible on the site).', tone: 'ok' });
  }

  async function upload(file: File) {
    setUploading(true);
    setStatus({ text: 'Resizing and uploading the image…' });
    try {
      const blob = await squareThumbnail(file);
      const form = new FormData();
      form.append('file', blob, blob.type === 'image/webp' ? 'thumb.webp' : 'thumb.png');
      form.append('width', '256');
      form.append('height', '256');
      const res = await uploadThumbnailAction(form);
      if (!res.ok) setStatus({ text: res.error, tone: 'bad' });
      else {
        set('thumbnailUrl', res.data.url);
        setStatus({ text: 'Image uploaded. Press Save to keep it.', tone: 'ok' });
      }
    } catch {
      setStatus({ text: 'This file could not be read as an image. Try a PNG or JPEG.', tone: 'bad' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function refreshHf() {
    setRefreshing(true);
    const res = await refreshHfAction(f.slug).catch(() => null);
    setRefreshing(false);
    if (!res || !res.ok) {
      setStatus({ text: res?.error ?? 'Could not reach the server.', tone: 'bad' });
      return;
    }
    setF((prev) => ({ ...prev, hf: res.data.hf }));
    setVersion(res.data.version);
    setStatus({ text: 'Hugging Face numbers refreshed and saved.', tone: 'ok' });
  }

  async function moveToBin() {
    if (!window.confirm(`Move “${f.name}” to the bin? It disappears from the site. You can restore it from Tools → Bin.`)) return;
    const res = await trashToolAction(f.slug).catch(() => null);
    if (!res || !res.ok) {
      setStatus({ text: res?.error ?? 'Could not reach the server.', tone: 'bad' });
      return;
    }
    setDirty(false);
    router.push('/admin/tools?show=bin');
  }

  const err = (key: string) => errors[key];
  const fieldClass = (key: string) => `field${errors[key] ? ' has-error' : ''}`;
  const counter = (value: string, max: number) => (
    <span className={`count${value.length > max ? ' over' : ''}`} aria-hidden="true">
      {value.length}/{max}
    </span>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      noValidate
    >
      <fieldset className="form-card">
        <legend>Basics</legend>
        <div className="form-grid form-grid-2">
          <label className={fieldClass('name')}>
            <span>Name</span>
            <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={LIMITS.name} required />
            {err('name') ? <span className="error">{err('name')}</span> : null}
          </label>
          <label className={fieldClass('creator')}>
            <span>Made by</span>
            <input className="input" value={f.creator} onChange={(e) => set('creator', e.target.value)} maxLength={LIMITS.creator} placeholder="e.g. Qwen (Alibaba)" />
            {err('creator') ? <span className="error">{err('creator')}</span> : null}
          </label>
          <label className={fieldClass('slug')}>
            <span>Page address</span>
            <input
              className="input"
              value={f.slug}
              readOnly={mode === 'edit'}
              onChange={(e) => {
                setSlugTouched(true);
                set('slug', e.target.value.toLowerCase());
              }}
              maxLength={LIMITS.slug}
              inputMode="url"
              autoCapitalize="none"
            />
            <span className="hint">
              {mode === 'edit' ? 'Fixed after creation so links keep working.' : 'Filled in from the name.'} The page will be /tools/{f.slug || '…'}
            </span>
            {err('slug') ? <span className="error">{err('slug')}</span> : null}
          </label>
          <label className={fieldClass('category')}>
            <span>Category</span>
            <select value={f.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {err('category') ? <span className="error">{err('category')}</span> : null}
          </label>
          <label className={fieldClass('kind')}>
            <span>Type</span>
            <select value={f.kind} onChange={(e) => set('kind', e.target.value as Tool['kind'])}>
              {TOOL_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldClass('modelType')}>
            <span>Short type label (optional)</span>
            <input className="input" value={f.modelType} onChange={(e) => set('modelType', e.target.value)} maxLength={LIMITS.modelType} placeholder="e.g. Vision-language · 27B dense" />
            {err('modelType') ? <span className="error">{err('modelType')}</span> : null}
          </label>
        </div>
        <label className={fieldClass('tags')}>
          <span>Search tags (optional)</span>
          <input className="input" value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="e.g. uncensored, gguf, local" autoCapitalize="none" />
          <span className="hint">Separate with commas. Up to {LIMITS.tags}.</span>
          {err('tags') ? <span className="error">{err('tags')}</span> : null}
        </label>
      </fieldset>

      <fieldset className="form-card">
        <legend>Description</legend>
        <label className={fieldClass('summary')}>
          <span>
            One-line summary {counter(f.summary, LIMITS.summary)}
          </span>
          <textarea className="textarea" style={{ minHeight: 70 }} value={f.summary} onChange={(e) => set('summary', e.target.value)} rows={2} />
          <span className="hint">Shown on cards. Plain facts only: no hype, nothing you have not checked.</span>
          {err('summary') ? <span className="error">{err('summary')}</span> : null}
        </label>
        <label className={fieldClass('description')}>
          <span>
            Description {counter(f.description, LIMITS.description)}
          </span>
          <textarea className="textarea" value={f.description} onChange={(e) => set('description', e.target.value)} rows={5} />
          {err('description') ? <span className="error">{err('description')}</span> : null}
        </label>
      </fieldset>

      <fieldset className="form-card">
        <legend>Main link</legend>
        <p className="hint" style={{ marginTop: -6 }}>
          The fastest way to actually use it. Choose “Online demo” only if it really runs in the browser; a Hugging Face model page that only
          hosts files is a “Model page”.
        </p>
        <div className="link-row-fields">
          <label className={fieldClass('primary.kind')}>
            <span>Kind</span>
            <select value={f.primary.kind} onChange={(e) => setPrimary('kind', e.target.value)}>
              {LINK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LINK_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldClass('primary.label')}>
            <span>Button text</span>
            <input className="input" value={f.primary.label} onChange={(e) => setPrimary('label', e.target.value)} maxLength={LIMITS.label} placeholder="e.g. Open HuggingChat" />
            {err('primary.label') ? <span className="error">{err('primary.label')}</span> : null}
          </label>
          <label className={`${fieldClass('primary.url')} span-2`}>
            <span>Address</span>
            <input className="input" type="url" inputMode="url" autoCapitalize="none" value={f.primary.url} onChange={(e) => setPrimary('url', e.target.value.trim())} placeholder="https://" />
            {err('primary.url') ? <span className="error">{err('primary.url')}</span> : null}
          </label>
          <label className="field span-2">
            <span>Note (optional)</span>
            <input className="input" value={f.primary.note} onChange={(e) => setPrimary('note', e.target.value)} maxLength={LIMITS.note} placeholder="e.g. Needs a free account" />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-card">
        <legend>More links</legend>
        {err('links') ? <p className="field has-error"><span className="error">{err('links')}</span></p> : null}
        {f.links.map((l, i) => {
          const le = linkErrors[l.key] ?? {};
          return (
            <div key={l.key} className={`link-row${Object.keys(le).length ? ' has-error' : ''}`}>
              <div className="link-row-head">
                <span>Link {i + 1}</span>
                <button
                  type="button"
                  className="btn btn-xs btn-quiet"
                  onClick={() => {
                    setF((prev) => ({ ...prev, links: prev.links.filter((x) => x.key !== l.key) }));
                    setDirty(true);
                  }}
                  aria-label={`Remove link ${i + 1}`}
                >
                  <X size={14} aria-hidden="true" /> Remove
                </button>
              </div>
              <div className="link-row-fields">
                <label className={`field${le.kind ? ' has-error' : ''}`}>
                  <span className="sr-only">Kind</span>
                  <select value={l.kind} onChange={(e) => setLink(l.key, 'kind', e.target.value)} aria-label={`Link ${i + 1} kind`}>
                    {LINK_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {LINK_KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={`field${le.label ? ' has-error' : ''}`}>
                  <span className="sr-only">Label</span>
                  <input className="input" value={l.label} onChange={(e) => setLink(l.key, 'label', e.target.value)} placeholder="Label" aria-label={`Link ${i + 1} label`} maxLength={LIMITS.label} />
                  {le.label ? <span className="error">{le.label}</span> : null}
                </label>
                <label className={`field span-2${le.url ? ' has-error' : ''}`}>
                  <span className="sr-only">Address</span>
                  <input className="input" type="url" inputMode="url" autoCapitalize="none" value={l.url} onChange={(e) => setLink(l.key, 'url', e.target.value.trim())} placeholder="https://" aria-label={`Link ${i + 1} address`} />
                  {le.url ? <span className="error">{le.url}</span> : null}
                </label>
              </div>
            </div>
          );
        })}
        {f.links.length < LIMITS.links ? (
          <button
            type="button"
            className="btn btn-sm"
            style={{ marginBottom: 16 }}
            onClick={() => {
              setF((prev) => ({ ...prev, links: [...prev.links, { key: ++linkKey, kind: 'docs', label: '', url: '', note: '' }] }));
              setDirty(true);
            }}
          >
            <Plus size={15} aria-hidden="true" /> Add a link
          </button>
        ) : null}
      </fieldset>

      <fieldset className="form-card">
        <legend>Price and access</legend>
        <div className="form-grid form-grid-2">
          <label className={fieldClass('pricing')}>
            <span>Price</span>
            <select value={f.pricing} onChange={(e) => set('pricing', e.target.value as Tool['pricing'])}>
              {PRICINGS.map((p) => (
                <option key={p} value={p}>
                  {PRICING_LABEL[p]}
                </option>
              ))}
            </select>
            <span className="hint">{PRICING_HELP[f.pricing]}</span>
          </label>
          <label className={fieldClass('pricingNote')}>
            <span>Price note{f.pricing === 'free' ? '' : ' (optional)'}</span>
            <input className="input" value={f.pricingNote} onChange={(e) => set('pricingNote', e.target.value)} maxLength={LIMITS.note} placeholder="What exactly is free or paid" />
            {err('pricingNote') ? <span className="error">{err('pricingNote')}</span> : null}
          </label>
          <label className={fieldClass('signup')}>
            <span>Account needed?</span>
            <select value={f.signup} onChange={(e) => set('signup', e.target.value as Tool['signup'])}>
              {SIGNUPS.map((s) => (
                <option key={s} value={s}>
                  {SIGNUP_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldClass('signupNote')}>
            <span>Account note (optional)</span>
            <input className="input" value={f.signupNote} onChange={(e) => set('signupNote', e.target.value)} maxLength={LIMITS.note} />
          </label>
          <label className={fieldClass('openness')}>
            <span>Openness</span>
            <select value={f.openness} onChange={(e) => set('openness', e.target.value as Tool['openness'])}>
              {OPENNESS.map((o) => (
                <option key={o} value={o}>
                  {OPENNESS_LABEL[o]}
                </option>
              ))}
            </select>
            <span className="hint">{OPENNESS_HELP[f.openness]}</span>
          </label>
          <label className={fieldClass('license')}>
            <span>Licence (optional)</span>
            <input className="input" value={f.license} onChange={(e) => set('license', e.target.value)} maxLength={LIMITS.license} placeholder="e.g. Apache-2.0" />
          </label>
          <label className={fieldClass('api')}>
            <span>API available?</span>
            <select value={f.api} onChange={(e) => set('api', e.target.value as Tool['api'])}>
              {API_VALUES.map((a) => (
                <option key={a} value={a}>
                  {a === 'yes' ? 'Yes' : a === 'no' ? 'No' : 'Not checked'}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldClass('apiNote')}>
            <span>API note (optional)</span>
            <input className="input" value={f.apiNote} onChange={(e) => set('apiNote', e.target.value)} maxLength={LIMITS.note} />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-card">
        <legend>How to use it</legend>
        <label className={fieldClass('usage')}>
          <span>Steps</span>
          <textarea className="textarea textarea-mono" value={f.usage} onChange={(e) => set('usage', e.target.value)} rows={6} />
          <span className="hint">One step per line. Start a line with “$ ” to show it as a command with a copy button.</span>
          {err('usage') ? <span className="error">{err('usage')}</span> : null}
        </label>
        <label className={fieldClass('limitations')}>
          <span>Limitations (optional)</span>
          <textarea className="textarea" value={f.limitations} onChange={(e) => set('limitations', e.target.value)} rows={4} />
          <span className="hint">One per line. Be honest about limits, costs and risks.</span>
          {err('limitations') ? <span className="error">{err('limitations')}</span> : null}
        </label>
      </fieldset>

      <fieldset className="form-card">
        <legend>Image</legend>
        <div className="thumb-edit">
          <span className="thumb-preview">
            {f.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.thumbnailUrl} alt="" width={72} height={72} />
            ) : (
              <CategoryIcon icon={cat?.icon ?? ''} size={26} />
            )}
          </span>
          <div className="row" style={{ margin: 0 }}>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              id="thumb-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <label htmlFor="thumb-file" className="btn btn-sm" aria-disabled={uploading}>
              {uploading ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <ImagePlus size={15} aria-hidden="true" />}
              {f.thumbnailUrl ? 'Replace image' : 'Upload image'}
            </label>
            {f.thumbnailUrl ? (
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => set('thumbnailUrl', '')}>
                Remove
              </button>
            ) : null}
          </div>
        </div>
        <p className="hint" style={{ marginTop: -6, marginBottom: 16 }}>
          Optional. A logo or screenshot; it is cropped to a square and shrunk before upload. Without one, the category icon is shown.
        </p>
        {err('thumbnailUrl') ? <p className="field has-error"><span className="error">{err('thumbnailUrl')}</span></p> : null}
      </fieldset>

      {f.hf ? (
        <fieldset className="form-card">
          <legend>Hugging Face</legend>
          <dl className="kv">
            <dt>Repo</dt>
            <dd>
              <a href={`https://huggingface.co/${f.hf.id}`} target="_blank" rel="noopener">
                {f.hf.id}
              </a>
            </dd>
            <dt>Likes</dt>
            <dd>{formatCount(f.hf.likes)}</dd>
            <dt>Downloads</dt>
            <dd>{formatCount(f.hf.downloads)} (last 30 days)</dd>
            <dt>Providers</dt>
            <dd>{f.hf.providers?.length ? f.hf.providers.join(', ') : 'None'}</dd>
            <dt>Checked</dt>
            <dd>{f.hf.checkedAt}</dd>
          </dl>
          {mode === 'edit' ? (
            <button type="button" className="btn btn-sm" style={{ marginBottom: 16 }} onClick={refreshHf} disabled={refreshing || dirty}>
              {refreshing ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />} Refresh numbers from Hugging Face
            </button>
          ) : null}
          {mode === 'edit' && dirty ? <p className="hint" style={{ marginTop: -8 }}>Save your other changes first.</p> : null}
        </fieldset>
      ) : null}

      <fieldset className="form-card">
        <legend>Checking</legend>
        <div className="form-grid form-grid-2">
          <label className={fieldClass('verifiedAt')}>
            <span>Last checked on</span>
            <input className="input" type="date" value={f.verifiedAt} onChange={(e) => set('verifiedAt', e.target.value)} />
            {err('verifiedAt') ? <span className="error">{err('verifiedAt')}</span> : null}
          </label>
          <label className={fieldClass('releasedAt')}>
            <span>Release date (optional)</span>
            <input className="input" type="date" value={f.releasedAt} onChange={(e) => set('releasedAt', e.target.value)} />
            {err('releasedAt') ? <span className="error">{err('releasedAt')}</span> : null}
          </label>
        </div>
        <label className={fieldClass('verifiedVia')}>
          <span>How you checked it</span>
          <textarea className="textarea" style={{ minHeight: 70 }} value={f.verifiedVia} onChange={(e) => set('verifiedVia', e.target.value)} rows={2} placeholder="e.g. Official docs / pricing page" />
          <span className="hint">One per line.</span>
          {err('verifiedVia') ? <span className="error">{err('verifiedVia')}</span> : null}
        </label>
        <label className={fieldClass('sources')}>
          <span>Sources</span>
          <textarea className="textarea textarea-mono" value={f.sources} onChange={(e) => set('sources', e.target.value)} rows={3} placeholder="https://…" autoCapitalize="none" />
          <span className="hint">The official pages that back up the price and details. One https:// address per line.</span>
          {err('sources') ? <span className="error">{err('sources')}</span> : null}
        </label>
        <div className="form-grid form-grid-2">
          <label className={fieldClass('status.state')}>
            <span>Status</span>
            <select value={f.statusState} onChange={(e) => set('statusState', e.target.value as FormState['statusState'])}>
              <option value="">Not shown</option>
              <option value="ok">Working</option>
              <option value="issue">Has a problem</option>
            </select>
          </label>
          <label className={fieldClass('status.note')}>
            <span>Status note (optional)</span>
            <input className="input" value={f.statusNote} onChange={(e) => set('statusNote', e.target.value)} maxLength={LIMITS.statusNote} placeholder="e.g. Official demo Space running" />
            {err('status.note') ? <span className="error">{err('status.note')}</span> : null}
          </label>
        </div>
      </fieldset>

      <fieldset className="form-card">
        <legend>Visibility</legend>
        <label className="check">
          <input type="checkbox" checked={f.published} onChange={(e) => set('published', e.target.checked)} />
          <span>
            <strong>Published</strong>
            <small>Visible on the site. Leave off to keep it as a draft.</small>
          </span>
        </label>
        <label className="check">
          <input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} />
          <span>
            <strong>Editor’s pick</strong>
            <small>Marked “Pick” and shown first in its category and on the home page.</small>
          </span>
        </label>
      </fieldset>

      {mode === 'edit' ? (
        <div className="danger-zone">
          <p className="small muted" style={{ marginTop: 0 }}>
            Moving a tool to the bin removes it from the site. You can restore it later from Tools → Bin.
          </p>
          <button type="button" className="btn btn-sm btn-danger" onClick={moveToBin}>
            <Trash2 size={15} aria-hidden="true" /> Move to bin
          </button>
        </div>
      ) : null}

      <div className="save-bar">
        <div className="container">
          <p className={`save-msg${status?.tone === 'ok' ? ' is-ok' : status?.tone === 'bad' ? ' is-bad' : ''}`} role="status" aria-live="polite">
            {status?.text ?? (dirty ? 'Unsaved changes' : mode === 'create' ? 'New tool (saved as a draft unless you tick Published)' : '')}
          </p>
          {mode === 'edit' && initial.published ? (
            <Link className="btn btn-sm btn-quiet" href={`/tools/${f.slug}`} target="_blank" rel="noopener">
              View <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
            {saving ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {mode === 'create' ? 'Create' : 'Save'}
          </button>
        </div>
      </div>
    </form>
  );
}
