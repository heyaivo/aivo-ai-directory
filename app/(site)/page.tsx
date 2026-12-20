import Link from '@/components/SiteLink';
import { ArrowRight, BadgeCheck, FileText, GitBranch, Search, Tag } from 'lucide-react';
import { CategoryGrid } from '@/components/CategoryGrid';
import { HashRedirect } from '@/components/HashRedirect';
import { XIcon } from '@/components/icons';
import { ToolCard } from '@/components/ToolCard';
import { cardMaker } from '@/lib/cards';
import { getCategories, getTools, newestReleases, siteStats } from '@/lib/data';
import { formatDate } from '@/lib/format';
import { aliasesFor } from '@/lib/shortlinks';
import { SITE, absoluteUrl } from '@/lib/site';

export const revalidate = 3600;

export const metadata = {
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const toCard = cardMaker(cats);
  const slugs = tools.map((t) => t.slug);
  const stats = siteStats(tools, cats);
  const featured = cats
    .map((c) => tools.find((t) => t.category === c.id && t.featured))
    .filter((t): t is (typeof tools)[number] => Boolean(t))
    .slice(0, 9);
  // Hero panel: recent checks with a recorded result, one per category
  const checked = cats
    .map((c) => tools.find((t) => t.category === c.id && t.featured && t.status?.state === 'ok'))
    .filter((t): t is (typeof tools)[number] => Boolean(t))
    .slice(0, 5);
  const releases = newestReleases(tools, 6);
  const instant = tools
    .filter((t) => t.signup === 'none' && (t.kind === 'web-app' || t.primary.kind === 'demo' || t.primary.kind === 'app'))
    .slice(0, 6);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'aivo',
    url: absoluteUrl('/'),
    description: SITE.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl('/library')}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <>
      <HashRedirect slugs={slugs} aliases={aliasesFor(slugs)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-pill">
              <span className="dot-ok" aria-hidden="true" /> {stats.tools} tools · checked {formatDate(stats.lastVerified)}
            </p>
            <h1 className="display">
              Find the AI tool that <em>actually</em> works.
            </h1>
            <p className="lede">
              Open and uncensored models, free APIs, chat apps, image and video generators — each one checked against its official source,
              with a direct link, honest pricing and the quickest way to start.
            </p>
            <form className="hero-search" action="/library" method="get" role="search">
              <label className="search search-lg">
                <Search size={20} aria-hidden="true" />
                <span className="sr-only">Search the library</span>
                <input
                  type="search"
                  name="q"
                  placeholder="Try “uncensored”, “free API” or “video”…"
                  autoComplete="off"
                  maxLength={80}
                  enterKeyHint="search"
                />
              </label>
              <button className="btn btn-primary" type="submit">
                Search
              </button>
            </form>
            <div className="quick-links" aria-label="Popular shortcuts">
              <Link className="chip" href="/library?demo=1">
                Try in your browser
              </Link>
              <Link className="chip" href="/library?nosignup=1">
                No sign-up
              </Link>
              <Link className="chip" href="/category/free-apis">
                Free APIs
              </Link>
              <Link className="chip" href="/category/uncensored-models">
                Uncensored models
              </Link>
            </div>
            <dl className="stats">
              <div>
                <dt>Verified tools</dt>
                <dd>{stats.tools}</dd>
              </div>
              <div>
                <dt>Free to use</dt>
                <dd>{stats.free}</dd>
              </div>
              <div>
                <dt>No sign-up</dt>
                <dd>{stats.noSignup}</dd>
              </div>
              <div>
                <dt>Open source / weights</dt>
                <dd>{stats.open}</dd>
              </div>
            </dl>
          </div>
          {checked.length ? (
            <aside className="card hero-panel" aria-label="Recently checked">
              <p className="eyebrow">
                <span className="dot-ok" aria-hidden="true" /> Recently checked
              </p>
              <ul className="hero-panel-list">
                {checked.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/tools/${t.slug}`}>
                      <span className="dot-ok" aria-hidden="true" />
                      <span className="hero-panel-name">{t.name}</span>
                      <span className="hero-panel-date">{formatDate(t.status?.checkedAt).replace(/ \d{4}$/, '')}</span>
                      <span className="hero-panel-note">{t.status?.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="hero-panel-foot">Checked against the Hugging Face, OpenRouter and GitHub records and official docs.</p>
            </aside>
          ) : null}
        </div>
      </section>

      <section className="section" id="categories" aria-labelledby="cats-title">
        <div className="container">
          <div className="section-head">
            <h2 id="cats-title" className="h2">
              Browse by category
            </h2>
            <Link className="link-more" href="/categories">
              All categories <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <CategoryGrid categories={cats} />
        </div>
      </section>

      {featured.length ? (
        <section className="section" aria-labelledby="picks-title">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="picks-title" className="h2">
                  Editor’s picks
                </h2>
                <p className="muted">One strong place to start in each category.</p>
              </div>
              <Link className="link-more" href="/library">
                Full library <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="tool-grid">
              {featured.map((t) => (
                <ToolCard key={t.slug} tool={toCard(t)} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {releases.length ? (
        <section className="section" aria-labelledby="new-title">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="new-title" className="h2">
                  New releases
                </h2>
                <p className="muted">The most recently released models and tools in the library, by release date.</p>
              </div>
              <Link className="link-more" href="/library?sort=released">
                See more <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <ol className="release-list">
              {releases.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tools/${t.slug}`} className="release-row">
                    <span className="release-date">{formatDate(t.releasedAt)}</span>
                    <span className="release-name">{t.name}</span>
                    <span className="release-creator">{t.creator}</span>
                    <ArrowRight size={15} aria-hidden="true" className="release-arrow" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {instant.length ? (
        <section className="section" aria-labelledby="instant-title">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="instant-title" className="h2">
                  Use it right now — no account
                </h2>
                <p className="muted">Open the link and start. Limits may apply.</p>
              </div>
              <Link className="link-more" href="/library?nosignup=1">
                All no-sign-up tools <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="tool-grid">
              {instant.map((t) => (
                <ToolCard key={t.slug} tool={toCard(t)} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="verify-title">
        <div className="container">
          <div className="section-head">
            <div>
              <h2 id="verify-title" className="h2">
                How every entry is checked
              </h2>
              <p className="muted">No invented tools, no guessed prices. If we can’t confirm something, the page says so.</p>
            </div>
            <Link className="link-more" href="/about">
              Our method <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <ol className="method">
            <li className="card">
              <BadgeCheck size={20} aria-hidden="true" />
              <h3>Live data from the source</h3>
              <p>Model likes, downloads, licences, gating and API providers are read from the Hugging Face and OpenRouter APIs.</p>
            </li>
            <li className="card">
              <GitBranch size={20} aria-hidden="true" />
              <h3>Code and licence</h3>
              <p>
                Open-source projects are checked against their GitHub repository and licence file, and install steps come from the official
                README.
              </p>
            </li>
            <li className="card">
              <Tag size={20} aria-hidden="true" />
              <h3>Honest labels</h3>
              <p>“Free” needs evidence. We separate model files, online demos, APIs and websites, so you know what a link opens.</p>
            </li>
            <li className="card">
              <FileText size={20} aria-hidden="true" />
              <h3>Sources on every page</h3>
              <p>Each tool lists where its facts came from and the date they were checked.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta card">
            <div>
              <h2 className="h2">New finds go up on X first.</h2>
              <p className="muted">Free tiers appear and disappear fast. Follow along to hear about the next one while it’s still open.</p>
            </div>
            <a className="btn btn-primary" href={SITE.xUrl} target="_blank" rel="noopener" data-follow>
              <XIcon size={16} />
              Follow @{SITE.xHandle}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
