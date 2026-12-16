'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
        </Link>
      ))}
    </nav>
  );
}
