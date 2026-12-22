// Drawing toolkit shared by every video. Everything is a pure function of time.
const INK = '#17132E', PAPER = '#FFF6E3', SUN = '#FFC533', CORAL = '#FF5B4C', AQUA = '#3FD8C7', VIOLET = '#7A5CFF', SKY = '#2A2F6B', WATER = '#58B9FF';
const DISPLAY = '"Bricolage"', MONO = '"JBMono"';
const { PI, sin, cos, min, max, abs, floor, sqrt, exp, log, hypot } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, b) => clamp((t - a) / (b - a || 1e-6));
const ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
const easeOut = k => 1 - (1 - k) ** 3;
const easeIn = k => k * k * k;
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;             // overshoot, for pop-ins
const pop = (t, a, d = .35) => t < a ? 0 : back(prog(t, a, a + d));
const hash = n => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
const mod = (a, n) => ((a % n) + n) % n;
const mix = (h1, h2, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(h1), b = p(h2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], clamp(k))))})`; };

// ---- timeline -------------------------------------------------------------
const beat = id => { const b = TL.beats.find(b => b.id === id); if (!b) throw new Error('no beat ' + id); return b; };
const norm = w => w.toLowerCase().replace(/[^a-z0-9]/g, '');
// time a word is spoken inside a beat; throws if the script changed under the scene
function cue(id, word, nth = 0) {
  const hits = TL.words.filter(w => w.b === id && norm(w.w) === norm(word));
  if (!hits[nth]) throw new Error(`cue "${word}" #${nth} not in beat ${id}`);
  return hits[nth].s;
}

// ---- primitives -----------------------------------------------------------
function at(c, x, y, fn, { s = 1, sx = 1, sy = 1, r = 0, a = 1 } = {}) {
  if (a <= 0 || s === 0) return;
  c.save(); c.translate(x, y); c.rotate(r); c.scale(s * sx, s * sy); c.globalAlpha *= clamp(a); fn(c); c.restore();
}
function shape(c, fill, stroke = INK, lw = 9) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke && lw) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
}
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); };
const oval = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, max(0, rx), max(0, ry), rot, 0, TAU); };
const box = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function line(c, pts, col = INK, lw = 9) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); shape(c, null, col, lw); }
function text(c, s, x, y, { size = 60, col = PAPER, font = DISPLAY, weight = 800, align = 'center', stroke = null, lw = 14, a = 1, scale = 1, r = 0 } = {}) {
  at(c, x, y, () => {
    c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.strokeText(s, 0, 0); }
    c.fillStyle = col; c.fillText(s, 0, 0);
  }, { s: scale, a, r });
}
// rounded label chip, width measured from the text
function chip(c, s, x, y, { size = 40, bg = INK, col = PAPER, scale = 1, font = DISPLAY, pad = 26, a = 1, r = 0 } = {}) {
  at(c, x, y, () => {
    c.font = `800 ${size}px ${font}`; const w = c.measureText(s).width + pad * 2, h = size * 1.55;
    box(c, -w / 2, -h / 2, w, h, h * .32); shape(c, bg, INK, 6); text(c, s, 0, size * .04, { size, col, font });
  }, { s: scale, a, r });
}
function arrow(c, x, y, len, { col = CORAL, w = 34, r = 0, a = 1 } = {}) {   // points down at r = 0
  if (abs(len) < 6) return;
  at(c, x, y, () => {
    const h = min(w * 1.7, len * .6); c.beginPath();
    c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.lineTo(w / 2, len - h); c.lineTo(w * 1.15, len - h); c.lineTo(0, len); c.lineTo(-w * 1.15, len - h); c.lineTo(-w / 2, len - h); c.closePath();
    shape(c, col, INK, 7);
  }, { r, a });
}
const fillBg = (c, top, bot) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, W, H); };

// ---- camera ---------------------------------------------------------------
function camera(c, { x = W / 2, y = H / 2, z = 1, shake = 0, t = 0, r = 0 }, fn) {
  c.save(); c.translate(W / 2 + shake * sin(t * 71), H / 2 + shake * cos(t * 83)); c.rotate(r + shake * .0006 * sin(t * 57)); c.scale(z, z); c.translate(-x, -y); fn(); c.restore();
}

// ---- weather --------------------------------------------------------------
function cloud(c, x, y, s = 1, col = PAPER, a = 1, lw = 9) {
  at(c, x, y, () => {
    // outline pass first, then a plain fill over it, so overlapping lobes read as one shape
    const lobes = () => { c.beginPath(); for (const [X, Y, R] of [[-106, 6, 56], [-28, -34, 78], [66, -12, 62], [120, 22, 42]]) { c.moveTo(X + R, Y); c.arc(X, Y, R, 0, TAU); } c.roundRect(-160, 4, 320, 60, 30); };
    if (lw) { lobes(); shape(c, INK, INK, lw * 2); }
    lobes(); shape(c, col, null);
  }, { s, a });
}
// rain field; `phase` is distance fallen in px so speed changes stay continuous
function rain(c, phase, { n = 90, len = 60, col = WATER, lw = 5, a = .8, floorY = H + 100 } = {}) {
  c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const depth = .55 + .45 * hash(i + 9), span = floorY + 400, x = hash(i) * W, y = mod(hash(i + 50) * span + phase * depth, span) - 200;
    if (y > floorY) continue;
    c.lineWidth = lw * depth; c.beginPath(); c.moveTo(x, y); c.lineTo(x, min(floorY, y + len * depth)); c.stroke();
  }
  c.restore();
}
function splash(c, x, y, k, { n = 11, size = 1, col = WATER } = {}) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < n; i++) {
    const an = PI + PI * (i + .5) / n, sp = (170 + 190 * hash(i + 3)) * size, px = x + cos(an) * sp * k, py = y + sin(an) * sp * k * 1.25 + 330 * size * k * k;
    circle(c, px, py, 17 * size * (1 - k) * (.6 + hash(i))); shape(c, col, INK, 4);
  }
  oval(c, x, y, 190 * size * easeOut(k), 34 * size * easeOut(k)); c.save(); c.globalAlpha *= 1 - k; shape(c, null, PAPER, 8); c.restore();
}

