'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container page state-page">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="h1">This page couldn’t load</h1>
      <p className="lede">It’s probably temporary. Try again, or go back to the library.</p>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link className="btn btn-quiet" href="/library">
          Open the library
        </Link>
      </div>
      {error.digest ? <p className="muted mono small">Error reference: {error.digest}</p> : null}
    </div>
  );
}
