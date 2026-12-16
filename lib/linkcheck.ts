import 'server-only';

/**
 * Checks that the links in the directory still open. Runs on the server, only when an
 * admin asks. Some sites block automated checks (403/429), so those are reported as
 * "check by hand" rather than broken.
 */

export type LinkVerdict = 'ok' | 'moved' | 'broken' | 'blocked' | 'error';

export interface LinkCheck {
  slug: string;
  name: string;
  label: string;
  url: string;
  status: number;
  verdict: LinkVerdict;
  finalUrl?: string;
  detail?: string;
}

const UA = 'Mozilla/5.0 (compatible; aivo-link-check/1.0)';
const TIMEOUT_MS = 10_000;

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

async function request(url: string, method: 'HEAD' | 'GET'): Promise<Response> {
  const res = await fetch(url, {
    method,
    redirect: 'follow',
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (method === 'GET') await res.body?.cancel().catch(() => undefined);
  return res;
}

export async function checkUrl(url: string): Promise<Pick<LinkCheck, 'status' | 'verdict' | 'finalUrl' | 'detail'>> {
  const host = hostOf(url);
  if (!url.startsWith('https://') || !host.includes('.') || /^[\d.]+$/.test(host) || host === 'localhost') {
    return { status: 0, verdict: 'error', detail: 'Not a public https address' };
  }
  try {
    let res = await request(url, 'HEAD');
    // Many servers answer HEAD badly; ask again with a normal GET before judging.
    if (!res.ok) res = await request(url, 'GET');
    const finalUrl = res.url && res.url !== url ? res.url : undefined;
    if (res.ok) {
      if (finalUrl && hostOf(finalUrl) !== host) return { status: res.status, verdict: 'moved', finalUrl, detail: `Now opens ${hostOf(finalUrl)}` };
      return { status: res.status, verdict: 'ok', finalUrl };
    }
    if (res.status === 404 || res.status === 410) return { status: res.status, verdict: 'broken', finalUrl, detail: 'Page not found' };
    if ([401, 403, 429, 503].includes(res.status)) {
      return { status: res.status, verdict: 'blocked', finalUrl, detail: 'The site blocks automated checks — open it yourself' };
    }
    if (res.status >= 500) return { status: res.status, verdict: 'error', finalUrl, detail: 'Server error (may be temporary)' };
    return { status: res.status, verdict: 'broken', finalUrl, detail: `HTTP ${res.status}` };
  } catch (err) {
    const timeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { status: 0, verdict: 'error', detail: timeout ? 'Timed out after 10 seconds' : 'Could not connect' };
  }
}

/** Runs `worker` over `items` with at most `limit` running at once. */
export async function pool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await worker(items[i]);
      }
    }),
  );
  return out;
}
