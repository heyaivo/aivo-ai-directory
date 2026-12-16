import { renderMark } from '@/lib/og';

/** A PNG next to icon.svg: Android uses it for home-screen shortcuts. */
export const size = { width: 192, height: 192 };
export const contentType = 'image/png';

export default function Icon() {
  return renderMark(192, { rounded: true });
}
