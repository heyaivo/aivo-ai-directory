'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Pencil, RotateCcw, Search, Star, Trash2 } from 'lucide-react';
import { restoreToolAction, setToolFlagsAction, trashToolAction } from '@/app/admin/actions';
import { CategoryIcon } from '@/components/icons';

export interface AdminToolRow {
  slug: string;
  name: string;
  creator: string;
  category: string;
  categoryName: string;
  categoryIcon: string;
  published: boolean;
  featured: boolean;
  issue: boolean;
  thumbnailUrl?: string;
  updatedAt: string;
  deletedAt?: string | null;
}

type Show = 'all' | 'published' | 'drafts' | 'featured' | 'issues' | 'bin';
const SHOWS: { id: Show; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'featured', label: 'Picks' },
  { id: 'issues', label: 'Problems' },
  { id: 'bin', label: 'Bin' },
];

export function ToolTable({
  rows: initialRows,
  bin: initialBin,
  categories,
  initialShow,
  initialCat,
}: {
  rows: AdminToolRow[];
  bin: AdminToolRow[];
  categories: { id: string; name: string }[];
  initialShow?: string;
  initialCat?: string;
}) {
  const [rows, setRows] = useState(initialRows);
  const [bin, setBin] = useState(initialBin);
  const [q, setQ] = useState('');
  const [show, setShow] = useState<Show>(SHOWS.some((s) => s.id === initialShow) ? (initialShow as Show) : 'all');
  const [cat, setCat] = useState(categories.some((c) => c.id === initialCat) ? (initialCat as string) : 'all');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    const p = new URLSearchParams();
    if (show !== 'all') p.set('show', show);
    if (cat !== 'all') p.set('cat', cat);
    const s = p.toString();
    window.history.replaceState(null, '', `/admin/tools${s ? `?${s}` : ''}`);
  }, [show, cat]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      published: rows.filter((r) => r.published).length,
      drafts: rows.filter((r) => !r.published).length,
      featured: rows.filter((r) => r.featured).length,
      issues: rows.filter((r) => r.issue).length,
      bin: bin.length,
    }),
    [rows, bin],
  );

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const source = show === 'bin' ? bin : rows;
    return source.filter((r) => {
      if (cat !== 'all' && r.category !== cat) return false;
      if (show === 'published' && !r.published) return false;
      if (show === 'drafts' && r.published) return false;
      if (show === 'featured' && !r.featured) return false;
      if (show === 'issues' && !r.issue) return false;
      if (needle && !`${r.name} ${r.creator} ${r.slug}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [rows, bin, q, show, cat]);

  async function toggle(row: AdminToolRow, flag: 'published' | 'featured') {
    setBusy(row.slug);
    setMessage(null);
    const res = await setToolFlagsAction(row.slug, { [flag]: !row[flag] }).catch(() => null);
    setBusy(null);
    if (!res) return setMessage({ text: 'Could not reach the server. Check your connection and try again.', bad: true });
    if (!res.ok) return setMessage({ text: res.error, bad: true });
    setRows((rs) => rs.map((r) => (r.slug === row.slug ? { ...r, published: res.data.published, featured: res.data.featured } : r)));
    setMessage({
      text:
        flag === 'published'
          ? `${row.name} is now ${res.data.published ? 'published' : 'a draft (hidden from the site)'}.`
          : `${row.name} is ${res.data.featured ? 'now an editor’s pick' : 'no longer an editor’s pick'}.`,
    });
  }

  async function trash(row: AdminToolRow) {
    if (!window.confirm(`Move “${row.name}” to the bin? It disappears from the site. You can restore it later.`)) return;
    setBusy(row.slug);
    setMessage(null);
    const res = await trashToolAction(row.slug).catch(() => null);
    setBusy(null);
    if (!res || !res.ok) return setMessage({ text: res?.error ?? 'Could not reach the server.', bad: true });
    setRows((rs) => rs.filter((r) => r.slug !== row.slug));
    setBin((b) => [{ ...row, published: false, deletedAt: new Date().toISOString() }, ...b]);
    setMessage({ text: `${row.name} was moved to the bin.` });
  }

  async function restore(row: AdminToolRow) {
    setBusy(row.slug);
    setMessage(null);
    const res = await restoreToolAction(row.slug).catch(() => null);
    setBusy(null);
    if (!res || !res.ok) return setMessage({ text: res?.error ?? 'Could not reach the server.', bad: true });
    setBin((b) => b.filter((r) => r.slug !== row.slug));
    setRows((rs) => [{ ...row, published: false, deletedAt: null }, ...rs]);
    setMessage({ text: `${row.name} was restored as a draft. Publish it when it is ready.` });
  }

  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search tools</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, creator or slug" maxLength={80} />
        </label>
        <label className="select">
          <span className="sr-only">Category</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="chip-row chip-row-wrap" role="group" aria-label="Show" style={{ marginBottom: 14 }}>
        {SHOWS.map((s) => (
          <button key={s.id} type="button" className="chip" aria-pressed={show === s.id} onClick={() => setShow(s.id)}>
            {s.label} <span className="chip-count">{counts[s.id]}</span>
          </button>
        ))}
      </div>

      <p className={`save-msg${message?.bad ? ' is-bad' : message ? ' is-ok' : ''}`} role="status" aria-live="polite" style={{ minHeight: 22 }}>
        {message?.text}
      </p>

      {visible.length ? (
        <ul className="admin-list">
          {visible.map((r) => (
            <li key={r.slug} aria-busy={busy === r.slug}>
              <span className="tool-row-thumb" aria-hidden="true">
                {r.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.thumbnailUrl} alt="" width={36} height={36} />
                ) : (
                  <CategoryIcon icon={r.categoryIcon} size={16} />
                )}
              </span>
              <span className="grow">
                {show === 'bin' ? (
                  <span className="title">{r.name}</span>
                ) : (
                  <Link className="title" href={`/admin/tools/${r.slug}`}>
                    {r.name}
                  </Link>
                )}
                <span className="sub">
                  {r.categoryName} · {r.creator}
                </span>
                <span className="badges" style={{ marginTop: 6 }}>
                  {show === 'bin' ? <span className="pill pill-bad">In the bin</span> : r.published ? <span className="pill pill-ok">Published</span> : <span className="pill pill-warn">Draft</span>}
                  {r.featured && show !== 'bin' ? <span className="pill pill-accent">Pick</span> : null}
                  {r.issue ? <span className="pill pill-bad">Problem</span> : null}
                </span>
              </span>
              <span className="actions">
                {show === 'bin' ? (
                  <button type="button" className="btn btn-sm" disabled={busy === r.slug} onClick={() => restore(r)}>
                    <RotateCcw size={15} aria-hidden="true" /> Restore
                  </button>
                ) : (
                  <>
                    <Link className="btn btn-sm" href={`/admin/tools/${r.slug}`}>
                      <Pencil size={15} aria-hidden="true" /> Edit
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm btn-quiet"
                      disabled={busy === r.slug}
                      onClick={() => toggle(r, 'published')}
                      aria-label={r.published ? `Unpublish ${r.name}` : `Publish ${r.name}`}
                    >
                      {r.published ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                      {r.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-quiet"
                      disabled={busy === r.slug}
                      onClick={() => toggle(r, 'featured')}
                      aria-pressed={r.featured}
                      aria-label={r.featured ? `Remove ${r.name} from editor’s picks` : `Make ${r.name} an editor’s pick`}
                    >
                      <Star size={15} aria-hidden="true" fill={r.featured ? 'currentColor' : 'none'} />
                    </button>
                    <button type="button" className="btn btn-sm btn-quiet" disabled={busy === r.slug} onClick={() => trash(r)} aria-label={`Move ${r.name} to the bin`}>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="admin-list admin-empty">{show === 'bin' ? 'The bin is empty.' : 'No tools match.'}</div>
      )}
    </>
  );
}
