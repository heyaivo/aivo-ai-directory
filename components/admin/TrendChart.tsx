'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface TrendPoint {
  day: string;
  pv: number;
  uv: number;
  /** False when nothing at all was stored that day. Drawn as a gap, never as a zero. */
  recorded?: boolean;
}

const isRecorded = (p: TrendPoint) => p.recorded !== false;

const SERIES = [
  { key: 'pv', name: 'Page views', color: 'var(--series-1)' },
  { key: 'uv', name: 'Visitors', color: 'var(--series-2)' },
] as const;

const H = 220;
const PAD = { top: 14, right: 44, bottom: 28, left: 44 };

const fmtDay = (day: string, long = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(long ? { weekday: 'short' } : {}),
    timeZone: 'UTC',
  });
const fmtNum = (n: number) => n.toLocaleString('en');
const fmtTick = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}K` : fmtNum(n));

/** A clean step (1, 2 or 5 × 10ⁿ) giving about four gridlines up to max. */
function niceStep(max: number): number {
  const raw = Math.max(max, 1) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return Math.max(1, step);
}

/**
 * Daily page views and visitors on one count axis. Hover, touch or the arrow keys move a
 * crosshair that reads out both values; the same numbers are in the table below the chart.
 * Days with nothing recorded break the lines instead of dropping them to zero.
 */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const max = Math.max(1, ...points.map((p) => Math.max(p.pv, p.uv)));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const path = (key: 'pv' | 'uv') => {
    const parts: string[] = [];
    points.forEach((p, i) => {
      if (isRecorded(p)) parts.push(`${i > 0 && isRecorded(points[i - 1]) ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`);
    });
    return parts.join(' ');
  };
  // A recorded day between two gaps (or alone) has no line to show it: it gets a dot.
  const alone = points.map((p, i) => isRecorded(p) && !(i > 0 && isRecorded(points[i - 1])) && !(i < n - 1 && isRecorded(points[i + 1])));
  const gaps = points.some((p) => !isRecorded(p));

  // Date labels: first, last and a few evenly spaced in between, never crowded.
  const maxLabels = Math.max(2, Math.floor(plotW / 70));
  const every = Math.max(1, Math.ceil((n - 1) / (maxLabels - 1)));
  const dateLabels = points.map((_, i) => i).filter((i) => i === 0 || i === n - 1 || (i % every === 0 && n - 1 - i >= every / 2));

  const pick = (clientX: number) => {
    const el = wrapRef.current;
    if (!el || !n) return;
    const left = el.getBoundingClientRect().left;
    const rel = clientX - left - PAD.left;
    const i = n <= 1 ? 0 : Math.round((rel / plotW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!n) return;
    const cur = active ?? n - 1;
    if (e.key === 'ArrowLeft') setActive(Math.max(0, cur - 1));
    else if (e.key === 'ArrowRight') setActive(Math.min(n - 1, cur + 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(n - 1);
    else if (e.key === 'Escape') setActive(null);
    else return;
    e.preventDefault();
  };

  // End labels show the last value of each line, unless they would collide.
  const last = points[n - 1];
  const endGap = last ? Math.abs(y(last.pv) - y(last.uv)) : 0;
  const tip = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(x(active), 90), width - 90) : 0;

  return (
    <figure className="trend" aria-labelledby={titleId}>
      <figcaption className="trend-head">
        <span id={titleId} className="trend-title">
          Daily page views and visitors
        </span>
        <span className="trend-legend" aria-hidden="true">
          {SERIES.map((s) => (
            <span key={s.key}>
              <i style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </span>
      </figcaption>

      <div
        ref={wrapRef}
        className="trend-plot"
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-label={`Line chart of daily page views and visitors, ${fmtDay(points[0]?.day ?? '')} to ${fmtDay(last?.day ?? '')}. Use the arrow keys to read each day, or open the table below.`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setActive(null);
        }}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
      >
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'trend-base' : 'trend-grid'} x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
              <text className="trend-tick" x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {fmtTick(t)}
              </text>
            </g>
          ))}
          {dateLabels.map((i) => (
            <text key={i} className="trend-tick" x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>
              {fmtDay(points[i].day)}
            </text>
          ))}
          {active !== null ? <line className="trend-cross" x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} /> : null}
          {SERIES.map((s) => (
            <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {points.map((p, i) =>
            alone[i] && i !== active
              ? SERIES.map((s) => <circle key={`${p.day}-${s.key}`} cx={x(i)} cy={y(p[s.key])} r={4} fill={s.color} className="trend-dot" />)
              : null,
          )}
          {active !== null && isRecorded(points[active])
            ? SERIES.map((s) => <circle key={s.key} cx={x(active)} cy={y(points[active][s.key])} r={4} fill={s.color} className="trend-dot" />)
            : null}
          {last && isRecorded(last) && endGap >= 14
            ? SERIES.map((s) => (
                <text key={s.key} className="trend-end" x={x(n - 1) + 8} y={y(last[s.key])} dy="0.32em">
                  {fmtTick(last[s.key])}
                </text>
              ))
            : null}
        </svg>
        {tip ? (
          <div className="trend-tip" style={{ left: tipLeft }} aria-live="polite">
            <div className="trend-tip-day">{fmtDay(tip.day, true)}</div>
            {isRecorded(tip) ? (
              SERIES.map((s) => (
                <div key={s.key} className="trend-tip-row">
                  <i style={{ background: s.color }} aria-hidden="true" />
                  <strong>{fmtNum(tip[s.key])}</strong>
                  <span>{s.name}</span>
                </div>
              ))
            ) : (
              <div className="trend-tip-none">Nothing recorded</div>
            )}
          </div>
        ) : null}
      </div>
      {gaps ? (
        <p className="trend-note">
          Gaps (— in the table) mark days with nothing recorded: nobody visited, or counting was paused, for example while the statistics
          database could not be reached. They are not drawn as zero, because a pause cannot be told apart from a day without visitors.
        </p>
      ) : null}

      <details className="trend-table">
        <summary>Show as a table</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Page views</th>
                <th scope="col">Visitors</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.day}>
                  <th scope="row">{fmtDay(p.day, true)}</th>
                  <td>{isRecorded(p) ? fmtNum(p.pv) : '—'}</td>
                  <td>{isRecorded(p) ? fmtNum(p.uv) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
