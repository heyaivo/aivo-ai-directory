import Link from 'next/link';
import { Search } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="container page state-page">
      <p className="eyebrow">404</p>
      <h1 className="h1">This page doesn’t exist</h1>
      <p className="lede">The tool may have been renamed or removed after a check. Try searching the library.</p>
      <form className="hero-search" action="/library" method="get" role="search">
        <label className="search search-lg">
          <Search size={20} aria-hidden="true" />
          <span className="sr-only">Search the library</span>
          <input type="search" name="q" placeholder="Search tools…" autoComplete="off" maxLength={80} />
        </label>
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>
      <p>
        <Link href="/">Go to the home page</Link> · <Link href="/categories">Browse categories</Link>
      </p>
    </div>
  );
}
