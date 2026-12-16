'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/analytics', label: 'Analytics' },
  { href: '/admin/tools', label: 'Tools' },
  { href: '/admin/tools/new', label: 'Add tool' },
  { href: '/admin/import', label: 'Bulk add' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/links', label: 'Link check' },
  { href: '/admin/share', label: 'Share kit' },
];

export function AdminNav() {
  const path = usePathname();
  const current = (href: string) =>
    href === '/admin' ? path === '/admin' : href === '/admin/tools' ? path === '/admin/tools' || (path.startsWith('/admin/tools/') && path !== '/admin/tools/new') : path.startsWith(href);
  return (
    <nav className="admin-nav" aria-label="Admin">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={current(l.href) ? 'page' : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
