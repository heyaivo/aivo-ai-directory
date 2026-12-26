/**
 * The data model for every entry in the directory.
 * Seed data (data/*.ts), the database and the admin form all use this shape.
 */

/** The categories the site starts with. Admins can rename, reorder, hide or add categories later. */
export const DEFAULT_CATEGORY_IDS = [
  'uncensored-models',
  'open-source-models',
  'chat-platforms',
  'image-generation',
  'video-generation',
  'agents-automation',
  'apis-infrastructure',
  'free-apis',
  'developer-tools',
  'productivity',
  'research',
  'creator-tools',
  'directories',
  'free-trials',
] as const;

/** A category's URL id, e.g. "free-apis". Lowercase letters, digits and dashes. */
export type CategoryId = string;

/** What kind of thing the entry is. */
export type ToolKind = 'model' | 'web-app' | 'api' | 'software';

/**
 * free      – usable at no cost with no paid tier needed (open weights, open-source software, free service)
 * freemium  – a free plan with limits, plus paid plans
 * credits   – one-time / trial credits, then paid
 * paid      – needs a subscription or purchase
 * usage     – pay-as-you-go (per token / per second)
 * unknown   – we could not verify it
 */
export type Pricing = 'free' | 'freemium' | 'credits' | 'paid' | 'usage' | 'unknown';

/** Whether you must create an account before you can use it. */
export type Signup = 'none' | 'optional' | 'required' | 'unknown';

/**
 * open-source      – OSI-style licence (MIT, Apache-2.0, GPL…)
 * open-weights     – weights downloadable under a custom licence with conditions
 * source-available – code is public but the licence restricts some uses
 * proprietary      – closed
 */
export type Openness = 'open-source' | 'open-weights' | 'source-available' | 'proprietary' | 'unknown';

export type LinkKind = 'website' | 'app' | 'demo' | 'model' | 'api' | 'docs' | 'repo' | 'download' | 'pricing';

export interface ToolLink {
  kind: LinkKind;
  label: string;
  url: string;
  note?: string;
}

/** Facts read from the Hugging Face API on the date in `checkedAt`. */
export interface HfMeta {
  id: string;
  likes: number;
  downloads: number;
  params?: string;
  pipeline?: string;
  gated?: 'auto' | 'manual' | false;
  gguf?: boolean;
  providers?: string[];
  checkedAt: string;
}

export interface ToolStatus {
  state: 'ok' | 'issue';
  note?: string;
  checkedAt: string;
}

export interface Tool {
  slug: string;
  name: string;
  creator: string;
  category: CategoryId;
  tags: string[];
  kind: ToolKind;
  /** One line, shown on cards (≤ 140 characters). */
  summary: string;
  /** 2–4 sentences for the detail page. */
  description: string;
  /** e.g. "Vision-language model · MoE" */
  modelType?: string;
  /** The fastest way to actually use the tool. */
  primary: ToolLink;
  links: ToolLink[];
  pricing: Pricing;
  pricingNote?: string;
  signup: Signup;
  signupNote?: string;
  openness: Openness;
  license?: string;
  api: 'yes' | 'no' | 'unknown';
  apiNote?: string;
  /** Steps. Lines that start with "$ " are shown as copyable commands. */
  usage: string[];
  limitations: string[];
  hf?: HfMeta;
  status?: ToolStatus;
  /** When the model/tool itself was released (e.g. Hugging Face repo creation date). */
  releasedAt?: string;
  verifiedAt: string;
  verifiedVia: string[];
  sources: string[];
  featured: boolean;
  published: boolean;
  addedAt: string;
  updatedAt?: string;
  thumbnailUrl?: string;
}

export interface Category {
  id: CategoryId;
  name: string;
  short: string;
  description: string;
  icon: string;
  order: number;
  visible: boolean;
}

export interface CategoryWithCount extends Category {
  count: number;
}
