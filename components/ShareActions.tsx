'use client';

import { Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { track } from '@/lib/track';
import { CopyButton } from './CopyButton';
import { XIcon } from './icons';

/** "Share on X" and "Copy link" for a tool page. */
export function ShareActions({ url, text, handle, slug }: { url: string; text: string; handle: string; slug: string }) {
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === 'function'), []);
  const intent = `https://x.com/intent/tweet?${new URLSearchParams({ text: `${text} — via @${handle}`, url }).toString()}`;
  return (
    <div className="share">
      <a className="btn btn-sm btn-quiet" href={intent} target="_blank" rel="noopener" data-share onClick={() => track('share', { slug, via: 'x' })}>
        <XIcon size={14} />
        Share on X
      </a>
      <CopyButton text={url} label="Copy link" doneLabel="Link copied" event={`link:${slug}`} />
      {canShare ? (
        <button
          type="button"
          className="btn btn-sm btn-quiet"
          onClick={async () => {
            try {
              await navigator.share({ title: text, url });
              track('share', { slug, via: 'native' });
            } catch {
              /* closed the share sheet */
            }
          }}
        >
          <Share2 size={15} aria-hidden="true" />
          Share
        </button>
      ) : null}
    </div>
  );
}
