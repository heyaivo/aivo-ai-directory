import { getCategory } from '@/lib/data';
import { OG_SIZE, renderOg } from '@/lib/og';

export const revalidate = 3600;

export async function generateImageMetadata({ params }: { params: { slug: string } }) {
  const cat = await getCategory(params.slug);
  if (!cat) return [];
  return [{ id: 'card', alt: `${cat.name} on aivo: ${cat.description}`, size: OG_SIZE, contentType: 'image/png' }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await getCategory(slug);
  if (!cat) return new Response('Not found', { status: 404 });
  return renderOg({
    eyebrow: 'Category',
    title: cat.name,
    body: cat.description,
    chips: [{ label: `${cat.count} ${cat.count === 1 ? 'tool' : 'tools'}`, tone: 'soft' }],
    foot: 'AI tools directory',
  });
}
