// Unit tests for the short links (/zword, /claudeultra). Run: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import configModule from '../next.config';
import { SEED_TOOLS } from '../data';
import { LEGACY_REDIRECTS } from '../lib/legacy';
import { RESERVED_PATHS, SHORT_ALIASES } from '../lib/short-aliases';
import { SHORT_REDIRECTS, aliasesFor, shortPath } from '../lib/shortlinks';

const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// next.config.ts is CommonJS here, so its default export can arrive wrapped once more.
const nextConfig: NextConfig = (configModule as { default?: NextConfig }).default ?? configModule;
const slugs = new Set(SEED_TOOLS.map((t) => t.slug));

test('every alias is a clean code that opens a real tool and clashes with nothing', () => {
  for (const [alias, slug] of Object.entries(SHORT_ALIASES)) {
    assert.ok(CODE_RE.test(alias), `${alias}: lowercase letters, digits and single hyphens only`);
    assert.ok(slugs.has(slug), `${alias} points to ${slug}, which is not a tool`);
    assert.ok(!RESERVED_PATHS.has(alias), `${alias} is a page of the site`);
    assert.ok(!(alias in LEGACY_REDIRECTS), `${alias} is already an old link`);
    assert.ok(!slugs.has(alias) || alias === slug, `${alias} is another tool's own address`);
    assert.ok(alias.length < slug.length, `${alias} is not shorter than ${slug}`);
  }
});

test('every built-in tool has a short link of at most 20 characters', () => {
  for (const tool of SEED_TOOLS) {
    const path = shortPath(tool.slug);
    assert.ok(!path.startsWith('/tools/'), `${tool.slug} has no short link: add an alias in lib/short-aliases.ts`);
    assert.ok(path.length - 1 <= 20, `${path} is long: add a shorter alias for ${tool.slug} in lib/short-aliases.ts`);
  }
  assert.equal(shortPath('claude-for-open-source'), '/claudeultra');
  assert.equal(shortPath('zword'), '/zword');
  assert.equal(shortPath('comfyui'), '/comfyui'); // an old link to its own page, kept as it was
});

test('tools added later in the admin keep their full page address', () => {
  assert.equal(shortPath('a-tool-added-in-the-admin'), '/tools/a-tool-added-in-the-admin');
});

test('short redirects are unique and each one opens a built-in tool page', () => {
  const sources = SHORT_REDIRECTS.map((r) => r.source);
  assert.equal(new Set(sources).size, sources.length, 'a short link is listed twice');
  for (const { source, destination } of SHORT_REDIRECTS) {
    const code = source.slice(1);
    assert.ok(CODE_RE.test(code), source);
    assert.ok(!RESERVED_PATHS.has(code), `${source} would hide a page of the site`);
    assert.ok(!(code in LEGACY_REDIRECTS), `${source} would change where an old link goes`);
    assert.match(destination, /^\/tools\/[a-z0-9-]+$/);
    assert.ok(slugs.has(destination.slice('/tools/'.length)), `${source} → ${destination} is not a tool`);
  }
  // Each tool's share link is one that actually redirects.
  const working = new Set([...sources, ...Object.keys(LEGACY_REDIRECTS).map((k) => `/${k}`)]);
  for (const slug of slugs) assert.ok(working.has(shortPath(slug)), `${shortPath(slug)} does not redirect`);
});

test('next.config keeps every old link as it was and adds the short links, all permanent', async () => {
  const list = await nextConfig.redirects!();
  const bySource = new Map(list.map((r) => [r.source, r]));
  assert.equal(bySource.size, list.length, 'two redirects share a source');
  for (const [from, to] of Object.entries(LEGACY_REDIRECTS)) assert.equal(bySource.get(`/${from}`)?.destination, to, `old link /${from}`);
  for (const r of SHORT_REDIRECTS) assert.equal(bySource.get(r.source)?.destination, r.destination, r.source);
  assert.equal(bySource.get('/claudeultra')?.destination, '/tools/claude-for-open-source');
  assert.equal(bySource.get('/zword')?.destination, '/tools/zword');
  for (const r of list) assert.equal((r as { permanent?: boolean }).permanent, true, r.source);
});

test('aliasesFor gives the aliases of the listed tools only', () => {
  const some = aliasesFor(['claude-for-open-source', 'zword']);
  assert.deepEqual(some, { claudeultra: 'claude-for-open-source' });
  const all = aliasesFor(slugs);
  for (const [code, slug] of Object.entries(all)) {
    assert.notEqual(code, slug);
    assert.equal(SHORT_ALIASES[code], slug);
  }
});

/** First-level route names under app/ (route groups like (site) opened up), plus public/ entries. */
function topLevelRoutes(): string[] {
  const appDir = fileURLToPath(new URL('../app', import.meta.url));
  const publicDir = fileURLToPath(new URL('../public', import.meta.url));
  const names: string[] = [];
  const scan = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name.startsWith('(')) scan(`${dir}/${entry.name}`);
        else if (!entry.name.startsWith('_') && !entry.name.startsWith('@')) names.push(entry.name);
      } else {
        // Metadata routes served at the top level, e.g. app/icon2.tsx → /icon2, app/icon.svg → /icon.svg.
        const base = entry.name.replace(/\.(tsx|ts|jsx|js)$/, '');
        if (/^(icon|apple-icon|opengraph-image|twitter-image)\d*(\..+)?$/.test(base)) names.push(base);
      }
    }
  };
  scan(appDir);
  for (const entry of readdirSync(publicDir)) names.push(entry);
  return names;
}

test('every page and file at the top of the site is reserved, so no short link can hide it', () => {
  const routes = topLevelRoutes();
  for (const name of ['about', 'admin', 'api', 'library', 'tools', 'icon2']) assert.ok(routes.includes(name), `expected route ${name}`);
  for (const name of routes) {
    // Names with a dot (icon.svg, heyaivo-96.webp) can never be codes; everything else must be reserved.
    assert.ok(!CODE_RE.test(name) || RESERVED_PATHS.has(name), `/${name} is a page or file: add it to RESERVED_PATHS`);
  }
});
