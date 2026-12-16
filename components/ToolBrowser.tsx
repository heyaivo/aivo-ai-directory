'use client';

import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ToolCardData } from '@/lib/cards';
import { KIND_LABEL } from '@/lib/format';
import type { CategoryId, ToolKind } from '@/lib/types';
import { CategoryIcon } from './icons';
import { ToolCard } from './ToolCard';

export interface BrowserCategory {
  id: CategoryId;
  name: string;
  short: string;
  icon: string;
  count: number;
}

type Price = 'any' | 'free' | 'free-option' | 'paid';
type Sort = 'recommended' | 'released' | 'added' | 'likes' | 'az';

interface Filters {
  q: string;
  cat: CategoryId | 'all';
  price: Price;
  type: ToolKind | 'any';
  noSignup: boolean;
  open: boolean;
  api: boolean;
  demo: boolean;
  sort: Sort;
}

const DEFAULTS: Filters = {
  q: '',
  cat: 'all',
  price: 'any',
  type: 'any',
  noSignup: false,
  open: false,
  api: false,
  demo: false,
  sort: 'recommended',
};

const SORT_LABEL: Record<Sort, string> = {
  recommended: 'Recommended',
  released: 'Newest releases',
  added: 'Recently added',
  likes: 'Most liked on Hugging Face',
  az: 'A–Z',
};

const PRICE_LABEL: Record<Price, string> = {
  any: 'Any price',
  free: 'Free',
  'free-option': 'Free or free plan',
  paid: 'Paid / pay as you go',
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-_/·,()“”"’']/g, ' ');

function readFilters(search: string, categoryIds: readonly string[], lockedCategory?: CategoryId): Filters {
  const p = new URLSearchParams(search);
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = p.get(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  };
  const cat = p.get('cat');
  return {
    q: (p.get('q') ?? '').slice(0, 80),
    cat: lockedCategory ?? (cat && categoryIds.includes(cat) ? cat : 'all'),
    price: pick<Price>('price', ['any', 'free', 'free-option', 'paid'], 'any'),
    type: pick<ToolKind | 'any'>('type', ['any', 'model', 'web-app', 'api', 'software'], 'any'),
    noSignup: p.get('nosignup') === '1',
    open: p.get('open') === '1',
    api: p.get('api') === '1',
    demo: p.get('demo') === '1',
    sort: pick<Sort>('sort', ['recommended', 'released', 'added', 'likes', 'az'], 'recommended'),
  };
}

function writeFilters(f: Filters, lockedCategory?: CategoryId): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (!lockedCategory && f.cat !== 'all') p.set('cat', f.cat);
  if (f.price !== 'any') p.set('price', f.price);
  if (f.type !== 'any') p.set('type', f.type);
  if (f.noSignup) p.set('nosignup', '1');
  if (f.open) p.set('open', '1');
  if (f.api) p.set('api', '1');
  if (f.demo) p.set('demo', '1');
  if (f.sort !== 'recommended') p.set('sort', f.sort);
  const s = p.toString();
  return s ? `?${s}` : '';
}

function score(t: ToolCardData, tokens: string[]): number {
  if (!tokens.length) return 1;
  const name = norm(t.name);
  const hay = norm(
    [t.name, t.creator, t.summary, t.tags.join(' '), t.categoryName, t.modelType ?? '', KIND_LABEL[t.kind]].join(
      ' ',
    ),
  );
  let s = 0;
  for (const tok of tokens) {
    if (!hay.includes(tok)) return 0;
    s += name.startsWith(tok) ? 6 : name.includes(tok) ? 4 : 1;
  }
  return s;
}

