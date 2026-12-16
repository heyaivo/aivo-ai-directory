import Link from '@/components/SiteLink';
import { formatDate } from '@/lib/format';
import { SITE } from '@/lib/site';
import { XIcon } from './icons';

export function SiteFooter({ lastVerified }: { lastVerified: string }) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Link href="/" className="wordmark wordmark-sm">
            aivo
            <span className="wordmark-dot" aria-hidden="true" />
          </Link>
          <p className="muted">{SITE.tagline} Every entry is checked by hand against official sources.</p>
          {lastVerified ? <p className="eyebrow">Last full check · {formatDate(lastVerified)}</p> : null}
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link href="/library">Library</Link>
          <Link href="/categories">Categories</Link>
          <Link href="/about">How we verify</Link>
          <Link href="/about#privacy">Privacy</Link>
          <a href={SITE.xUrl} target="_blank" rel="noopener" data-follow>
            <XIcon size={13} /> @{SITE.xHandle}
          </a>
        </nav>
      </div>
      <div className="container footer-legal">
        <p>
          aivo is independent and is not affiliated with the tools listed. Names and trademarks belong to their owners. Prices and free
          tiers change often — always check the official page.
        </p>
      </div>
    </footer>
  );
}
