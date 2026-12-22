// Scenes for "What if rain fell with no air drag?" Numbers match calc.py.
const VT = 8.716, G = 9.81, ALT = 2000, VF = sqrt(2 * G * ALT), TF = sqrt(2 * ALT / G);
const fallDrag = s => VT * VT / G * log(Math.cosh(min(G * s / VT, 700)));
const fallFree = s => min(ALT, G * s * s / 2);
const HUD = [W / 2, 215];
const storm = (c, dark = 0) => fillBg(c, mix('#2A2F6B', '#17132E', dark), mix('#5C6BC7', '#2A2F6B', dark));
const ground = (c, y, col = '#6C4FD8') => { box(c, -60, y, W + 120, H - y + 200, 0); shape(c, col, INK, 10); for (let i = 0; i < 9; i++) line(c, [[i * 140 - 20, y + 50 + 40 * hash(i)], [i * 140 + 50, y + 50 + 40 * hash(i)]], 'rgba(23,19,46,.35)', 9); };
const toggleKick = (t, t0) => 1 + .25 * exp(-9 * max(0, t - t0)) * (t > t0);

// The dive shared by the hook and the frozen moment after it.
function dive(c, t, end) {
  const T = min(t, end), arrive = ease(prog(T, end - 1.5, end)), v = 2600;
  storm(c, .15);
  camera(c, { shake: t < end ? 7 : 0, t, z: lerp(1.0, 1.0, arrive) }, () => {
    for (let i = 0; i < 9; i++) { const d = .4 + .6 * hash(i + 2), span = H + 900; cloud(c, hash(i + 11) * W, H + 300 - mod(hash(i) * span + T * v * d * .75, span), 1.1 * d + .5, mix('#8C97E8', '#FFF6E3', d), .85); }
    for (let i = 0; i < 46; i++) { const span = H + 700, y = H + 200 - mod(hash(i + 70) * span + T * v * 1.7, span), x = hash(i + 33) * W; line(c, [[x, y], [x, y + 190 + 160 * hash(i)]], 'rgba(255,246,227,.5)', 5); }
    const gy = lerp(H + 900, 1560, arrive); ground(c, gy);
    vari(c, 540, gy + 30, { s: 1.05, t: T, mood: 'shock', look: [0, -1], left: [-170, -330], right: [170, -330] });
    const dy = lerp(760, gy - 590, arrive), r = lerp(215, 120, arrive);
    for (let i = -4; i <= 4; i++) line(c, [[540 + i * r * .27, dy - r * (1.05 - .02 * i * i)], [540 + i * r * .27, dy - r * (1.9 + .8 * hash(i + 9 + floor(T * 30)))]], i % 2 ? PAPER : WATER, 10);
    drop(c, 540, dy, r, { face: 'angry', t: T, wob: 1, look: [0, 1] });
  });
}
const speedTag = (c, t, t0, y = 420) => {
  const k = pop(t, t0, .3); if (!k) return;
  text(c, '443 mph', W / 2, y, { size: 170, scale: k, col: SUN, stroke: INK, lw: 34 });
  text(c, '713 km/h', W / 2, y + 122, { size: 64, scale: k, stroke: INK, lw: 20 });
};

scene('hook', (c, t, b) => { dive(c, t, b.end); speedTag(c, t, -.2); });

scene('switch', (c, t, b) => {
  dive(c, t, b.start); c.fillStyle = `rgba(23,19,46,${.66 * prog(t, b.start, b.start + .25)})`; c.fillRect(0, 0, W, H);
  const flip = cue('switch', 'switched') + .2, on = 1 - ease(prog(t, flip, flip + .16)), k = pop(t, b.start + .15, .4), fly = ease(prog(t, b.end - .35, b.end));
  at(c, W / 2, lerp(840, HUD[1], fly), () => {
    const sh = 14 * exp(-8 * max(0, t - flip)) * (t > flip) * sin(t * 90);
    variableSwitch(c, sh, 0, 'AIR DRAG', on, { s: lerp(1.75, 1, fly) });
    if (t > flip) for (let i = 0; i < 12; i++) { const q = prog(t, flip, flip + .4), a = i / 12 * TAU; if (q < 1) line(c, [[cos(a) * (330 + 160 * q), sin(a) * (120 + 120 * q)], [cos(a) * (370 + 220 * q), sin(a) * (150 + 170 * q)]], SUN, 12 * (1 - q)); }
  }, { s: k });
  text(c, 'one change', W / 2, 640, { size: 74, a: pop(t, cue('switch', 'one'), .2) * (1 - fly) });
});

