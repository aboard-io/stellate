// BELLWETHER's face (ui/kit/classics/pictured.js): rods of clear acrylic on a black board, with light in them (ui/kit/display.js, docs/DISPLAYS.md). Every
// wave here is a sine whose phase is pushed to and fro, and what pushes it are the two rods in the middle: the warm one is the digital
// operator, which stands still against the key, and the red one, laid at its end, is the modulating oscillator, which goes round
// at BEAT. How far the end of the two is from the middle is how bright the note is, whichever pushed it: together they add, against each other
// they undo. Where they run at unlike speeds their end goes the way that the small lights show. The ring is the wave itself, one period of it.
(function (root) {
'use strict';
const { fold, wound, clamp, TAU, define } = root.S88Pictured, msg = (id, o) => root.S88L10n.t(id, o);
const INK = '#2b2118', DIAL = '#f3ead6', WOOD = '#8a4b21', BELL = '#b98a1e', WARM = [1, 0.80, 0.52], ROSE = [1, 0.20, 0.27], PALE = [1, 0.72, 0.42];
/** on the glass: the middle of the two rods, R as far as they reach, the ring of blades from RIM on, HIGH how much longer the wave makes one, and FROM to TO at Y the row that is the crossing */
const lay = s => (s.small ? { x: 177, y: 104, R: 48, RIM: 75, HIGH: 23, N: 72, THICK: 4.2, ROD: 9, Y: 222, FROM: 88, TO: 266 } : { x: 324, y: 248, R: 132, RIM: 172, HIGH: 56, N: 108, THICK: 6.4, ROD: 17, Y: 543, FROM: 154, TO: 494 });
/** how long the hands are, in radians: as they are now, or as the settings have them for the hardest key */
const hands = s => { const v = s.v, w = Math.cos(Math.PI * v.cross / 2), e = Math.sin(Math.PI * v.cross / 2), A = 9 * v.west ** 2 * w, D = 14 * v.index ** 2 * e; return s.seen.arm_free != null ? { A: s.seen.arm_free, D: s.seen.arm_locked, turn: s.seen.turn, set: { A, D } } : { A, D, turn: v.hand, set: { A, D } }; };
const pxOf = (s, q = hands(s)) => lay(s).R / Math.max(2.2, 1.06 * (q.set.A + q.set.D));
const up = (x, y, r, a) => [x + r * Math.sin(TAU * a), y - r * Math.cos(TAU * a)]; // (A turns from the top, with the clock)
/** how many times round until the figure closes */
const closes = (a, b) => { for (let n = 1; n <= 12; ++n) if (Math.abs(a * n - Math.round(a * n)) < .02 && Math.abs(b * n - Math.round(b * n)) < .02) return n; return 12; };
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
function draw(pen, s) {
  const L = lay(s), v = s.v, q = hands(s), px = pxOf(s, q), on = s.seen.arm_free != null, glow = on ? clamp((s.seen.glow || 0) * 1.3) : 0;
  // the ring: one period of the wave, live, or as the settings make it. A blade is as long as the wave is high there, and as bright
  const N = L.N, live = s.wave && s.seen.note ? wound(s.wave, 2 ** s.seen.note, N) : null, y = new Float32Array(N); let top = 1e-6, mid = 0;
  if (live) y.set(live); else { const lean = Math.cos(Math.PI * v.cross / 2), G = .5 * 2 ** (4.2 * v.timbre * lean + .1), off = .55 * v.symmetry * lean * G; for (let i = 0; i < N; ++i) { const t = i / N; y[i] = fold(G * Math.sin(TAU * t + q.A * Math.sin(TAU * (v.west_ratio * t + q.turn)) + q.D * Math.sin(TAU * v.ratio * t)) + off); } }
  for (const a of y) mid += a / N; for (const a of y) top = Math.max(top, Math.abs(a - mid)); const loud = on ? clamp(.42 + s.loud * 8, .42, 1.15) : .36, rim = mix(PALE, WARM, v.cross);
  for (let i = 0; i < N; ++i) { const a = (y[i] - mid) / top, long = L.HIGH * (.5 + .5 * a * (on ? .5 + .5 * loud : .8)); pen.rod(...up(L.x, L.y, L.RIM, i / N), ...up(L.x, L.y, L.RIM + 5 + long, i / N), L.THICK, loud * (.10 + .95 * (.5 + .5 * a) ** 1.4), rim); }
  // the way that the end of the two goes while the note goes round, in the ends of fibres
  const n = closes(v.west_ratio, v.ratio), wide = s.small ? 2.4 : 4, dots = Math.round(Math.min(s.small ? 150 : 260, (s.small ? 40 : 60) * n, TAU * px * n * (q.A * v.west_ratio + q.D * v.ratio) / wide / 1.8)); for (let i = 0; i < dots; ++i) { const t = i / dots * n, a = v.west_ratio * t + q.turn, d = v.ratio * t, x = L.x + px * (q.A * Math.sin(TAU * a) + q.D * Math.sin(TAU * d)), yy = L.y - px * (q.A * Math.cos(TAU * a) + q.D * Math.cos(TAU * d)); pen.rod(x, yy, x, yy, wide, on ? .22 + .5 * glow : .3, ROSE); }
  // the two rods as they are set, unlit, behind as they are
  const rod = (D, A, turn, level) => { const tip = [L.x, L.y - D * px], end = up(tip[0], tip[1], A * px, turn); if (D * px > 1) pen.rod(L.x, L.y, ...tip, L.ROD, level, WARM); if (A * px > 1) pen.rod(...tip, ...end, L.ROD * .84, level, ROSE); return end; };
  if (on) rod(q.set.D, q.set.A, v.hand, .015); const end = rod(q.D, q.A, q.turn, on ? .35 + .75 * glow : .42); pen.rod(L.x, L.y, L.x, L.y, L.ROD * .8, on ? .3 + .7 * glow : .4, WARM); pen.rod(...end, ...end, L.ROD * (.9 + .4 * glow), on ? .5 + 1.1 * glow : .55, ROSE);
  // the crossing: how much of each kind of FM there is
  const C = 24, tall = s.small ? 7 : 11; for (let i = 0; i < C; ++i) { const u = (i + .5) / C, x = L.FROM + (L.TO - L.FROM) * u, near = Math.max(0, 1 - Math.abs(u - v.cross) * 7); pen.rod(x, L.Y - tall, x, L.Y + tall, s.small ? 4 : 6.4, .08 + .9 * near * (on ? .5 + .5 * glow : .6), mix(ROSE, WARM, u)); }
}
/** each handle stands beside what it moves: the crossing's under its row, the locked rod's to its left (on a phone outside the ring, as high as the rod's end), the free rod's past its end, the wave's outside the ring */
const grips = s => {
  const L = lay(s), v = s.v, w = Math.cos(Math.PI * v.cross / 2), e = Math.sin(Math.PI * v.cross / 2), px = pxOf(s), A = Math.max(L.R * .4, 9 * v.west ** 2 * w * px), D = Math.max(L.R * .2, 14 * v.index ** 2 * e * px), tip = [L.x, L.y - 14 * v.index ** 2 * e * px], [fx, fy] = up(tip[0], tip[1], A + (s.small ? 15 : 22), v.hand), ra = .75 + .14 * (v.symmetry - .5), far = s.small ? 22 : 30, [rx, ry] = up(L.x, L.y, L.RIM + L.HIGH + 22 + far * v.timbre, ra), row = L.TO - L.FROM;
  return [
    { id: 'cross', x: L.FROM + row * v.cross, y: L.Y + (s.small ? 20 : 25), keys: ['cross'], glyph: 'M-6,0H6M-3,-3L-6,0L-3,3M3,-3L6,0L3,3', drag: (p, from, was) => ({ cross: was.cross + (p.x - from.x) / row }) },
    { id: 'locked', loose: true, x: L.x + (s.small ? 147 : -L.ROD / 2 - 16), y: L.y - D, keys: ['index'], glyph: 'M0,6V-6M-3,-3L0,-6L3,-3', drag: (p, from, was) => ({ index: was.index + (from.y - p.y) / (L.R * 1.3) }) },
    { id: 'free', loose: true, x: fx, y: fy, keys: ['west', 'hand'], glyph: 'M-5,2A6,6 0 1 1 4,5M4,5L5,1M4,5L0,5', drag: (p, from, was) => { const a = was.hand + (Math.atan2(p.x - tip[0], tip[1] - p.y) - Math.atan2(from.x - tip[0], tip[1] - from.y)) / TAU, r = Math.hypot(p.x - tip[0], p.y - tip[1]), r0 = Math.hypot(from.x - tip[0], from.y - tip[1]); return { west: was.west + (r - r0) / (L.R * 1.3), hand: r > 16 ? (a + 2) % 1 : was.hand }; } },
    { id: 'rim', x: rx, y: ry, keys: ['timbre', 'symmetry'], glyph: 'M-7,3L-4,-4L-1,3L2,-4L5,3', drag: (p, from, was) => { const r = Math.hypot(p.x - L.x, p.y - L.y), r0 = Math.hypot(from.x - L.x, from.y - L.y), turn = q => Math.atan2(q.x - L.x, L.y - q.y) / TAU; return { timbre: was.timbre + (r - r0) / far, symmetry: was.symmetry + (turn(p) - turn(from)) / .14 }; } },
  ];
};
/** at the two ends of the crossing */
const GLASS = { kind: 'pipes', wide: [26, 22, 648, 592], small: [13, 14, 354, 264] };
const words = G => { const [x, y, w] = G.phone ? GLASS.small : GLASS.wide, L = lay({ small: G.phone }), at = (t, right) => `<b class="bw-end" style="top:${y + L.Y - 9}px;${right ? `left:${x + L.TO + 14}px` : `right:${G.box[2] - x - L.FROM + 14}px`}">${root.S88ClassicLay.esc(t)}</b>`; return at(msg('rack-bell-wood')) + at(msg('rack-bell-bell'), true); };
const FREE = { cap: WOOD }, LOCKED = { cap: BELL, point: INK };
define('bellwether', { back: 'none', plate: '#d8cbb0', ink: DIAL, word: INK, cap: '#4a3323', point: DIAL, tall: 292, glass: GLASS, words,
  eyes: ['arm_free', 'arm_locked', 'turn', 'glow', 'note'], live: s => s.seen.arm_free != null, draw, grips,
  say: { west: 'ANALOGUE FM', hand: 'PHASE', index: 'DIGITAL FM' },
  groups: { free: ['ANALOGUE FM', [['west', 'DEPTH', FREE], ['hand', 'PHASE', FREE], ['west_ratio', 'RATIO', FREE], ['beat', 'BEAT', FREE]]], locked: ['DIGITAL FM', [['index', 'DEPTH', LOCKED], ['ratio', 'RATIO', LOCKED], ['rest', 'SUSTAIN', LOCKED], ['feedback', 'FEEDBACK', LOCKED]]],
    wave: ['WAVE', [['cross', 'CROSSFADE'], ['timbre', 'FOLD'], ['symmetry', 'SYMMETRY'], ['tune', 'TUNE'], ['loose', 'DRIFT']]], gate: ['LOUDNESS', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]],
    bell: ['STRIKE', [['bite', 'FM DECAY'], ['ring', 'RING'], ['touch', 'TOUCH'], ['volume', 'VOLUME']]] },
  desk: ['free', 'locked', 'wave', 'gate', 'bell'], order: ['free locked wave gate bell'] });
})(typeof window !== 'undefined' ? window : globalThis);
