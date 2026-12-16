'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/** `retry` loads the page again from the server (a plain reset would only re-render the same failed result). */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : null;
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="admin-main container" id="main">
      <div className="admin-head">
        <div>
          <h1>Something went wrong</h1>
          <p>Nothing was changed. This is usually a dropped connection or a database hiccup.</p>
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          Try again
        </button>
        <Link className="btn" href="/admin">
          Back to overview
        </Link>
      </div>
      {digest ? <p className="small muted mono">Error reference: {digest}</p> : null}
    </main>
  );
}