scene('normal', (c, t, b) => {
  storm(c); const p = prog(t, b.start, b.end), sway = 24 * sin(t * 1.7);
  for (let i = 0; i < 6; i++) cloud(c, hash(i + 4) * W, H + 200 - mod(hash(i) * 2300 + t * 130, 2300), .8 + .5 * hash(i + 8), '#8C97E8', .55);
  // altitude ruler with the true constant-speed position
  line(c, [[120, 480], [120, 1240]], PAPER, 8); for (let i = 0; i <= 4; i++) line(c, [[100, 480 + i * 190], [140, 480 + i * 190]], PAPER, 8);
  text(c, '2 km', 120, 430, { size: 42 }); text(c, '0', 120, 1290, { size: 42 });
  drop(c, 120, lerp(480, 1240, p), 27, { flat: 1 });
  const tG = cue('normal', 'gravity'), tA = cue('normal', 'pushes'), tV = cue('normal', 'twenty');
  const x = 580 + sway, y = 830, aIn = easeOut(prog(t, tA, tA + .6));
  // air streaming around the drop
  c.save(); c.globalAlpha = .25 + .6 * aIn;
  for (let i = -5; i <= 5; i++) { if (!i) continue; c.beginPath(); for (let k = 0; k <= 26; k++) { const yy = 520 + k * 25, q = exp(-(((yy - y) / 190) ** 2)), xx = x + i * 52 + Math.sign(i) * q * (225 - abs(i) * 30); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.setLineDash([70, 46]); c.lineDashOffset = -t * -420; shape(c, null, AQUA, 9); }
  c.restore();
  arrow(c, x, y + 105, 250 * easeOut(prog(t, tG, tG + .5)), { col: CORAL, w: 54 });
  arrow(c, x, y - 150, 250 * aIn, { col: AQUA, w: 54, r: PI });
  drop(c, x, y, 165, { flat: 1, face: t > tV ? 'calm' : 'happy', t, wob: 1 });
  chip(c, 'gravity', x + 210, y + 270, { bg: CORAL, col: INK, scale: pop(t, tG + .15) }); chip(c, 'air drag', x + 210, y - 320, { bg: AQUA, col: INK, scale: pop(t, tA + .15) });
  const sec = floor(p * 230); chip(c, `${floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, 880, 420, { size: 58, font: MONO, scale: pop(t, b.start + .2) });
  if (t > tV - .1) text(c, '20 mph, tops', x, 1190, { size: 92, col: SUN, stroke: INK, lw: 24, scale: pop(t, tV - .1) });
  variableSwitch(c, ...HUD, 'AIR DRAG', ease(prog(t, b.start, b.start + .25)), { s: toggleKick(t, b.start) });
});

scene('race', (c, t, b) => {
  const land = cue('race', 'twenty') + .1, sim = TF * prog(t, b.start + .5, land), hit = t > land, sh = hit ? 26 * exp(-5 * (t - land)) : 0;
  storm(c, .1); const top = 420, bot = 1240, Y = d => lerp(top, bot, d / ALT);
  camera(c, { shake: sh, t }, () => {
    c.fillStyle = 'rgba(63,216,199,.14)'; c.fillRect(-60, 0, W / 2 + 60, H); c.fillStyle = 'rgba(255,91,76,.16)'; c.fillRect(W / 2, 0, W / 2 + 60, H);
    ground(c, bot + 34); line(c, [[W / 2, 330], [W / 2, bot + 34]], PAPER, 6);
    for (let i = 0; i <= 4; i++) { const yy = Y(i * 500); line(c, [[W / 2 - 22, yy], [W / 2 + 22, yy]], PAPER, 6); if (i < 4) chip(c, `${(2 - i * .5)} km`, W / 2, yy, { size: 28 }); }
    const yl = Y(fallDrag(sim)), yr = Y(fallFree(sim)), v = G * sim;
    drop(c, 250, yl, 66, { flat: 1, face: 'happy', t, wob: 1, look: hit ? [1, 1] : [0, 1] });
    if (!hit) { for (const i of [-1, 0, 1]) line(c, [[830 + i * 34, yr - 70], [830 + i * 34, yr - 70 - v * 1.6]], i ? WATER : PAPER, 11); drop(c, 830, yr, 66, { face: 'angry', t, wob: 1 }); }
    else { oval(c, 830, bot + 44, 150 * easeOut(prog(t, land, land + .2)), 26); shape(c, INK, null); splash(c, 830, bot + 30, prog(t, land, land + .9), { size: 1.25, n: 17 }); }
    if (hit) { chip(c, `still ${((ALT - fallDrag(TF)) / 1000).toFixed(1)} km up`, 250, yl + 130, { size: 40, bg: AQUA, col: INK, scale: pop(t, land + .35) }); text(c, '20 s', 830, 960, { size: 170, col: SUN, stroke: INK, lw: 32, scale: pop(t, land + .05) }); }
    chip(c, 'drag on', 250, 345, { bg: AQUA, col: INK }); chip(c, 'drag off', 830, 345, { bg: CORAL, col: INK });
  });
  chip(c, `${sim.toFixed(1)} s`, ...HUD, { size: 60, font: MONO });
  if (hit) { c.fillStyle = `rgba(255,246,227,${.7 * (1 - prog(t, land, land + .16))})`; c.fillRect(0, 0, W, H); }
});

scene('energy', (c, t, b) => {
  fillBg(c, '#17132E', '#2A2F6B'); const t0 = cue('energy', 'five') - .15, N = 517, cols = 22, k = ease(prog(t, t0, t0 + 1.0)), shown = max(1, Math.round(N * k)), g = 37;
  const x0 = W / 2 - (cols - 1) * g / 2, z = lerp(5.5, 1, k), y0 = 430;
  camera(c, { x: lerp(x0, W / 2, k), y: lerp(y0, 900, k) + 0, z, shake: k > 0 && k < 1 ? 5 : 0, t }, () => {
    const oy = k < 1 ? lerp(y0 - 10, 0, k) * 0 : 0;
    for (let i = 0; i < shown; i++) { const x = x0 + (i % cols) * g, y = y0 + oy + floor(i / cols) * g, a = shown - i < 30 && k < 1 ? .6 : 1; circle(c, x, y, 14 * a); shape(c, i ? (hash(i) > .5 ? CORAL : '#FF8A5C') : AQUA, null); }
  });
  text(c, 'one normal raindrop', W / 2, 740, { size: 64, col: AQUA, a: 1 - prog(t, t0, t0 + .15) });
  text(c, `×${shown}`, W / 2, 285, { size: 170, col: SUN, stroke: INK, lw: 30, a: prog(t, t0, t0 + .1), scale: 1 + .12 * exp(-7 * max(0, t - t0 - 1)) * (k === 1) });
  text(c, 'impact energy per drop', W / 2, 382, { size: 42, a: prog(t, t0 + .9, t0 + 1.2) });
}); 

scene('drizzle', (c, t, b) => {
  const off = cue('drizzle', 'with'), land = cue('drizzle', 'same') + .15, isOff = t >= off; storm(c, isOff ? .3 : 0);
  const D = [.5, 1, 2, 3, 5], R = [16, 26, 44, 62, 88], X = [110, 245, 425, 645, 895], top = 400, bot = 1190;
  const sh = t > land ? 24 * exp(-6 * (t - land)) : 0;
  camera(c, { shake: sh, t }, () => {
    rain(c, isOff ? t * 3400 : t * 330, { n: 60, len: isOff ? 230 : 26, a: .3 }); ground(c, bot + 40);
    D.forEach((d, i) => {
      const v = 9.65 - 10.3 * exp(-.6 * d); let y;
      if (!isOff) { y = top + mod((t - b.start) * v * 62 + i * 150, bot - top); if (y > bot - 26) splash(c, X[i], bot + 30, .3, { size: R[i] / 90 }); drop(c, X[i], y, R[i], { flat: clamp(d / 4), face: i > 1 ? 'happy' : 'none', t, wob: 1 }); }
      else {
        const q = prog(t, off + .3, land); y = lerp(top, bot, q * q);
        if (t < land) { line(c, [[X[i], y - R[i]], [X[i], y - R[i] - 260 * q]], WATER, max(6, R[i] * .3)); drop(c, X[i], y, R[i], { face: i > 1 ? 'angry' : 'none', t }); }
        else splash(c, X[i], bot + 30, prog(t, land, land + .8), { size: .35 + R[i] / 100 });
      }
      chip(c, `${d} mm`, X[i], bot + 105, { size: 30, pad: 14 });
    });
    if (isOff) { const q = prog(t, off + .3, land), y = lerp(top, bot, q * q); if (t < land) { c.setLineDash([26, 20]); line(c, [[30, y], [W - 30, y]], SUN, 7); c.setLineDash([]); } }
  });
  if (t > land) text(c, 'all 443 mph', W / 2, 760, { size: 130, col: SUN, stroke: INK, lw: 30, scale: pop(t, land) });
  variableSwitch(c, ...HUD, 'AIR DRAG', 1 - ease(prog(t, off, off + .16)), { s: toggleKick(t, off) });
});

scene('blade', (c, t, b) => {
  fillBg(c, '#3B437F', '#7E8BD8'); const zoomT = cue('blade', 'eats'), k = ease(prog(t, zoomT - .5, zoomT + .1)), spin = t * 7;
  if (k < 1) camera(c, { x: lerp(540, 800, k), y: lerp(820, 640, k), z: lerp(1, 4.2, k), t, shake: 4 }, () => {
    circle(c, 540, 820, 455); shape(c, '#C9CEE8', INK, 14); circle(c, 540, 820, 395); shape(c, '#2B2850', INK, 10);
    for (let i = 0; i < 18; i++) at(c, 540, 820, () => { c.beginPath(); c.moveTo(-22, -90); c.quadraticCurveTo(-70, -250, -30, -385); c.lineTo(44, -380); c.quadraticCurveTo(10, -240, 26, -90); c.closePath(); shape(c, mix('#9AA2CC', '#E4E7F7', hash(i)), INK, 6); }, { r: spin + i / 18 * TAU });
    circle(c, 540, 820, 98); shape(c, SUN, INK, 10); at(c, 540, 820, () => { c.beginPath(); c.arc(0, 0, 52, 0, PI * 1.2); shape(c, null, INK, 14); }, { r: spin });
    for (let i = 0; i < 26; i++) { const q = mod(hash(i) + t * 1.9, 1), a = hash(i + 7) * TAU, R = lerp(820, 120 + 260 * hash(i + 3), q); drop(c, 540 + cos(a) * R, 820 + sin(a) * R, lerp(34, 7, q)); }
  });
  if (k > 0) { // leading edge close-up
    c.save(); c.globalAlpha = prog(k, .55, 1); fillBg(c, '#2A2F6B', '#5C6BC7'); const wear = prog(t, zoomT, b.end), ex = yy => { const n = (yy - 330) / 30; let d = 0; for (let j = 0; j < 16; j++) { const cy = 420 + j * 58 + 20 * hash(j), dep = (34 + 70 * hash(j + 4)) * clamp(wear * 2.2 - hash(j + 8)); d += dep * exp(-(((yy - cy) / (20 + 14 * hash(j + 2))) ** 2)); } return 470 + .00026 * (yy - 830) ** 2 + d; };
    c.beginPath(); c.moveTo(W + 60, 240); for (let y = 300; y <= 1360; y += 7) c.lineTo(ex(y), y); c.lineTo(W + 60, 1420); c.closePath(); const g = c.createLinearGradient(430, 0, W, 0); g.addColorStop(0, '#F2F4FF'); g.addColorStop(.35, '#AEB6DC'); g.addColorStop(1, '#6D74A8'); shape(c, g, INK, 12);
    for (let i = 0; i < 9; i++) { const ph = t * 3.1 + hash(i) * 5, q = mod(ph, 1), n = floor(ph), y = 440 + 780 * hash(i * 7 + n), X = ex(y); if (q < .55) { const x = lerp(-80, X - 24, q / .55); line(c, [[x - 150, y], [x - 24, y]], PAPER, 8); drop(c, x, y, 30); } else { const e = (q - .55) / .45; for (let j = 0; j < 5; j++) { const a = PI * (.62 + .19 * j), R = 190 * easeOut(e); circle(c, X + cos(a) * R, y + sin(a) * R, 13 * (1 - e)); shape(c, j % 2 ? WATER : '#E4E7F7', INK, 4); } } }
    chip(c, 'titanium fan blade', 740, 395, { bg: PAPER, col: INK, size: 44 }); chip(c, 'time-lapse', 200, 395, { size: 34 });
    c.restore();
  }
  chip(c, 'rain at 200–400 m/s', ...HUD, { size: 50, bg: SUN, col: INK, scale: pop(t, b.start + .3) });
});

scene('injector', (c, t, b) => {
  fillBg(c, '#1F1A40', '#3B437F'); const fire = cue('injector', 'push'), on = t > fire, k = easeOut(prog(t, fire, fire + .35)), y0 = 930;
  const layers = [[y0, '#FFB99A', 'skin'], [y0 + 120, '#FF8F7D', ''], [y0 + 250, '#FFD98A', '']];
  layers.forEach(([y, col], i) => { c.beginPath(); c.moveTo(-40, H); for (let x = -40; x <= W + 40; x += 20) c.lineTo(x, y + 9 * sin(x * .013 + i * 2) + (i ? 0 : 26 * k * exp(-(((x - 540) / 60) ** 2)))); c.lineTo(W + 40, H); c.closePath(); shape(c, col, INK, 9); });
  if (on) { // bolus spreading under the surface
    const q = easeOut(prog(t, fire + .1, fire + 1.6)); c.save(); c.globalAlpha = .85; for (let i = 0; i < 13; i++) { const a = PI * i / 12; oval(c, 540 + cos(a) * 170 * q, y0 + 190 + sin(a) * 105 * q, 50 * q + 6, 34 * q + 6); shape(c, AQUA, null); } c.restore();
    line(c, [[540, 770], [540, lerp(770, y0 + 210, k)]], INK, 26); line(c, [[540, 770], [540, lerp(770, y0 + 210, k)]], AQUA, 13);
  }
  const rec = on ? -22 * exp(-7 * (t - fire)) : 0, iny = lerp(-500, 0, easeOut(prog(t, b.start, b.start + .5))) + rec;
  at(c, 540, iny, () => { box(c, -95, 360, 190, 300, 34); shape(c, PAPER, INK, 11); box(c, -62, 410, 124, 180, 16); shape(c, '#2B2850', INK, 7); const f = on ? 1 - k : 1; box(c, -50, 422 + 156 * (1 - f), 100, 156 * f, 8); shape(c, AQUA, null); c.beginPath(); c.moveTo(-56, 660); c.lineTo(56, 660); c.lineTo(20, 770); c.lineTo(-20, 770); c.closePath(); shape(c, SUN, INK, 10); box(c, -130, 324, 260, 50, 20); shape(c, CORAL, INK, 10); });
  text(c, 'no needle', 800, 560, { size: 56, a: prog(t, b.start + .5, b.start + .8) }); 
  const tb = cue('injector', 'jets'), q = easeOut(prog(t, tb, tb + .6)), q2 = easeOut(prog(t, tb + .5, tb + 1.2));
  if (t > tb - .1) at(c, 0, 0, () => { box(c, 60, 1180, W - 120, 176, 30); shape(c, INK, PAPER, 5); box(c, 90, 1204, 440 * q, 54, 14); shape(c, AQUA, null); box(c, 90, 1278, 871 * q2, 54, 14); shape(c, CORAL, null); text(c, 'injector 100+ m/s', 108, 1232, { size: 38, col: INK, align: 'left', a: q }); text(c, 'our raindrop 198 m/s', 108, 1306, { size: 38, col: INK, align: 'left', a: q2 }); });
});

scene('umbrella', (c, t, b) => {
  const go = cue('umbrella', 'wouldnt'), k = prog(t, go, go + 1.1), q = prog(t, cue('umbrella', 'hard'), cue('umbrella', 'but') - .1), gy = 1270; storm(c, .25);
  camera(c, { shake: 5 + 12 * (k > 0 && k < 1), t, z: lerp(1, 1.1, ease(prog(t, b.start, b.end))), y: 940 }, () => {
    rain(c, t * 4200, { n: 80, len: 300, a: .55, floorY: gy }); for (let i = 0; i < 10; i++) splash(c, hash(i) * W, gy, mod(t * 2.6 + hash(i + 5), 1), { size: .3, n: 5 });
    ground(c, gy); vari(c, 540, gy + 50, { s: 1.15, t, mood: k > 0 ? 'shock' : q > 0 && q < 1 ? 'worried' : 'calm', look: k > 0 ? [0, -1] : [sin(t * 1.6) * .8, -.3], right: [120, -260], left: q > 0 && q < 1 ? [-190, -290] : [-150, -170] });
    umbrella(c, 678, gy - 250, { s: 1.12, holes: k, r: .05 * sin(t * 13) * (.3 + k), bg: '#4A56A8' });
    if (k > 0 && k < 1) for (let i = 0; i < 9; i++) { const e = clamp(k * 9 - i); if (e > 0 && e < 1) { line(c, [[430 + 430 * hash(i * 3 + 1), 300], [430 + 430 * hash(i * 3 + 1), 620 + 700 * e]], PAPER, 9); } }
  });
  if (q > 0 && q < 1) for (const [i, x] of [250, 540, 830].entries()) text(c, '?', x, 440 + 16 * sin(t * 4 + i), { size: 170, col: SUN, stroke: INK, lw: 28, scale: pop(t, cue('umbrella', 'hard') + i * .12), r: .15 * (i - 1) });
  variableSwitch(c, ...HUD, 'AIR DRAG', 0); chip(c, 'cartoon, not a test result', W / 2, 310, { size: 30, a: .9 });
});

scene('payoff', (c, t, b) => {
  const flip = cue('payoff', 'thank'), k = ease(prog(t, flip, flip + .16)), calm = ease(prog(t, flip, flip + .9)), gy = 1270;
  fillBg(c, mix('#232858', '#4E8FE0', calm), mix('#4A56A8', '#FFD9A0', calm));
  const s = max(0, t - flip), phase = min(t, flip) * 4200 + (s > 0 ? 160 * s + 1300 * (1 - exp(-3 * s)) : 0);
  at(c, 850, lerp(760, 520, calm), () => { for (let i = 0; i < 12; i++) line(c, [[cos(i / 12 * TAU + t * .3) * 150, sin(i / 12 * TAU + t * .3) * 150], [cos(i / 12 * TAU + t * .3) * 195, sin(i / 12 * TAU + t * .3) * 195]], SUN, 18); circle(c, 0, 0, 115); shape(c, SUN, INK, 10); }, { a: calm });
  if (calm < 1) rain(c, phase, { n: 80, len: lerp(300, 30, calm), a: .55 * (1 - calm), floorY: gy });
  cloud(c, 240, 430 + 8 * sin(t), 1.35, PAPER, calm);
  ground(c, gy, mix('#6C4FD8', '#58C48B', calm));
  // every drop now rides on its own cushion of air
  if (calm > 0) for (let i = 0; i < 9; i++) { const x = 80 + 115 * i + 26 * sin(t * 1.4 + i), y = 380 + mod(hash(i + 2) * 950 + s * 95, 950), r = 25 + 22 * hash(i), a = calm * clamp((1290 - y) / 60) * clamp((y - 390) / 60); c.save(); c.globalAlpha = a; for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(x, y - 6, r * (1.55 + .5 * j), PI * .22, PI * .78); shape(c, null, PAPER, 8 - 3 * j); } drop(c, x, y, r, { flat: 1, face: r > 32 ? 'calm' : 'none', t }); c.restore(); }
  const palm = pop(t, flip + .7, .5);
  vari(c, 480, gy + 50, { s: 1.15, t, mood: calm > .3 ? 'happy' : 'worried', look: calm > .3 ? [-.7, -.6] : [0, -1], left: [lerp(-150, -200, palm), lerp(-170, -300, palm)], right: [120, -260] });
  umbrella(c, 618, gy - 250, { s: 1.12, holes: 1, r: .02 * sin(t * 2), bg: mix('#4A56A8', '#9FB8D8', calm) });
  variableSwitch(c, ...HUD, 'AIR DRAG', k, { s: toggleKick(t, flip) });
});

setOverlay((c, t) => { wipes(c, t, ['normal', 'energy', 'blade', 'umbrella']); captions(c, t, { y: 1450 }); watermark(c, 380, 1790); });

// ---- thumbnails (1280x720 or 1080x1920), chosen by args.v -------------------
still('thumb', (c, { v = 1 }) => {
  const S = H / 720, tall = H > W; fillBg(c, '#2A2F6B', v === 2 ? '#FF5B4C' : '#5C6BC7');
  for (let i = 0; i < 26; i++) { const x = hash(i) * W, y = hash(i + 40) * H; line(c, [[x, y], [x, y + 170]], 'rgba(255,246,227,.35)', 6); }
  if (tall) { drop(c, W / 2, 760, 250, { face: 'angry' }); for (let i = -3; i <= 3; i++) line(c, [[W / 2 + i * 70, 490 + 9 * i * i], [W / 2 + i * 70, 120 + 70 * hash(i + 5)]], i % 2 ? WATER : PAPER, 18); ground(c, 1660); vari(c, W / 2, 1720, { s: 1.45, mood: 'shock', look: [0, -1], left: [-170, -330], right: [170, -330] }); text(c, '443 mph', W / 2, 330, { size: 230, col: SUN, stroke: INK, lw: 44 }); return; }
  if (v === 1) { ground(c, 640); vari(c, 330, 690, { s: 1.12, mood: 'shock', look: [.5, -1], left: [-170, -330], right: [170, -330] }); at(c, 0, 0, () => { for (let i = -3; i <= 3; i++) line(c, [[900 + i * 52, 240], [900 + i * 52, 20]], i % 2 ? WATER : PAPER, 16); drop(c, 900, 330, 190, { face: 'angry', look: [-.6, .8] }); }); text(c, '443 mph', 890, 600, { size: 150, col: SUN, stroke: INK, lw: 34 }); }
  if (v === 2) { umbrella(c, 640, 700, { s: 1.45, holes: 1, bg: '#4A3F86' }); text(c, 'just rain.', 640, 640, { size: 130, stroke: INK, lw: 34 }); }
  if (v === 3) { c.fillStyle = AQUA; c.fillRect(0, 0, W / 2, H); c.fillStyle = CORAL; c.fillRect(W / 2, 0, W / 2, H); line(c, [[W / 2, -20], [W / 2, H + 20]], INK, 16); drop(c, 320, 300, 150, { flat: 1, face: 'calm' }); drop(c, 960, 380, 150, { face: 'angry' }); for (let i = -2; i <= 2; i++) line(c, [[960 + i * 50, 220], [960 + i * 50, 10]], PAPER, 16); text(c, '20 mph', 320, 590, { size: 120, stroke: INK, lw: 30 }); text(c, '443 mph', 960, 630, { size: 130, col: SUN, stroke: INK, lw: 30 }); }
});
