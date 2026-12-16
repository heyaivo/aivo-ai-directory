// Unit tests for the catalogue rules. Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hfIdsOf, isDemoSpaceName, parseHfId } from '../lib/hf-ids';
import { isHttpsUrl, isValidDate, slugify, validateTool } from '../lib/validate';

const CATEGORIES = ['chat-platforms', 'open-source-models'];

/** A complete, valid entry; each test breaks one rule. */
const good = () => ({
  slug: 'example-tool',
  name: 'Example Tool',
  creator: 'Example Lab',
  category: 'chat-platforms',
  kind: 'web-app',
  tags: ['chat'],
  summary: 'A short, factual summary of the tool.',
  description: 'A longer description of what the tool does and how people use it, written from its official pages.',
  primary: { kind: 'app', label: 'Open it', url: 'https://example.com' },
  links: [{ kind: 'docs', label: 'Docs', url: 'https://example.com/docs' }],
  pricing: 'freemium',
  pricingNote: 'Free plan with limits.',
  signup: 'required',
  openness: 'proprietary',
  api: 'no',
  usage: ['Open the site and sign up.'],
  limitations: [],
  verifiedAt: '2026-12-16',
  verifiedVia: ['Official docs / pricing page'],
  sources: ['https://example.com/pricing'],
});

test('parseHfId accepts model ids and model links only', () => {
  assert.equal(parseHfId('Qwen/Qwen3-8B'), 'Qwen/Qwen3-8B');
  assert.equal(parseHfId('https://huggingface.co/Qwen/Qwen3-8B/tree/main'), 'Qwen/Qwen3-8B');
  assert.equal(parseHfId('hf.co/Qwen/Qwen3-8B?x=1'), 'Qwen/Qwen3-8B');
  assert.equal(parseHfId('https://huggingface.co/models/Qwen/Qwen3-8B'), 'Qwen/Qwen3-8B');
  assert.equal(parseHfId('https://huggingface.co/spaces/owner/demo'), null, 'a Space is not a model');
  assert.equal(parseHfId('https://huggingface.co/datasets/owner/data'), null, 'a dataset is not a model');
  assert.equal(parseHfId('just-a-name'), null);
  assert.equal(parseHfId('owner/name with spaces'), null);
});

test('hfIdsOf finds the model a tool is about, not Spaces it links to', () => {
  assert.deepEqual(hfIdsOf({ hf: { id: 'Org/Model', likes: 0, downloads: 0, checkedAt: '2026-12-16' }, primary: { kind: 'model', label: 'x', url: 'https://huggingface.co/Org/Model' } }), ['org/model']);
  assert.deepEqual(hfIdsOf({ primary: { kind: 'demo', label: 'x', url: 'https://huggingface.co/chat/models/Org/Chat-Model' } }), ['org/chat-model']);
  assert.deepEqual(hfIdsOf({ primary: { kind: 'demo', label: 'x', url: 'https://huggingface.co/spaces/Org/Demo' } }), []);
});

test('a Space only counts as a demo when it is named after the model', () => {
  assert.equal(isDemoSpaceName('black-forest-labs/FLUX.1-schnell', 'FLUX.1-schnell'), true);
  assert.equal(isDemoSpaceName('HuggingFaceTB/SmolLM3-3B-WebGPU', 'SmolLM3-3B'), true);
  // The real case that prompted the rule: a training tool by the same publisher.
  assert.equal(isDemoSpaceName('HuggingFaceTB/trl-distillation-trainer', 'SmolLM3-3B'), false);
  assert.equal(isDemoSpaceName('Org/Model-7B-finetune', 'Model-7B'), false, 'training tools are not demos');
  assert.equal(isDemoSpaceName('Org/Model-7B-leaderboard', 'Model-7B'), false, 'leaderboards are not demos');
  assert.equal(isDemoSpaceName('Org/Model', 'Model-7B'), false, 'a shorter family name is not enough');
  assert.equal(isDemoSpaceName('Org/ab', 'ab'), false, 'too short to match safely');
});

test('a valid entry passes and comes back cleaned', () => {
  const { tool, errors } = validateTool({ ...good(), name: '  Example Tool  ', extra: 'dropped' }, { categories: CATEGORIES });
  assert.deepEqual(errors, {});
  assert.ok(tool);
  assert.equal(tool.name, 'Example Tool');
  assert.equal('extra' in tool, false);
  assert.equal(tool.published, false, 'new entries are drafts unless published is set');
});

test('“Free” needs a note saying what is free', () => {
  const { tool, errors } = validateTool({ ...good(), pricing: 'free', pricingNote: '' }, { categories: CATEGORIES });
  assert.equal(tool, null);
  assert.match(errors.pricingNote, /before labelling it Free/);
});

test('links must be full https addresses and not repeated', () => {
  let r = validateTool({ ...good(), primary: { kind: 'app', label: 'Open', url: 'http://example.com' } }, { categories: CATEGORIES });
  assert.ok(r.errors['primary.url']);
  r = validateTool({ ...good(), links: [{ kind: 'docs', label: 'Again', url: 'https://example.com/' }] }, { categories: CATEGORIES });
  assert.match(r.errors['links.0.url'], /already listed/);
  r = validateTool({ ...good(), links: [{ kind: 'nonsense', label: 'x', url: 'https://example.org' }] }, { categories: CATEGORIES });
  assert.ok(r.errors['links.0.kind']);
});

test('every entry needs a source, a check method and a way to start', () => {
  const r = validateTool({ ...good(), sources: [], verifiedVia: [], usage: [] }, { categories: CATEGORIES });
  assert.ok(r.errors.sources);
  assert.ok(r.errors.verifiedVia);
  assert.ok(r.errors.usage);
  const bad = validateTool({ ...good(), sources: ['example.com/pricing'] }, { categories: CATEGORIES });
  assert.match(bad.errors.sources, /not a full https/);
});

test('categories, dates and thumbnails are checked', () => {
  assert.ok(validateTool({ ...good(), category: 'made-up' }, { categories: CATEGORIES }).errors.category);
  assert.ok(validateTool({ ...good(), verifiedAt: '2026-02-30' }, { categories: CATEGORIES }).errors.verifiedAt);
  assert.ok(validateTool({ ...good(), thumbnailUrl: 'https://other.site/logo.png' }, { categories: CATEGORIES }).errors.thumbnailUrl);
  assert.deepEqual(validateTool({ ...good(), thumbnailUrl: '/media/0123456789abcdef01234567' }, { categories: CATEGORIES }).errors, {});
});

test('helpers', () => {
  assert.equal(slugify('Qwen4 35B-A3B (GGUF)'), 'qwen4-35b-a3b-gguf');
  assert.equal(isHttpsUrl('https://user:pw@example.com'), false);
  assert.equal(isHttpsUrl('https://localhost'), false);
  assert.equal(isValidDate('2026-12-16'), true);
  assert.equal(isValidDate('2026-13-01'), false);
});
