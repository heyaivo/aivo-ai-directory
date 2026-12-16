import type { Tool } from './types';

/**
 * Pure helpers for Hugging Face repo ids (no network, no Next imports) so they can be unit-tested.
 */

export const HF_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/;

/** Accepts "owner/name", "https://huggingface.co/owner/name" (any sub-page) or "hf.co/owner/name". */
export function parseHfId(input: string): string | null {
  let s = input.trim();
  s = s.replace(/^https?:\/\//i, '').replace(/^(www\.)?(huggingface\.co|hf\.co)\//i, '');
  s = s.split(/[?#]/)[0];
  const parts = s.split('/').filter(Boolean);
  if (parts[0] === 'spaces' || parts[0] === 'datasets' || parts[0] === 'chat' || parts[0] === 'docs') return null;
  if (parts[0] === 'models') parts.shift();
  if (parts.length < 2) return null;
  const id = `${parts[0]}/${parts[1]}`;
  return HF_ID_RE.test(id) ? id : null;
}

/** The Hugging Face repos a tool is about (its own model, not models it merely links to), lowercased. */
export function hfIdsOf(tool: Pick<Tool, 'hf' | 'primary'>): string[] {
  const ids = new Set<string>();
  if (tool.hf?.id) ids.add(tool.hf.id.toLowerCase());
  const m = tool.primary.url.match(/^https:\/\/huggingface\.co\/(?:chat\/models\/)?([^/?#]+\/[^/?#]+)\/?$/);
  if (m && !/^(spaces|datasets|docs|chat|blog)\//.test(m[1])) ids.add(m[1].toLowerCase());
  return [...ids];
}

const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Space names that point at tools around a model rather than a place to try it. */
const NOT_A_DEMO = /(train|fine-?tun|distil|leaderboard|eval|benchmark|arena|quantiz|convert|template|dataset|annotat|label|merge)/i;

/**
 * A Space only counts as a model's demo when the Space's own name contains the model's full name
 * (ignoring case and punctuation) and does not look like a training, evaluation or conversion tool.
 * This deliberately misses some real demos with other names: those are listed for the admin to check
 * by hand, because calling a training tool a "demo" would mislead visitors.
 */
export function isDemoSpaceName(spaceId: string, modelRepoName: string): boolean {
  const name = spaceId.split('/')[1] ?? '';
  const key = alnum(modelRepoName);
  return key.length >= 3 && alnum(name).includes(key) && !NOT_A_DEMO.test(name);
}
