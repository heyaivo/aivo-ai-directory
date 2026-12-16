import { createHash } from 'node:crypto';

/**
 * Pure rules for first-party analytics (no database, no Next imports) so they can be unit-tested.
 *
 * Privacy model: no cookies and no stored IP addresses. A visitor is counted once per day through
 * a hash of (secret daily salt + IP + browser). The salt is replaced every day and deleted, so a
 * hash cannot be traced back or linked to another day. Only daily totals are kept long-term.
 */

export const MAX_BODY_BYTES = 4096;
export const MAX_EVENTS = 30;
/** Hits from one visitor in one day beyond this are ignored, so one person cannot inflate the numbers. */
export const MAX_HITS_PER_VISITOR_DAY = 500;

export const EVENT_NAMES = ['gate_shown', 'follow_click', 'unlock', 'share', 'copy'] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export type Metric =
  | 'pv' // page views, key = path
  | 'visit' // entries from outside the site
  | 'uv' // unique visitors (per day)
  | 'tool' // tool page views, key = slug
  | 'cat' // category interest (category + tool page views), key = category id
  | 'out' // outbound clicks, key = tool slug ('' = another external link)
  | 'src' // visits by source, key = source label
  | 'cty' // visits by country, key = ISO code
  | 'dev' // visits by device type
  | 'ev'; // follow-gate and share events, key = event name

export type ClientEvent =
  | { t: 'pv'; p: string; l?: 1; r?: string; u?: string }
  | { t: 'out'; s?: string }
  | { t: 'ev'; n: EventName };

const BOT_RE =
  /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|embedly|pinterest|vkshare|w3c_validator|yandex|baidu|semrush|ahrefs|mj12|bytespider|chatgpt-user|perplexity|ccbot|headless|phantomjs|lighthouse|pagespeed|gtmetrix|pingdom|uptime|statuscake|python|aiohttp|httpx|curl|wget|go-http-client|okhttp|java\/|libwww|node-fetch|axios|undici|postman|insomnia|vercel/i;

/**
 * True for crawlers, link previews, monitors, scripts and headless browsers. Most of them either
 * do not start with "Mozilla/" or name themselves (…bot, …crawler). "Cubot" is a phone brand.
 */
export function isBot(ua: string | null | undefined): boolean {
  if (!ua || ua.length < 20 || ua.length > 512) return true;
  if (!ua.startsWith('Mozilla/')) return true;
  return BOT_RE.test(ua.replace(/cubot/gi, ''));
}

