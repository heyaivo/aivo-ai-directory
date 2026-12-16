import 'server-only';
import { ggufSteps, hfChatUrl, hfRouterSteps, hfUrl, orUrl, providerNote, SOURCES, spaceUrl, SRC, UNCENSORED_LIMITS } from '@/data/helpers';
import { formatCount } from './format';
import { HF_ID_RE, isDemoSpaceName, parseHfId } from './hf-ids';
import type { HfMeta, Tool, ToolLink } from './types';
import { slugify, todayIso } from './validate';

export { hfIdsOf, parseHfId } from './hf-ids';

/**
 * Builds draft entries from Hugging Face model repos for "Bulk add".
 * Every fact comes from a live API response: the HF model API, the Spaces runtime API,
 * HuggingChat's model list and OpenRouter's model list. Nothing is guessed. A demo link
 * is only added when a Space by the same publisher is named after the model and reports
 * RUNNING; other running Spaces are listed for the admin to check by hand. Drafts are saved
 * unpublished so an admin reviews the wording before anyone sees them.
 */

const HF = 'https://huggingface.co';
const TIMEOUT_MS = 12_000;

const HC_NOTE = 'HuggingChat needs a free Hugging Face account; free accounts get a small monthly usage credit.';

async function getJson<T>(url: string): Promise<{ status: number; data: T | null }> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'aivo-directory' }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
    if (!res.ok) return { status: res.status, data: null };
    return { status: res.status, data: (await res.json()) as T };
  } catch {
    return { status: 0, data: null };
  }
}

interface HfModelApi {
  id: string;
  author?: string;
  pipeline_tag?: string;
  library_name?: string;
  tags?: string[];
  gated?: false | 'auto' | 'manual';
  disabled?: boolean;
  private?: boolean;
  likes?: number;
  downloads?: number;
  createdAt?: string;
  cardData?: { license?: string | string[]; license_name?: string };
  safetensors?: { total?: number };
  siblings?: { rfilename: string }[];
  spaces?: string[];
  inferenceProviderMapping?: Record<string, { status?: string }>;
}

interface HfSpaceApi {
  id: string;
  author?: string;
  runtime?: { stage?: string };
}

/** Lists that are the same for every model in one import, fetched once. */
export interface ImportContext {
  huggingChat: Set<string> | null;
  openRouter: Map<string, string[]> | null;
}

export async function loadImportContext(): Promise<ImportContext> {
  const [hc, or] = await Promise.all([
    getJson<{ json?: { id: string; unlisted?: boolean }[] }>(`${HF}/chat/api/v2/models`),
    getJson<{ data?: { id: string; hugging_face_id?: string | null }[] }>('https://openrouter.ai/api/v1/models'),
  ]);
  const huggingChat = hc.data?.json ? new Set(hc.data.json.filter((m) => !m.unlisted).map((m) => m.id.toLowerCase())) : null;
  let openRouter: Map<string, string[]> | null = null;
  if (or.data?.data) {
    openRouter = new Map();
    for (const m of or.data.data) {
      if (!m.hugging_face_id) continue;
      const key = m.hugging_face_id.toLowerCase();
      openRouter.set(key, [...(openRouter.get(key) ?? []), m.id]);
    }
  }
  return { huggingChat, openRouter };
}

const PIPELINE_LABEL: Record<string, string> = {
  'text-generation': 'Text model',
  'image-text-to-text': 'Vision-language',
  'text-to-image': 'Text-to-image',
  'image-to-image': 'Image-to-image',
  'text-to-video': 'Text-to-video',
  'image-to-video': 'Image-to-video',
  'text-to-speech': 'Text-to-speech',
  'automatic-speech-recognition': 'Speech recognition',
  'text-to-audio': 'Text-to-audio',
  'feature-extraction': 'Embeddings',
  'sentence-similarity': 'Embeddings',
  'any-to-any': 'Multimodal',
};

const LICENSE_LABEL: Record<string, string> = {
  'apache-2.0': 'Apache-2.0',
  mit: 'MIT',
  'bsd-3-clause': 'BSD-3-Clause',
  'cc-by-4.0': 'CC BY 4.0',
  'cc-by-nc-4.0': 'CC BY-NC 4.0',
  'cc-by-sa-4.0': 'CC BY-SA 4.0',
  'gpl-3.0': 'GPL-3.0',
  'llama3.1': 'Llama 3.1 Community',
  'llama3.2': 'Llama 3.2 Community',
  'llama3.3': 'Llama 3.3 Community',
  gemma: 'Gemma Terms of Use',
  openrail: 'OpenRAIL',
  'openrail++': 'OpenRAIL++',
};

