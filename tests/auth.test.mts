// Unit tests for admin sign-in. Run: npm test
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { exchangeCode, fetchGitHubUser, revokeToken } from '../lib/github';
import {
  authSettings,
  checkAdminPin,
  createSession,
  isSameOrigin,
  pkceChallenge,
  readToken,
  safeNext,
  signToken,
  verifySession,
  SESSION_TTL_SECONDS,
} from '../lib/session';

const env = {
  GITHUB_CLIENT_ID: 'id',
  GITHUB_CLIENT_SECRET: 'client-secret',
  ADMIN_GITHUB_LOGIN: '@HeyAivo, second-admin',
  SESSION_SECRET: 'x'.repeat(40),
};

test('settings: lists missing names, never values', () => {
  const s = authSettings({});
  assert.equal(s.ready, false);
  assert.deepEqual(s.missing, ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'ADMIN_GITHUB_LOGIN']);
});

test('settings: admin names are trimmed, lowercased, @ removed', () => {
  assert.deepEqual(authSettings(env).admins, ['heyaivo', 'second-admin']);
});

test('settings: a short SESSION_SECRET blocks sign-in', () => {
  const s = authSettings({ ...env, SESSION_SECRET: 'short' });
  assert.equal(s.ready, false);
  assert.match(s.missing[0], /SESSION_SECRET/);
});

test('settings: without SESSION_SECRET a key is derived from the client secret', () => {
  const a = authSettings({ ...env, SESSION_SECRET: '' });
  const b = authSettings({ ...env, SESSION_SECRET: '', GITHUB_CLIENT_SECRET: 'other' });
  assert.equal(a.ready, true);
  assert.ok(a.secret.length >= 40);
  assert.notEqual(a.secret, b.secret);
  assert.notEqual(a.secret, 'client-secret');
});

test('session: a genuine cookie is accepted', () => {
  const s = authSettings(env);
  const token = createSession({ login: 'HeyAivo', id: 42 }, s.secret);
  const session = verifySession(token, s);
  assert.equal(session?.login, 'heyaivo');
  assert.equal(session?.id, 42);
});

test('session: tampering, wrong key, expiry and removal from the admin list are refused', () => {
  const s = authSettings(env);
  const now = Date.now();
  const token = createSession({ login: 'heyaivo', id: 42 }, s.secret, now);
  const [v, payload, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ login: 'heyaivo', id: 1, iat: 0, exp: 9e9 })).toString('base64url');
  assert.equal(verifySession(`${v}.${forged}.${sig}`, s), null, 'changed payload');
  assert.equal(verifySession(`${v}.${payload}.${sig.slice(0, -2)}xx`, s), null, 'changed signature');
  assert.equal(verifySession(token, { ...s, secret: 'y'.repeat(40) }), null, 'other key');
  assert.equal(verifySession(token, s, now + (SESSION_TTL_SECONDS + 1) * 1000), null, 'expired');
  assert.equal(verifySession(token, { ...s, admins: ['second-admin'] }), null, 'no longer an admin');
  assert.equal(verifySession(createSession({ login: 'heyaivo', id: 42 }, s.secret, now + 3600_000), s, now), null, 'issued in the future');
  assert.equal(verifySession(undefined, s), null);
  assert.equal(verifySession('garbage', s), null);
  assert.equal(verifySession(token, { ...s, ready: false }), null, 'sign-in not configured');
});

test('account pin: the first sign-in ties the username to the GitHub account id', () => {
  const first = checkAdminPin(null, { login: 'heyaivo', id: 42 });
  assert.deepEqual(first, { allowed: true, save: { heyaivo: 42 } });
  assert.deepEqual(checkAdminPin({ heyaivo: 42 }, { login: 'heyaivo', id: 42 }), { allowed: true }, 'same account, nothing to save');
  assert.deepEqual(checkAdminPin({ heyaivo: 42 }, { login: 'heyaivo', id: 7 }), { allowed: false }, 'someone else now holds the username');
  assert.deepEqual(
    checkAdminPin({ heyaivo: 42 }, { login: 'second-admin', id: 9 }),
    { allowed: true, save: { heyaivo: 42, 'second-admin': 9 } },
    'other admins keep their pins',
  );
});

