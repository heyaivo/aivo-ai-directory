/**
 * Client-side event queue for the site's own analytics (components/Analytics.tsx turns it on).
 * Nothing is sent unless analytics is set up on the server and the visitor has not asked not to
 * be tracked (Do Not Track or Global Privacy Control). No cookies, no storage, no identifiers:
 * a beacon only says which page was viewed, which tool link was clicked, or which event happened.
 */
export type TrackEvent = 'gate_shown' | 'follow_click' | 'unlock' | 'share' | 'copy';

type Queued = { t: 'pv'; p: string; l?: 1; r?: string; u?: string } | { t: 'out'; s: string } | { t: 'ev'; n: TrackEvent };

const ENDPOINT = '/api/track';
const MAX_QUEUE = 30;
const FLUSH_DELAY_MS = 4000;

let state: 'waiting' | 'on' | 'off' = 'waiting';
let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function push(e: Queued) {
  if (state === 'off' || typeof window === 'undefined') return;
  if (queue.length >= MAX_QUEUE) return;
  queue.push(e);
  if (state === 'on' && !timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

/** Sends everything queued. Called on a short timer and whenever the page is hidden or closed. */
export function flush(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (state !== 'on' || !queue.length) return;
  const body = JSON.stringify({ e: queue });
  queue = [];
  try {
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon?.(ENDPOINT, blob)) return;
  } catch {
    /* fall through to fetch */
  }
  fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } }).catch(
    () => undefined,
  );
}

/** Turns sending on (events queued so far go out) or off (they are dropped). */
export function setTracking(on: boolean): void {
  state = on ? 'on' : 'off';
  if (!on) {
    queue = [];
    return;
  }
  if (queue.length && !timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

export function trackPageview(path: string, landing?: { referrer: string; utm: string | null }): void {
  const e: Queued = { t: 'pv', p: path };
  if (landing) {
    e.l = 1;
    if (landing.referrer) e.r = landing.referrer;
    if (landing.utm) e.u = landing.utm;
  }
  push(e);
}

export function trackOutbound(slug: string): void {
  push({ t: 'out', s: slug });
}

export function track(event: TrackEvent, _data?: Record<string, string | number>): void {
  push({ t: 'ev', n: event });
}
