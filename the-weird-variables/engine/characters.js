// Recurring cast and props. Vari is the channel's test subject.
// The mark: an x whose one stroke has been nudged out of line — "change one thing".
function logoMark(c, x, y, r, { bg = SUN, a = CORAL, b = INK } = {}) {
  at(c, x, y, () => {
    circle(c, 0, 0, 100); shape(c, bg, null);
    line(c, [[-42, -44], [42, 44]], b, 30);
    line(c, [[44, -44], [15, -13]], b, 30);
    line(c, [[-2, 24], [-34, 58]], a, 30);
  }, { s: r / 100 });
}

function eyes(c, x, y, gap, r, look = [0, 0], { blink = 0, brow = 0, wide = 1 } = {}) {
  for (const s of [-1, 1]) {
    const ex = x + s * gap / 2;
    if (blink > .6) { line(c, [[ex - r * .8, y], [ex + r * .8, y]], INK, r * .3); continue; }
    oval(c, ex, y, r * wide, r * 1.12 * wide); shape(c, '#fff', INK, r * .2);
    circle(c, ex + look[0] * r * .42, y + look[1] * r * .45, r * .5); shape(c, INK, null);
    circle(c, ex + look[0] * r * .42 - r * .16, y + look[1] * r * .45 - r * .18, r * .15); shape(c, '#fff', null);
    if (brow) line(c, [[ex + r * s, y - r * (1.55 + brow * .35)], [ex - r * s * .9, y - r * (1.55 - brow * .35)]], INK, r * .32);
  }
}
const blinkAt = t => { const k = mod(t, 3.1); return k > 2.95 ? 1 : 0; };

