import { NextResponse, type NextRequest } from 'next/server';
import { cookieOptions, isSameOrigin, SESSION_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return NextResponse.json({ error: 'Blocked.' }, { status: 403 });
  const res = NextResponse.redirect(new URL('/', request.url), 303);
  res.cookies.set(SESSION_COOKIE, '', cookieOptions(0));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
