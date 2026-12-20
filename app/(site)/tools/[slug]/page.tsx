import type { Metadata } from 'next';
import Link from '@/components/SiteLink';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Heart, Download, Info } from 'lucide-react';
import { Badge, OpennessBadge, PricingBadge, SignupBadge } from '@/components/Badges';
import { CopyButton } from '@/components/CopyButton';
import { CategoryIcon } from '@/components/icons';
import { ShareActions } from '@/components/ShareActions';
import { ToolCard } from '@/components/ToolCard';
import { cardMaker } from '@/lib/cards';
import { getCategories, getTool, getTools, relatedTools } from '@/lib/data';
import {
  KIND_LABEL,
  OPENNESS_HELP,
  OPENNESS_LABEL,
  PRICING_LABEL,
  SIGNUP_LABEL,
  describeLink,
  formatCount,
  formatDate,
  formatNumber,
  hostOf,
  modelAccess,
} from '@/lib/format';
import { shortPath } from '@/lib/shortlinks';
import { SITE, absoluteUrl, socialMeta } from '@/lib/site';
import type { Tool } from '@/lib/types';

export const revalidate = 3600;

export async function generateStaticParams() {
  const tools = await getTools();
  return tools.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = await getTool(slug);
  if (!tool) return { title: 'Tool not found' };
  const title = `${tool.name} — ${PRICING_LABEL[tool.pricing]}, ${SIGNUP_LABEL[tool.signup].toLowerCase()}`;
  return {
    title,
    description: tool.summary,
    alternates: { canonical: `/tools/${tool.slug}` },
    ...socialMeta({ title: `${tool.name} · aivo`, description: tool.summary, path: `/tools/${tool.slug}`, type: 'article', ownImage: true }),
  };
}

/** Group usage lines into steps: text lines start a step, "$ " lines are commands for it. */
function usageSteps(lines: string[]) {
  const steps: { text?: string; commands: string[] }[] = [];
  for (const line of lines) {
    if (line.startsWith('$ ')) {
      if (!steps.length) steps.push({ commands: [] });
      steps[steps.length - 1].commands.push(line.slice(2));
    } else {
      steps.push({ text: line, commands: [] });
    }
  }
  return steps;
}