// ---- brand HUD: the variable switch ---------------------------------------
// on: 1 = ON … 0 = OFF. The one element that appears in every video.
function variableSwitch(c, x, y, name, on, { s = 1, a = 1 } = {}) {
  at(c, x, y, () => {
    c.font = `800 40px ${DISPLAY}`; const tw = c.measureText(name).width, w = tw + 214;
    box(c, -w / 2, -46, w, 92, 46); shape(c, INK, PAPER, 5);
    text(c, name, -w / 2 + 38, 2, { size: 40, align: 'left' });
    const tx = w / 2 - 146; box(c, tx, -30, 122, 60, 30); shape(c, mix(CORAL, AQUA, on), null);
    text(c, on > .5 ? 'ON' : 'OFF', tx + (on > .5 ? 38 : 86), 2, { size: 26, col: INK });
    circle(c, tx + lerp(30, 92, on), 0, 24); shape(c, PAPER, INK, 5);
  }, { s, a });
}

// ---- captions: 1-4 word groups, spoken word highlighted ---------------------
let groups = null;
function captions(c, t, { y = H * .735, size = W > H ? 58 : 78, maxChars = W > H ? 34 : 17 } = {}) {
  if (!groups) {
    groups = []; let g = null;
    TL.words.forEach((w, i) => {
      const prev = TL.words[i - 1];
      if (!g || prev.b !== w.b || /[.!?,]$/.test(prev.w) || (g.map(q => q.w).join(' ') + ' ' + w.w).length > maxChars) groups.push(g = []);
      g.push(w);
    });
  }
  const i = groups.findLastIndex(g => g[0].s <= t + .03); if (i < 0) return;
  const g = groups[i], endT = g.at(-1).e + .25; if (t > endT) return;
  c.font = `800 ${size}px ${DISPLAY}`;
  const sp = size * .26, ws = g.map(w => c.measureText(w.w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (g.length - 1);
  at(c, W / 2, y, () => {
    let x = -tot / 2;
    const each = fn => { x = -tot / 2; g.forEach((w, j) => { fn(w, x, ws[j]); x += ws[j] + sp; }); };
    each((w, x) => text(c, w.w, x, 0, { size, align: 'left', col: INK, stroke: INK, lw: size * .3 }));
    each((w, x) => text(c, w.w, x, 0, { size, align: 'left', col: t >= w.s - .03 && t < w.e + .02 ? SUN : PAPER }));
  }, { s: lerp(.86, 1, easeOut(prog(t, g[0].s - .03, g[0].s + .1))) });
}
function watermark(c, x = 60, y = H - 70) { at(c, x, y, () => { logoMark(c, 0, 0, 21); text(c, 'The Weird Variables', 36, 1, { size: 27, align: 'left', weight: 700, stroke: INK, lw: 7 }); }, { a: .7 }); }

// Diagonal colour wipe that covers the screen exactly on the cut into each listed beat
function wipes(c, t, ids, cols = [SUN, CORAL, VIOLET, AQUA], half = .17) {
  ids.forEach((id, i) => {
    const k = (t - beat(id).start) / half; if (abs(k) >= 1) return;
    const sk = H * .25, w = W + sk * 2, x = lerp(-w - sk, W + sk, (k + 1) / 2) - 0, col = cols[i % cols.length];
    for (const [dx, cc] of [[-46, INK], [0, col]]) { c.beginPath(); c.moveTo(x + sk + dx, -10); c.lineTo(x + sk + w - dx, -10); c.lineTo(x + w - sk - dx, H + 10); c.lineTo(x - sk + dx, H + 10); c.closePath(); c.fillStyle = cc; c.fill(); }
  });
}

// ---- registry -------------------------------------------------------------
const SCENES = [], STILLS = {};
// scene('beatId', draw(c, t, b)) — b = {start,end,dur}, t = global seconds
const scene = (id, draw) => SCENES.push({ ...beat(id), id, draw });
const still = (name, draw) => { STILLS[name] = draw; };
let overlay = null; const setOverlay = f => { overlay = f; };

const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d', { alpha: false });
const grab = type => cv.toDataURL(type || 'image/jpeg', .93).split(',')[1];
window.__frame = (t, type) => {
  ctx.reset(); ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const s = SCENES.findLast(s => t >= s.start) ?? SCENES[0];
  ctx.save(); s.draw(ctx, t, { ...s, dur: s.end - s.start }); ctx.restore();
  if (overlay) overlay(ctx, t, s.id);
  return grab(type);
};
window.__still = (name, args, type) => { ctx.reset(); ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); STILLS[name](ctx, args); return grab(type || 'image/png'); };