test('tokens: one kind cannot be used as another', () => {
  const s = authSettings(env);
  const oauth = signToken({ login: 'heyaivo', id: 42, iat: 1, exp: 9e9 }, s.secret, 'oauth');
  assert.equal(verifySession(oauth, s), null);
  assert.deepEqual(readToken(oauth, s.secret, 'oauth'), { login: 'heyaivo', id: 42, iat: 1, exp: 9e9 });
});

test('safeNext: only admin pages, no open redirects', () => {
  assert.equal(safeNext('/admin/tools/abc'), '/admin/tools/abc');
  for (const bad of ['//evil.com', 'https://evil.com', '/admin//evil.com', '/admin/../x', '/other', '', null, '/admin?x=//evil']) {
    assert.equal(safeNext(bad as string | null), '/admin', String(bad));
  }
});

test('PKCE: S256 challenge is base64url(SHA-256(verifier)) without padding', () => {
  const verifier = 'test-verifier-0123456789-abcdefghijklmnopqrstuvwxyz';
  const challenge = pkceChallenge(verifier);
  assert.equal(challenge, createHash('sha256').update(verifier).digest('base64url'));
  assert.match(challenge, /^[A-Za-z0-9_-]{43}$/);
});

test('same-origin check', () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(isSameOrigin(h({ origin: 'https://site.app', host: 'site.app', 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isSameOrigin(h({ origin: 'https://evil.app', host: 'site.app' })), false);
  assert.equal(isSameOrigin(h({ origin: 'https://site.app', host: 'site.app', 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isSameOrigin(h({ host: 'site.app' })), false, 'no origin, no fetch metadata');
  assert.equal(isSameOrigin(h({ origin: 'https://site.app', 'x-forwarded-host': 'site.app', host: 'internal' })), true);
});

type Call = { url: string; init: RequestInit };
const fakeFetch = (responses: Response[], calls: Call[]) =>
  (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return responses.shift() ?? new Response('no more', { status: 500 });
  }) as typeof fetch;

test('GitHub: code exchange sends the PKCE verifier and returns the token', async () => {
  const calls: Call[] = [];
  const token = await exchangeCode(
    { clientId: 'id', clientSecret: 'sec', code: 'c0de', redirectUri: 'https://site.app/api/auth/callback', verifier: 'ver' },
    fakeFetch([Response.json({ access_token: 'gho_abc', token_type: 'bearer', scope: '' })], calls),
  );
  assert.equal(token, 'gho_abc');
  assert.equal(calls[0].url, 'https://github.com/login/oauth/access_token');
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
    client_id: 'id',
    client_secret: 'sec',
    code: 'c0de',
    redirect_uri: 'https://site.app/api/auth/callback',
    code_verifier: 'ver',
  });
});

test('GitHub: errors from the code exchange give no token', async () => {
  const calls: Call[] = [];
  assert.equal(await exchangeCode({ clientId: 'a', clientSecret: 'b', code: 'c', redirectUri: 'd', verifier: 'e' }, fakeFetch([Response.json({ error: 'bad_verification_code' })], calls)), null);
  assert.equal(await exchangeCode({ clientId: 'a', clientSecret: 'b', code: 'c', redirectUri: 'd', verifier: 'e' }, fakeFetch([new Response('x', { status: 500 })], calls)), null);
});

test('GitHub: user lookup returns a lowercase login and the numeric id', async () => {
  const calls: Call[] = [];
  const user = await fetchGitHubUser('gho_abc', fakeFetch([Response.json({ login: 'HeyAivo', id: 123 })], calls));
  assert.deepEqual(user, { login: 'heyaivo', id: 123 });
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, 'Bearer gho_abc');
  assert.equal(await fetchGitHubUser('bad', fakeFetch([new Response('{}', { status: 401 })], calls)), null);
  assert.equal(await fetchGitHubUser('odd', fakeFetch([Response.json({ login: 5 })], calls)), null);
});

test('GitHub: the token is revoked with app credentials', async () => {
  const calls: Call[] = [];
  await revokeToken('id', 'sec', 'gho_abc', fakeFetch([new Response(null, { status: 204 })], calls));
  assert.equal(calls[0].url, 'https://api.github.com/applications/id/token');
  assert.equal(calls[0].init.method, 'DELETE');
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, `Basic ${Buffer.from('id:sec').toString('base64')}`);
});
