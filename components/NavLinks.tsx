'use client';

import Link from '@/components/SiteLink';
import { usePathname } from 'next/navigation';
import { LinkPending } from './LinkPending';

const LINKS = [
  { href: '/library', label: 'Library', match: (p: string) => p.startsWith('/library') || p.startsWith('/tools') },
  { href: '/categories', label: 'Categories', match: (p: string) => p.startsWith('/categor') },
  { href: '/about', label: 'About', match: (p: string) => p.startsWith('/about') },
];

export function NavLinks() {
  const pathname = usePathname() ?? '/';
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="nav-link" aria-current={l.match(pathname) ? 'page' : undefined}>
          {l.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}
