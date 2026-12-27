// BELLWETHER's face (ui/kit/classics/pictured.js): two hands on one dial. Every wave here is a sine whose phase is thrown to and fro,
// and what throws it is an arrow: the locked hand is the digital operator, which stands still against the key, and the free hand
// is the modulating oscillator, laid at its end, which goes round at BEAT. How far the end of the two is from the middle is how
// bright the note is, whichever threw it: together they add, against each other they undo. Where they run at unlike speeds their end
// draws the figure round the dial. The rim is the wave itself.
(function (root) {
'use strict';
const { fold, wound, clamp, TAU, define } = root.S88Pictured, msg = (id, o) => root.S88L10n.t(id, o);
const INK = '#2b2118', DIAL = '#f3ead6', WOOD = '#8a4b21', BELL = '#b98a1e', HEAT = 'rgba(214, 92, 34,';
const lay = s => (s.small ? { x: 190, y: 186, R: 126 } : { x: 350, y: 300, R: 208 });
/** how long the hands are, in radians: as they are now, or as the settings have them for the hardest key */
const hands = s => { const v = s.v, w = Math.cos(Math.PI * v.cross / 2), e = Math.sin(Math.PI * v.cross / 2), A = 9 * v.west ** 2 * w, D = 14 * v.index ** 2 * e; return s.seen.arm_free != null ? { A: s.seen.arm_free, D: s.seen.arm_locked, turn: s.seen.turn, set: { A, D } } : { A, D, turn: v.hand, set: { A, D } }; };
const pxOf = (s, q = hands(s)) => .82 * lay(s).R / Math.max(2.2, 1.06 * (q.set.A + q.set.D));
const up = (x, y, r, a) => [x + r * Math.sin(TAU * a), y - r * Math.cos(TAU * a)]; // (A turns from the top, with the clock)
const arcAt = (s, u) => { const L = lay(s), a = (150 - 120 * u) * Math.PI / 180, r = L.R + (s.small ? 44 : 50); return [L.x + r * Math.cos(a), L.y + r * Math.sin(a)]; };
/** how many times round until the figure closes */
const closes = (a, b) => { for (let n = 1; n <= 12; ++n) if (Math.abs(a * n - Math.round(a * n)) < .02 && Math.abs(b * n - Math.round(b * n)) < .02) return n; return 12; };
function draw(g, s) {
  const L = lay(s), v = s.v, q = hands(s), px = pxOf(s, q), glow = s.seen.glow == null ? .0 : clamp(s.seen.glow * 1.3), big = Math.max(2.2, 1.06 * (q.set.A + q.set.D));
  // the case, the dial and its rings: each is one more pair of partials
  const back = g.createRadialGradient(L.x, L.y, L.R * .6, L.x, L.y, L.R * 3); back.addColorStop(0, '#3c5148'); back.addColorStop(1, '#16211d'); g.fillStyle = back; g.fillRect(0, 0, s.w, s.h);
  g.beginPath(); g.arc(L.x, L.y, L.R, 0, TAU); g.fillStyle = DIAL; g.fill();
  if (glow > 0) { const r = Math.max(14, px * Math.hypot(q.D + q.A * Math.cos(TAU * q.turn), q.A * Math.sin(TAU * q.turn))), h = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, r * 1.25); h.addColorStop(0, HEAT + (.5 * glow) + ')'); h.addColorStop(.75, HEAT + (.3 * glow) + ')'); h.addColorStop(1, HEAT + '0)'); g.save(); g.clip(); g.fillStyle = h; g.fillRect(L.x - L.R, L.y - L.R, 2 * L.R, 2 * L.R); g.restore(); }
  g.strokeStyle = 'rgba(43,33,24,.17)'; g.lineWidth = 1; g.fillStyle = 'rgba(43,33,24,.78)'; g.font = '13px Inter, system-ui, sans-serif'; g.textAlign = 'center';
  const every = big > 13 ? 4 : big > 6 ? 2 : 1; for (let r = every; r * px < L.R - 6; r += every) { g.beginPath(); g.arc(L.x, L.y, r * px, 0, TAU); g.stroke(); g.fillText(r, L.x + r * px * .707 + 6, L.y + r * px * .707 + 4); }
  // the figure their end draws while the note goes round
  const n = closes(v.west_ratio, v.ratio), steps = Math.min(1400, 90 * n * Math.ceil(Math.max(1, v.west_ratio, v.ratio))); g.beginPath();
  for (let i = 0; i <= steps; ++i) { const t = i / steps * n, a = v.west_ratio * t + q.turn, d = v.ratio * t, x = L.x + px * (q.A * Math.sin(TAU * a) + q.D * Math.sin(TAU * d)), y = L.y - px * (q.A * Math.cos(TAU * a) + q.D * Math.cos(TAU * d)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.strokeStyle = HEAT + (.45 + .5 * glow) + ')'; g.lineWidth = n > 3 ? 1.2 : 2; g.stroke();
  // the rim: one period of the wave, live, or as the settings make it
  const N = 360, live = s.wave && s.seen.note ? wound(s.wave, 2 ** s.seen.note, N) : null, y = new Float32Array(N); let top = 1e-6;
  if (live) y.set(live); else { const lean = Math.cos(Math.PI * v.cross / 2), G = .5 * 2 ** (4.2 * v.timbre * lean + .1), off = .55 * v.symmetry * lean * G; for (let i = 0; i < N; ++i) { const t = i / N; y[i] = fold(G * Math.sin(TAU * t + q.A * Math.sin(TAU * (v.west_ratio * t + q.turn)) + q.D * Math.sin(TAU * v.ratio * t)) + off); } }
  let mid = 0; for (const a of y) mid += a / N; for (const a of y) top = Math.max(top, Math.abs(a - mid)); const h = (live ? clamp(.35 + s.loud * 9, .35, 1) : .7) * L.R * .085;
  g.beginPath(); for (let i = 0; i <= N; ++i) { const [a, b] = up(L.x, L.y, L.R + 13 + h * (y[i % N] - mid) / top, i / N); if (i) g.lineTo(a, b); else g.moveTo(a, b); } g.closePath(); g.lineWidth = 3; g.strokeStyle = live ? '#ffd98a' : '#d9b978'; g.stroke();
  // the hands: the locked one, and the free one at its end
  const tip = [L.x, L.y - q.D * px], end = up(tip[0], tip[1], q.A * px, q.turn), hand = (a, b, colour, wide) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = colour; g.lineWidth = wide; g.lineCap = 'round'; g.stroke(); };
  if (s.seen.arm_free != null) { const t0 = [L.x, L.y - q.set.D * px]; g.globalAlpha = .2; hand([L.x, L.y], t0, BELL, 8); hand(t0, up(t0[0], t0[1], q.set.A * px, v.hand), WOOD, 7); g.globalAlpha = 1; } // (as they are set, behind as they are)
  g.beginPath(); g.arc(tip[0], tip[1], q.A * px, 0, TAU); g.setLineDash([3, 5]); g.strokeStyle = WOOD; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
  hand([L.x, L.y], tip, BELL, 8); hand(tip, end, WOOD, 7); hand([L.x, L.y], end, INK, 1.4);
  g.beginPath(); g.arc(end[0], end[1], 6 + 7 * glow, 0, TAU); g.fillStyle = HEAT + '1)'; g.fill(); g.beginPath(); g.arc(L.x, L.y, 6, 0, TAU); g.fillStyle = INK; g.fill();
  // which way the free one goes, and how fast
  if (Math.abs(v.beat) > .02) { const r = Math.max(26, q.A * px + 14), long = clamp(Math.log2(1 + Math.abs(v.beat)) * .13, .05, .42), a0 = q.turn - .25, dir = Math.sign(v.beat), a1 = a0 + dir * long; g.beginPath(); g.arc(tip[0], tip[1], r, TAU * a0, TAU * a1, dir < 0); g.strokeStyle = WOOD; g.lineWidth = 2; g.stroke(); const x = tip[0] + r * Math.cos(TAU * a1), yy = tip[1] + r * Math.sin(TAU * a1), t = TAU * a1 + dir * Math.PI / 2; g.beginPath(); for (const w of [-2.5, 2.5]) { g.moveTo(x, yy); g.lineTo(x + 8 * Math.cos(t + w), yy + 8 * Math.sin(t + w)); } g.stroke(); }
  // the crossing: wood at one end, a bell at the other
  g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 24; ++i) { const a = arcAt(s, i / 24), b = arcAt(s, (i + .7) / 24), u = (i + .5) / 24; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = `rgb(${Math.round(196 + 42 * u)},${Math.round(120 + 80 * u)},${Math.round(70 + 20 * u)})`; g.globalAlpha = Math.abs(u - v.cross) < .3 ? 1 : .45; g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#f0e6d0'; g.font = '14px Inter, system-ui, sans-serif'; const [ax, ay] = arcAt(s, 0), [bx, by] = arcAt(s, 1); g.textAlign = s.small ? 'left' : 'center'; g.fillText(msg('rack-bell-wood'), s.small ? 12 : ax - 34, ay + (s.small ? 32 : -4)); if (s.small) g.textAlign = 'right'; g.fillText(msg('rack-bell-bell'), s.small ? s.w - 12 : bx + 34, by + (s.small ? 32 : -4)); // (under the ends of the crossing, clear of the rim)
}
const grips = s => {
  const L = lay(s), v = s.v, w = Math.cos(Math.PI * v.cross / 2), e = Math.sin(Math.PI * v.cross / 2), px = pxOf(s), A = Math.max(34, 9 * v.west ** 2 * w * px), D = Math.max(s.small ? 30 : 38, 14 * v.index ** 2 * e * px), tip = [L.x, L.y - 14 * v.index ** 2 * e * px], [fx, fy] = up(tip[0], tip[1], A + 14, v.hand), [cx, cy] = arcAt(s, v.cross), ra = .875 + .14 * (v.symmetry - .5), [rx, ry] = up(L.x, L.y, L.R + 22 + (s.small ? 26 : 44) * v.timbre, ra);
  return [
    { id: 'cross', x: cx, y: cy, keys: ['cross'], glyph: 'M-6,0H6M-3,-3L-6,0L-3,3M3,-3L6,0L3,3', drag: (p, from, was) => { const at = q => { const a = Math.atan2(q.y - L.y, q.x - L.x) * 180 / Math.PI; return a < -90 ? a + 360 : a; }; return { cross: was.cross + (at(from) - at(p)) / 120 }; } },
    { id: 'locked', loose: true, x: L.x, y: L.y - D, keys: ['index'], glyph: 'M0,6V-6M-3,-3L0,-6L3,-3', drag: (p, from, was) => ({ index: was.index + (from.y - p.y) / (L.R * .95) }) },
    { id: 'free', loose: true, x: clamp(fx, 24, s.w - 24), y: clamp(fy, 24, s.h - 24), keys: ['west', 'hand'], glyph: 'M-5,2A6,6 0 1 1 4,5M4,5L5,1M4,5L0,5', drag: (p, from, was) => { const a = was.hand + (Math.atan2(p.x - tip[0], tip[1] - p.y) - Math.atan2(from.x - tip[0], tip[1] - from.y)) / TAU, r = Math.hypot(p.x - tip[0], p.y - tip[1]), r0 = Math.hypot(from.x - tip[0], from.y - tip[1]); return { west: was.west + (r - r0) / (L.R * .95), hand: r > 16 ? (a + 2) % 1 : was.hand }; } },
    { id: 'rim', x: rx, y: ry, keys: ['timbre', 'symmetry'], glyph: 'M-7,3L-4,-4L-1,3L2,-4L5,3', drag: (p, from, was) => { const r = Math.hypot(p.x - L.x, p.y - L.y), r0 = Math.hypot(from.x - L.x, from.y - L.y), turn = q => Math.atan2(q.x - L.x, L.y - q.y) / TAU; return { timbre: was.timbre + (r - r0) / (s.small ? 26 : 44), symmetry: was.symmetry + (turn(p) - turn(from)) / .14 }; } },
  ];
};
const FREE = { cap: WOOD }, LOCKED = { cap: BELL, point: INK };
define('bellwether', { back: '#26352f', plate: '#d8cbb0', ink: DIAL, word: INK, cap: '#4a3323', point: DIAL, tall: 392,
  eyes: ['arm_free', 'arm_locked', 'turn', 'glow', 'note'], live: s => s.seen.arm_free != null, draw, grips,
  say: { west: 'FREE HAND', hand: 'FROM', index: 'LOCKED HAND' },
  groups: { free: ['FREE HAND', [['west', 'HOW FAR', FREE], ['hand', 'FROM', FREE], ['west_ratio', 'RATIO', FREE], ['beat', 'BEAT', FREE]]], locked: ['LOCKED HAND', [['index', 'HOW FAR', LOCKED], ['ratio', 'RATIO', LOCKED], ['rest', 'REST', LOCKED], ['feedback', 'FEEDBACK', LOCKED]]],
    wave: ['WAVE', [['cross', 'CROSS'], ['timbre', 'FOLD'], ['symmetry', 'SYMMETRY'], ['tune', 'TUNE'], ['loose', 'LOOSE']]], gate: ['GATE', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]],
    bell: ['STROKE', [['bite', 'BITE'], ['ring', 'RING'], ['touch', 'TOUCH'], ['volume', 'VOLUME']]] },
  desk: ['free', 'locked', 'wave', 'gate', 'bell'], order: ['free locked wave gate bell'] });
})(typeof window !== 'undefined' ? window : globalThis);
