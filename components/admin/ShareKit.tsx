'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { XIcon } from '@/components/icons';

export interface ShareItem {
  slug: string;
  name: string;
  category: string;
  categoryName: string;
  url: string;
  featured: boolean;
}

/** X counts every link as 23 characters, whatever its length. */
function xLength(text: string): number {
  return [...text.replace(/https?:\/\/\S+/g, '#'.repeat(23))].length;
}

export function ShareKit({ items, handle, siteUrl }: { items: ShareItem[]; handle: string; siteUrl: string }) {
  const [picked, setPicked] = useState<string[]>(() => items.filter((i) => i.featured).slice(0, 4).map((i) => i.slug));
  const [head, setHead] = useState('AI tools worth trying — each one checked by hand');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');

  const categories = useMemo(() => Array.from(new Map(items.map((i) => [i.category, i.categoryName])).entries()), [items]);
  const bySlug = useMemo(() => new Map(items.map((i) => [i.slug, i])), [items]);
  const list = items.filter(
    (i) => (cat === 'all' || i.category === cat) && (!q.trim() || i.name.toLowerCase().includes(q.trim().toLowerCase())),
  );

  const chosen = picked.map((s) => bySlug.get(s)).filter((i): i is ShareItem => !!i);
  const post = [
    head.trim(),
    '',
    ...chosen.flatMap((i, n) => [`${n + 1}. ${i.name}`, i.url, '']),
    chosen.length ? `More at ${siteUrl.replace(/^https?:\/\//, '')} · follow @${handle} for new ones` : `${siteUrl} · follow @${handle} for new ones`,
  ].join('\n');
  const len = xLength(post);

  const toggle = (slug: string, on: boolean) => setPicked((p) => (on ? [...p.filter((s) => s !== slug), slug] : p.filter((s) => s !== slug)));

  return (
    <div className="form-grid" style={{ gap: 18 }}>
      <section className="form-card">
        <h2>Your post</h2>
        <label className="field">
          <span>First line</span>
          <input className="input" value={head} onChange={(e) => setHead(e.target.value)} maxLength={200} />
          <span className="hint">Keep it true for every tool you pick (don’t say “free” if one of them is paid).</span>
        </label>
        <pre className="share-post">{post}</pre>
        <p className={`small mono ${len > 280 ? 'save-msg is-bad' : 'muted'}`} style={{ margin: '0 0 12px' }}>
          {len} characters on X{len > 280 ? ' · over 280: pick fewer tools, post it as a thread, or use X Premium' : ''}
        </p>
        <div className="row" style={{ marginTop: 0 }}>
          <CopyButton text={post} label="Copy post" className="btn" />
          <a
            className="btn btn-x"
            href={`https://x.com/intent/tweet?text=${encodeURIComponent(post)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <XIcon size={15} /> Open in X
          </a>
        </div>
      </section>

      <section className="form-card">
        <h2>Pick tools ({chosen.length})</h2>
        <div className="toolbar">
          <label className="search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools" />
          </label>
          <label className="select">
            <span className="sr-only">Category</span>
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ul className="admin-list" style={{ marginBottom: 16 }}>
          {list.map((i) => (
            <li key={i.slug}>
              <label className="grow" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={picked.includes(i.slug)}
                  onChange={(e) => toggle(i.slug, e.target.checked)}
                  style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--accent)', flex: 'none' }}
                />
                <span style={{ minWidth: 0 }}>
                  <span className="title">{i.name}</span>
                  <span className="sub mono">{i.url.replace(/^https?:\/\//, '')}</span>
                </span>
              </label>
              <CopyButton text={i.url} label="Copy link" className="btn btn-xs btn-quiet" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
