/**
 * Links shared from the first version of the site looked like `/dolphin-3-8b`.
 * They keep working: each old address points to the closest verified page.
 * Used by next.config.ts (paths like /dolphin-3-8b) and by HashRedirect (old links like /#dolphin-3-8b).
 */
export const LEGACY_REDIRECTS: Record<string, string> = {
  'venice-uncensored-free-api': '/tools/dolphin-mistral-24b-venice',
  'ai-horde-api': '/tools/ai-horde',
  'venice-chat': '/tools/venice',
  'koboldai-lite': '/tools/koboldcpp',
  'perchance-ai-chat': '/category/chat-platforms',
  'abliterated-spaces': '/category/uncensored-models',
  'dolphin-3-8b': '/tools/dolphin-3-llama-3-1-8b',
  'hermes-3-8b': '/category/uncensored-models',
  'qwen3-8b-abliterated': '/category/uncensored-models',
  'deepseek-r1-14b-abliterated': '/category/uncensored-models',
  'gemma-3-12b-abliterated': '/tools/gemma-3-27b-it-abliterated',
  'neuraldaredevil-8b': '/tools/neuraldaredevil-8b-abliterated',
  'dolphin-mistral-24b-venice': '/tools/dolphin-mistral-24b-venice',
  'llama-3-3-70b-abliterated': '/category/uncensored-models',
  comfyui: '/tools/comfyui',
  forge: '/tools/forge',
  fooocus: '/tools/fooocus',
  chroma: '/category/image-generation',
  'flux-1-schnell': '/tools/flux-1-schnell',
  'sdxl-checkpoints': '/category/image-generation',
  civitai: '/tools/civitai',
  'artbot-ai-horde': '/tools/ai-horde',
  'draw-things': '/category/image-generation',
  featherless: '/category/apis-infrastructure',
  'venice-api': '/tools/venice',
  'hermes-3-70b-api': '/category/free-apis',
};