function PrimaryAction({ tool }: { tool: Tool }) {
  return (
    <a className="btn btn-primary btn-lg" href={tool.primary.url} target="_blank" rel="noopener" data-out={tool.slug}>
      {tool.primary.label}
      <ArrowUpRight size={18} aria-hidden="true" />
    </a>
  );
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [tool, all, cats] = await Promise.all([getTool(slug), getTools(), getCategories()]);
  if (!tool) notFound();

  const cat = cats.find((c) => c.id === tool.category);
  const toCard = cardMaker(cats);
  const access = tool.kind === 'model' ? modelAccess(tool) : null;
  const steps = usageSteps(tool.usage);
  const related = relatedTools(tool, all, 4);
  const pageUrl = absoluteUrl(`/tools/${tool.slug}`);
  // Share buttons hand out the short link (e.g. /zword), which redirects here.
  const shareUrl = absoluteUrl(shortPath(tool.slug));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: tool.description,
    applicationCategory: tool.kind === 'model' ? 'AI model' : 'AI tool',
    operatingSystem: tool.kind === 'web-app' ? 'Web browser' : undefined,
    url: tool.primary.url,
    author: { '@type': 'Organization', name: tool.creator },
    ...(tool.pricing === 'free' ? { offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } } : {}),
    ...(tool.license ? { license: tool.license } : {}),
    dateModified: tool.updatedAt ?? tool.verifiedAt,
  };
  const crumbsLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Library', item: absoluteUrl('/library') },
      { '@type': 'ListItem', position: 2, name: cat?.name ?? tool.category, item: absoluteUrl(`/category/${tool.category}`) },
      { '@type': 'ListItem', position: 3, name: tool.name, item: pageUrl },
    ],
  };

  return (
    <article className="container page tool-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, crumbsLd]).replace(/</g, '\\u003c') }}
      />

      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/library">Library</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/category/${tool.category}`}>{cat?.short ?? tool.category}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{tool.name}</span>
      </nav>

      <header className="tool-head">
        <span className={`tool-thumb tool-thumb-lg${tool.thumbnailUrl ? '' : ' is-icon'}`} aria-hidden="true">
          {tool.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- pre-sized upload served from /media
            <img src={tool.thumbnailUrl} alt="" width={64} height={64} />
          ) : (
            <CategoryIcon icon={cat?.icon ?? ''} size={28} />
          )}
        </span>
        <div className="tool-head-body">
          <p className="eyebrow">
            {cat?.name} · {tool.modelType ?? KIND_LABEL[tool.kind]}
          </p>
          <h1 className="h1 tool-title">{tool.name}</h1>
          <p className="tool-by">by {tool.creator}</p>
          <p className="lede">{tool.summary}</p>
          <div className="badges badges-lg">
            <PricingBadge pricing={tool.pricing} />
            <SignupBadge signup={tool.signup} />
            {access?.demo ? <Badge tone="accent">Online demo</Badge> : null}
            {tool.api === 'yes' ? <Badge tone="info">API</Badge> : null}
            {access?.filesOnly ? <Badge tone="muted">Files only — run it yourself</Badge> : null}
            <OpennessBadge openness={tool.openness} />
            {tool.featured ? <Badge tone="accent">Editor’s pick</Badge> : null}
          </div>
          <div className="tool-actions">
            <PrimaryAction tool={tool} />
            <span className="tool-actions-host">Opens {hostOf(tool.primary.url)}</span>
          </div>
          {tool.primary.note ? (
            <p className="note">
              <Info size={15} aria-hidden="true" /> {tool.primary.note}
            </p>
          ) : null}
        </div>
      </header>

      <div className="tool-layout">
        <div className="tool-main">
          <section aria-labelledby="about-title" className="tool-section">
            <h2 id="about-title" className="h3">
              About
            </h2>
            <p>{tool.description}</p>
            {access ? (
              <p className="access">
                <strong>How you can use it:</strong>{' '}
                {access.demo ? 'there is an online demo you can try in the browser' : 'there is no online demo'}
                {'; '}
                {tool.api === 'yes' ? 'it is available through an API' : 'there is no hosted API'}
                {access.filesOnly ? ' — this repository contains model files only, so you need to run it yourself.' : '.'}
              </p>
            ) : null}
          </section>

          {steps.length ? (
            <section aria-labelledby="use-title" className="tool-section">
              <h2 id="use-title" className="h3">
                How to start
              </h2>
              <ol className="steps">
                {steps.map((s, i) => (
                  <li key={i}>
                    {s.text ? <p>{s.text}</p> : null}
                    {s.commands.map((c) => (
                      <div className="cmd" key={c}>
                        <pre>
                          <code>{c}</code>
                        </pre>
                        <CopyButton text={c} className="btn btn-xs btn-quiet cmd-copy" event={`cmd:${tool.slug}`} />
                      </div>
                    ))}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {tool.limitations.length ? (
            <section aria-labelledby="limits-title" className="tool-section">
              <h2 id="limits-title" className="h3">
                Limitations
              </h2>
              <ul className="limits">
                {tool.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="links-title" className="tool-section">
            <h2 id="links-title" className="h3">
              Links
            </h2>
            <ul className="link-list">
              {[tool.primary, ...tool.links].map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener" data-out={tool.slug} className="link-row">
                    <span className="link-kind">{describeLink(l)}</span>
                    <span className="link-label">{l.label}</span>
                    <span className="link-host">
                      {hostOf(l.url)} <ArrowUpRight size={14} aria-hidden="true" />
                    </span>
                    {l.note ? <span className="link-note">{l.note}</span> : null}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <ShareActions url={shareUrl} text={`${tool.name}: ${tool.summary}`} handle={SITE.xHandle} slug={tool.slug} />
        </div>

        <aside className="tool-aside" aria-label="Facts">
          <div className="card facts">
            <h2 className="facts-title">At a glance</h2>
            <dl>
              <div>
                <dt>Type</dt>
                <dd>{tool.modelType ?? KIND_LABEL[tool.kind]}</dd>
              </div>
              <div>
                <dt>Made by</dt>
                <dd>{tool.creator}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>
                  {PRICING_LABEL[tool.pricing]}
                  {tool.pricingNote ? <span className="dd-note">{tool.pricingNote}</span> : null}
                </dd>
              </div>
              <div>
                <dt>Sign-up</dt>
                <dd>
                  {SIGNUP_LABEL[tool.signup]}
                  {tool.signupNote ? <span className="dd-note">{tool.signupNote}</span> : null}
                </dd>
              </div>
              <div>
                <dt>Licence</dt>
                <dd>
                  {OPENNESS_LABEL[tool.openness]}
                  {tool.license ? (
                    <span className="dd-note">{tool.license}</span>
                  ) : (
                    <span className="dd-note">{OPENNESS_HELP[tool.openness]}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>API</dt>
                <dd>
                  {tool.api === 'yes' ? 'Yes' : tool.api === 'no' ? 'No' : 'Not verified'}
                  {tool.apiNote ? <span className="dd-note">{tool.apiNote}</span> : null}
                </dd>
              </div>
              {tool.releasedAt ? (
                <div>
                  <dt>Released</dt>
                  <dd>{formatDate(tool.releasedAt)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Checked</dt>
                <dd>
                  {formatDate(tool.verifiedAt)}
                  <span className="dd-note">{tool.verifiedVia.join(' · ')}</span>
                </dd>
              </div>
            </dl>
          </div>

          {tool.hf ? (
            <div className="card facts">
              <h2 className="facts-title">On Hugging Face</h2>
              <dl>
                <div>
                  <dt>Repository</dt>
                  <dd className="mono">{tool.hf.id}</dd>
                </div>
                <div>
                  <dt>Likes</dt>
                  <dd>
                    <Heart size={13} aria-hidden="true" /> {formatNumber(tool.hf.likes)}
                  </dd>
                </div>
                <div>
                  <dt>Downloads</dt>
                  <dd>
                    <Download size={13} aria-hidden="true" /> {formatCount(tool.hf.downloads)}
                    <span className="dd-note">last 30 days</span>
                  </dd>
                </div>
                {tool.hf.params ? (
                  <div>
                    <dt>Parameters</dt>
                    <dd>{tool.hf.params}</dd>
                  </div>
                ) : null}
                {tool.hf.pipeline ? (
                  <div>
                    <dt>Task</dt>
                    <dd className="mono">{tool.hf.pipeline}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Access</dt>
                  <dd>
                    {tool.hf.gated === 'manual'
                      ? 'Gated — request approval'
                      : tool.hf.gated === 'auto'
                        ? 'Gated — accept terms (instant)'
                        : 'Open download'}
                  </dd>
                </div>
                {tool.hf.providers?.length ? (
                  <div>
                    <dt>API providers</dt>
                    <dd>{tool.hf.providers.join(', ')}</dd>
                  </div>
                ) : null}
              </dl>
              <p className="dd-note">Read from the Hugging Face API on {formatDate(tool.hf.checkedAt)}.</p>
            </div>
          ) : null}

          {tool.sources.length ? (
            <div className="card facts">
              <h2 className="facts-title">Sources</h2>
              <ul className="sources">
                {tool.sources.map((s) => (
                  <li key={s}>
                    <a href={s} target="_blank" rel="noopener">
                      {hostOf(s)}
                      <span className="source-path">{s.replace(/^https?:\/\/[^/]+/, '').slice(0, 48) || '/'}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="dd-note">
                Spotted something out of date? Tell us on{' '}
                <a href={SITE.xUrl} target="_blank" rel="noopener">
                  X
                </a>
                .
              </p>
            </div>
          ) : null}
        </aside>
      </div>

      {related.length ? (
        <section className="section-tight" aria-labelledby="related-title">
          <h2 id="related-title" className="h3">
            More in {cat?.name ?? 'this category'}
          </h2>
          <div className="tool-grid">
            {related.map((t) => (
              <ToolCard key={t.slug} tool={toCard(t)} showCategory={false} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