// Two-bone noodle limb from (x,y) to a hand/foot target
function limb(c, x, y, tx, ty, bend, col, lw = 26) {
  const mx = (x + tx) / 2 + bend, my = (y + ty) / 2 + abs(bend) * .4;
  for (const [cl, w] of [[INK, lw + 14], [col, lw]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, tx, ty); c.strokeStyle = cl; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
}
// Vari: origin at the feet, ~400 units tall
function vari(c, x, y, { s = 1, t = 0, look = [0, 0], mood = 'calm', left = [-150, -170], right = [150, -170], squash = 0, lean = 0, col = AQUA, step = 0 } = {}) {
  at(c, x, y, () => {
    const br = sin(t * 2.6) * 5, sq = 1 - squash;
    oval(c, 0, 6, 150, 20); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
    for (const k of [-1, 1]) {
      const lift = max(0, sin(step + (k > 0 ? PI : 0))) * 34;
      limb(c, k * 46, -100, k * 54, -34 - lift, k * 8, col);
      box(c, k * 54 - 40 + k * 8, -58 - lift, 80, 58, [26, 26, 12, 12]); shape(c, SUN, INK, 8);
    }
    c.save(); c.translate(0, -90); c.rotate(lean); c.scale(1 + squash * .5, sq); c.translate(0, 90);
    limb(c, -96, -205, left[0], left[1], -34, col); limb(c, 96, -205, right[0], right[1], 34, col);
    for (const h of [left, right]) { circle(c, h[0], h[1], 22); shape(c, col, INK, 7); }
    c.beginPath(); c.moveTo(-112, -120); c.bezierCurveTo(-128, -300, -104, -404 + br, 0, -404 + br); c.bezierCurveTo(104, -404 + br, 128, -300, 112, -120); c.bezierCurveTo(108, -62, -108, -62, -112, -120); c.closePath(); shape(c, col, INK, 10);
    c.save(); c.clip(); oval(c, 92, -210, 46, 170); c.fillStyle = 'rgba(23,19,46,.13)'; c.fill(); c.restore();
    line(c, [[-17, -157], [17, -121]], INK, 11); line(c, [[17, -157], [-17, -121]], INK, 11);
    const wide = mood === 'shock' ? 1.25 : 1, brow = { worried: -1, shock: -.7, smug: .8 }[mood] || 0;
    eyes(c, 0, -300 + br, 92, 33, look, { blink: mood === 'shock' ? 0 : blinkAt(t), brow, wide });
    const my = -232 + br; c.beginPath();
    if (mood === 'shock') { oval(c, 0, my + 8, 19, 27); shape(c, INK, null); }
    else if (mood === 'happy') { c.moveTo(-36, my - 8); c.quadraticCurveTo(0, my + 48, 36, my - 8); c.closePath(); shape(c, CORAL, INK, 8); }
    else if (mood === 'worried') { c.moveTo(-28, my + 10); c.quadraticCurveTo(-12, my - 10, 0, my + 6); c.quadraticCurveTo(14, my + 20, 28, my + 2); shape(c, null, INK, 9); }
    else if (mood === 'smug') { c.moveTo(-18, my + 4); c.quadraticCurveTo(10, my + 18, 32, my - 8); shape(c, null, INK, 9); }
    else { c.moveTo(-24, my); c.quadraticCurveTo(0, my + 18, 24, my); shape(c, null, INK, 9); }
    c.restore();
  }, { s });
}

// Raindrop. flat 0 = sphere (no drag), 1 = the bun shape big drops take in real air.
function drop(c, x, y, r, { flat = 0, face = 'none', t = 0, look = [0, 1], wob = 0 } = {}) {
  at(c, x, y, () => {
    const w = 100 * (1 + .16 * flat + wob * .05 * sin(t * 17)), up = 100 * (1 - .12 * flat + wob * .05 * cos(t * 17)), dn = 100 * (1 - .48 * flat);
    c.beginPath(); c.moveTo(-w, 0); c.bezierCurveTo(-w, -up * 1.33, w, -up * 1.33, w, 0); c.bezierCurveTo(w, dn * 1.33, -w, dn * 1.33, -w, 0); c.closePath();
    const g = c.createLinearGradient(0, -100, 0, 100); g.addColorStop(0, '#A9E2FF'); g.addColorStop(1, '#2E8FEA'); shape(c, g, INK, 10);
    oval(c, -44, -50 + 12 * flat, 20, 12, -.6); shape(c, '#fff', null);
    if (face !== 'none') {
      const fy = -4 - 8 * flat; eyes(c, 0, fy, 66, 23, look, { brow: face === 'angry' ? 1 : 0, blink: face === 'calm' ? 1 : 0 });
      c.beginPath(); if (face === 'angry') { c.moveTo(-22, fy + 50); c.quadraticCurveTo(0, fy + 34, 22, fy + 50); } else { c.moveTo(-16, fy + 34); c.quadraticCurveTo(0, fy + 48, 16, fy + 34); } shape(c, null, INK, 8);
    }
  }, { s: r / 100 });
}

// Umbrella, origin at the handle grip. holes 0..1 shreds the canopy.
function umbrella(c, x, y, { s = 1, holes = 0, r = 0, col = CORAL, bg = SKY } = {}) {
  at(c, x, y, () => {
    line(c, [[0, 30], [0, -330]], INK, 20); line(c, [[0, 30], [0, -330]], PAPER, 8);
    c.beginPath(); c.arc(-24, 30, 24, 0, PI); shape(c, null, INK, 18);
    c.beginPath(); c.moveTo(-300, -300); c.bezierCurveTo(-270, -520, 270, -520, 300, -300);
    for (let i = 0; i < 6; i++) c.quadraticCurveTo(250 - i * 100, -340 + holes * 26 * hash(i), 200 - i * 100, -300 + holes * 34 * (hash(i + 5) - .3));
    c.closePath(); shape(c, col, INK, 10);
    for (const k of [-.33, 0, .33]) { c.beginPath(); c.moveTo(0, -465); c.quadraticCurveTo(k * 480, -430, k * 600, -306); shape(c, null, 'rgba(23,19,46,.35)', 6); }
    for (let i = 0; i < 9; i++) {
      const k = clamp(holes * 9 - i); if (!k) continue;
      const hx = -215 + 430 * ((i * 4 % 9) + .5 * hash(i)) / 8.5, hy = -345 - 75 * (1 - (hx / 260) ** 2) * hash(i + 21), R = (20 + 20 * hash(i + 2)) * k;
      c.beginPath(); for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, q = R * (j % 2 ? .6 : 1.1); c.lineTo(hx + cos(a) * q, hy + sin(a) * q); } c.closePath(); shape(c, bg, INK, 6);
    }
  }, { s, r });
}
