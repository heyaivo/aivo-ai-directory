import Link from '@/components/SiteLink';
import { Search } from 'lucide-react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getCategories, getTools, siteStats } from '@/lib/data';

/** Shown for any address that doesn't exist. It sits outside the (site) layout, so it adds the header and footer itself. */
export default async function NotFound() {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <NotFoundBody />
      </main>
      <SiteFooter lastVerified={siteStats(tools, cats).lastVerified} />
    </>
  );
}

function NotFoundBody() {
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
