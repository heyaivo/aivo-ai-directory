import { renderOg } from '@/lib/og';
import { SITE } from '@/lib/site';

export const alt = `aivo — ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return renderOg({
    eyebrow: 'AI tools directory',
    title: SITE.tagline,
    body: 'Models, apps and APIs, each checked against its official source. Direct links, honest pricing labels and how to start.',
  });
}
