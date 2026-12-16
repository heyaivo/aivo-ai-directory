/** Small formatting helpers for the admin screens. */

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 45) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function daysSince(date: string, now = Date.now()): number {
  return Math.floor((now - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000);
}

const ACTIONS: Record<string, string> = {
  'seed.import': 'imported the verified tool list',
  'tool.create': 'added',
  'tool.update': 'edited',
  'tool.flags': 'changed visibility of',
  'tool.trash': 'moved to the bin',
  'tool.restore': 'restored',
  'category.create': 'added category',
  'category.update': 'edited category',
  'category.delete': 'deleted category',
  'media.upload': 'uploaded an image',
  'admin.sign-in': 'signed in',
};

export function describeAction(action: string): string {
  return ACTIONS[action] ?? action;
}
