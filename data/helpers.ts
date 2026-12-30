import type { HfMeta, Tool, ToolLink } from '@/lib/types';

/** Date every seed entry was checked. */
export const CHECKED = '2026-12-16';

export const hfUrl = (id: string) => `https://huggingface.co/${id}`;
export const hfChatUrl = (id: string) => `https://huggingface.co/chat/models/${id}`;
export const spaceUrl = (id: string) => `https://huggingface.co/spaces/${id}`;
export const ghUrl = (repo: string) => `https://github.com/${repo}`;
export const orUrl = (id: string) => `https://openrouter.ai/${id}`;

export const SRC = {
  hfApi: 'Hugging Face API',
  hfSpaces: 'Hugging Face Spaces API (runtime status)',
  hfChat: 'HuggingChat model list',
  orApi: 'OpenRouter models API',
  github: 'GitHub repository (git + licence file)',
  docs: 'Official docs / pricing page',
  search: 'Web search of official and press sources',
} as const;

export const SOURCES = {
  hfInferencePricing: 'https://huggingface.co/docs/inference-providers/pricing',
  zeroGpu: 'https://huggingface.co/docs/hub/spaces-zerogpu',
  hfOllama: 'https://huggingface.co/docs/hub/ollama',
  orLimits: 'https://openrouter.ai/docs/api_reference/limits',
} as const;

type SeedInput = Omit<Tool, 'verifiedAt' | 'published' | 'featured' | 'addedAt' | 'sources' | 'tags' | 'links' | 'usage' | 'limitations'> &
  Partial<Pick<Tool, 'featured' | 'sources' | 'tags' | 'links' | 'usage' | 'limitations' | 'addedAt' | 'published'>>;

export function seed(t: SeedInput): Tool {
  return {
    featured: false,
    published: true,
    addedAt: CHECKED,
    verifiedAt: CHECKED,
    sources: [],
    tags: [],
    links: [],
    usage: [],
    limitations: [],
    ...t,
  };
}

/** Date the entries added from the 17 December 2026 list were checked. */
export const CHECKED_2 = '2026-12-17';

/** Date the entries added on 19 December 2026 were checked. */
export const CHECKED_3 = '2026-12-19';

/** Date the entries added on 20 December 2026 were checked. */
export const CHECKED_4 = '2026-12-20';

/** Date the entries added on 21 December 2026 were checked. */
export const CHECKED_5 = '2026-12-21';

/** Date the entries added on 22 December 2026 were checked. */
export const CHECKED_6 = '2026-12-22';

/** Date the entries added on 24 December 2026 were checked. */
export const CHECKED_7 = '2026-12-24';

/** Date the entries added on 26 December 2026 were checked. */
export const CHECKED_8 = '2026-12-26';

/** Date the entries added on 30 December 2026 were checked. */
export const CHECKED_9 = '2026-12-30';

/** seed() for entries added and checked on `date` (also stamps their Hugging Face and status checks). */
function seedOn(date: string, t: SeedInput): Tool {
  const tool = seed({ ...t, addedAt: date });
  return {
    ...tool,
    verifiedAt: date,
    ...(tool.hf ? { hf: { ...tool.hf, checkedAt: date } } : {}),
    ...(tool.status ? { status: { ...tool.status, checkedAt: date } } : {}),
  };
}

/** seed() for entries added and checked on CHECKED_2. */
export function seed2(t: SeedInput): Tool {
  return seedOn(CHECKED_2, t);
}

/** seed() for entries added and checked on CHECKED_3. */
export function seed3(t: SeedInput): Tool {
  return seedOn(CHECKED_3, t);
}

/** seed() for entries added and checked on CHECKED_4. */
export function seed4(t: SeedInput): Tool {
  return seedOn(CHECKED_4, t);
}

/** seed() for entries added and checked on CHECKED_5. */
export function seed5(t: SeedInput): Tool {
  return seedOn(CHECKED_5, t);
}

/** seed() for entries added and checked on CHECKED_6. */
export function seed6(t: SeedInput): Tool {
  return seedOn(CHECKED_6, t);
}

/** seed() for entries added and checked on CHECKED_7. */
export function seed7(t: SeedInput): Tool {
  return seedOn(CHECKED_7, t);
}

/** seed() for entries added and checked on CHECKED_8. */
export function seed8(t: SeedInput): Tool {
  return seedOn(CHECKED_8, t);
}

/** seed() for entries added and checked on CHECKED_9. */
export function seed9(t: SeedInput): Tool {
  return seedOn(CHECKED_9, t);
}

/** Limitation for sites we could only check through third-party listings. */
export const THIRD_PARTY_ONLY =
  'We could not open this site ourselves; these details come from third-party listings. Check it before paying or sharing personal data.';

/** Limitation for chat sites and apps that market themselves as uncensored. */
export const UNCENSORED_WARNING =
  'Uncensored: it may answer requests other assistants refuse, and it can be confidently wrong. You are responsible for how you use it and for following local laws.';

export function hfMeta(m: Omit<HfMeta, 'checkedAt'>): HfMeta {
  return { ...m, checkedAt: CHECKED };
}

export const link = (kind: ToolLink['kind'], label: string, url: string, note?: string): ToolLink =>
  note ? { kind, label, url, note } : { kind, label, url };

/** Standard "how to run a GGUF model" steps (commands verified against the HF + llama.cpp docs). */
export function ggufSteps(repo: string, opts: { singleFile?: boolean; sizeNote?: string } = {}): string[] {
  const steps = [
    opts.sizeNote ??
      'Pick a quantized file that fits your memory — as a rule of thumb you need a bit more free RAM/VRAM than the file size.',
  ];
  if (opts.singleFile) {
    steps.push('Install Ollama from ollama.com, then run:');
    steps.push(`$ ollama run hf.co/${repo}`);
  }
  steps.push(`${opts.singleFile ? 'Or with' : 'With'} llama.cpp (downloads the file and starts a local chat server):`);
  steps.push(`$ llama serve -hf ${repo}`);
  steps.push('KoboldCpp and Jan can also open the downloaded .gguf file.');
  return steps;
}

/** Steps for a model that is served through Hugging Face Inference Providers. */
export function hfRouterSteps(id: string): string[] {
  return [
    'Create a free Hugging Face account and an access token (Settings → Access Tokens).',
    'Call the OpenAI-compatible router (free monthly credits, then pay-as-you-go on PRO):',
    `$ curl https://router.huggingface.co/v1/chat/completions -H "Authorization: Bearer $HF_TOKEN" -H "Content-Type: application/json" -d '{"model":"${id}","messages":[{"role":"user","content":"Hello"}]}'`,
  ];
}

export function providerNote(providers: string[]): string {
  return `Served by ${providers.length} Hugging Face Inference Provider${providers.length === 1 ? '' : 's'} (${providers.join(', ')}).`;
}

export const UNCENSORED_LIMITS = [
  'Uncensored: it may answer requests that the original model refuses, and it can be confidently wrong. You are responsible for how you use it and for following local laws.',
  'Community build — not made, reviewed or endorsed by the original model creator.',
];
