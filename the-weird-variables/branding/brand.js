// Channel art. Render with: python -m twv brand
still('avatar', c => { c.fillStyle = SUN; c.fillRect(0, 0, W, H); logoMark(c, W / 2, H / 2, W * .5); });
still('watermark', c => { logoMark(c, W / 2, H / 2, W / 2); });
still('banner', c => {   // 2560x1440; only the middle 1546x423 is visible on every device
  fillBg(c, '#2A2F6B', '#7A5CFF');
  for (let i = 0; i < 60; i++) { const x = hash(i) * W, y = hash(i + 90) * H; line(c, [[x, y], [x, y + 120]], 'rgba(255,246,227,.22)', 7); }
  cloud(c, 300, 420, 1.9); cloud(c, 2250, 330, 2.2); cloud(c, 1500, 220, 1.4, '#8C97E8');
  c.fillStyle = '#6C4FD8'; c.fillRect(0, 985, W, H); line(c, [[-20, 985], [W + 20, 985]], INK, 12);
  vari(c, 625, 930, { s: .92, mood: 'shock', look: [.8, -.8], left: [-170, -330], right: [150, -150] });
  drop(c, 330, 720, 120, { face: 'angry' }); drop(c, 2210, 760, 130, { flat: 1, face: 'calm' });
  text(c, 'The Weird Variables', 1420, 665, { size: 122, stroke: INK, lw: 30 });
  text(c, 'Change one thing. Watch reality react.', 1420, 768, { size: 50, col: SUN, stroke: INK, lw: 16 });
  variableSwitch(c, 1420, 862, 'REALITY', 0);
});
