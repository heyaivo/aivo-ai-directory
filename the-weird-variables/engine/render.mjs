// Deterministic renderer: every frame is a pure function of time, drawn on <canvas>,
// so tabs can render separate ranges in parallel and the result is identical each run.
//   node engine/render.mjs video <job.json>    job: {scene,timeline,width,height,fps,duration,workers,crf,out}
//   node engine/render.mjs still <job.json>    job: {scene,timeline,width,height,stills:[{t|fn,args,out,width,height}]}
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const [mode, jobFile] = process.argv.slice(2);
const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
const timeline = job.timeline ? JSON.parse(fs.readFileSync(job.timeline, 'utf8')) : { beats: [], words: [], duration: 1 };

// Fonts ship with the repo (OFL) so renders look the same on every machine.
const FONTS = [['Bricolage', '700', 'bricolage-grotesque-latin-700-normal'], ['Bricolage', '800', 'bricolage-grotesque-latin-800-normal'], ['JBMono', '100 900', 'jetbrains-mono-latin-700-normal']]
  .map(([n, w, f]) => [n, w, fs.readFileSync(path.join(here, `../assets/fonts/${f}.woff2`), 'base64')]);

const browser = await chromium.launch();

async function openPage(w, h) {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent('<!doctype html><meta charset=utf-8><canvas id=c></canvas>');
  await page.evaluate(fonts => Promise.all(fonts.map(async ([name, weight, b64]) => {
    const f = new FontFace(name, `url(data:font/woff2;base64,${b64})`, { weight }); await f.load(); document.fonts.add(f);
  })), FONTS);
  await page.addScriptTag({ content: `window.TL=${JSON.stringify(timeline)};window.W=${w};window.H=${h};` });
  for (const f of ['lib.js', 'characters.js']) await page.addScriptTag({ path: path.join(here, f) });
  await page.addScriptTag({ path: job.scene });
  if (errors.length) throw new Error('scene error: ' + errors.join('; '));
  return { page, errors };
}

async function segment(i, from, to) {
  const { page, errors } = await openPage(job.width, job.height);
  const out = `${job.out}.part${i}.mp4`;
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(job.fps), '-i', '-',
    '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '1', '-crf', String(job.crf ?? 18),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = once(ff, 'close');
  for (let f = from; f < to; f++) {
    const b64 = await page.evaluate(t => window.__frame(t), f / job.fps);
    if (errors.length) throw new Error(`frame ${f}: ${errors[0]}`);
    if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await closed;
  if (code) throw new Error('ffmpeg exited ' + code);
  await page.close();
  return out;
}

try {
  if (mode === 'video') {
    const total = Math.round(job.duration * job.fps), n = Math.max(1, job.workers ?? 4);
    const cuts = Array.from({ length: n + 1 }, (_, i) => Math.round(total * i / n));
    const parts = await Promise.all(cuts.slice(0, -1).map((a, i) => segment(i, a, cuts[i + 1])));
    const list = job.out + '.txt';
    fs.writeFileSync(list, parts.map(p => `file '${path.resolve(p)}'`).join('\n'));
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', job.out], { stdio: 'inherit' });
    const [code] = await once(ff, 'close');
    if (code) throw new Error('concat failed');
    for (const p of [...parts, list]) fs.unlinkSync(p);
    console.log(JSON.stringify({ frames: total, out: job.out }));
  } else {
    for (const s of job.stills) {
      const { page, errors } = await openPage(s.width ?? job.width, s.height ?? job.height);
      const b64 = await page.evaluate(s => s.fn ? window.__still(s.fn, s.args ?? {}, s.type) : window.__frame(s.t, s.type), s);
      if (errors.length) throw new Error(`${s.out}: ${errors[0]}`);
      fs.writeFileSync(s.out, Buffer.from(b64, 'base64'));
      await page.close();
    }
  }
} finally { await browser.close(); }
