'use client';

import Link from '@/components/SiteLink';
import { useEffect } from 'react';

/** `retry` loads the page again from the server (a plain reset would only re-render the same failed result). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : null;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container page state-page">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="h1">This page couldn’t load</h1>
      <p className="lede">It’s probably temporary. Try again, or go back to the library.</p>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          Try again
        </button>
        <Link className="btn btn-quiet" href="/library">
          Open the library
        </Link>
      </div>
      {digest ? <p className="muted mono small">Error reference: {digest}</p> : null}
    </div>
  );
}
