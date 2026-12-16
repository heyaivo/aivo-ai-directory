'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { LoaderCircle, Play, Square } from 'lucide-react';
import { checkLinksAction, saveLinkReportAction } from '@/app/admin/actions';
import { timeAgo } from '@/lib/admin-format';
import type { LinkReport } from '@/lib/admin-types';
import type { LinkCheck, LinkVerdict } from '@/lib/linkcheck';

const BATCH = 6;

const VERDICT: Record<LinkVerdict, { label: string; pill: string }> = {
  broken: { label: 'Broken', pill: 'pill-bad' },
  moved: { label: 'Moved to another site', pill: 'pill-warn' },
  blocked: { label: 'Check by hand', pill: 'pill-info' },
  error: { label: 'No answer', pill: 'pill-info' },
  ok: { label: 'Working', pill: 'pill-ok' },
};

export function LinkChecker({ tools, last }: { tools: { slug: string; name: string; links: number }[]; last: LinkReport | null }) {
  const [results, setResults] = useState<LinkCheck[]>([]);
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [filter, setFilter] = useState<LinkVerdict | 'problems'>('problems');
  const stop = useRef(false);
  const total = tools.length;

  async function run() {
    setRunning(true);
    setFinished(false);
    setError('');
    setResults([]);
    setDone(0);
    stop.current = false;
    const all: LinkCheck[] = [];
    for (let i = 0; i < tools.length; i += BATCH) {
      if (stop.current) break;
      const slugs = tools.slice(i, i + BATCH).map((t) => t.slug);
      const res = await checkLinksAction(slugs).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? 'Lost the connection to the server. The results so far are shown below.');
        break;
      }
      all.push(...res.data);
      setResults([...all]);
      setDone(Math.min(i + BATCH, tools.length));
    }
    setRunning(false);
    setFinished(true);
    if (!stop.current && all.length) {
      const count = (v: LinkVerdict) => all.filter((r) => r.verdict === v).length;
      await saveLinkReportAction({
        at: new Date().toISOString(),
        checked: all.length,
        ok: count('ok'),
        moved: count('moved'),
        broken: count('broken'),
        blocked: count('blocked'),
        error: count('error'),
        problems: all.filter((r) => r.verdict !== 'ok'),
      }).catch(() => null);
    }
  }

  const counts = useMemo(() => {
    const c: Record<LinkVerdict, number> = { ok: 0, moved: 0, broken: 0, blocked: 0, error: 0 };
    for (const r of results) c[r.verdict] += 1;
    return c;
  }, [results]);

  const shown = results.filter((r) => (filter === 'problems' ? r.verdict !== 'ok' : r.verdict === filter));
  const lastProblems = !results.length && last ? last.problems : null;

  return (
    <>
      <div className="form-card">
        <h2>Check every link</h2>
        <p className="hint" style={{ marginTop: -6, marginBottom: 14 }}>
          Opens each tool’s links from the server, {BATCH} tools at a time. Some big sites block automatic checks; those are listed as “Check by hand” rather than broken.
        </p>
        <div className="row" style={{ marginTop: 0, alignItems: 'center' }}>
          {running ? (
            <button type="button" className="btn" onClick={() => (stop.current = true)}>
              <Square size={15} aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={run} disabled={!total}>
              <Play size={15} aria-hidden="true" /> Check {tools.reduce((n, t) => n + t.links, 0)} links in {total} tools
            </button>
          )}
          {running ? (
            <span className="small muted">
              <LoaderCircle size={14} className="spin" aria-hidden="true" style={{ verticalAlign: '-2px' }} /> {done} of {total} tools
            </span>
          ) : null}
        </div>
        {running || finished ? (
          <div className="progress" style={{ marginBottom: 16 }} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
            <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        ) : null}
        {error ? (
          <p className="save-msg is-bad" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {results.length ? (
        <>
          <div className="chip-row chip-row-wrap" role="group" aria-label="Show" style={{ margin: '6px 0 14px' }}>
            <button type="button" className="chip" aria-pressed={filter === 'problems'} onClick={() => setFilter('problems')}>
              Problems <span className="chip-count">{results.length - counts.ok}</span>
            </button>
            {(Object.keys(VERDICT) as LinkVerdict[]).map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={filter === v} onClick={() => setFilter(v)}>
                {VERDICT[v].label} <span className="chip-count">{counts[v]}</span>
              </button>
            ))}
          </div>
          <ResultList items={shown} empty={finished ? 'Nothing here.' : 'Checking…'} />
        </>
      ) : lastProblems ? (
        <section className="admin-section">
          <h2>
            Last check · {timeAgo(last!.at)} · {last!.checked} links, {last!.broken} broken
          </h2>
          <ResultList items={lastProblems} empty="Every link worked at the last check." />
        </section>
      ) : null}
    </>
  );
}

function ResultList({ items, empty }: { items: LinkCheck[]; empty: string }) {
  if (!items.length) return <div className="admin-list admin-empty">{empty}</div>;
  return (
    <ul className="admin-list">
      {items.map((r, i) => (
        <li key={`${r.slug}-${r.url}-${i}`}>
          <span className={`pill ${VERDICT[r.verdict].pill}`}>{VERDICT[r.verdict].label}</span>
          <span className="grow">
            <Link className="title" href={`/admin/tools/${r.slug}`}>
              {r.name} — {r.label}
            </Link>
            <span className="sub">
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                {r.url}
              </a>
              {r.status ? ` · HTTP ${r.status}` : ''}
              {r.detail ? ` · ${r.detail}` : ''}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
