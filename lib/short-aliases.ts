/**
 * Short links: `/<code>` opens the tool page `/tools/<slug>`, e.g. /zword or /claudeultra.
 * Every built-in tool's slug works as its code. Tools with a long slug also get a shorter
 * alias here, which is the link the share buttons use.
 *
 * Posted links have to keep working: never remove an alias or point it at another tool.
 * tests/shortlinks.test.mts checks that every alias opens a real tool and clashes with nothing.
 */
export const SHORT_ALIASES: Record<string, string> = {
  claudeultra: 'claude-for-open-source',
  locallyuncensored: 'locally-uncensored',
  qwenflashnext: 'qwen3-8-flash-next-abliterated-mrfakename',
  deepseekuncensored: 'deepseek-v4-1-flash-uncensored-dealignai',
  deepseekheretic: 'deepseek-v4-pro-qwen3-5-9b-heretic',
  deepseekflash: 'deepseek-v4-1-flash',
  inklinguncensored: 'inkling-2-mini-uncensored-atomicchat',
  qwen4uncensored: 'qwen4-35b-a3b-uncensored-atomicchat',
  qwen36uncensored: 'qwen3-6-35b-a3b-uncensored-hauhaucs',
  qwen9buncensored: 'qwen3-5-9b-uncensored-hauhaucs',
  qwen27babliterated: 'qwen3-8-27b-abliterated-huihui',
  glmuncensored: 'glm-5-3-flash-uncensored-orcarouter',
  glmabliterated: 'glm-5-3-flash-abliterated-huihui',
  hy4uncensored: 'hy4-flash-uncensored-philbert440',
  gemma4uncensored: 'gemma-4-e4b-uncensored-hauhaucs',
  gemma3abliterated: 'gemma-3-27b-it-abliterated',
  neuraldaredevil: 'neuraldaredevil-8b-abliterated',
  dolphinvenice: 'dolphin-mistral-24b-venice',
  dolphin3: 'dolphin-3-llama-3-1-8b',
  llama70b: 'llama-3-3-70b-instruct',
  abliterated: 'hugging-face-abliterated-models',
  uncensoredapis: 'awesome-uncensored-ai-apis',
  agentplatforms: 'awesome-ai-agent-platforms',
  curatedtools: 'curated-ai-image-video-tools',
  hfproviders: 'hf-inference-providers',
  hftrending: 'hugging-face-trending',
  hfspaces: 'hugging-face-spaces',
  openrouterfree: 'openrouter-free-models',
  mistralapi: 'mistral-api-experiment',
  workersai: 'cloudflare-workers-ai',
  instagramskill: 'instagram-agent-skill',
  aiforthat: 'theres-an-ai-for-that',
  sd35: 'stable-diffusion-3-5',
  flux3klein: 'flux-3-image-klein',
  kritaai: 'krita-ai-diffusion',
  luma: 'luma-dream-machine',
  acemusic: 'ace-music-v1-flash',
  mscopilot: 'microsoft-copilot',
  remotejobs: 'backdoor-ai',
  nolimitai: 'nolimitai-uncensored',
  uncensoredprompts: 'nolimitai-uncensored',
  spotify: 'spotify-premium',
};

/**
 * First-level paths the site already uses: pages, admin, API, media and metadata routes.
 * A short code can never be one of these, so a short link never hides a real page.
 */
export const RESERVED_PATHS: ReadonlySet<string> = new Set([
  'about',
  'admin',
  'api',
  'apple-icon',
  'categories',
  'category',
  'favicon.ico',
  'icon',
  'icon2',
  'library',
  'media',
  'opengraph-image',
  'privacy',
  'robots.txt',
  'sitemap.xml',
  'tools',
  'twitter-image',
]);
