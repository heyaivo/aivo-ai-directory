// Unit tests for the visitor-statistics rules. Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_EVENTS,
  addDays,
  clientIp,
  countBatch,
  dayIn,
  deviceOf,
  isBot,
  normalisePath,
  parseBatch,
  sourceOf,
  validTimeZone,
  visitorHash,
} from '../lib/analytics-core';

const CHROME_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const SAFARI_IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const FIREFOX_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

test('real browsers are counted, bots and scripts are not', () => {
  assert.equal(isBot(CHROME_ANDROID), false);
  assert.equal(isBot(SAFARI_IPAD), false);
  assert.equal(isBot(FIREFOX_DESKTOP), false);
  assert.equal(isBot('Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'), false);
  assert.equal(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true);
  assert.equal(isBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0)'), true);
  assert.equal(isBot('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36'), true);
  assert.equal(isBot('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'), true);
  assert.equal(isBot('curl/8.5.0'), true);
  assert.equal(isBot('python-requests/2.32'), true);
  assert.equal(isBot(''), true);
  assert.equal(isBot(null), true);
});

test('device type comes from the browser string', () => {
  assert.equal(deviceOf(CHROME_ANDROID), 'mobile');
  assert.equal(deviceOf(SAFARI_IPAD), 'tablet');
  assert.equal(deviceOf(FIREFOX_DESKTOP), 'desktop');
  assert.equal(deviceOf('Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'), 'tablet');
});

test('only public paths are kept, without query strings', () => {
  assert.equal(normalisePath('/tools/claude?ref=x#top'), '/tools/claude');
  assert.equal(normalisePath('/library/'), '/library');
  assert.equal(normalisePath('/'), '/');
  assert.equal(normalisePath('/admin/tools'), null);
  assert.equal(normalisePath('/api/track'), null);
  assert.equal(normalisePath('//evil.example'), null);
  assert.equal(normalisePath('https://example.com/'), null);
  assert.equal(normalisePath('/<script>'), null);
  assert.equal(normalisePath('/' + 'a'.repeat(300)), null);
});

test('sources are grouped and never carry a path', () => {
  const own = 'aivo-ai-directory.vercel.app';
  assert.equal(sourceOf('https://t.co', null, own), 'X');
  assert.equal(sourceOf('https://www.google.com.bd/', null, own), 'Google');
  assert.equal(sourceOf('android-app://com.google.android.gm', null, own), 'Google');
  assert.equal(sourceOf('https://m.facebook.com', null, own), 'Facebook');
  assert.equal(sourceOf('https://news.example.org', null, own), 'news.example.org');
  assert.equal(sourceOf('', null, own), 'Direct');
  assert.equal(sourceOf('https://aivo-ai-directory.vercel.app', null, own), 'Direct');
  assert.equal(sourceOf('not a url', null, own), 'Direct');
  assert.equal(sourceOf('https://t.co', 'Newsletter 12!', own), 'utm: newsletter12');
});

test('beacon bodies are validated and capped', () => {
  const body = JSON.stringify({
    e: [
      { t: 'pv', p: '/tools/claude', l: 1, r: 'https://t.co', u: 'x' },
      { t: 'pv', p: '/admin' },
      { t: 'out', s: 'claude' },
      { t: 'out', s: 'Bad Slug!' },
      { t: 'ev', n: 'unlock' },
      { t: 'ev', n: 'made_up' },
      { t: 'nonsense' },
      'string',
    ],
  });
  assert.deepEqual(parseBatch(body), [
    { t: 'pv', p: '/tools/claude', l: 1, r: 'https://t.co', u: 'x' },
    { t: 'out', s: 'claude' },
    { t: 'out', s: '' },
    { t: 'ev', n: 'unlock' },
  ]);
  assert.deepEqual(parseBatch('not json'), []);
  assert.deepEqual(parseBatch(JSON.stringify({ e: 'x' })), []);
  assert.equal(parseBatch('x'.repeat(5000)).length, 0, 'oversized bodies are dropped');
  const many = JSON.stringify({ e: Array.from({ length: 50 }, () => ({ t: 'pv', p: '/' })) });
  assert.equal(parseBatch(many).length, MAX_EVENTS);
});

test('a batch becomes counter increments', () => {
  const rows = countBatch(
    [
      { t: 'pv', p: '/tools/claude', l: 1, r: 'https://t.co' },
      { t: 'pv', p: '/category/chat-platforms' },
      { t: 'pv', p: '/tools/not-listed' },
      { t: 'pv', p: '/' },
      { t: 'out', s: 'claude' },
      { t: 'out', s: 'not-listed' },
      { t: 'ev', n: 'gate_shown' },
    ],
    {
      ownHost: 'aivo.example',
      country: 'BD',
      device: 'mobile',
      categoryOfTool: (s) => (s === 'claude' ? 'chat-platforms' : undefined),
      isCategory: (id) => id === 'chat-platforms',
    },
  );
  const get = (metric: string, key: string) => rows.find((r) => r.metric === metric && r.key === key)?.count ?? 0;
  assert.equal(get('pv', '/tools/claude'), 1);
  assert.equal(get('pv', '/tools/not-listed'), 1);
  assert.equal(get('tool', 'claude'), 1);
  assert.equal(get('tool', 'not-listed'), 0, 'unknown tools are not ranked');
  assert.equal(get('cat', 'chat-platforms'), 2, 'tool page + category page');
  assert.equal(get('visit', ''), 1);
  assert.equal(get('src', 'X'), 1);
  assert.equal(get('cty', 'BD'), 1);
  assert.equal(get('dev', 'mobile'), 1);
  assert.equal(get('out', 'claude'), 1);
  assert.equal(get('out', ''), 1, 'clicks for unknown tools count as other links');
  assert.equal(get('ev', 'gate_shown'), 1);
  assert.equal(rows.filter((r) => r.metric === 'visit').length, 1);
});

test('days follow the chosen time zone', () => {
  const at = new Date('2026-12-16T20:30:00Z');
  assert.equal(dayIn('UTC', at), '2026-12-16');
  assert.equal(dayIn('Asia/Dhaka', at), '2026-12-17');
  assert.equal(dayIn('America/Los_Angeles', at), '2026-12-16');
  assert.equal(dayIn('Not/AZone', at), '2026-12-16', 'unknown zones fall back to UTC');
  assert.equal(validTimeZone('Asia/Dhaka'), 'Asia/Dhaka');
  assert.equal(validTimeZone('nope'), 'UTC');
  assert.equal(validTimeZone(undefined), 'UTC');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('visitor hashes change with the daily salt and never contain the IP', () => {
  const a = visitorHash(Buffer.alloc(32, 1), '203.0.113.7', FIREFOX_DESKTOP);
  const b = visitorHash(Buffer.alloc(32, 1), '203.0.113.7', FIREFOX_DESKTOP);
  const c = visitorHash(Buffer.alloc(32, 2), '203.0.113.7', FIREFOX_DESKTOP);
  assert.equal(a.length, 16);
  assert.deepEqual(a, b, 'same day, same person: same hash');
  assert.notDeepEqual(a, c, 'next day: a different hash');
  assert.equal(a.toString('hex').includes(Buffer.from('203.0.113.7').toString('hex')), false);
});

test('client IP is read from the proxy headers', () => {
  assert.equal(clientIp(new Headers({ 'x-real-ip': '198.51.100.2', 'x-forwarded-for': '1.1.1.1' })), '198.51.100.2');
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '198.51.100.3, 10.0.0.1' })), '198.51.100.3');
  assert.equal(clientIp(new Headers()), '');
});
