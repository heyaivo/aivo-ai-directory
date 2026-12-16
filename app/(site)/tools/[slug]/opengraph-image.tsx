import { BADGED_OPENNESS, PRICING_TONE } from '@/components/Badges';
import { getCategories, getTool } from '@/lib/data';
import { KIND_LABEL, OPENNESS_LABEL, PRICING_LABEL, SIGNUP_LABEL, formatDate } from '@/lib/format';
import { OG_SIZE, type OgChip, renderOg } from '@/lib/og';

export const revalidate = 3600;

/** One share image per tool, described for screen readers with the tool's own summary. */
export async function generateImageMetadata({ params }: { params: { slug: string } }) {
  const tool = await getTool(params.slug);
  if (!tool) return [];
  return [{ id: 'card', alt: `${tool.name} on aivo: ${tool.summary}`, size: OG_SIZE, contentType: 'image/png' }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [tool, cats] = await Promise.all([getTool(slug), getCategories()]);
  if (!tool) return new Response('Not found', { status: 404 });

  // The same badges the tool's card and page show, nothing more.
  const chips: OgChip[] = [{ label: PRICING_LABEL[tool.pricing], tone: PRICING_TONE[tool.pricing] }];
  if (tool.signup === 'none') chips.push({ label: SIGNUP_LABEL.none, tone: 'ok' });
  if (BADGED_OPENNESS.includes(tool.openness)) chips.push({ label: OPENNESS_LABEL[tool.openness], tone: 'soft' });

  const cat = cats.find((c) => c.id === tool.category);
  return renderOg({
    eyebrow: [cat?.name, tool.modelType ?? KIND_LABEL[tool.kind]].filter(Boolean).join(' · '),
    title: tool.name,
    body: tool.summary,
    chips,
    foot: `Checked ${formatDate(tool.verifiedAt)}`,
  });
}
