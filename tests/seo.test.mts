// Unit tests for share-card metadata and text shortening. Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip } from '../lib/format';
import { SHARE_IMAGE, SITE, siteUrl, socialMeta } from '../lib/site';

test('clip leaves short text alone and tidies spaces', () => {
  assert.equal(clip('Short text', 20), 'Short text');
  assert.equal(clip('  Hello,\n   world.  ', 50), 'Hello, world.');
});

test('clip cuts at a word boundary and never exceeds the limit', () => {
  const text = 'The quick brown fox jumps over the lazy dog';
  assert.equal(clip(text, 20), 'The quick brown fox…'); // the word ends exactly at the limit: kept
  assert.equal(clip(text, 23), 'The quick brown fox…');
  assert.equal(clip(text, 26), 'The quick brown fox jumps…');
  for (let max = 5; max < text.length; max++) assert.ok(clip(text, max).length <= max, `max ${max}`);
});

test('clip drops trailing punctuation before the ellipsis and handles one long word', () => {
  assert.equal(clip('Fast, free, and open: try it now', 12), 'Fast, free…');
  assert.equal(clip('a'.repeat(30), 10), `${'a'.repeat(9)}…`);
});

test('every page keeps the large X card, the site name and its texts', () => {
  const m = socialMeta({ title: 'The library · aivo', description: 'Search every tool.', path: '/library' });
  const og = m.openGraph as Record<string, unknown>;
  const tw = m.twitter as Record<string, unknown>;
  assert.equal(tw.card, 'summary_large_image');
  assert.equal(tw.title, 'The library · aivo');
  assert.equal(tw.site, '@heyAivo');
  assert.equal(og.siteName, 'aivo');
  assert.equal(og.title, 'The library · aivo');
  assert.equal(og.description, 'Search every tool.');
  assert.equal(og.url, '/library');
  assert.equal(og.type, 'website');
});

test('pages without their own image get the site-wide one; pages with one keep theirs', () => {
  const shared = socialMeta({ title: 'A', description: 'B' }).openGraph as Record<string, unknown>;
  assert.deepEqual(shared.images, [SHARE_IMAGE]);
  assert.equal(SHARE_IMAGE.width, 1200);
  assert.equal(SHARE_IMAGE.height, 630);
  const own = socialMeta({ title: 'A', description: 'B', type: 'article', ownImage: true }).openGraph as Record<string, unknown>;
  assert.equal('images' in own, false, 'an explicit images field would override the page’s own image file');
  assert.equal(own.type, 'article');
});

test('the site address: the setting wins, then the main address on Vercel, then localhost', () => {
  const saved = { site: process.env.NEXT_PUBLIC_SITE_URL, vercel: process.env.VERCEL };
  const set = (name: 'NEXT_PUBLIC_SITE_URL' | 'VERCEL', value: string | undefined) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  };
  try {
    set('NEXT_PUBLIC_SITE_URL', undefined);
    set('VERCEL', '1');
    assert.equal(SITE.url, 'https://heyaivo.vercel.app');
    assert.equal(siteUrl(), 'https://heyaivo.vercel.app');
    set('NEXT_PUBLIC_SITE_URL', 'https://example.com/');
    assert.equal(siteUrl(), 'https://example.com');
    set('NEXT_PUBLIC_SITE_URL', undefined);
    set('VERCEL', undefined);
    assert.equal(siteUrl(), 'http://localhost:3000');
  } finally {
    set('NEXT_PUBLIC_SITE_URL', saved.site);
    set('VERCEL', saved.vercel);
  }
});
