import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { ExternalLink, LogOut } from 'lucide-react';
import { AdminNav } from '@/components/admin/AdminNav';
import { getAdmin } from '@/lib/auth';
import './admin.css';

export const dynamic = 'force-dynamic';

// The admin area always uses the dark theme, whatever the visitor picked on the public site
// (the browser-bar colour for it is set by THEME_SCRIPT in the root layout).
export const viewport: Viewport = { colorScheme: 'dark' };

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s · aivo admin' },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  return (
    <div className="admin" data-theme="dark">
      {admin ? (
        <a href="#main" className="skip-link">
          Skip to content
        </a>
      ) : null}
      {admin ? (
        <header className="admin-top">
          <div className="container">
            <div className="admin-bar">
              <Link href="/admin" className="admin-brand">
                aivo <small>admin</small>
              </Link>
              <div className="admin-who">
                <span title={`Signed in with GitHub as ${admin.login}`}>@{admin.login}</span>
                <Link href="/" className="btn btn-xs btn-quiet" target="_blank" rel="noopener">
                  Site <ExternalLink size={13} aria-hidden="true" />
                </Link>
                <form action="/api/auth/logout" method="post">
                  <button type="submit" className="btn btn-xs btn-quiet" aria-label="Sign out">
                    <LogOut size={14} aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>
            <AdminNav />
          </div>
        </header>
      ) : null}
      {children}
    </div>
  );
}