export function deviceOf(ua: string): 'mobile' | 'tablet' | 'desktop' {
  if (/iPad|Tablet|Nexus (7|9|10)|SM-T\d|Kindle|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
  if (/Mobi|iPhone|iPod|Android.+Mobile|Windows Phone/i.test(ua)) return 'mobile';
  return 'desktop';
}

/** Public paths only, without query or hash; nothing from /admin, /api or /_next. */
export function normalisePath(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//') || raw.length > 200) return null;
  const path = raw.split(/[?#]/)[0];
  if (!/^\/[A-Za-z0-9\-._~/]*$/.test(path)) return null;
  if (/^\/(admin|api|_next|media)(\/|$)/.test(path)) return null;
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

const SOURCE_LABELS: [RegExp, string][] = [
  [/^(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)$/, 'X'],
  [/^(google\.[a-z.]+|com\.google\.android\.(googlequicksearchbox|gm))$/, 'Google'],
  [/^bing\.com$/, 'Bing'],
  [/^duckduckgo\.com$/, 'DuckDuckGo'],
  [/^(yahoo\.[a-z.]+|search\.yahoo\.com)$/, 'Yahoo'],
  [/^(facebook\.com|l\.facebook\.com|lm\.facebook\.com|fb\.me|com\.facebook\.katana)$/, 'Facebook'],
  [/^(instagram\.com|l\.instagram\.com|com\.instagram\.android)$/, 'Instagram'],
  [/^(reddit\.com|old\.reddit\.com|out\.reddit\.com)$/, 'Reddit'],
  [/^(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/^(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/^github\.com$/, 'GitHub'],
  [/^huggingface\.co$/, 'Hugging Face'],
  [/^(chatgpt\.com|chat\.openai\.com)$/, 'ChatGPT'],
  [/^perplexity\.ai$/, 'Perplexity'],
  [/^(t\.me|web\.telegram\.org|org\.telegram\.messenger)$/, 'Telegram'],
  [/^(whatsapp\.com|web\.whatsapp\.com|com\.whatsapp)$/, 'WhatsApp'],
];

/**
 * Where a visit came from: a campaign tag (utm_source) if present, else the referring site's
 * host (grouped for well-known sites), else "Direct". Never includes a path or query.
 */
export function sourceOf(referrer: unknown, utm: unknown, ownHost: string): string {
  if (typeof utm === 'string') {
    const tag = utm.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
    if (tag) return `utm: ${tag}`;
  }
  if (typeof referrer !== 'string' || !referrer) return 'Direct';
  let host = '';
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'Direct';
  }
  host = host.replace(/^(www|m|mobile)\./, '');
  if (!host || host === ownHost.toLowerCase().replace(/^www\./, '')) return 'Direct';
  for (const [re, label] of SOURCE_LABELS) if (re.test(host)) return label;
  return host.slice(0, 60);
}

/** Validates a beacon body. Unknown or malformed events are dropped, never stored. */
export function parseBatch(body: string): ClientEvent[] {
  if (!body || body.length > MAX_BODY_BYTES) return [];
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return [];
  }
  const list = (data as { e?: unknown })?.e;
  if (!Array.isArray(list)) return [];
  const out: ClientEvent[] = [];
  for (const item of list.slice(0, MAX_EVENTS)) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (e.t === 'pv') {
      const p = normalisePath(e.p);
      if (!p) continue;
      const ev: ClientEvent = { t: 'pv', p };
      if (e.l === 1) {
        ev.l = 1;
        if (typeof e.r === 'string') ev.r = e.r.slice(0, 300);
        if (typeof e.u === 'string') ev.u = e.u.slice(0, 60);
      }
      out.push(ev);
    } else if (e.t === 'out') {
      const s = typeof e.s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.s) && e.s.length <= 80 ? e.s : '';
      out.push({ t: 'out', s });
    } else if (e.t === 'ev' && typeof e.n === 'string' && (EVENT_NAMES as readonly string[]).includes(e.n)) {
      out.push({ t: 'ev', n: e.n as EventName });
    }
  }
  return out;
}

export interface CountRow {
  metric: Metric;
  key: string;
  count: number;
}

/**
 * Turns one batch into counter increments. `categoryOfTool` maps a tool slug to its category
 * (or undefined when the tool is not in the directory), `isCategory` says whether an id exists.
 */
export function countBatch(
  events: ClientEvent[],
  ctx: {
    ownHost: string;
    country: string | null;
    device: 'mobile' | 'tablet' | 'desktop';
    categoryOfTool: (slug: string) => string | undefined;
    isCategory: (id: string) => boolean;
  },
): CountRow[] {
  const counts = new Map<string, CountRow>();
  const add = (metric: Metric, key: string) => {
    const id = `${metric}\u0000${key}`;
    const row = counts.get(id);
    if (row) row.count += 1;
    else counts.set(id, { metric, key, count: 1 });
  };
  for (const e of events) {
    if (e.t === 'pv') {
      add('pv', e.p);
      const tool = e.p.match(/^\/tools\/([a-z0-9-]+)$/)?.[1];
      const cat = e.p.match(/^\/category\/([a-z0-9-]+)$/)?.[1];
      if (tool) {
        const c = ctx.categoryOfTool(tool);
        if (c) {
          add('tool', tool);
          add('cat', c);
        }
      } else if (cat && ctx.isCategory(cat)) {
        add('cat', cat);
      }
      if (e.l) {
        add('visit', '');
        add('src', sourceOf(e.r, e.u, ctx.ownHost));
        add('dev', ctx.device);
        if (ctx.country && /^[A-Z]{2}$/.test(ctx.country)) add('cty', ctx.country);
      }
    } else if (e.t === 'out') {
      add('out', e.s && ctx.categoryOfTool(e.s) ? e.s : '');
    } else {
      add('ev', e.n);
    }
  }
  return [...counts.values()];
}

/** The calendar day (YYYY-MM-DD) in a time zone; falls back to UTC for an unknown zone. */
export function dayIn(timeZone: string, date = new Date()): string {
  const fmt = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  };
  try {
    return fmt(timeZone);
  } catch {
    return fmt('UTC');
  }
}

export function validTimeZone(tz: string | undefined): string {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function visitorHash(salt: Uint8Array, ip: string, ua: string): Buffer {
  return createHash('sha256').update(salt).update('\u0000').update(ip).update('\u0000').update(ua).digest().subarray(0, 16);
}

/** The client IP as Vercel reports it (never stored; only used inside the daily hash). */
export function clientIp(h: Headers): string {
  return h.get('x-real-ip')?.trim() || h.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
}
