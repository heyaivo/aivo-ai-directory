import type { Tool } from '@/lib/types';
import { AGENTS, CHAT, CREATOR_APPS, DEV, DIRECTORIES, FREE_APIS, INFRA, PRODUCTIVITY, RESEARCH } from './apps';
import { CREATOR_MODELS, IMAGE, VIDEO } from './media';
import { OPEN_MODELS, UNCENSORED } from './models';
import { OFFERS } from './offers';

/**
 * Every verified entry that ships with the site.
 * Once a database is connected, these are imported into it once and the database becomes the source of truth.
 */
export const SEED_TOOLS: Tool[] = [
  ...UNCENSORED,
  ...OPEN_MODELS,
  ...CHAT,
  ...IMAGE,
  ...VIDEO,
  ...AGENTS,
  ...INFRA,
  ...FREE_APIS,
  ...DEV,
  ...PRODUCTIVITY,
  ...RESEARCH,
  ...CREATOR_MODELS,
  ...CREATOR_APPS,
  ...DIRECTORIES,
  ...OFFERS,
];

// Fail the build if two entries share a slug.
const seen = new Set<string>();
for (const tool of SEED_TOOLS) {
  if (seen.has(tool.slug)) throw new Error(`Duplicate tool slug in seed data: ${tool.slug}`);
  seen.add(tool.slug);
}
