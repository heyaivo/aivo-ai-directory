'use client';

import { useLinkStatus } from 'next/link';

/** Placed inside a link: a thin moving line while the tapped page loads (links do not prefetch). */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span className="link-pending" data-pending={pending ? '' : undefined} aria-hidden="true" />;
}
