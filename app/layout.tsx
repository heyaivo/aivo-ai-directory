import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { SITE, siteUrl, socialMeta } from '@/lib/site';
import { THEME_SCRIPT } from '@/lib/theme';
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
  ...socialMeta({ title: SITE.title, description: SITE.description, ownImage: true }),
  formatDetection: { telephone: false },
};

// The browser-bar colour (theme-color) is not set here: THEME_SCRIPT adds that tag (see lib/theme.ts).
export const viewport: Viewport = {
  // The page draws both themes itself; saying so also stops browsers from auto-darkening it.
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-theme is set before paint by THEME_SCRIPT, so the server HTML and the page can differ there.
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
