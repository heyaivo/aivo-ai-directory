import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { UnlockGate } from '@/components/UnlockGate';
import { getCategories, getTools, siteStats } from '@/lib/data';
import { SITE, siteUrl } from '@/lib/site';
import './globals.css';

const sans = Geist({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });
const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE.title, template: '%s · aivo' },
  description: SITE.description,
  applicationName: 'aivo',
  keywords: [
    'AI tools',
    'AI directory',
    'uncensored AI models',
    'open-source AI models',
    'free AI API',
    'Hugging Face',
    'AI image generator',
    'AI video generator',
  ],
  openGraph: { type: 'website', siteName: 'aivo', title: SITE.title, description: SITE.description, locale: 'en_US' },
  twitter: {
    card: 'summary_large_image',
    site: `@${SITE.xHandle}`,
    creator: `@${SITE.xHandle}`,
    title: SITE.title,
    description: SITE.description,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#0b0b0d',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const stats = siteStats(tools, cats);
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter lastVerified={stats.lastVerified} />
        <UnlockGate handle={SITE.xHandle} xUrl={SITE.xUrl} delayMs={SITE.gateDelayMs} toolCount={stats.tools} />
      </body>
    </html>
  );
}
