import Link from '@/components/SiteLink';
import { SITE } from '@/lib/site';
import { XIcon } from './icons';
import { NavLinks } from './NavLinks';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="wordmark" aria-label="aivo — home">
          aivo
          <span className="wordmark-dot" aria-hidden="true" />
        </Link>
        <NavLinks />
        <a className="btn btn-sm btn-x" href={SITE.xUrl} target="_blank" rel="noopener" data-follow>
          <XIcon size={14} />
          <span>
            Follow<span className="hide-sm"> @{SITE.xHandle}</span>
          </span>
        </a>
      </div>
    </header>
  );
}
