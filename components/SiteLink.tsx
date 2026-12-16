import Link from 'next/link';
import type { ComponentProps } from 'react';

/**
 * Link for the public site. By default Next.js downloads every linked page as soon as its link
 * scrolls into view: scrolling the library fetched about 900 KB of pages most visitors never open,
 * which made the site slow on mobile data. These links fetch a page only when it is tapped; pages
 * come from the CDN cache, and LinkPending shows that a tap is on its way.
 */
export default function SiteLink(props: ComponentProps<typeof Link>) {
  return <Link prefetch={false} {...props} />;
}
