import { NextResponse, type NextRequest } from 'next/server';
import { authSettings, cookieOptions, OAUTH_COOKIE, OAUTH_TTL_SECONDS, pkceChallenge, randomToken, safeNext, signToken, type OAuthState } from '@/lib/session';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Starts "Sign in with GitHub". */
export async function GET(request: NextRequest) {
  const settings = authSettings();
  if (!settings.ready) return NextResponse.redirect(new URL('/admin/login?error=setup', request.url), 303);

  // Sign-in always happens on the main address: it is the only callback GitHub knows about.
  const site = new URL(siteUrl());
  if (request.nextUrl.host !== site.host) {
    return NextResponse.redirect(new URL(`/api/auth/login${request.nextUrl.search}`, site), 303);
  }

  const oauth: OAuthState = {
    state: randomToken(),
    verifier: randomToken(48),
    next: safeNext(request.nextUrl.searchParams.get('next')),
    exp: Math.floor(Date.now() / 1000) + OAUTH_TTL_SECONDS,
  };
  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', settings.clientId);
  authorize.searchParams.set('redirect_uri', `${site.origin}/api/auth/callback`);
  authorize.searchParams.set('state', oauth.state);
  authorize.searchParams.set('code_challenge', pkceChallenge(oauth.verifier));
  authorize.searchParams.set('code_challenge_method', 'S256');
  authorize.searchParams.set('allow_signup', 'false');
  // No scope requested: the token can only read public profile data, which is all we need.

  const res = NextResponse.redirect(authorize, 303);
  res.cookies.set(OAUTH_COOKIE, signToken(oauth, settings.secret, 'oauth'), cookieOptions(OAUTH_TTL_SECONDS));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
