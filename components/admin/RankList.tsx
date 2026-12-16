import type { ReactNode } from 'react';

export interface RankItem {
  key: string;
  label: ReactNode;
  sub?: ReactNode;
  count: number;
}

const fmt = (n: number) => n.toLocaleString('en');

/**
 * Ranked horizontal bars on one baseline, largest first, one hue. Each row shows its name and
 * its number as text, so nothing depends on reading the bar. Rows past `show` fold into a
 * "Show all" disclosure. `ordered` keeps the given order (for funnels) instead of sorting.
 */
export function RankList({
  title,
  items,
  show = 8,
  empty = 'Nothing recorded in this period.',
  ordered = false,
  scaleTo,
  footer,
}: {
  title: string;
  items: RankItem[];
  show?: number;
  empty?: string;
  ordered?: boolean;
  /** Bar lengths are relative to this value instead of the largest row (funnels use the first step). */
  scaleTo?: number;
  footer?: ReactNode;
}) {
  const rows = ordered ? items : [...items].sort((a, b) => b.count - a.count);
  const max = Math.max(1, scaleTo ?? Math.max(0, ...rows.map((r) => r.count)));
  const head = rows.slice(0, show);
  const rest = rows.slice(show);

  const row = (r: RankItem) => (
    <li key={r.key} className="rank-row">
      <span className="rank-name">
        <span className="rank-label">{r.label}</span>
        {r.sub ? <span className="rank-sub">{r.sub}</span> : null}
      </span>
      <span className="rank-value">{fmt(r.count)}</span>
      <span className="rank-bar" aria-hidden="true">
        <span style={{ width: `${r.count > 0 ? Math.max(1.5, (r.count / max) * 100) : 0}%` }} />
      </span>
    </li>
  );

  return (
    <section className="rank-card" aria-label={title}>
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="rank-empty">{empty}</p>
      ) : (
        <>
          <ol className="rank-list">{head.map(row)}</ol>
          {rest.length ? (
            <details className="rank-more">
              <summary>Show all {rows.length}</summary>
              <ol className="rank-list" start={show + 1}>
                {rest.map(row)}
              </ol>
            </details>
          ) : null}
        </>
      )}
      {footer ? <p className="rank-foot">{footer}</p> : null}
    </section>
  );
}
