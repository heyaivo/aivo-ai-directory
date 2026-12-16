import { after } from 'next/server';
import { MAX_BODY_BYTES, clientIp, countBatch, deviceOf, isBot, parseBatch, visitorHash } from '@/lib/analytics-core';
import { analyticsEnabled, cleanupOldVisitors, dailySalt, recordBatch, statsToday } from '@/lib/analytics-db';
import { getAdmin } from '@/lib/auth';
import { getCategories, getTools } from '@/lib/data';
import { isSameOrigin } from '@/lib/session';

/**
 * Receives the site's own visit beacons (see components/Analytics.tsx). Always answers 204 with
 * no body, so it reveals nothing; the counting happens after the response is sent.
 * Ignored: other sites, bots, oversized or malformed bodies, and signed-in admins.
 */
const NO_CONTENT = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!analyticsEnabled()) return NO_CONTENT();
  const h = request.headers;
  if (!isSameOrigin(h)) return NO_CONTENT();
  const ua = h.get('user-agent') ?? '';
  if (isBot(ua)) return NO_CONTENT();
  if (Number(h.get('content-length') ?? 0) > MAX_BODY_BYTES) return NO_CONTENT();

  const body = await request.text().catch(() => '');
  const events = parseBatch(body);
  if (!events.length) return NO_CONTENT();
  if (await getAdmin()) return NO_CONTENT();

  const ip = clientIp(h);
  const country = h.get('x-vercel-ip-country');
  const ownHost = h.get('x-forwarded-host') ?? h.get('host') ?? '';

  after(async () => {
    try {
      const [tools, categories] = await Promise.all([getTools(), getCategories()]);
      const toolCategory = new Map(tools.map((t) => [t.slug, t.category]));
      const categoryIds = new Set(categories.map((c) => c.id));
      const rows = countBatch(events, {
        ownHost,
        country: country ? country.toUpperCase() : null,
        device: deviceOf(ua),
        categoryOfTool: (slug) => toolCategory.get(slug),
        isCategory: (id) => categoryIds.has(id),
      });
      const day = statsToday();
      const hash = visitorHash(await dailySalt(day), ip, ua);
      await recordBatch(day, hash, rows, events.length);
      await cleanupOldVisitors(day);
    } catch (err) {
      console.error('analytics: could not record a visit', err instanceof Error ? err.message : err);
    }
  });
  return NO_CONTENT();
}