export function ToolBrowser({
  tools,
  categories,
  lockedCategory,
}: {
  tools: ToolCardData[];
  categories: BrowserCategory[];
  lockedCategory?: CategoryId;
}) {
  const [f, setF] = useState<Filters>({ ...DEFAULTS, cat: lockedCategory ?? 'all' });
  const [showFilters, setShowFilters] = useState(false);
  const ready = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const categoryIds = useMemo(() => categories.map((c) => c.id).join(' '), [categories]);

  // Read filters from the address bar once, after the static page has loaded.
  useEffect(() => {
    const initial = readFilters(window.location.search, categoryIds.split(' '), lockedCategory);
    setF(initial);
    if (initial.price !== 'any' || initial.type !== 'any' || initial.noSignup || initial.open || initial.api || initial.demo)
      setShowFilters(true);
    ready.current = true;
  }, [lockedCategory, categoryIds]);

  // Keep the address bar in sync so filtered views can be shared.
  useEffect(() => {
    if (!ready.current) return;
    const id = window.setTimeout(() => {
      const next = `${window.location.pathname}${writeFilters(f, lockedCategory)}`;
      if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', next);
    }, 250);
    return () => window.clearTimeout(id);
  }, [f, lockedCategory]);

  const set = useCallback(<K extends keyof Filters>(key: K, value: Filters[K]) => setF((prev) => ({ ...prev, [key]: value })), []);
  const reset = () => {
    setF({ ...DEFAULTS, cat: lockedCategory ?? 'all' });
    searchRef.current?.focus();
  };

  const results = useMemo(() => {
    const tokens = norm(f.q).split(/\s+/).filter(Boolean);
    const list = tools
      .map((t, i) => ({ t, i, s: score(t, tokens) }))
      .filter(({ t, s }) => {
        if (s === 0) return false;
        if (f.cat !== 'all' && t.category !== f.cat) return false;
        if (f.type !== 'any' && t.kind !== f.type) return false;
        if (f.price === 'free' && t.pricing !== 'free') return false;
        if (f.price === 'free-option' && !['free', 'freemium', 'credits'].includes(t.pricing)) return false;
        if (f.price === 'paid' && !['paid', 'usage'].includes(t.pricing)) return false;
        if (f.noSignup && t.signup !== 'none') return false;
        if (f.open && t.openness !== 'open-source' && t.openness !== 'open-weights') return false;
        if (f.api && t.api !== 'yes') return false;
        if (f.demo && !t.demo) return false;
        return true;
      });
    const by: Record<Sort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      recommended: (a, b) => (tokens.length ? b.s - a.s : 0) || a.i - b.i,
      released: (a, b) => (b.t.releasedAt ?? '').localeCompare(a.t.releasedAt ?? '') || a.i - b.i,
      added: (a, b) => b.t.addedAt.localeCompare(a.t.addedAt) || a.i - b.i,
      likes: (a, b) => (b.t.likes ?? -1) - (a.t.likes ?? -1) || a.i - b.i,
      az: (a, b) => a.t.name.localeCompare(b.t.name, 'en'),
    };
    return list.sort(by[f.sort]).map((x) => x.t);
  }, [tools, f]);

  const activeFilterCount = [f.price !== 'any', f.type !== 'any', f.noSignup, f.open, f.api, f.demo].filter(Boolean).length;
  const isFiltered = activeFilterCount > 0 || f.q.trim() !== '' || (!lockedCategory && f.cat !== 'all');

  return (
    <div className="browser">
      <div className="browser-bar">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search tools</span>
          <input
            ref={searchRef}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search models, apps, APIs…"
            value={f.q}
            maxLength={80}
            onChange={(e) => set('q', e.target.value)}
          />
          {f.q ? (
            <button type="button" className="icon-btn" onClick={() => set('q', '')} aria-label="Clear search">
              <X size={16} />
            </button>
          ) : null}
        </label>
        <button
          type="button"
          className={`btn btn-quiet filter-toggle${showFilters ? ' is-on' : ''}`}
          aria-expanded={showFilters}
          aria-controls="browser-filters"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters{activeFilterCount ? <span className="count-dot">{activeFilterCount}</span> : null}
        </button>
      </div>

      {!lockedCategory ? (
        <div className="chip-row" role="group" aria-label="Category">
          <button type="button" className="chip" aria-pressed={f.cat === 'all'} onClick={() => set('cat', 'all')}>
            All <span className="chip-count">{tools.length}</span>
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={f.cat === c.id} onClick={() => set('cat', c.id)}>
              <CategoryIcon icon={c.icon} size={14} />
              {c.short} <span className="chip-count">{c.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div id="browser-filters" className="filters" hidden={!showFilters}>
        <div className="filter-selects">
          <label className="select">
            <span>Price</span>
            <select value={f.price} onChange={(e) => set('price', e.target.value as Price)}>
              {(Object.keys(PRICE_LABEL) as Price[]).map((k) => (
                <option key={k} value={k}>
                  {PRICE_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="select">
            <span>Type</span>
            <select value={f.type} onChange={(e) => set('type', e.target.value as Filters['type'])}>
              <option value="any">Any type</option>
              {(Object.keys(KIND_LABEL) as ToolKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="chip-row chip-row-wrap" role="group" aria-label="More filters">
          <button type="button" className="chip" aria-pressed={f.noSignup} onClick={() => set('noSignup', !f.noSignup)}>
            No sign-up
          </button>
          <button type="button" className="chip" aria-pressed={f.demo} onClick={() => set('demo', !f.demo)}>
            Online demo
          </button>
          <button type="button" className="chip" aria-pressed={f.open} onClick={() => set('open', !f.open)}>
            Open source / weights
          </button>
          <button type="button" className="chip" aria-pressed={f.api} onClick={() => set('api', !f.api)}>
            Has an API
          </button>
        </div>
      </div>

      <div className="results-bar">
        <p className="results-count" aria-live="polite">
          {results.length === tools.length ? (
            <>
              <strong>{results.length}</strong> tools
            </>
          ) : (
            <>
              <strong>{results.length}</strong> of {tools.length} tools
            </>
          )}
        </p>
        <label className="select select-inline">
          <span className="sr-only">Sort by</span>
          <select value={f.sort} onChange={(e) => set('sort', e.target.value as Sort)}>
            {(Object.keys(SORT_LABEL) as Sort[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {results.length ? (
        <div className="tool-grid">
          {results.map((t) => (
            <ToolCard key={t.slug} tool={t} showCategory={!lockedCategory} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <p className="empty-title">Nothing matches those filters.</p>
          <p className="muted">Try fewer filters or a shorter search.</p>
          {isFiltered ? (
            <button type="button" className="btn btn-quiet" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" />
              Reset filters
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
