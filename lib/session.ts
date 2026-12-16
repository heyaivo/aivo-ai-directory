import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Admin sessions: a small signed cookie (HMAC-SHA256). No passwords are stored anywhere:
 * admins sign in with GitHub and only usernames listed in ADMIN_GITHUB_LOGIN get in.
 * This file has no Next.js imports so proxy.ts and tests can use it directly.
 */

export const SESSION_COOKIE = '__Host-aivo-admin';
export const OAUTH_COOKIE = '__Host-aivo-oauth';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const OAUTH_TTL_SECONDS = 10 * 60;

export interface AdminSession {
  /** GitHub username, lowercase. */
  login: string;
  /** GitHub's numeric user id (never changes, even if the username does). */
  id: number;
  iat: number;
  exp: number;
}

export interface AuthSettings {
  clientId: string;
  clientSecret: string;
  admins: string[];
  secret: string;
  ready: boolean;
  /** Names of the settings that still need a value (never their values). */
  missing: string[];
}

type Env = Record<string, string | undefined>;

export function authSettings(env: Env = process.env): AuthSettings {
  const clientId = (env.GITHUB_CLIENT_ID ?? '').trim();
  const clientSecret = (env.GITHUB_CLIENT_SECRET ?? '').trim();
  const admins = (env.ADMIN_GITHUB_LOGIN ?? '')
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);
  const explicit = (env.SESSION_SECRET ?? '').trim();
  const missing: string[] = [];
  if (!clientId) missing.push('GITHUB_CLIENT_ID');
  if (!clientSecret) missing.push('GITHUB_CLIENT_SECRET');
  if (!admins.length) missing.push('ADMIN_GITHUB_LOGIN');
  if (explicit && explicit.length < 32) missing.push('SESSION_SECRET (must be at least 32 characters, or remove it)');
  // SESSION_SECRET is optional: without it, a key is derived from the GitHub client secret.
  const secret = explicit.length >= 32 ? explicit : clientSecret ? createHmac('sha256', clientSecret).update('aivo-admin-session-v1').digest('base64url') : '';
  return { clientId, clientSecret, admins, secret, ready: missing.length === 0 && secret !== '', missing };
}

const b64 = (data: string | Buffer) => Buffer.from(data).toString('base64url');
const mac = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('base64url');

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Signs any JSON value into "v1.<payload>.<signature>". `purpose` stops one kind of token being used as another. */
export function signToken(value: unknown, secret: string, purpose: string): string {
  const payload = b64(JSON.stringify(value));
  return `v1.${payload}.${mac(secret, `${purpose}.v1.${payload}`)}`;
}

export function readToken<T>(token: string | undefined, secret: string, purpose: string): T | null {
  if (!token || !secret || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  if (!safeEqual(parts[2], mac(secret, `${purpose}.v1.${parts[1]}`))) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function createSession(user: { login: string; id: number }, secret: string, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const session: AdminSession = { login: user.login.toLowerCase(), id: user.id, iat, exp: iat + SESSION_TTL_SECONDS };
  return signToken(session, secret, 'session');
}

/**
 * The first sign-in ties a username to GitHub's permanent account id, so someone who later takes
 * over a renamed username cannot get in. `saved` is the stored username → id map. Returns whether
 * this account may sign in and, on a first sign-in, the map to store.
 */
export function checkAdminPin(
  saved: Record<string, number> | null,
  user: { login: string; id: number },
): { allowed: boolean; save?: Record<string, number> } {
  const ids = saved ?? {};
  const pinned = ids[user.login];
  if (pinned === undefined) return { allowed: true, save: { ...ids, [user.login]: user.id } };
  return { allowed: pinned === user.id };
}

/** Returns the session if the cookie is genuine, unexpired and the user is still on the admin list. */
export function verifySession(token: string | undefined, settings: Pick<AuthSettings, 'secret' | 'admins' | 'ready'>, now = Date.now()): AdminSession | null {
  if (!settings.ready) return null;
  const s = readToken<AdminSession>(token, settings.secret, 'session');
  if (!s || typeof s.login !== 'string' || typeof s.id !== 'number' || typeof s.exp !== 'number' || typeof s.iat !== 'number') return null;
  const t = Math.floor(now / 1000);
  if (s.exp <= t || s.iat > t + 60) return null;
  if (!settings.admins.includes(s.login)) return null;
  return s;
}

export interface OAuthState {
  state: string;
  verifier: string;
  next: string;
  exp: number;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** PKCE (S256): GitHub only hands out a token to whoever holds the matching verifier. */
export function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

/** Only allow returning to admin pages after sign-in (no open redirects). */
export function safeNext(value: string | null | undefined): string {
  if (!value || !/^\/admin(\/[A-Za-z0-9\-_/]*)?$/.test(value) || value.includes('//')) return '/admin';
  return value;
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge };
}

/**
 * True when a request that changes something came from this site's own pages.
 * Browsers send Sec-Fetch-Site and Origin; a form or script on another site can't fake them.
 */
export function isSameOrigin(h: Headers): boolean {
  const fetchSite = h.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') return false;
  const origin = h.get('origin');
  if (!origin) return fetchSite === 'same-origin';
  const host = h.get('x-forwarded-host') ?? h.get('host');
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}
