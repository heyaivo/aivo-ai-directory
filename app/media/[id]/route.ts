import { hasDatabase } from '@/lib/db';
import { getMedia } from '@/lib/store';

/** Thumbnails uploaded in the admin. The id is a hash of the file, so it can be cached for good. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id) || !hasDatabase()) return new Response('Not found', { status: 404 });
  const media = await getMedia(id);
  if (!media) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(media.bytes), {
    headers: {
      'Content-Type': media.mime,
      'Content-Length': String(media.bytes.byteLength),
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}
