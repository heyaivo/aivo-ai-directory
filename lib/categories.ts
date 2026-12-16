import type { Category, CategoryId } from './types';

export const CATEGORIES: Category[] = [
  {
    id: 'uncensored-models',
    name: 'Uncensored AI Models',
    short: 'Uncensored',
    description:
      'Community versions of open models with refusals removed ("abliterated" or fine-tuned). Mostly for running on your own computer.',
    icon: 'Unlock',
    order: 1,
    visible: true,
  },
  {
    id: 'open-source-models',
    name: 'Open-source AI Models',
    short: 'Open models',
    description:
      'Official open-weight releases from the labs that train them, with direct Hugging Face links and where to try them online.',
    icon: 'Boxes',
    order: 2,
    visible: true,
  },
  {
    id: 'chat-platforms',
    name: 'AI Chat Platforms',
    short: 'Chat',
    description: 'Websites and apps where you can chat with AI models right now.',
    icon: 'MessagesSquare',
    order: 3,
    visible: true,
  },
  {
    id: 'image-generation',
    name: 'AI Image Generation',
    short: 'Images',
    description: 'Text-to-image models with free online demos, local image apps and image platforms.',
    icon: 'Image',
    order: 4,
    visible: true,
  },
  {
    id: 'video-generation',
    name: 'AI Video Generation',
    short: 'Video',
    description: 'Open video models you can try in the browser, and hosted video generators.',
    icon: 'Clapperboard',
    order: 5,
    visible: true,
  },
  {
    id: 'agents-automation',
    name: 'AI Agents & Automation',
    short: 'Agents',
    description: 'Build AI workflows and agents — most of these are open source and can be self-hosted.',
    icon: 'Workflow',
    order: 6,
    visible: true,
  },
  {
    id: 'apis-infrastructure',
    name: 'AI APIs & Infrastructure',
    short: 'APIs & infra',
    description: 'Model APIs, routers and the software that runs models on your own hardware.',
    icon: 'Server',
    order: 7,
    visible: true,
  },
  {
    id: 'free-apis',
    name: 'Free AI APIs',
    short: 'Free APIs',
    description: 'APIs with a real free tier or free models. Limits are listed where the provider publishes them.',
    icon: 'KeyRound',
    order: 8,
    visible: true,
  },
  {
    id: 'developer-tools',
    name: 'AI Developer Tools',
    short: 'Dev tools',
    description: 'Coding assistants, AI code editors and command-line agents.',
    icon: 'SquareTerminal',
    order: 9,
    visible: true,
  },
  {
    id: 'productivity',
    name: 'AI Productivity Tools',
    short: 'Productivity',
    description: 'AI for slides, notes and meetings.',
    icon: 'ListChecks',
    order: 10,
    visible: true,
  },
  {
    id: 'research',
    name: 'AI Research Tools',
    short: 'Research',
    description: 'Answer engines and tools for searching and reading research papers.',
    icon: 'Microscope',
    order: 11,
    visible: true,
  },
  {
    id: 'creator-tools',
    name: 'AI Creator Tools',
    short: 'Creators',
    description: 'Voice, music and design tools for creators — hosted apps and open models.',
    icon: 'AudioLines',
    order: 12,
    visible: true,
  },
];

export const CATEGORY_BY_ID: Record<CategoryId, Category> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;

export function isCategoryId(value: string): value is CategoryId {
  return value in CATEGORY_BY_ID;
}
