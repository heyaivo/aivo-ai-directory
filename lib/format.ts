import type { LinkKind, Openness, Pricing, Signup, Tool, ToolKind, ToolLink } from './types';

export const PRICING_LABEL: Record<Pricing, string> = {
  free: 'Free',
  freemium: 'Free plan',
  credits: 'Free credits',
  paid: 'Paid',
  usage: 'Pay as you go',
  unknown: 'Pricing unverified',
};

export const PRICING_HELP: Record<Pricing, string> = {
  free: 'Usable at no cost.',
  freemium: 'A free plan with limits, plus paid plans.',
  credits: 'One-time free credits, then paid.',
  paid: 'Needs a subscription or purchase.',
  usage: 'Pay only for what you use.',
  unknown: 'We could not verify the price.',
};

export const SIGNUP_LABEL: Record<Signup, string> = {
  none: 'No sign-up',
  optional: 'Sign-up optional',
  required: 'Account needed',
  unknown: 'Sign-up unclear',
};

export const OPENNESS_LABEL: Record<Openness, string> = {
  'open-source': 'Open source',
  'open-weights': 'Open weights',
  'source-available': 'Source available',
  proprietary: 'Proprietary',
  unknown: 'Licence unverified',
};

export const OPENNESS_HELP: Record<Openness, string> = {
  'open-source': 'Released under an open-source licence.',
  'open-weights': 'Model weights can be downloaded, under the licence’s conditions.',
  'source-available': 'Code is public, but the licence restricts some uses.',
  proprietary: 'Closed source.',
  unknown: 'We could not verify the licence.',
};

export const KIND_LABEL: Record<ToolKind, string> = {
  model: 'Model',
  'web-app': 'Web app',
  api: 'API',
  software: 'Software',
};

export const LINK_KIND_LABEL: Record<LinkKind, string> = {
  website: 'Website',
  app: 'Web app',
  demo: 'Online demo',
  model: 'Model page',
  api: 'API',
  docs: 'Docs',
  repo: 'Source code',
  download: 'Download',
  pricing: 'Pricing',
};

/**
 * A precise description of where a link goes, so a Hugging Face model page is never
 * confused with an online demo, an API endpoint or a standalone website.
 */
export function describeLink(l: ToolLink): string {
  const u = l.url;
  if (u.includes('huggingface.co/spaces/')) return 'Hugging Face Space · online demo';
  if (u.includes('huggingface.co/chat')) return 'HuggingChat · online chat';
  if (u.includes('huggingface.co/docs')) return 'Hugging Face docs';
  if (u.includes('huggingface.co/') && l.kind === 'model') return 'Hugging Face model page · files';
  if (u.includes('openrouter.ai/') && l.kind === 'api') return 'API endpoint on OpenRouter';
  if (u.includes('github.com/') && u.includes('/releases')) return 'GitHub releases · download';
  if (u.includes('github.com/') && l.kind === 'repo') return 'GitHub repository';
  return LINK_KIND_LABEL[l.kind];
}

/** How a model can be used, for the "demo / API / files only" label. */
export type ModelAccess = { demo: boolean; api: boolean; filesOnly: boolean };

export function modelAccess(t: Tool): ModelAccess {
  const links = [t.primary, ...t.links];
  const demo = links.some((l) => l.kind === 'demo');
  const api = t.api === 'yes';
  return { demo, api, filesOnly: !demo && !api };
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const formatCount = (n: number) => compact.format(n);
export const formatNumber = (n: number) => new Intl.NumberFormat('en').format(n);

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

/** Hostname without "www." for compact link labels. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Shortens text to at most `max` characters, at a word boundary where possible, ending with an ellipsis. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  let cut = t.slice(0, max - 1);
  if (t[max - 1] !== ' ') {
    const space = cut.lastIndexOf(' ');
    if (space > max * 0.6) cut = cut.slice(0, space);
  }
  return `${cut.replace(/[\s,.;:–—-]+$/, '')}…`;
}