function licenseOf(m: HfModelApi): string | undefined {
  const raw = m.cardData?.license ?? m.tags?.find((t) => t.startsWith('license:'))?.slice(8);
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return undefined;
  if (value === 'other') return m.cardData?.license_name ? `Custom (${m.cardData.license_name})`.slice(0, 60) : 'Custom licence';
  return LICENSE_LABEL[value.toLowerCase()] ?? value.slice(0, 60);
}

function paramsOf(m: HfModelApi): string | undefined {
  const t = m.safetensors?.total;
  if (!t) return undefined;
  return t >= 1e9 ? `${(t / 1e9).toFixed(t >= 1e11 ? 0 : 1).replace(/\.0$/, '')}B` : `${Math.round(t / 1e6)}M`;
}

const prettyDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export interface DraftResult {
  input: string;
  id?: string;
  ok: boolean;
  error?: string;
  tool?: Tool;
  /** Plain-language facts the admin sees before adding. */
  facts?: string[];
}

/**
 * Fetches one repo and turns it into an unpublished draft.
 * `known` maps repo ids already in the directory (including the bin) to their tool name, so nothing is added twice.
 */
export async function buildModelDraft(
  input: string,
  category: string,
  ctx: ImportContext,
  takenSlugs: Set<string>,
  known: Map<string, string>,
): Promise<DraftResult> {
  const id = parseHfId(input);
  if (!id) return { input, ok: false, error: 'Not a Hugging Face model address. Use “owner/name” or a huggingface.co model link (not a Space or dataset).' };
  const duplicate = (repo: string) => {
    const name = known.get(repo.toLowerCase());
    return name ? { input, id: repo, ok: false, error: `Already in the directory as “${name}”.` } : null;
  };
  const early = duplicate(id);
  if (early) return early;

  const [main, prov] = await Promise.all([
    getJson<HfModelApi>(`${HF}/api/models/${id}`),
    getJson<HfModelApi>(`${HF}/api/models/${id}?expand[]=inferenceProviderMapping`),
  ]);
  if (main.status === 401 || main.status === 404) return { input, id, ok: false, error: 'Hugging Face says this model does not exist or is private.' };
  if (!main.data) return { input, id, ok: false, error: `Could not reach Hugging Face (status ${main.status || 'no response'}). Try again.` };
  const m = main.data;
  if (m.disabled || m.private) return { input, id, ok: false, error: 'This model is disabled or private on Hugging Face.' };

  const repoId = m.id;
  const late = duplicate(repoId);
  if (late) return late;
  const [owner, repoName] = repoId.split('/');
  const lower = repoId.toLowerCase();
  const today = todayIso();
  const gated = m.gated === 'auto' || m.gated === 'manual' ? m.gated : false;
  const gguf = (m.siblings ?? []).some((s) => s.rfilename.toLowerCase().endsWith('.gguf'));
  const providers = Object.entries(prov.data?.inferenceProviderMapping ?? {})
    .filter(([, v]) => v?.status === 'live')
    .map(([k]) => k)
    .sort();
  const inHuggingChat = ctx.huggingChat?.has(lower) ?? false;
  const orIds = ctx.openRouter?.get(lower) ?? [];
  const orFree = orIds.find((x) => x.endsWith(':free'));
  const orPaid = orIds.find((x) => !x.endsWith(':free'));

  // Official demo: a Space from the same publisher, named after this model, that is running right now.
  // Other running Spaces by the publisher may be training or evaluation tools, so they are only shown to the admin.
  const sameOwner = (m.spaces ?? []).filter((s) => s.split('/')[0].toLowerCase() === owner.toLowerCase());
  const named = sameOwner.filter((s) => isDemoSpaceName(s, repoName)).slice(0, 3);
  const others = sameOwner.filter((s) => !named.includes(s)).slice(0, 3);
  const checked = [...named, ...others];
  const spaceChecks = await Promise.all(checked.map((s) => getJson<HfSpaceApi>(`${HF}/api/spaces/${s}?expand[]=runtime`)));
  const running = new Set(checked.filter((_, i) => spaceChecks[i].data?.runtime?.stage === 'RUNNING'));
  const runningSpaces = named.filter((s) => running.has(s));
  const otherRunning = others.filter((s) => running.has(s));

  const pipeline = m.pipeline_tag;
  const typeLabel = (pipeline && PIPELINE_LABEL[pipeline]) || 'AI model';
  const params = paramsOf(m);
  const license = licenseOf(m);
  const released = m.createdAt ? m.createdAt.slice(0, 10) : undefined;
  const likes = m.likes ?? 0;
  const downloads = m.downloads ?? 0;
  const uncensored = category === 'uncensored-models';
  const hasApi = providers.length > 0 || orIds.length > 0;
  const hasDemo = inHuggingChat || runningSpaces.length > 0;

  let slug = slugify(repoName) || slugify(repoId);
  if (takenSlugs.has(slug)) slug = slugify(`${repoName}-${owner}`);
  if (takenSlugs.has(slug)) return { input, id: repoId, ok: false, error: `The page address /tools/${slug} is already used. Add it by hand with another address.` };

  const primary: ToolLink = inHuggingChat
    ? { kind: 'demo', label: 'Chat with it in HuggingChat', url: hfChatUrl(repoId), note: HC_NOTE }
    : runningSpaces.length
      ? { kind: 'demo', label: 'Try the official demo Space', url: spaceUrl(runningSpaces[0]) }
      : { kind: 'model', label: gguf ? 'Download on Hugging Face' : 'View on Hugging Face', url: hfUrl(repoId) };

  const links: ToolLink[] = [];
  if (primary.kind !== 'model') links.push({ kind: 'model', label: 'Model page on Hugging Face', url: hfUrl(repoId) });
  for (const s of runningSpaces) if (spaceUrl(s) !== primary.url) links.push({ kind: 'demo', label: `Demo Space: ${s}`, url: spaceUrl(s) });
  if (providers.length) links.push({ kind: 'api', label: 'API via Hugging Face Inference Providers', url: 'https://huggingface.co/docs/inference-providers' });
  if (orFree) links.push({ kind: 'api', label: `Free on OpenRouter (${orFree.split('/')[1]})`, url: orUrl(orFree) });
  if (orPaid) links.push({ kind: 'api', label: 'On OpenRouter', url: orUrl(orPaid) });

  const usage: string[] = [];
  if (inHuggingChat) usage.push('Quickest: open it in HuggingChat (free Hugging Face account).');
  else if (runningSpaces.length) usage.push('Quickest: open the official demo Space in your browser (it may queue when busy).');
  if (gguf) usage.push(...ggufSteps(repoId));
  if (providers.length) usage.push(...hfRouterSteps(repoId));
  if (!gguf && !providers.length) {
    usage.push('Read the model card on Hugging Face for the recommended way to run it.');
    usage.push('Download the files with the Hugging Face CLI (install it with pip install -U huggingface_hub):');
    usage.push(`$ hf download ${repoId}`);
  }

  const limitations: string[] = [];
  if (uncensored) limitations.push(...UNCENSORED_LIMITS);
  if (gated) limitations.push('Gated: you must sign in to Hugging Face and accept the licence before you can download it.');
  if (!hasDemo && !hasApi) limitations.push('No online demo or hosted API was found: the model page only hosts files, so you need your own hardware to run it.');

  const accessSentence = inHuggingChat
    ? 'You can chat with it in HuggingChat.'
    : runningSpaces.length
      ? 'The publisher runs an online demo Space for it.'
      : hasApi
        ? 'It has no online demo, but it can be called through an API.'
        : 'There is no online demo; the Hugging Face page hosts the model files.';
  const description = [
    `${repoId} is ${/^[AEIOU]/.test(typeLabel) ? 'an' : 'a'} ${typeLabel.toLowerCase()} model published by ${owner} on Hugging Face${released ? ` on ${prettyDate(released)}` : ''}.`,
    license ? `It is released under the ${license} licence.` : 'Check the model card for its licence.',
    accessSentence,
    `When we checked it had ${formatCount(likes)} likes and ${formatCount(downloads)} downloads in the last 30 days.`,
  ].join(' ');

  const summaryParts = [`${typeLabel} model from ${owner}`];
  if (params) summaryParts.push(`${params} parameters`);
  if (gguf) summaryParts.push('GGUF files for local use');
  else if (inHuggingChat) summaryParts.push('try it in HuggingChat');
  else if (runningSpaces.length) summaryParts.push('online demo');
  const summary = `${summaryParts.join(' · ')}.`.slice(0, 140);

  const hf: HfMeta = { id: repoId, likes, downloads, gated, checkedAt: today };
  if (params) hf.params = params;
  if (pipeline) hf.pipeline = pipeline;
  if (gguf) hf.gguf = true;
  if (providers.length) hf.providers = providers;

  const tags = [owner.toLowerCase().slice(0, 30)];
  if (gguf) tags.push('gguf', 'local');
  if (uncensored) tags.push('uncensored');
  if (pipeline === 'image-text-to-text') tags.push('vision');

  const tool: Tool = {
    slug,
    name: repoName.slice(0, 80),
    creator: (uncensored ? `${owner} (community)` : owner).slice(0, 80),
    category,
    tags: Array.from(new Set(tags)),
    kind: 'model',
    summary,
    description,
    modelType: `${typeLabel}${params ? ` · ${params}` : ''}`.slice(0, 60),
    primary,
    links,
    pricing: 'free',
    pricingNote: hasApi ? 'Weights are free to download. Hosted API use is billed by the provider.' : 'Free download.',
    signup: gated ? 'required' : inHuggingChat ? 'optional' : 'none',
    openness: 'open-weights',
    api: hasApi ? 'yes' : 'no',
    apiNote: providers.length ? providerNote(providers) : orIds.length ? 'Available through OpenRouter.' : 'No hosted API found — run it locally.',
    usage,
    limitations,
    hf,
    status: { state: 'ok', note: inHuggingChat ? 'Live in HuggingChat' : runningSpaces.length ? 'Official demo Space running' : 'Public on Hugging Face', checkedAt: today },
    verifiedAt: today,
    verifiedVia: [
      SRC.hfApi,
      ...(checked.length ? [SRC.hfSpaces] : []),
      ...(inHuggingChat ? [SRC.hfChat] : []),
      ...(orIds.length ? [SRC.orApi] : []),
    ],
    sources: [hfUrl(repoId), ...(providers.length ? [SOURCES.hfInferencePricing] : []), ...runningSpaces.map(spaceUrl)],
    featured: false,
    published: false,
    addedAt: today,
  };
  if (gated) tool.signupNote = gated === 'manual' ? 'The publisher must approve your access request on Hugging Face.' : 'Downloading needs a Hugging Face account and accepting the licence.';
  else if (inHuggingChat) tool.signupNote = 'Not needed to download; HuggingChat needs a free Hugging Face account.';
  if (license) tool.license = license;
  if (released) tool.releasedAt = released;

  const facts = [
    `${formatCount(likes)} likes · ${formatCount(downloads)} downloads (30 days)`,
    license ? `Licence: ${license}` : 'Licence: not stated',
    gated ? `Gated (${gated === 'manual' ? 'publisher approves access' : 'accept licence'})` : 'Not gated',
    inHuggingChat ? 'In HuggingChat' : 'Not in HuggingChat',
    runningSpaces.length
      ? `Official demo Space running (${runningSpaces.length})`
      : named.length
        ? 'Demo Space found, but it is not running'
        : 'No demo Space named after this model',
    providers.length ? `API: ${providers.length} HF provider${providers.length === 1 ? '' : 's'}` : 'No HF Inference Provider',
    orIds.length ? `On OpenRouter${orFree ? ' (free variant)' : ''}` : 'Not on OpenRouter',
    gguf ? 'Has GGUF files' : 'No GGUF files',
  ];
  if (otherRunning.length) {
    facts.push(`Other running Spaces by ${owner} use this model (not added as demos — open them and add one by hand only if it really is a demo): ${otherRunning.join(', ')}`);
  }
  if (!ctx.huggingChat) facts.push('Could not load the HuggingChat list — check it by hand.');
  if (!ctx.openRouter) facts.push('Could not load the OpenRouter list — check it by hand.');
  return { input, id: repoId, ok: true, tool, facts };
}

/** Fresh likes, downloads and provider list for a model already in the directory. */
export async function fetchHfStats(repoId: string): Promise<Pick<HfMeta, 'likes' | 'downloads' | 'providers' | 'gated'> | null> {
  if (!HF_ID_RE.test(repoId)) return null;
  const [main, prov] = await Promise.all([
    getJson<HfModelApi>(`${HF}/api/models/${repoId}`),
    getJson<HfModelApi>(`${HF}/api/models/${repoId}?expand[]=inferenceProviderMapping`),
  ]);
  if (!main.data) return null;
  const providers = Object.entries(prov.data?.inferenceProviderMapping ?? {})
    .filter(([, v]) => v?.status === 'live')
    .map(([k]) => k)
    .sort();
  const gated = main.data.gated === 'auto' || main.data.gated === 'manual' ? main.data.gated : false;
  return { likes: main.data.likes ?? 0, downloads: main.data.downloads ?? 0, providers, gated };
}
