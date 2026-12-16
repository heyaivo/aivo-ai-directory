import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authSettings, isSameOrigin, SESSION_COOKIE, verifySession, type AdminSession } from './session';

export { isSameOrigin };

export class AuthError extends Error {}

/** The signed-in admin, or null. Checks the cookie's signature, expiry and the admin list. */
export async function getAdmin(): Promise<AdminSession | null> {
  const settings = authSettings();
  if (!settings.ready) return null;
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value, settings);
}

/** For admin pages: sends anyone who is not signed in to the sign-in page. */
export async function requireAdminPage(next = '/admin'): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  return admin;
}

/**
 * For every action that changes data. Proxy checks are not enough on their own, so each
 * Server Action checks the session again here and refuses requests from other sites.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) throw new AuthError('Your admin session has ended. Sign in again.');
  if (!isSameOrigin(await headers())) throw new AuthError('This request came from another website and was blocked.');
  return admin;
}
