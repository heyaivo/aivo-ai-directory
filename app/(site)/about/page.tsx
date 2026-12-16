import type { Metadata } from 'next';
import Link from '@/components/SiteLink';
import { XIcon } from '@/components/icons';
import { analyticsEnabled } from '@/lib/analytics-db';
import { getCategories, getTools, siteStats } from '@/lib/data';
import { OPENNESS_HELP, OPENNESS_LABEL, PRICING_HELP, PRICING_LABEL, SIGNUP_LABEL, formatDate } from '@/lib/format';
import { SITE, socialMeta } from '@/lib/site';
import type { Openness, Pricing } from '@/lib/types';

export const revalidate = 3600;

const description = 'How aivo verifies every AI tool, what the labels mean, how the follow screen works and what we do (and don’t) collect.';

export const metadata: Metadata = {
  title: 'About, method and privacy',
  description,
  alternates: { canonical: '/about' },
  ...socialMeta({ title: 'About aivo · method and privacy', description, path: '/about' }),
};

const PRICES: Pricing[] = ['free', 'freemium', 'credits', 'usage', 'paid', 'unknown'];
const OPENNESS: Openness[] = ['open-source', 'open-weights', 'source-available', 'proprietary', 'unknown'];

export default async function AboutPage() {
  const [tools, cats] = await Promise.all([getTools(), getCategories()]);
  const stats = siteStats(tools, cats);
  return (
    <div className="container page prose-page">
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1 className="h1">A directory that tells you the truth about AI tools</h1>
        <p className="lede">
          aivo lists {stats.tools} AI models, apps and APIs. Each one was checked against official sources — most recently on{' '}
          {formatDate(stats.lastVerified)} — and every page shows where its facts came from.
        </p>
      </header>

      <section className="prose" aria-labelledby="method">
        <h2 id="method">How we verify</h2>
        <ul>
          <li>
            <strong>Models</strong> are read from the Hugging Face API: exact repository name, likes, downloads, licence, whether access is
            gated, and which inference providers serve it. A model page is only called an “online demo” when there is a working Hugging Face
            Space or HuggingChat page — a model repository on its own is just files.
          </li>
          <li>
            <strong>Online demos</strong> (Hugging Face Spaces) are only listed when the Space was running when we checked.
          </li>
          <li>
            <strong>Free API models</strong> on OpenRouter are read from its public models API; we only list models priced at $0.
          </li>
          <li>
            <strong>Open-source software</strong> is checked against its GitHub repository and licence file, and install commands are copied
            from the official README.
          </li>
          <li>
            <strong>Websites and paid services</strong> are checked against their official pricing, help or documentation pages. When
            sources disagree, the entry says so instead of guessing.
          </li>
          <li>Nothing is invented: if a fact couldn’t be confirmed, it is marked “not verified”.</li>
        </ul>
      </section>

      <section className="prose" aria-labelledby="links">
        <h2 id="links">What a link opens</h2>
        <p>Every link is labelled so you know where it goes before you tap it:</p>
        <ul>
          <li>
            <strong>Hugging Face model page · files</strong> — the model’s weights and model card. You run it yourself.
          </li>
          <li>
            <strong>Hugging Face Space · online demo</strong> — a web demo you can try in the browser.
          </li>
          <li>
            <strong>HuggingChat · online chat</strong> — chat with the model on Hugging Face (free account).
          </li>
          <li>
            <strong>API endpoint</strong> — for developers, called from code with an API key.
          </li>
          <li>
            <strong>Website / web app</strong> — a standalone product you sign in to or use directly.
          </li>
        </ul>
      </section>

      <section className="prose" aria-labelledby="labels">
        <h2 id="labels">What the labels mean</h2>
        <h3>Price</h3>
        <dl className="label-list">
          {PRICES.map((p) => (
            <div key={p}>
              <dt>{PRICING_LABEL[p]}</dt>
              <dd>{PRICING_HELP[p]}</dd>
            </div>
          ))}
        </dl>
        <h3>Sign-up</h3>
        <dl className="label-list">
          <div>
            <dt>{SIGNUP_LABEL.none}</dt>
            <dd>Open the link and start; no account needed for basic use.</dd>
          </div>
          <div>
            <dt>{SIGNUP_LABEL.optional}</dt>
            <dd>Works without an account; signing in adds features or history.</dd>
          </div>
          <div>
            <dt>{SIGNUP_LABEL.required}</dt>
            <dd>You must create an account first.</dd>
          </div>
        </dl>
        <h3>Licence</h3>
        <dl className="label-list">
          {OPENNESS.map((o) => (
            <div key={o}>
              <dt>{OPENNESS_LABEL[o]}</dt>
              <dd>{OPENNESS_HELP[o]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="prose" aria-labelledby="follow">
        <h2 id="follow">The follow screen</h2>
        <p>
          aivo is free. In return, we ask you to follow{' '}
          <a href={SITE.xUrl} target="_blank" rel="noopener">
            @{SITE.xHandle}
          </a>{' '}
          on X before using the full library. Here’s exactly how it works:
        </p>
        <ul>
          <li>The site cannot see your X account or your follows. It never asks you to log in to X.</li>
          <li>
            “I’ve followed” only works after you tap the Follow button and visit X. Then you confirm it yourself — it’s based on trust, not
            a check.
          </li>
          <li>Your browser remembers the unlock (in local storage on your device). Clearing site data shows the screen again.</li>
          <li>This page and the privacy information below are always open, without following.</li>
        </ul>
      </section>

      <section className="prose" aria-labelledby="privacy">
        <h2 id="privacy">Privacy</h2>
        <ul>
          <li>No advertising, no cookies and no third-party trackers.</li>
          {analyticsEnabled() ? (
            <>
              <li>
                We count visits ourselves, to learn which pages and tools are useful. For each visit we record the page you open, which tool
                links you click, the site you came from, your country and whether you use a phone, tablet or computer.
              </li>
              <li>
                To count each person once a day, your IP address and browser are scrambled together with a secret code that changes every
                day. Only the scrambled result is kept, for that day and the next. After that it is deleted together with the code (the next
                time the site counts a visit), so nobody, including us, can work out who visited or link your visits across days. IP
                addresses are never stored, and only daily totals are kept.
              </li>
              <li>If your browser sends “Do Not Track” or Global Privacy Control, nothing is counted.</li>
            </>
          ) : (
            <li>No visitor statistics are collected.</li>
          )}
          <li>
            The only thing stored on your device is the follow-screen status (in your browser’s local storage). It never leaves your device.
          </li>
          <li>Links to tools open the tool’s own website, which has its own privacy policy.</li>
        </ul>
      </section>

      <section className="prose" aria-labelledby="disclaimer">
        <h2 id="disclaimer">Independence and responsibility</h2>
        <p>
          aivo is independent and is not paid by or affiliated with the tools listed. Free tiers and prices change often; always check the
          official page before relying on them. Uncensored models can produce harmful or false content — you are responsible for how you use
          them and for following the law where you live.
        </p>
      </section>

      <div className="cta card">
        <div>
          <h2 className="h2">Found a mistake or a tool we should add?</h2>
          <p className="muted">Send it to us on X. Every suggestion is checked before it goes live.</p>
        </div>
        <a className="btn btn-primary" href={SITE.xUrl} target="_blank" rel="noopener" data-follow>
          <XIcon size={16} />
          Message @{SITE.xHandle}
        </a>
      </div>

      <p className="muted back-link">
        <Link href="/library">← Back to the library</Link>
      </p>
    </div>
  );
}
