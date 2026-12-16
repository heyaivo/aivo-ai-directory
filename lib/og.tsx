import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { clip } from '@/lib/format';
import { SITE, siteUrl } from '@/lib/site';

/**
 * Share images (Open Graph; X uses them too) in the site's own look: dark surface, serif titles,
 * the same badges and labels as the pages. Only facts already shown on the page appear here.
 */

export const OG_SIZE = { width: 1200, height: 630 };

const C = {
  bg: '#0b0b0d',
  text: '#f3f1ec',
  text2: '#b4b1aa',
  text3: '#8a867f',
  line: 'rgba(255, 255, 255, 0.12)',
  accent: '#ff7a4d',
};

export type OgTone = 'ok' | 'soft' | 'muted' | 'info' | 'warn' | 'accent';

/** Same colours as the .badge-* classes in globals.css. */
const TONES: Record<OgTone, { color: string; borderColor: string; background: string }> = {
  ok: { color: '#57d68d', borderColor: 'rgba(87, 214, 141, 0.3)', background: 'rgba(87, 214, 141, 0.09)' },
  soft: { color: C.text, borderColor: C.line, background: 'rgba(255, 255, 255, 0.04)' },
  muted: { color: C.text3, borderColor: C.line, background: 'rgba(255, 255, 255, 0.02)' },
  info: { color: '#8fb4ff', borderColor: 'rgba(143, 180, 255, 0.3)', background: 'rgba(143, 180, 255, 0.09)' },
  warn: { color: '#f2c14e', borderColor: 'rgba(242, 193, 78, 0.3)', background: 'rgba(242, 193, 78, 0.09)' },
  accent: { color: '#ff9670', borderColor: 'rgba(255, 122, 77, 0.34)', background: 'rgba(255, 122, 77, 0.1)' },
};

/* Fonts ship with the site (assets/fonts, SIL Open Font License), so no request leaves the server. */
const FONT_FILES = [
  { name: 'Geist', file: 'Geist-Regular.ttf', weight: 400, style: 'normal' },
  { name: 'Geist', file: 'Geist-SemiBold.ttf', weight: 600, style: 'normal' },
  { name: 'Instrument Serif', file: 'InstrumentSerif-Regular.ttf', weight: 400, style: 'normal' },
  { name: 'Instrument Serif', file: 'InstrumentSerif-Italic.ttf', weight: 400, style: 'italic' },
] as const;

type LoadedFont = { name: string; data: Buffer; weight: 400 | 600; style: 'normal' | 'italic' };
let fontsPromise: Promise<LoadedFont[]> | undefined;

function loadFonts(): Promise<LoadedFont[]> {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async (f) => ({
      name: f.name,
      data: await readFile(join(process.cwd(), 'assets', 'fonts', f.file)),
      weight: f.weight,
      style: f.style,
    })),
  ).catch((err) => {
    fontsPromise = undefined;
    throw err;
  });
  return fontsPromise;
}

function titleSize(title: string): number {
  if (title.length <= 16) return 104;
  if (title.length <= 26) return 84;
  if (title.length <= 40) return 68;
  return 56;
}

export interface OgChip {
  label: string;
  tone: OgTone;
}

export async function renderOg({
  eyebrow,
  title,
  body,
  chips = [],
  foot,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  chips?: OgChip[];
  foot?: string;
}): Promise<ImageResponse> {
  const fonts = await loadFonts();
  const host = new URL(siteUrl()).host;
  const heading = clip(title, 70);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '60px 72px 52px',
          backgroundColor: C.bg,
          backgroundImage: 'radial-gradient(circle at 100% 0%, rgba(255, 122, 77, 0.11), rgba(255, 122, 77, 0) 46%)',
          color: C.text,
          fontFamily: 'Geist',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 50 }}>
            <span>aivo</span>
            <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: C.accent, marginLeft: 5, marginBottom: 11 }} />
          </div>
          <div style={{ display: 'flex', fontSize: 24, color: C.text3 }}>@{SITE.xHandle}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flexGrow: 1 }}>
          {eyebrow ? <div style={{ display: 'flex', fontSize: 26, color: C.text2, marginBottom: 12 }}>{clip(eyebrow, 70)}</div> : null}
          <div style={{ display: 'flex', fontFamily: 'Instrument Serif', fontSize: titleSize(heading), lineHeight: 1.04 }}>{heading}</div>
          {body ? (
            <div style={{ display: 'flex', fontSize: 29, lineHeight: 1.42, color: C.text2, marginTop: 20, maxWidth: 1000 }}>{clip(body, 150)}</div>
          ) : null}
          {chips.length ? (
            <div style={{ display: 'flex', marginTop: 28 }}>
              {chips.map((chip) => (
                <div
                  key={chip.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    height: 46,
                    padding: '0 18px',
                    marginRight: 12,
                    borderRadius: 12,
                    border: `1.5px solid ${TONES[chip.tone].borderColor}`,
                    backgroundColor: TONES[chip.tone].background,
                    color: TONES[chip.tone].color,
                    fontSize: 23,
                    fontWeight: 600,
                  }}
                >
                  {chip.label}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: 20,
            borderTop: `1px solid ${C.line}`,
            fontSize: 22,
            color: C.text3,
          }}
        >
          <span>{host}</span>
          {foot ? <span>{foot}</span> : null}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}

/**
 * The app mark (as in app/icon.svg) as a PNG, for home-screen icons. `rounded` gives transparent
 * corners like the SVG; iOS applies its own mask, so its icon is drawn square.
 */
export async function renderMark(px: number, { rounded }: { rounded: boolean }): Promise<ImageResponse> {
  const fonts = await loadFonts();
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: C.bg,
          borderRadius: rounded ? Math.round(px / 4) : 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: Math.round(px * 0.06) }}>
          <span style={{ fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: Math.round(px * 0.7), lineHeight: 1, color: C.text }}>a</span>
          <span
            style={{
              width: Math.round(px * 0.13),
              height: Math.round(px * 0.13),
              borderRadius: 999,
              backgroundColor: C.accent,
              marginLeft: Math.round(px * 0.03),
              marginBottom: Math.round(px * 0.13),
            }}
          />
        </div>
      </div>
    ),
    { width: px, height: px, fonts },
  );
}
