import { after, NextResponse, type NextRequest } from 'next/server';
import { hasDatabase } from '@/lib/db';
import { exchangeCode, fetchGitHubUser, revokeToken } from '@/lib/github';
import { authSettings, checkAdminPin, cookieOptions, createSession, OAUTH_COOKIE, readToken, safeEqual, SESSION_COOKIE, SESSION_TTL_SECONDS, type OAuthState } from '@/lib/session';
import { siteUrl } from '@/lib/site';
import { audit, getMeta, setMeta } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** GitHub sends the admin back here after they approve the sign-in. */
export async function GET(request: NextRequest) {
  const site = new URL(siteUrl());
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/admin/login?error=${reason}`, site), 303);
    res.cookies.set(OAUTH_COOKIE, '', cookieOptions(0));
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };

  const settings = authSettings();
  if (!settings.ready) return fail('setup');

  const params = request.nextUrl.searchParams;
  if (params.get('error')) return fail('denied');
  const code = params.get('code');
  const state = params.get('state');
  const saved = readToken<OAuthState>(request.cookies.get(OAUTH_COOKIE)?.value, settings.secret, 'oauth');
  if (!code || !state || !saved || saved.exp < Date.now() / 1000 || !safeEqual(state, saved.state)) return fail('expired');

  let user: { login: string; id: number } | null = null;
  try {
    const token = await exchangeCode({
      clientId: settings.clientId,
      clientSecret: settings.clientSecret,
      code,
      redirectUri: `${site.origin}/api/auth/callback`,
      verifier: saved.verifier,
    });
    if (token) {
      user = await fetchGitHubUser(token);
      after(() => revokeToken(settings.clientId, settings.clientSecret, token));
    }
  } catch (err) {
    console.error('[auth] GitHub sign-in failed', err);
  }
  if (!user) return fail('github');
  if (!settings.admins.includes(user.login)) return fail('not-admin');

  if (hasDatabase()) {
    // The first sign-in ties the username to GitHub's permanent user id, so someone who later
    // takes over a renamed username cannot get in. If that cannot be checked, nobody gets in.
    try {
      const pin = checkAdminPin(await getMeta<Record<string, number>>('admin_github_ids'), user);
      if (!pin.allowed) return fail('not-admin');
      if (pin.save) await setMeta('admin_github_ids', pin.save);
    } catch (err) {
      console.error('[auth] could not check the admin account', err);
      return fail('database');
    }
    try {
      await audit(user.login, 'admin.sign-in');
    } catch (err) {
      console.error('[auth] could not record sign-in', err);
    }
  }

  const res = NextResponse.redirect(new URL(saved.next, site), 303);
  res.cookies.set(SESSION_COOKIE, createSession(user, settings.secret), cookieOptions(SESSION_TTL_SECONDS));
  res.cookies.set(OAUTH_COOKIE, '', cookieOptions(0));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
