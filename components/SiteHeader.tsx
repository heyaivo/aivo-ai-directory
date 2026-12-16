import Link from '@/components/SiteLink';
import { SITE } from '@/lib/site';
import { XIcon } from './icons';
import { NavLinks } from './NavLinks';
import { ThemeToggle } from './ThemeToggle';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container">
        <div className="header-inner">
          <Link href="/" className="wordmark" aria-label="aivo — home">
            aivo
            <span className="wordmark-dot" aria-hidden="true" />
          </Link>
          <NavLinks />
          <ThemeToggle />
          <a className="btn btn-sm btn-x btn-follow" href={SITE.xUrl} target="_blank" rel="noopener" data-follow>
            {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB pre-sized file, no optimisation needed */}
            <img className="avatar" src={SITE.avatar} width={28} height={28} alt="" />
            <span>
              Follow<span className="hide-sm"> @{SITE.xHandle}</span>
            </span>
            <XIcon size={12} />
          </a>
        </div>
      </div>
    </header>
  );
}
