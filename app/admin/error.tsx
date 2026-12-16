'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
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
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link className="btn" href="/admin">
          Back to overview
        </Link>
      </div>
      {error.digest ? <p className="small muted mono">Error reference: {error.digest}</p> : null}
    </main>
  );
}
