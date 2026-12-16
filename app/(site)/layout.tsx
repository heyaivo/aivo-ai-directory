import { Analytics } from '@/components/Analytics';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { UnlockGate } from '@/components/UnlockGate';
import { analyticsEnabled } from '@/lib/analytics-db';
import { getCategories, getTools, siteStats } from '@/lib/data';
import { SITE } from '@/lib/site';

/** The public site: header, footer and the follow screen. The admin area has its own layout. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const stats = siteStats(tools, cats);
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter lastVerified={stats.lastVerified} />
      <UnlockGate handle={SITE.xHandle} xUrl={SITE.xUrl} delayMs={SITE.gateDelayMs} toolCount={stats.tools} />
      {analyticsEnabled() ? <Analytics /> : null}
    </>
  );
}
