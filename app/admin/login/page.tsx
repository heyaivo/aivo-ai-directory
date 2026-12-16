import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TriangleAlert } from 'lucide-react';
import { GitHubIcon } from '@/components/icons';
import { getAdmin } from '@/lib/auth';
import { hasDatabase } from '@/lib/db';
import { authSettings, safeNext } from '@/lib/session';
import { SITE } from '@/lib/site';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  setup: 'Admin sign-in is not set up yet (see below).',
  expired: 'That sign-in link expired or was already used. Please try again.',
  denied: 'Sign-in was cancelled on GitHub.',
  github: 'GitHub did not answer. Please try again in a minute.',
  'not-admin': 'That GitHub account is not on the admin list, so it cannot sign in here.',
  database: 'The database could not be reached, so your account could not be checked and sign-in was stopped. Please try again in a minute.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  if (await getAdmin()) redirect(safeNext(next));
  const settings = authSettings();
  const db = hasDatabase();
  const loginHref = `/api/auth/login${next ? `?next=${encodeURIComponent(safeNext(next))}` : ''}`;

  return (
    <main className="login-wrap" id="main">
      <div className="login-card">
        <Link href="/" className="admin-brand">
          aivo <small>admin</small>
        </Link>
        <h1>Admin sign-in</h1>
        <p>Sign in with GitHub. Only the GitHub accounts listed in the site’s settings can get in, and the site never sees your password.</p>

        {error && ERRORS[error] ? (
          <div className="notice notice-bad" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            <p>{ERRORS[error]}</p>
          </div>
        ) : null}

        {settings.ready ? (
          <a className="btn btn-primary btn-lg btn-block" href={loginHref}>
            <GitHubIcon size={18} /> Sign in with GitHub
          </a>
        ) : (
          <div className="notice notice-warn">
            <TriangleAlert size={18} aria-hidden="true" />
            <div>
              <p>
                <strong>Sign-in is not set up yet.</strong> Add these settings in Vercel (Project → Settings → Environment Variables), then
                redeploy:
              </p>
              <ul className="setup-steps">
                {settings.missing.map((m) => (
                  <li key={m}>
                    <code>{m}</code>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <p className="small muted" style={{ marginTop: 18 }}>
          Database: {db ? 'connected' : 'not connected yet'} ·{' '}
          <a href={`${SITE.repoUrl}/blob/main/docs/SETUP.md`} target="_blank" rel="noopener">
            Setup guide
          </a>
        </p>
      </div>
    </main>
  );
}
