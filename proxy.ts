import { NextResponse, type NextRequest } from 'next/server';
import { authSettings, SESSION_COOKIE, verifySession } from './lib/session';

/**
 * First gate for /admin: anyone without a valid admin session is sent to the sign-in
 * page before any admin code runs. Every admin page and Server Action checks the
 * session again on its own (lib/auth.ts), so this is not the only line of defence.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin/login') return noStore(NextResponse.next());

  const settings = authSettings();
  const session = settings.ready ? verifySession(request.cookies.get(SESSION_COOKIE)?.value, settings) : null;
  if (!session) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return noStore(NextResponse.json({ error: 'Sign in required.' }, { status: 401 }));
    }
    const url = request.nextUrl.clone();
    url.pathname = '/admin/login';
    url.search = pathname === '/admin' ? '' : `?next=${encodeURIComponent(pathname)}`;
    return noStore(NextResponse.redirect(url));
  }
  return noStore(NextResponse.next());
}

function noStore(res: NextResponse) {
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
}

export const config = {
  matcher: ['/admin/:path*'],
};
