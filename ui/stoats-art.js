// The pictures of Stoats (docs/STOATS.md), every one of them pixels made here: the stoats, the things they hit and the signs of
// them. The hill and its weather are ui/stoats-land.js. A picture is a grid of numbers, each a colour; nothing here knows about
// notes or time. The light comes from the upper right, where the sun of every sky is.
(function (root) {
'use strict';

// ---------------------------------------------------------------- colours, and a grid of them
const HEX = [''], NUM = new Map([['', 0]]), LINE = [0], EDGE = [0];
/** the number of a colour; 0 is nothing @param {any} c */
const ink = c => { if (typeof c === 'number') return c; let n = NUM.get(c); if (n == null) { n = HEX.length; HEX.push(c); LINE.push(0); EDGE.push(0); NUM.set(c, n); } return n; };
const INK = ink('#20131f'); LINE[INK] = INK;
const parts = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = parts(a), q = parts(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** colours of one stuff: the line round it, then from its dark to its light. The line is thinner in colour where the sun is on it */
const ramp = (...hex) => { const r = hex.map(ink), e = ink(mix(hex[0], hex[1], 0.6)); for (const c of r) { LINE[c] = r[0]; EDGE[c] = e; } return r; };

class Px {
  constructor(w, h) { this.w = Math.max(1, Math.round(w)); this.h = Math.max(1, Math.round(h)); this.d = new Uint16Array(this.w * this.h); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = ink(c); }
  box(x, y, w, h, c) { for (let j = 0; j < h; ++j) for (let i = 0; i < w; ++i) this.dot(x + i, y + j, c); }
  line(x0, y0, x1, y1, c, fat = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), up = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    for (let i = 0; i <= n; ++i) for (let f = 0; f < fat; ++f) this.dot(Math.round(x0 + (x1 - x0) * i / n) + (up ? f : 0), Math.round(y0 + (y1 - y0) * i / n) + (up ? 0 : f), c);
  }
  /** rows of letters, each a colour of the palette; a full stop is nothing */
  rows(x, y, rows, pal, flip = false) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.' && pal[c]) this.dot(x + (flip ? r.length - 1 - i : i), y + j, pal[c]); })); }
  paste(p, x, y) { p.d.forEach((c, i) => { if (c) this.dot(x + i % p.w, y + Math.floor(i / p.w), c); }); }
  /** a line round everything drawn, each dot of it the line colour of what it is round */
  outline(c = 0) {
    const was = this.d.slice(), w = this.w, at = (x, y) => x < 0 || y < 0 || x >= w || y >= this.h ? 0 : was[y * w + x];
    for (let y = 0; y < this.h; ++y) for (let x = 0; x < w; ++x) if (!at(x, y)) { const dark = at(x, y - 1) || at(x + 1, y), n = dark || at(x - 1, y) || at(x, y + 1); if (n) this.d[y * w + x] = c || (dark ? LINE : EDGE)[n] || LINE[n] || INK; }
    return this;
  }
}
/** where a picture has anything in it: { x, y, w, h } */
function bounds(p) {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < p.h; ++y) for (let x = 0; x < p.w; ++x, ++i) if (p.d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** a canvas of a picture, for the page */
function canvas(px) {
  const el = document.createElement('canvas'); el.width = px.w; el.height = px.h;
  const g = el.getContext('2d'), im = g.createImageData(px.w, px.h);
  px.d.forEach((c, i) => { if (c) { const v = parts(HEX[c]); im.data[i * 4] = v[0]; im.data[i * 4 + 1] = v[1]; im.data[i * 4 + 2] = v[2]; im.data[i * 4 + 3] = 255; } });
  g.putImageData(im, 0, 0); return el;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
/** a colour of a ramp at v (0 to 1): clean bands, two neighbours mixed in a weave only where they meet (`soft`: how much of a band is woven) */
const weave = (r, v, x, y, soft = 1) => { const q = Math.max(0, Math.min(r.length - 1.001, v * (r.length - 1))), k = Math.floor(q), f = (q - k - 0.5) / soft + 0.5; return r[k + (f > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)]; };
const hash = (a, b = 0) => { let h = Math.imul(a + 11, 0x9E3779B1) ^ Math.imul(b + 5, 0x85EBCA77); h = Math.imul(h ^ h >>> 15, 0xC2B2AE3D); return ((h ^ h >>> 13) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- round things in one light
const SUN = [0.52, -0.62, 0.59];
/** a colour of a stuff by the way its surface faces; `more` lifts it. The first of a ramp is its line */
const lit = (r, nx, ny, nz, more = 0) => { const v = (nx * SUN[0] + ny * SUN[1] + nz * SUN[2] + 0.42 + more) / 1.42; return r[1 + Math.max(0, Math.min(r.length - 2, Math.floor(v * (r.length - 1))))]; };
/** a thing with round sides along [x, y, radius] points. c(nx, ny, nz, along 0 to 1, side -1 to 1, x, y) says its colour */
function tube(p, pts, c) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y, r] of pts) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
  const n = pts.length - 1;
  for (let y = Math.floor(y0); y <= y1 + 1; ++y) for (let x = Math.floor(x0); x <= x1 + 1; ++x) {
    let q = 1.0001, bx = 0, by = 0, along = 0, side = 0;
    for (let i = 0; i < Math.max(1, n); ++i) {
      const [ax, ay, ar] = pts[i], [ex, ey, er] = pts[Math.min(n, i + 1)], vx = ex - ax, vy = ey - ay, l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)), r = ar + (er - ar) * t + 0.2, dx = (x - ax - vx * t) / r, dy = (y - ay - vy * t) / r, d = dx * dx + dy * dy;
      if (d < q) { q = d; bx = dx; by = dy; along = n ? (i + t) / n : 0; side = (vx * dy - vy * dx) / Math.sqrt(l2); }
    }
    if (q <= 1) p.dot(x, y, c(bx, by, Math.sqrt(1 - q), along, side, x, y));
  }
}
const ball = (p, x, y, rx, ry, c) => { for (let j = Math.floor(y - ry); j <= y + ry + 1; ++j) for (let i = Math.floor(x - rx); i <= x + rx + 1; ++i) { const u = (i - x) / (rx + 0.2), v = (j - y) / (ry + 0.2), q = u * u + v * v; if (q <= 1) p.dot(i, j, typeof c === 'function' ? c(u, v, Math.sqrt(1 - q), i, j) : c); } };
/** a thing drawn level, from its handle, and turned: f(u ahead, v across, nx, ny) says its colour */
function turned(p, x, y, turn, u0, u1, v0, v1, f) {
  const cs = Math.cos(turn), sn = Math.sin(turn), R = Math.ceil(Math.hypot(Math.max(Math.abs(u0), Math.abs(u1)), Math.max(Math.abs(v0), Math.abs(v1)))) + 1;
  for (let j = Math.floor(y - R); j <= y + R; ++j) for (let i = Math.floor(x - R); i <= x + R; ++i) { const u = (i - x) * cs + (j - y) * sn, v = -(i - x) * sn + (j - y) * cs; if (u >= u0 && u <= u1 && v >= v0 && v <= v1) p.dot(i, j, f(u, v, i, j)); }
}

// ---------------------------------------------------------------- the stoats
const SUMMER = {
  russet: ramp('#331226', '#5f2838', '#934426', '#c06a32', '#dc8f4a', '#f3b878'), chestnut: ramp('#1f1020', '#432430', '#683a2c', '#8f5638', '#b07749', '#d19f6c'),
  sandy: ramp('#38201f', '#6f4333', '#a56c38', '#cf9a4e', '#e9c077', '#f9e0a8'), fox: ramp('#3c1020', '#7c2a2a', '#b84a20', '#e0742e', '#f59a4c', '#ffc886'),
};
const WINTER = ramp('#3c4664', '#7f8db0', '#aebbd4', '#d8e1ee', '#f3f7fc', '#ffffff');
const CREAM = ramp('#5b3a2c', '#b98f68', '#dbb98a', '#f3ddb5', '#fff3d8', '#fffaec'), SNOW = ramp('#3d4765', '#97a5c5', '#c3cee2', '#e7edf6', '#fbfdff', '#fefeff');
const COAL = ramp('#0d0a14', '#17111f', '#251c30', '#3a2f46', '#574a63', '#7c6e86');
const OAK = ramp('#2b170f', '#4b2c1a', '#6f4526', '#96643a', '#bd8a52', '#e0b77c'), IRON = ramp('#171a26', '#333a4a', '#566073', '#8590a2', '#b9c4cf', '#eef4f8'), BRASS = ramp('#4a2708', '#8a5212', '#bd7f1c', '#eab33a', '#ffdc6e', '#fff8c9');
const PINK = ink('#f3a99a'), ROSE = ink('#c86f6c'), WHITE = ink('#ffffff'), BLACK = ink('#150d15'); LINE[PINK] = ink('#7a3a3c'); LINE[ROSE] = ink('#7a3a3c');
const stuff = { denim: ramp('#141f3a', '#22355c', '#2f4c80', '#4268a4', '#6a92c6', '#a4c2e2'), wool: ramp('#13291b', '#23482f', '#326640', '#4a8a50', '#74ae66', '#aed08c'), linen: ramp('#5a4a44', '#a89a8c', '#cdc2b0', '#eae2d0', '#fbf6ea', '#fffdf6'), straw: ramp('#4e3210', '#9a702a', '#c49a42', '#e3c264', '#f6df94', '#fff5c8'),
  yellow: ramp('#5a3206', '#a66a10', '#d59420', '#f5bd38', '#ffdc72', '#fff2b8'), berry: ramp('#3b0c26', '#741d44', '#a52f60', '#d44f80', '#ee86a6', '#ffc0cf'), tweed: ramp('#26241a', '#474331', '#665f45', '#887f5c', '#aca27a', '#d2caa4'), night: ramp('#0f0d1c', '#1d1a30', '#2e2a49', '#454067', '#6a648e', '#9a94ba'), red: ramp('#3d0d12', '#7a1c22', '#ad2e2e', '#d94f3e', '#f28460', '#ffbd96'), teal: ramp('#0d2a33', '#1c4a56', '#2a6b76', '#44929a', '#76bcbc', '#b8e2da') };

const LOOK = {
  maud: { fur: 'chestnut', wide: 2.6, hat: 'helmet', cloth: 'denim', tool: 'rammer' },
  orrin: { fur: 'russet', wide: 0.4, hat: 'bobble', cloth: 'wool', tool: 'hatchet' },
  alder: { fur: 'sandy', wide: 1, hat: 'scarf', cloth: 'linen', tool: 'beater' },
  tick: { fur: 'fox', wide: -0.6, short: 7, hat: 'none', cloth: 'yellow', tool: 'spoon' },
  fenn: { fur: 'chestnut', wide: -0.6, hat: 'none', cloth: 'berry', tool: 'bellows' },
  nettie: { fur: 'fox', wide: 0.2, hat: 'cap', cloth: 'tweed', tool: 'cracker' },
  bram: { fur: 'russet', wide: -0.4, hat: 'top', cloth: 'night', tool: 'stick' },
  otto: { fur: 'sandy', wide: 2, hat: 'straw', cloth: 'teal', tool: 'ladles' },
};
// The heads. 1 to 5 the fur from dark to light, a to e the cream, o the line, E eye, W the light in it, N nose, P and p the ear
const HEAD = [
  '.....ooo................',
  '....o445o...............',
  '...o4PPP4oooooo.........',
  '...o3Ppp344455554oo.....',
  '..o123pp34444444455oo...',
  '..o2333333333444444455o.',
  '.o122333333oEE3444444NNo',
  '.o12333333EEWE444444NNNo',
  'o112333333EEEE3ddddddNno',
  'o112222233aEEbdddddddoo.',
  'o11122223abccdddddbbo...',
  '.o111222abccccddddoo....',
  '..o1112abccccccoo.......',
];
// (the same head turned to whoever is making that sound: its left half and the middle)
const FACE = [
  '..ooo.....',
  '.o344o....',
  'o34PPooooo',
  'o3PPp34444',
  'o23pp33444',
  '.o22333344',
  '.o12333334',
  '.o12oEE333',
  '.o1oEEEE33',
  '.o12EEEE4c',
  '.o112EEbcd',
  '..o11abcNN',
  '..o11abcNN',
  '...o1abccN',
  '....oabNNc',
  '......oooo',
].map(r => r + [...r.slice(0, -1)].reverse().join(''));
const HATS = {
  helmet: { x: 0, y: -4, fx: 0, rows: [
    '......ooooooo.......',
    '....oo3444555oo.....',
    '...o2334444555oGGo..',
    '..o223334444455GgGo.',
    '..o223334444445GGGo.',
    '.o1222333344444oGo..',
    '.oooooooooooooooooo.',
    '.o233344444555555555o',
    '..oooooooooooooooooo.'], ramp: 'yellow' },
  bobble: { x: 1, y: -9, fx: 0, rows: [
    '....oooo..........',
    '...odeeeo.........',
    '..obddeedo........',
    '..obcdddco........',
    '...oabcbo.........',
    '...oo23oooo.......',
    '..o2334r44455o....',
    '.o12r34434r4455o..',
    '.o1234r4444r445o..',
    'o12r34443r4444r5o.',
    'oabcbcdcdedededeo.',
    'oaabbcbcdcdcdeddeo',
    '.oooooooooooooooo.'], ramp: 'red' },
  scarf: { x: -3, y: -1, fx: 0, rows: [
    '........oooooo.......',
    '......oo344455oo.....',
    '.....o233w4445w5oo...',
    '....o23344444w4455o..',
    '...o223w34444444oo...',
    '..oo2333o3w34ooo.....',
    '.o32o23o.ooo.........',
    'o4322oo..............',
    'o33o32o..............',
    '.oo.o32o.............',
    '.....oo..............'], ramp: 'berry' },
  cap: { x: 0, y: -2, fx: 0, rows: [
    '.....ooooooo........',
    '...oo34455555oo.....',
    '..o233434454555oo...',
    '.o12233444544555555o',
    '.o1122333434444oooo.',
    '..ooooooooooo111222o',
    '............oooooooo'], ramp: 'tweed' },
  top: { x: 1, y: -15, fx: 0, rows: [
    '...oooooooooo....',
    '..o1122233345o...',
    '..o1111222234o...',
    '..o1122233345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...o112223345o...',
    '...oRRRRrrrrso...',
    '...oRRRrrrrrso...',
    '...oRRRRrrrrso...',
    '.ooo112223345oooo.',
    'o1122222333334445o',
    '.oooooooooooooooo.'], ramp: 'night' },
  straw: { x: -3, y: -6, fx: 0, rows: [
    '........oooooooo........',
    '.......o344445555o......',
    '......o23434445455o.....',
    '......o2334344454 5o.....'.replace(' ', ''),
    '......oRRRrrrrrrrso.....',
    '......oRRRRrrrrrrso.....',
    '.ooooo2333434344445ooooo',
    'o122333434344444545455 5o'.replace(' ', ''),
    '.ooo2323233333334344ooo.',
    '....oooooooooooooooo....'], ramp: 'straw' },
};
const HUMAN = { r: stuff.red[3], R: stuff.red[2], s: stuff.red[4], w: WHITE, G: ink('#fff8c9'), g: WHITE };

/** a stoat without its arms and legs. o: { lean -2 to 2, phase 0 to 1 for the tail and what flaps, look: '' | 'face' | 'back', blink, winter, ears, sink } */
const CELL = { w: 112, h: 100, x: 50, y: 92 };
function trunk(who, o = {}) {
  const k = LOOK[who], p = new Px(CELL.w, CELL.h), fur = o.winter ? WINTER : SUMMER[k.fur], cream = o.winter ? SNOW : CREAM, cloth = stuff[k.cloth], X = CELL.x, Y = CELL.y + (o.sink || 0), lean = o.lean || 0, w = k.wide || 0, cut = k.short || 0, ph = (o.phase || 0) * Math.PI * 2;
  const spine = [[X - 3, Y - 11.5, 6.5 + w], [X - 2.6 + lean * 0.4, Y - 18 + cut * 0.5, 6.3 + w], [X - 0.8 + lean, Y - 24.5 + cut * 0.8, 5.2 + w * 0.6], [X + 1 + lean * 1.4, Y - 29 + cut, 3.9 + w * 0.15], [X + 1.8 + lean * 1.6, Y - 32 + cut, 3.8]];
  // the tail, behind: long, brushed, and black at the end in every season
  const wag = Math.sin(ph) * 1.6, wave = Math.cos(ph) * 1.6, tail = [[X - 7 - w, Y - 9, 2], [X - 13 - w, Y - 7.5 + wag * 0.4, 2.4], [X - 18 - w, Y - 10 + wag, 2.6], [X - 20.5 - w - wave * 0.4, Y - 16 + wag, 2.7], [X - 20 - w - wave, Y - 22 + wag, 3], [X - 17.5 - w - wave * 1.5, Y - 27 + wag, 2.2], [X - 15.5 - w - wave * 1.7, Y - 30 + wag, 0.8]];
  tube(p, tail, (nx, ny, nz, t, s, x, y) => lit(t > 0.6 + (hash(x, y) - 0.5) * 0.1 ? COAL : fur, nx, ny, nz, (hash(x - y, y >> 1) - 0.5) * 0.22 - 0.1));
  // the long body: fur behind, cream in front, and what is worn over it
  tube(p, spine, (nx, ny, nz, t, s, x, y) => {
    const tuft = (hash(x + (y >> 1), y >> 1) - 0.5) * 0.2, front = s > 0.12 + tuft * 0.8;
    const wear = worn(who, cloth, t, s, nx, ny, nz, x - X, y - Y, tuft); if (wear) return wear;
    return front ? lit(cream, nx, ny, nz, 0.06 + tuft * 0.4) : lit(fur, nx, ny, nz, tuft);
  });
  extra(p, who, cloth, X, Y, lean, w, cut, ph);
  p.outline();
  // the head, and a hat on it
  const face = o.look === 'face', back = o.look === 'back', rows = face ? FACE : HEAD, hx = Math.round(X + lean * 1.6) + (face ? -7 : back ? -16 : -7) + (o.hx || 0), hy = Math.round(Y - 42 + cut) + (face ? -2 : 0) + (o.hy || 0);
  const pal = { o: fur[0], 1: fur[1], 2: fur[2], 3: fur[3], 4: fur[4], 5: fur[5], a: cream[1], b: cream[2], c: cream[3], d: cream[4], e: cream[5], E: o.blink ? fur[1] : BLACK, W: o.blink ? fur[1] : WHITE, N: ink('#2a1620'), n: ink('#7c5a68'), P: PINK, p: ROSE };
  p.rows(hx, hy, rows, pal, back);
  const lid = (x, y, n) => p.box(hx + (back ? 23 - x - n + 1 : x), hy + y, n, 1, BLACK), skin = (x, y, n) => p.box(hx + (back ? 23 - x - n + 1 : x), hy + y, n, 1, fur[3]);
  if (o.blink) for (const [ex, ey] of face ? [[4, 9], [11, 9]] : [[0, 0]]) { if (face) p.box(hx + ex, hy + ey, 4, 1, BLACK); else { skin(10, 6, 4); skin(10, 7, 4); skin(10, 9, 4); lid(10, 8, 4); } }
  else if (face) { p.dot(hx + 5, hy + 8, WHITE); p.dot(hx + 13, hy + 8, WHITE); if (who === 'bram') for (const q of [3, 12]) { p.box(hx + q, hy + 7, 4, 1, fur[3]); p.box(hx + q, hy + 8, 4, 1, fur[2]); } }
  else if (o.squint) { skin(10, 6, 4); skin(11, 9, 2); lid(10, 7, 4); skin(10, 8, 1); lid(11, 8, 2); }
  else if (who === 'bram') { skin(10, 6, 4); p.box(hx + (back ? 10 : 10), hy + 7, 4, 1, fur[2]); p.dot(hx + (back ? 11 : 12), hy + 8, WHITE); }
  else if (who === 'maud') { skin(11, 6, 3); lid(10, 7, 4); p.dot(hx + (back ? 11 : 12), hy + 8, WHITE); }
  else if (who === 'tick') { lid(10, 6, 4); p.box(hx + (back ? 10 : 12), hy + 7, 2, 1, WHITE); lid(11, 9, 3); }
  hat(p, k.hat, hx, hy, face, back, fur);
  // (whiskers, past the line: the only things that are)
  const hair = cream[o.winter ? 1 : 2]; if (face) for (const d of [-1, 1]) for (const dy of [-1, 2]) p.line(hx + 9 + d * 8, hy + 12, hx + 9 + d * 13, hy + 12 + dy, hair);
  else { const wx = hx + (back ? 5 : 18), d = back ? -1 : 1; p.line(wx, hy + 10, wx + d * 7, hy + 11, hair); p.line(wx - d, hy + 11, wx + d * 5, hy + 14, hair); }
  return p;
}
function hat(p, kind, hx, hy, face, back, fur) {
  const h = HATS[kind]; if (!h) return; const r = stuff[h.ramp], w = Math.max(...h.rows.map(q => q.length)), pal = { ...HUMAN, o: r[0], 1: r[1], 2: r[2], 3: r[3], 4: r[4], 5: r[5], a: stuff.linen[1], b: stuff.linen[2], c: stuff.linen[3], d: stuff.linen[4], e: stuff.linen[5] };
  p.rows(back ? hx + 24 - h.x - w : hx + h.x + (face ? h.fx : 0), hy + h.y, h.rows, pal, back);
  // (an ear comes out under the brim, so that nobody is taken for a bear)
  const ear = ['.oo..', 'o44o.', 'o3P4o', 'o2p3o', '.oo..'], coat = { ...fur, o: fur[0], P: PINK, p: ROSE };
  if (!face) p.rows(hx + (back ? 16 : 3), hy + (kind === 'scarf' ? 6 : 4), ear, coat, back); else for (const d of [0, 1]) p.rows(hx + (d ? 16 : -2), hy + 2, ear, coat, !!d);
}
/** what is worn, as part of the body it is on: t from the hip (0) to the neck (1), s from the back (-1) to the front (1) */
function worn(who, c, t, s, nx, ny, nz, x, y, tuft) {
  const cloth = (more = 0) => lit(c, nx, ny, nz, more);
  if (who === 'maud') { if (t < 0.5) return Math.abs(t - 0.47) < 0.03 ? c[2] : cloth(s > 0.3 && t > 0.3 && t < 0.36 ? -0.3 : 0); if (t < 0.92 && Math.abs(s - (t - 0.5) * 0.2 - 0.02) < 0.2) return cloth(0.1); }
  if (who === 'orrin' && t > 0.12 && t < 0.86 && s < 0.5) return t < 0.24 ? ((x + 40) & 1 ? c[1] : cloth(-0.1)) : Math.abs(t - 0.62) < 0.05 ? stuff.linen[(x & 1) ? 3 : 4] : cloth((x & 1) && (y & 1) ? -0.12 : 0);
  if (who === 'alder') { if (s > -0.15 && t < 0.74) return Math.abs(s + 0.1) < 0.06 ? c[2] : lit(c, nx, ny, nz, 0.12); if (Math.abs(t - 0.46) < 0.05) return c[2]; }
  if (who === 'tick' && t > 0.84) return cloth(0.05);
  if (who === 'nettie' && t > 0.14 && t < 0.84 && s < 0.42) return Math.abs(s - 0.36) < 0.09 ? c[1] : cloth((x + y) % 4 === 0 || (x - y + 400) % 4 === 0 ? -0.16 : 0);
  if (who === 'bram' && t > 0.1 && t < 0.92 && s < 0.36) return s > 0.18 ? lit(c, nx, ny, nz, 0.35) : cloth(0.04);
  if (who === 'otto' && t > 0.1 && t < 0.88) return lit(((y + 600) % 5) < 2 ? c : stuff.linen, nx, ny, nz, 0);
  return 0;
}
/** what hangs loose: a scarf that flies, an apron's bow, the tails of a coat, straps and buttons */
function extra(p, who, c, X, Y, lean, w, cut, ph) {
  const nx = X + lean * 1.4, ny = Y - 29 + cut;
  if (who === 'maud') { p.box(Math.round(X + 2 + lean * 0.5), Y - 19, 2, 2, BRASS[4]); p.dot(X + 3 + lean * 0.5, Y - 18, BRASS[2]); }
  if (who === 'alder') { p.rows(X - 13, Y - 20, ['.33...', '3443..', '34423.', '.3324.', '..23..', '.33.3.', '33..3.'], { 2: c[2], 3: c[3], 4: c[4] }); p.rows(X + 1, Y - 13, ['1.111.1', '.......'], { 1: c[2] }); }
  if (who === 'tick') { p.rows(Math.round(nx - 6), Math.round(ny - 1), ['.23344445.', '2233444455', '.223344455', '....23344.', '.....344..', '......4...'], { 2: c[2], 3: c[3], 4: c[4], 5: c[5] }); }
  if (who === 'nettie') for (const q of [0, 1, 2]) p.dot(X + 2 + lean * (0.5 + q * 0.2), Y - 15 - q * 4, BRASS[4]);
  if (who === 'bram') { for (let i = 0; i < 9; ++i) p.box(X - 11 + (i > 5 ? 1 : 0), Y - 14 + i, 5 - (i >> 1), 1, i < 2 ? c[2] : c[1]); p.rows(Math.round(nx), Math.round(ny - 1), ['34.45', '33443', '32.43'], { 2: stuff.red[2], 3: stuff.red[3], 4: stuff.red[4], 5: stuff.red[5] }); for (const q of [0, 1]) p.dot(X + 2, Y - 16 - q * 4, BRASS[4]); }
  if (who === 'fenn') {
    tube(p, [[nx - 4, ny + 2, 2.6], [nx + 1, ny + 2.6, 3], [nx + 5.5, ny + 0.4, 2.4]], (ax, ay, az, t, s, x) => lit(((x + 90) >> 1) % 3 ? c : stuff.linen, ax, ay, az, 0));
    for (let i = 0; i < 26; ++i) { const y = ny + 2 + Math.sin(i / 4.4 - ph) * (0.6 + i * 0.1) + i * 0.16, r = ((i >> 1) % 4) < 2 ? c : stuff.linen; for (let k = 0; k < 5; ++k) if (i < 25 || k % 2 === 0) p.dot(nx - 5 - i, y + k, r[k === 0 ? 4 : k < 3 ? 3 : k < 4 ? 2 : 1]); }
  }
}


/** a leg, drawn from the hip to a foot at (dx, dy) from where the stoat stands; toe turns the foot, down is more */
function leg(who, dx, dy, toe, far, winter) {
  const k = LOOK[who], p = new Px(CELL.w, CELL.h), fur = winter ? WINTER : SUMMER[k.fur], X = CELL.x, Y = CELL.y, dark = far ? -0.52 : -0.04, hx = X + (far ? 0.5 : -3), hy = Y - 9.5, ax = X + dx - 1, ay = Y + dy - 2.6;
  const reach = Math.hypot(ax - hx, ay - hy), bend = Math.sqrt(Math.max(0, 25 - reach * reach / 4)), mx = (ax + hx) / 2 + bend * (ay - hy) / (reach || 1), my = (ay + hy) / 2 - bend * (ax - hx) / (reach || 1);
  const c = who === 'maud' ? stuff.denim : null;
  turned(p, X + dx, Y + dy - 1.6, toe, -4, 6, -2.4, 1.6, (u, v) => { const q = (u - 1) / 5, e = v / 2.2; if (q * q * q * q + e * e > 1) return 0; return lit(fur, q * 0.6, e, 0.7, dark + 0.12); });
  tube(p, [[hx, hy, 3.6], [mx, my, 2.9], [ax, ay, 2]], (nx, ny, nz, t) => c && t < 0.8 ? lit(c, nx, ny, nz, dark + (t > 0.66 ? 0.3 : 0)) : lit(fur, nx, ny, nz, dark));
  return p.outline();
}

// How an arm goes: the elbow and the hand, from the shoulder, and how the tool in it is turned (level and ahead is 0, up is less).
// `rest` and `rest2` are carried on the way, `lift` to `over` go back, two come down, `hit` is the blow, and two let it go. A blow ends
// at the top of what is struck, so it is another for something soft; for something loud they jump
const ARMS = ['rest', 'rest2', 'lift', 'up', 'over', 'fall', 'fall2', 'hit', 'back', 'ease'];
const BLOW = { soft: [6, 4, 11, 6, 0.42], hit: [6, 1, 13, 1, 0.1] };
const SWING = { rest: [3, 6, 11, 7, -0.8], rest2: [3, 6, 11, 6, -0.72], lift: [5, 2, 7, -4, -1.6], up: [3, -4, 1, -11, -2.3], over: [1, -5, -3, -11, -2.75], fall: [4, -5, 6, -11, -1.5] };
const swing = (pose, tile) => { const b = BLOW[tile] || BLOW.hit, off = (dy, t) => [b[0], b[1] + dy * 0.5, b[2] - (dy ? 1 : 0), b[3] + dy, b[4] + t]; return SWING[pose] || { fall2: [b[0], b[1] - 4, b[2] - 1, b[3] - 7, b[4] - 0.7], hit: b, back: off(-2, -0.3), ease: [4, 4, 11, 4, -0.6] }[pose]; };
// (two hands on it, up and down: how far its foot is over the ground, for a thing so high; and what is squeezed and not swung)
const LIFT = { rest: 9, rest2: 10, lift: 24, up: 36, over: 38, fall: 37, fall2: 34, hit: 0, back: 3, ease: 14 }, HIGH = { soft: 16, hit: 27 };
const HOLD = { rest: [3, 5, 8, 5, 0.3], rest2: [3, 5, 8, 4, 0.36], lift: [4, 4, 8, 3, 0.1], up: [3, 3, 6, 1, -0.1], over: [2, 3, 5, 1, -0.14], fall: [5, 3, 9, 1, -0.05], fall2: [5, 3, 10, 2, 0], hit: [6, 3, 13, 2, 0.04], back: [6, 3, 12, 2, 0.02], ease: [4, 4, 9, 4, 0.2] };
const OPEN = { rest: 0.35, rest2: 0.35, lift: 0.8, up: 1, over: 1, fall: 0.8, fall2: 0.45, hit: 0, back: 0.1, ease: 0.25 };

function tool(p, kind, x, y, turn, open) {
  const wood = (v, u, more = 0) => OAK[Math.max(1, Math.min(5, (v < -0.4 ? 5 : v < 0.5 ? 4 : 2) + more - (hash(u >> 1, 3) > 0.8 ? 1 : 0)))];
  const rod = (a, b, r = 1.2, more = 0) => turned(p, x, y, turn, a, b, -r, r, (u, v) => wood(v / r, u, more));
  if (kind === 'rammer') {
    const cx = Math.round(x + 1), b = Math.round(CELL.y - open); for (let j = b - 36; j < b - 8; ++j) for (let i = 0; i < 3; ++i) p.dot(cx - 1 + i, j, OAK[[3, 4, 5][i] - (hash(j >> 1, 8) > 0.75 ? 1 : 0)]);
    p.box(cx - 6, b - 38, 13, 3, OAK[4]); p.box(cx - 6, b - 38, 13, 1, OAK[5]); p.box(cx - 6, b - 36, 13, 1, OAK[2]);
    for (let j = 0; j < 9; ++j) for (let i = -8; i <= 8; ++i) p.dot(cx + i, b - 9 + j, j === 0 ? IRON[5] : j === 8 ? IRON[1] : j === 2 ? IRON[2] : IRON[i < -5 ? 1 : i < 0 ? 2 : i < 4 ? 3 : i < 7 ? 4 : 3]);
    return;
  }
  if (kind === 'hatchet') {
    rod(-5, 19, 1.3);
    turned(p, x, y, turn, 11, 22, -4, 10, (u, v) => { const flare = 2.4 + Math.max(0, v) * 0.42, q = u - 16; if (Math.abs(q) > flare || (v < -2.6 && Math.abs(q) > 2)) return 0; return v > 7.6 ? IRON[5] : v > 5.6 ? IRON[4] : q > flare - 1.4 ? IRON[4] : v < -1.5 ? IRON[1] : q < -flare + 1.4 ? IRON[1] : IRON[v > 2 ? 3 : 2]; });
    return;
  }
  if (kind === 'beater') { // (cane, plaited into a knot of three loops)
    rod(-4, 13, 1.1); const loop = (cu, cv, r) => turned(p, x, y, turn, cu - r - 1, cu + r + 1, cv - r - 1, cv + r + 1, (u, v) => { const d = Math.hypot(u - cu, v - cv); return Math.abs(d - r) < 1.05 ? (v - cv < -r * 0.3 ? OAK[5] : v - cv > r * 0.5 ? OAK[3] : OAK[4]) : 0; });
    loop(16, -3.4, 3.6); loop(16, 3.4, 3.6); loop(21, 0, 3.8); return;
  }
  if (kind === 'spoon') { rod(-2, 0, 0); turned(p, x, y, turn, -3, 11, -0.9, 0.9, (u, v) => (v < 0 ? IRON[5] : IRON[3])); turned(p, x, y, turn, 10, 18, -3.2, 3.2, (u, v) => { const a = (u - 14) / 3.9, b = v / 3.1, q = a * a + b * b; return q > 1 ? 0 : q > 0.62 ? (b < 0 ? IRON[5] : IRON[2]) : a + b < -0.3 ? IRON[2] : a + b > 0.45 ? IRON[5] : IRON[4]; }); return; }
  if (kind === 'stick') { rod(-6, 15, 1); turned(p, x, y, turn, 13, 21, -3.4, 3.4, (u, v) => { const a = (u - 17) / 3.4, b = v / 3.2, q = a * a + b * b; return q > 1 ? 0 : a * 0.3 + b < -0.35 ? CREAM[5] : a + b > 0.6 ? CREAM[2] : CREAM[4]; }); return; }
  if (kind === 'bellows') {
    const fat = 2.4 + open * 5.2, r = stuff.red;
    turned(p, x, y, turn, -7, 21, -10, 10, (u, v) => {
      if (u < 0) return Math.abs(Math.abs(v) - fat * 0.9) < 1.1 ? (v < 0 ? OAK[5] : OAK[3]) : 0; if (u > 14) return Math.abs(v) < 1.7 - (u - 14) * 0.12 ? (v < -0.4 ? BRASS[5] : v < 0.7 ? BRASS[3] : BRASS[2]) : 0;
      const e = fat * Math.sqrt(Math.max(0, 1 - ((u - 5) / 10) ** 2)) + 0.6; if (Math.abs(v) > e) return 0; if (Math.abs(v) > e - 1.6) return v < 0 ? OAK[5] : OAK[2]; return (Math.floor(u) % 3 === 0) ? r[1] : v < 0 ? r[4] : r[3];
    }); return;
  }
  if (kind === 'cracker') { for (const d of [-1, 1]) turned(p, x, y, turn + d * open * 0.42, -1, 17, -1.5, 1.5, (u, v) => (u > 10 && v * d < 0 && Math.floor(u) % 2 ? IRON[1] : v < -0.4 ? IRON[5] : v < 0.6 ? IRON[3 + (d < 0 ? 1 : 0)] : IRON[2])); turned(p, x, y, turn, 15, 18, -2 - open * 6, 2 + open * 6, (u, v) => 0); ball(p, x, y, 1.6, 1.6, (u, v) => (v < 0 ? BRASS[5] : BRASS[3])); return; }
  if (kind === 'ladle') { turned(p, x, y, turn, -4, 15, -1, 1, (u, v) => (v < 0 ? IRON[5] : IRON[3])); turned(p, x, y, turn, 13, 22, -4.4, 4.4, (u, v) => { const a = (u - 17.5) / 4.2, b = v / 4, q = a * a + b * b; return q > 1 ? 0 : b < -0.42 ? IRON[1] : a + b > 0.55 ? IRON[5] : b < 0 ? IRON[4] : a < -0.4 ? IRON[2] : IRON[3]; }); }
}
/** an arm and what is in it, the shoulder in the middle of the cell. far: the one behind, which only some have a use for */
function arm(who, pose, far, winter, tile = 'hit') {
  const k = LOOK[who], p = new Px(CELL.w, CELL.h), fur = winter ? WINTER : SUMMER[k.fur], X = CELL.x, Y = CELL.y - 26, sleeve = { orrin: stuff.wool, bram: stuff.night, otto: stuff.teal }[who];
  const both = k.tool === 'rammer', held = ['bellows', 'cracker'].includes(k.tool), other = { rest: 'rest2', rest2: 'rest', lift: 'rest', up: 'ease', over: 'back', fall: 'back', fall2: 'ease', hit: 'up', back: 'over', ease: 'lift' };
  const top = HIGH[tile] || HIGH.hit, off = !both ? 0 : pose === 'hit' ? top - 8 : pose === 'back' ? top + 2 : LIFT[pose];
  let [ex, ey, hx, hy, turn] = held ? HOLD[pose] : both ? [8, 9 - off * 0.36, 19, 14 - off, 0] : swing(far && k.tool === 'ladles' ? other[pose] : pose, tile); const x = X + hx, y = Y + hy;
  if (far) { if (k.tool === 'ladles') tool(p, 'ladle', x + 2, y - 1, turn, 0); else if (both) { hy -= 7; ey -= 3; } else if (k.tool !== 'bellows') return null; else { hy -= 3; hx += 1; } }
  else tool(p, k.tool === 'ladles' ? 'ladle' : k.tool, both ? x : x, y, turn, both ? off : OPEN[pose]);
  p.outline();
  const q = new Px(CELL.w, CELL.h), sx = far ? 3 : 0, dark = far ? -0.4 : 0;
  tube(q, [[X + sx, Y, 3.2], [X + sx + ex, Y + ey, 2.7], [X + hx, Y + hy, 2.2]], (nx, ny, nz, t, s, a, b) => sleeve && t < 0.86 ? lit(who === 'otto' ? (((a + b) % 5) < 2 ? sleeve : stuff.linen) : sleeve, nx, ny, nz, dark + (t > 0.74 && who === 'orrin' ? -0.2 : 0.02)) : lit(fur, nx, ny, nz, dark));
  ball(q, X + hx + 0.5, Y + hy, 2.7, 2.5, (u, v, w) => lit(fur, u, v, w, dark + 0.2)); q.outline(); p.paste(q, 0, 0); return p;
}
/** where the shoulder of a trunk is, from the middle of an arm's cell */
const shoulder = (who, lean) => [Math.round(0.5 + lean), LOOK[who].short || 0];

// ---------------------------------------------------------------- what they hit
const PITH = ramp('#4b2c1a', '#a06a3c', '#c8925a', '#e2b67a', '#f5d79e', '#fff0c8'), MOSS = ramp('#1c3018', '#2f5a2a', '#4a7f35', '#74a845', '#a9cf5f', '#dcee94'), CLOUD = ramp('#5c6a86', '#8d9cb6', '#b8c4d6', '#dbe3ec', '#f6f9fc', '#ffffff'), EARTHY = ramp('#22131a', '#3f2622', '#5f3a2a', '#835337', '#a9744c', '#cf9f70');
const POT = ramp('#12141f', '#262c3b', '#3a4456', '#546377', '#8496a8', '#cfdbe4'), CARPET = ramp('#3d0d1c', '#74182c', '#a3283a', '#cf4350', '#ea7a72', '#ffc0a8');
const THING = { w: 96, h: 76, x: 48, foot: 70 };
/** the grain of a cut trunk: rings, a split, and the light of it by how far out (q) and which way (a) */
const rings = (q, u, v, x, y, seed) => { const wob = q * 1.04 + 0.05 * Math.sin(Math.atan2(v, u) * 3 + seed), n = Math.floor(wob * 5.6); return wob > 0.93 ? OAK[u > 0.2 ? 4 : 2] : wob > 0.82 ? PITH[2] : (n % 2 ? PITH[u - v > 0.3 ? 4 : 3] : PITH[u - v > -0.35 ? 5 : 4]); };
const bark = (nx, nz, y, seed, more = 0) => { const a = Math.asin(Math.max(-1, Math.min(1, nx))) * 3.1 + seed + 0.34 * Math.sin(y * 0.34 + seed) + 0.12 * Math.sin(y * 0.9), k = Math.floor(a), g = a - k, v = nx * 0.55 + nz * 0.42 + 0.32 + more - (g < 0.2 ? 0.42 : g > 0.68 ? -0.14 : 0) - ((y + k * 5 + 60) % 13 < 1 ? 0.2 : 0); return OAK[Math.max(1, Math.min(5, 1 + Math.floor(v * 3.5)))]; };

/** a thing of a stoat's, `h` high, standing at (x, foot). state 0 as it stands, 1 just struck, 2 and 3 a moment after
 *  @param {any} p @param {string} who @param {number} h @param {number} x @param {number} foot @param {number} [state] @param {number} [many] half the room it has among others */
function draw(p, who, h, x, foot, state = 0, many = 0) {
  const sq = state === 1 ? Math.max(1, Math.round(h * 0.17)) : state === 2 ? -Math.round(h * 0.05) : 0, H = h - sq, top = foot - H, big = h > 17; // (struck, it gives, and springs back)
  if (who === 'maud') {
    const r = Math.min(many || 99, Math.max(4, h * 0.5)) + (state === 1 && !many ? 1.5 : 0), tilt = Math.max(2, r * 0.32);
    for (let y = Math.round(top + tilt); y <= foot; ++y) { const up = foot - y, root = big ? Math.max(0, 5 - up) : 0; for (let i = -Math.ceil(r + 6); i <= r + 6; ++i) { const rr = r + root * root * 0.17, dip = Math.min(tilt * 0.34, Math.sqrt(Math.max(0, 1 - (i / rr) ** 2)) * tilt * 0.6); if (Math.abs(i) > rr || y > foot - (big && Math.sin(i * 0.8 + 0.6) < -0.55 ? 2 : 0) - tilt * 0.34 + dip) continue; const nx = i / rr; p.dot(x + i, y, bark(nx, Math.sqrt(1 - nx * nx), y, h, up < 2 ? -0.18 : y < top + tilt * 2 ? 0.05 : 0)); } }
    ball(p, x, top + tilt, r, tilt, (u, v, w, i, j) => rings(Math.sqrt(u * u + v * v), u, v, i, j, h));
    if (big) { p.line(x + 1, top + tilt, x - r * 0.62, top + tilt * 1.5, OAK[3]); p.line(x + 1, top + tilt, x + r * 0.3, top + tilt * 0.45, OAK[3]);
      for (let i = 0; i < 9; ++i) p.dot(x - r + i * 0.7 + hash(i) * 2, top + tilt + 3 + hash(i, 2) * (h * 0.3), MOSS[2 + (i % 3)]);
      if (state !== 1) { p.box(x - r - 3, foot - 4, 2, 4, CREAM[3]); p.box(x - r - 6, foot - 6, 8, 2, stuff.red[3]); p.box(x - r - 5, foot - 7, 6, 1, stuff.red[4]); p.dot(x - r - 4, foot - 6, WHITE); p.dot(x - r - 1, foot - 7, WHITE); } }
  } else if (who === 'orrin') {
    const r = Math.min(many || 99, Math.max(3.6, H * 0.4)), len = many ? many + 0.4 : Math.max(7, h * 0.7), cy = foot - r - (big ? 4 : 0), ex = x + len - r * 0.62;
    if (big) for (const q of [-0.62, 0.42]) { p.box(x + len * q - 4, foot - 5, 9, 5, EARTHY[2]); p.box(x + len * q - 4, foot - 5, 9, 1, EARTHY[4]); p.box(x + len * q - 4, foot - 1, 9, 1, EARTHY[1]); }
    for (let j = Math.ceil(cy - r); j <= cy + r; ++j) { const ny = (j - cy) / r, bow = Math.sqrt(Math.max(0, 1 - ny * ny)); for (let i = Math.round(x - len - bow * r * 0.2); i <= ex; ++i) { const a = Math.asin(Math.max(-1, Math.min(1, ny))) * 3.4 + 0.25 * Math.sin(i * 0.3 + h), g = a - Math.floor(a), v = -ny * 0.55 + bow * 0.36 + 0.3 - (g < 0.22 ? 0.3 : 0) + (hash(i >> 2, Math.floor(a)) - 0.5) * 0.2; p.dot(i, j, OAK[Math.max(1, Math.min(5, 1 + Math.floor(v * 3.7)))]); } }
    ball(p, ex, cy, r * 0.58, r, (u, v, w, i, j) => rings(Math.sqrt(u * u + v * v), u, v, i, j, h + 2));
    if (big) { ball(p, x - len * 0.42, cy + r * 0.1, 3, 2.4, (u, v) => (u * u + v * v < 0.35 ? OAK[1] : u + v > 0.3 ? OAK[4] : OAK[2])); for (let i = 0; i < len * 0.9; ++i) if (hash(i, 9) > 0.35) p.box(x - len + 2 + i, Math.round(cy - r + (hash(i, 4) > 0.6 ? 1 : 0)), 1, 1 + Math.round(hash(i, 6) * 2.4), MOSS[hash(i, 7) > 0.5 ? 4 : 3]); }
    if (state) { const d = Math.max(3, r * (state === 1 ? 0.95 : 0.7)); for (let j = 0; j < d; ++j) { const w = (d - j) * 0.5; for (let i = -Math.ceil(w); i <= w; ++i) p.dot(x + 1 + i, cy - r + j, i > w * 0.1 ? PITH[5] : PITH[3]); } }
  } else if (who === 'alder') {
    const w = many ? many - 0.6 : Math.max(5, h * 0.44), hang = Math.round(h * 0.76), flap = [0, 9, -5, 2][state] * (h / 28), y0 = foot - h + 2;
    if (!many) for (const d of [-1, 1]) { const px = Math.round(x + d * (w + 5)); for (let y = foot - h - 2; y <= foot; ++y) for (let i = -1; i <= 1; ++i) p.dot(px + i, y, OAK[[2, 4, 5][i + 1] - (hash(y >> 1, px) > 0.8 ? 1 : 0)]); p.box(px - 2, foot - h - 3, 5, 2, OAK[4]); p.box(px - 3, foot - 1, 7, 2, OAK[2]); }
    if (!many) p.line(x - w - 5, y0, x + w + 5, y0, stuff.linen[3]);
    for (let j = 0; j < hang; ++j) for (let i = -Math.round(w); i <= w; ++i) {
      const t = j / hang, dx = flap * t * t + (state ? Math.sin(t * 5 + state) * 1.2 : 0), up = state === 1 ? Math.round(t * t * 4 * (0.6 + 0.4 * Math.sin(i * 0.4))) : 0, fold = Math.sin(i * 0.62 + t * 1.6 + state) * 0.13 + i / w * 0.1, u = i / w, v = t * 2 - 1, edge = Math.max(Math.abs(u), Math.abs(v)), dia = Math.abs(u) * 1.15 + Math.abs(v), fr = j > hang - 4;
      const s = fr ? stuff.linen : edge > 0.86 ? stuff.night : edge > 0.72 ? stuff.yellow : dia < 0.26 ? stuff.teal : dia < 0.5 ? stuff.yellow : dia < 0.62 ? stuff.night : CARPET; if (fr && (i & 1)) continue;
      p.dot(x + i + dx, y0 + j - up, s[Math.max(1, Math.min(5, Math.round(3.1 + fold * 6 - (j < 2 ? 1 : 0) + ((i + j) % 4 === 0 ? -0.4 : 0))))]);
    }
    if (!many) for (const d of [-0.72, 0.72]) { p.box(Math.round(x + d * w) - 1, y0 - 2, 2, 5, PITH[4]); p.box(Math.round(x + d * w), y0 - 2, 1, 5, PITH[3]); }
  } else if (who === 'tick') {
    const r = Math.min(many || 99, Math.max(2.6, h * 0.33)) + (state === 1 ? 1 : 0), tilt = Math.max(1.4, r * 0.36), paper = stuff.teal;
    for (let y = Math.round(top + tilt); y <= foot; ++y) { const t = (y - top) / H; for (let i = -Math.round(r); i <= r; ++i) { const nx = i / (r + 0.3), low = Math.sqrt(1 - nx * nx) * tilt; if (y > foot - tilt + low) continue; const label = H > 11 && t > 0.26 && t < 0.84, m = nx < -0.7 ? 1 : nx < -0.35 ? 2 : nx < 0.1 ? 3 : nx < 0.42 ? 4 : nx < 0.66 ? 5 : 3, sun = Math.hypot(i - 0.5, y - (top + H * 0.56)); p.dot(x + i, y, label ? (h > 14 && sun < r * 0.52 ? stuff.yellow[sun < r * 0.24 ? 5 : 4 - (nx < -0.2 ? 1 : 0)] : Math.abs(t - 0.3) < 0.035 || Math.abs(t - 0.8) < 0.035 ? stuff.linen[m] : paper[m]) : IRON[Math.round(y - top) % 3 === 0 ? Math.max(1, m - 1) : m]); } }
    ball(p, x, top + tilt, r, tilt, (u, v) => (u * u + v * v > 0.56 ? IRON[v < 0 ? 4 : 5] : v > 0.2 && u > -0.1 ? IRON[2] : INK));
    if (state && big) p.line(x + r * 0.4, top + H * 0.35, x + r * 0.75, top + H * 0.6, IRON[1]);
  } else if (who === 'fenn') {
    const r = Math.min(many || 99, Math.max(3.4, h * 0.34)), cy = foot - h + r, bow = big ? 2 : 0, sway = [0, 3, 1.5, 0.5][state] * (h / 28); for (let y = Math.round(cy); y <= foot; ++y) { const t = (y - cy) / (foot - cy), dx = Math.sin(t * Math.PI) * bow + sway * (1 - t) ** 2; p.dot(x + dx, y, MOSS[4]); if (h > 10) p.dot(x + dx - 1, y, MOSS[2]); }
    if (!many) for (const [d, l] of [[-1, 9], [1, 11], [-1, 6], [1, 5]]) for (let i = 0; i < l; ++i) { const y = foot - Math.sin(i / l * 2.3) * l * 0.42; p.box(x + d * i, y, 1, 2 + (i % 3 === 0 ? 1 : 0), MOSS[i % 3 === 1 ? 4 : d > 0 ? 3 : 2]); }
    const cx = x + sway; if (state) { ball(p, cx, cy, 2, 1.8, (u, v) => (u - v > 0.2 ? PITH[4] : PITH[2])); for (let i = 0; i < (state === 3 ? 1 : state === 2 ? 3 : 7); ++i) { const a = hash(i, 12) * 6.28; p.line(cx + Math.cos(a) * 2, cy + Math.sin(a) * 2, cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, CLOUD[3]); } }
    else ball(p, cx, cy, r + 0.6, r + 0.6, (u, v, w, i, j) => { const q = Math.sqrt(u * u + v * v), a = Math.atan2(v, u) / 6.283 * (big ? 17 : 11), ray = Math.abs(a - Math.round(a)); if (q > 0.84 && (ray > 0.3 || hash(Math.round(a) + 30, 5) > 0.8)) return 0; if (q < 0.17) return PITH[2]; if (q > 0.74) return (i + j) % 2 === 0 || q < 0.86 ? CLOUD[u - v > 0.25 ? 5 : u - v > -0.6 ? 4 : 3] : 0; return ray < 0.13 + 0.05 / q ? CLOUD[4] : q > 0.5 && (i + j) % 2 ? CLOUD[3] : CLOUD[2 + (u - v > 0.1 ? 1 : 0)]; });
  } else if (who === 'nettie') {
    const r = Math.min(many ? many / 1.22 : 99, Math.max(3, h * 0.34)) + (state === 1 ? 0.8 : 0), cap = Math.max(2, h * 0.24), hop = [0, 0, Math.round(h * 0.16), 1][state], cy = foot - (H - cap) * 0.46, nut = (h - cap) * 0.5;
    if (big) for (const [d, l] of [[-1, 11], [1, 9]]) for (let i = 0; i < l; ++i) { const f = Math.sin(i / l * Math.PI) * 2.6 + ((i % 4) < 2 ? 0.8 : 0); for (let j = 0; j < f; ++j) p.dot(x + d * (i + 3), foot - j, MOSS[j === 0 ? 2 : 3 + (d > 0 ? 1 : 0)]); }
    tube(p, [[x, cy - nut * 0.2, r], [x, cy + nut * 0.35, r * 0.84], [x, foot - 1, r * 0.2]], (nx, ny, nz, t) => { const v = nx * 0.6 - ny * 0.35 + nz * 0.55; return v > 0.78 ? stuff.yellow[5] : lit(SUMMER.sandy, nx, ny, nz, -0.02 + (Math.abs(nx - 0.05) < 0.07 ? -0.12 : 0)); });
    const ky = foot - h + cap - hop; ball(p, x, ky, r * 1.22, cap, (u, v, w, i, j) => { const e = (i + (j >> 1) * 2 + 400) % 4; return OAK[Math.max(1, Math.min(5, Math.round(2.6 + u * 1.3 - v * 0.9 + (e < 1 ? -1.3 : e > 2 ? 0.5 : 0) + ((j & 1) ? -0.4 : 0.2))))]; });
    p.box(x, ky - cap - 3, 2, 4, OAK[2]); p.box(x + 1, ky - cap - 3, 1, 3, OAK[4]);
  } else if (who === 'bram') {
    const r = many ? many / 1.35 : Math.max(3.2, h * 0.27), post = Math.round(x + r + 5), y0 = foot - h, swing = [0, 0.5, -0.32, 0.14][state], tall = Math.max(6, h * 0.62); if (!many) {
      for (let y = y0; y <= foot; ++y) for (let i = 0; i < 4; ++i) p.dot(post + i, y, OAK[[2, 3, 4, 5][i] - (hash(y >> 1, i) > 0.82 ? 1 : 0)]); for (let i = -r - 3; i < r + 11; ++i) for (let j = 0; j < 3; ++j) p.dot(x + i, y0 + j, OAK[[5, 4, 2][j]]);
      for (let i = 0; i < 6; ++i) p.box(post - 6 + i, y0 + 8 - i, 2, 2, OAK[3]); p.box(post - 3, foot - 2, 10, 3, OAK[2]); p.box(post - 3, foot - 2, 10, 1, OAK[4]); }
    const py = y0 + 3; turned(p, x, py, swing, -r - 5, r + 5, 0, tall + 5, (u, v) => {
      if (v < 2) return Math.abs(u) < 1.2 ? IRON[2] : 0; const t = (v - 2) / (tall - 2); if (t > 1) return Math.hypot(u - swing * 6, v - tall - 1) < 2.2 ? (u > 0 ? IRON[3] : IRON[1]) : 0;
      const w = t < 0.18 ? r * (0.35 + t * 2.4) : t < 0.72 ? r * (0.78 + (t - 0.18) * 0.28) : r * (0.93 + (t - 0.72) * 1.35); if (Math.abs(u) > w + 0.3) return 0; const n = u / w;
      return t > 0.9 ? BRASS[n > 0.2 && n < 0.7 ? 5 : n < -0.5 ? 2 : 3] : Math.abs(t - 0.74) < 0.05 ? BRASS[2] : BRASS[n > 0.3 && n < 0.56 ? 5 : n > -0.1 && n < 0.78 ? 4 : n < -0.62 ? 1 : n < -0.3 ? 2 : 3]; });
  } else if (who === 'otto') {
    const r = Math.min(many || 99, Math.max(4.4, h * 0.5)) + (state === 1 && !many ? 1.4 : 0), belly = H * 0.43, cy = foot - belly - (big ? 3 : 1), rim = cy - belly * 0.86, tilt = Math.max(1.6, r * 0.24), soup = ramp('#5a2206', '#a04a10', '#cf7420', '#f0a034', '#ffc95e', '#fff0a8');
    if (h > 10) for (const d of [-0.6, 0.6]) for (let j = 0; j < 5; ++j) p.box(x + d * r - 1 + (d > 0 ? 1 : 0) + (j > 2 ? Math.sign(d) : 0), foot - 4 + j, 3, 1, POT[d > 0 ? 3 : 1]);
    ball(p, x, cy, r, belly, (u, v, w) => { const s = lit(POT, u, v, w, -0.1); return u > 0.34 && u < 0.62 && v < 0.05 && v > -0.62 ? POT[5] : Math.abs(v - 0.08) < 0.09 ? POT[1] : s; });
    ball(p, x, rim, r * 0.94, tilt + 1, (u, v) => POT[u > 0.35 ? 5 : u > -0.2 ? 4 : 2]); ball(p, x, rim - 0.4, r * 0.8, tilt, (u, v, w, i) => soup[state && Math.abs(Math.hypot(u, v) - 0.6) < 0.16 ? 5 : u - v > 0.7 ? 4 : v < -0.45 ? 2 : 3]);
    if (big) { for (const d of [-1, 1]) { const hx = x + d * (r + 0.6); p.box(hx - 1, cy - belly * 0.46, 3, 1, POT[d > 0 ? 5 : 2]); p.box(hx + d, cy - belly * 0.46, 2, 6, POT[d > 0 ? 4 : 1]); p.box(hx - 1, cy - belly * 0.46 + 5, 3, 1, POT[2]); } p.box(x - 3, rim, 3, 2, stuff.red[4]); p.box(x + 2, rim - 1, 3, 1, MOSS[4]); }
    if (state === 1) for (const [dx, dy] of [[-0.6, 6], [-0.2, 9], [0.25, 7], [0.6, 10]]) { p.box(x + dx * r, rim - dy * h / 28, 2, 3, soup[4]); p.dot(x + dx * r, rim - dy * h / 28, soup[5]); }
  }
}
const TALL = { soft: 16, hit: 28, loud: 40 }, tall = (who, tile) => Math.round(TALL[tile] * (['tick', 'nettie'].includes(who) ? 0.82 : 1));
const GOLD = { o: ink('#5a3206'), y: ink('#ffcf4e'), Y: ink('#fff0a0'), w: ink('#fff6e0'), W: ink('#5b4a5c') }; for (const c of ['y', 'Y']) LINE[GOLD[c]] = GOLD.o; LINE[GOLD.w] = INK;
const ACCENT = ['YYY.............', 'YYYYY...........', '.yYYYYY.........', '....yYYYYY......', '.......yYYYYY...', '..........yYYYYY', '.......yyYYYYY..', '....yyyyyy......', '.yyyyyy.........', 'yyyyy...........', 'yyy.............'];
const BRACKET = ['..ww', '.ww.', '.ww.', 'ww..', 'ww..', 'ww..', 'ww..', 'ww..', 'ww..', 'ww..', 'ww..', '.ww.', '.ww.', '..ww'];
/** a thing as it stands on a path: how big, how many, and how much of it is out of the mole's hole
 *  @param {string} who @param {string} tile @param {{ state?: number, count?: number, chance?: number, bare?: boolean }} [o] */
function thing(who, tile, o = {}) {
  const p = new Px(THING.w, THING.h), n = o.count || 1, chance = o.chance ?? 100, h1 = n === 1 ? tall(who, tile) : Math.max(8, Math.round(tall(who, tile) * 0.55) + 2 - Math.floor(n / 4) * 2);
  if (n === 1) { draw(p, who, h1, THING.x, THING.foot, o.state); p.outline(); }
  else { const step = Math.min(17, 48 / n), rail = who === 'alder' || who === 'bram'; if (rail) { const w = (n * step) / 2 + 2, y = THING.foot - h1 - 3; p.box(THING.x - w, y, w * 2, 2, OAK[4]); p.box(THING.x - w, y + 1, w * 2, 1, OAK[2]); for (const d of [-w, w - 2]) { p.box(THING.x + d, y, 3, h1 + 4, OAK[3]); p.box(THING.x + d + 2, y, 1, h1 + 4, OAK[5]); } p.outline(); }
    for (let i = 0; i < n; ++i) { const one = new Px(THING.w, THING.h); draw(one, who, h1, Math.round(THING.x + (i - (n - 1) / 2) * step), THING.foot, o.state, step / 2 - 1.6); one.outline(); p.paste(one, 0, 0); } }
  // (written over it as in music: an accent over a loud one, brackets round a soft one. Its size is not the only sign)
  if (!o.bare && tile === 'loud' && !(o.state > 0)) { const a = new Px(20, 15); a.rows(2, 2, ACCENT, GOLD); a.outline(GOLD.o); p.paste(a, THING.x - 9, Math.max(0, THING.foot - h1 - (who === 'nettie' ? 20 : 17))); }
  if (!o.bare && tile === 'soft') for (const d of [-1, 1]) { const a = new Px(8, 18), side = n === 1 ? (who === 'alder' ? 19 : who === 'bram' && d > 0 ? 24 : 17) : 28; a.rows(2, 2, BRACKET, GOLD, d > 0); a.outline(); p.paste(a, d < 0 ? THING.x - side - 5 : THING.x + side - 2, THING.foot - 18); }
  if (chance >= 100) return p;
  // (let down into the hole: the less likely, the less of it shows)
  const down = Math.round(h1 * (0.75 - 0.6 * chance / 100)), q = new Px(THING.w, THING.h);
  p.d.forEach((c, i) => { const y = Math.floor(i / p.w) + down; if (c && y < THING.foot - 2) q.d[y * p.w + i % p.w] = c; });
  mound(q, THING.x, THING.foot); return q;
}
/** the earth a mole has thrown up round its hole: the front of it, over whatever stands inside */
function mound(q, x, foot) {
  for (let i = -26; i <= 26; ++i) { const u = i / 26, high = 1.5 + 5 * Math.sqrt(Math.abs(u)) * (1 - Math.abs(u)) * 1.8 + hash(i >> 1, 3) * 1.4; for (let j = 0; j < high; ++j) if (Math.abs(i) < 26 - j * 1.5) q.dot(x + i, foot + 1 - j, EARTHY[j > high - 1.6 ? (u > -0.2 ? 5 : 4) : hash(i, j) > 0.82 ? 4 : u > 0 ? 3 : 2]); }
  for (const [a, b] of [[-22, -5], [19, -6], [-28, 0], [27, 0]]) { q.box(x + a, foot + b, 2, 2, EARTHY[4]); q.dot(x + a, foot + b + 1, EARTHY[2]); }
}
/** the mole, who holds it up or does not, in the spectacles that do not help. up is 0 to 3 */
function mole(up) {
  const p = new Px(THING.w, THING.h), y = THING.foot - 9 - up * 4, x = THING.x, coat = ramp('#12101c', '#262335', '#38344b', '#4f4a66', '#6f6988', '#a09abb');
  tube(p, [[x, THING.foot, 13], [x, y + 4, 11], [x + 1, y - 2, 9]], (nx, ny, nz, t, s, i, j) => lit(coat, nx, ny, nz, (hash(i, j >> 1) - 0.5) * 0.15 - 0.05)); p.outline();
  const nose = new Px(THING.w, THING.h); ball(nose, x + 5, y + 3, 5, 3.4, (u, v, w) => (u > 0.45 && v < 0.2 ? PINK : u > 0.2 ? ROSE : lit(coat, u, v, w, 0.2))); nose.outline(); p.paste(nose, 0, 0); p.dot(x + 9, y + 1, WHITE);
  for (const d of [-5, 4]) for (let a = 0; a < 24; ++a) p.dot(x + d + Math.cos(a / 24 * 6.29) * 3.6, y - 3 + Math.sin(a / 24 * 6.29) * 3.3, BRASS[a > 10 && a < 22 ? 5 : 3]); for (const d of [-5, 4]) { ball(p, x + d, y - 3, 2.4, 2.1, stuff.teal[5]); p.box(x + d, y - 3, 2, 2, INK); } p.dot(x - 1, y - 4, BRASS[4]);
  for (const d of [-15, 12]) { const paw = new Px(12, 10); ball(paw, 5, 5, 3.6, 2.8, (u, v) => (u - v > 0.2 ? PINK : ROSE)); for (const f of [2, 5, 8]) paw.box(f, 7, 1, 2, CREAM[4]); paw.outline(); p.paste(paw, x + d - 2, THING.foot - 12); }
  const q = new Px(THING.w, THING.h); p.d.forEach((c, i) => { if (c && Math.floor(i / p.w) < THING.foot - 2) q.d[i] = c; }); mound(q, x, THING.foot); return q;
}
/** the way home: a burrow under a tump of grass, its door ajar and its window lit. It stands where a thing does */
function burrow(winter = false) {
  const p = new Px(THING.w, THING.h), x = THING.x, f = THING.foot, glow = ramp('#6b3a10', '#c27a1c', '#f0a934', '#ffd35e', '#ffe99a', '#fff9d8');
  p.box(x + 11, f - 47, 6, 16, stuff.red[2]); for (let j = 0; j < 16; ++j) for (let i = 0; i < 6; ++i) p.dot(x + 11 + i, f - 47 + j, j % 4 === 3 || (i + (j >> 2) * 3) % 6 === 0 ? stuff.red[1] : stuff.red[i > 3 ? 4 : 3]); p.box(x + 10, f - 49, 8, 3, OAK[3]); p.box(x + 10, f - 49, 8, 1, OAK[5]);
  ball(p, x, f + 1, 27, 33, (u, v, w, i, j) => (j > f ? 0 : weave(winter && v < 0.2 + (hash(i >> 1, 9) - 0.5) * 0.5 ? SNOW : MOSS, 0.18 + (u * SUN[0] + v * SUN[1] + w * SUN[2] + 0.35) * 0.62 + (hash(i, j >> 1) - 0.5) * 0.2, i, j, 0.5)));
  if (winter) for (let i = -1; i < 9; ++i) p.box(x + 10 + i, f - 50 - (i > 0 && i < 7 ? 1 : 0), 1, 2, SNOW[i > 3 ? 5 : 4]);
  if (!winter) for (let i = -25; i < 26; i += 2) { const y = f + 1 - 33 * Math.sqrt(1 - (i / 27.2) ** 2); if (i < 8 || i > 19) { p.box(x + i, y - 1 - hash(i, 5) * 3, 1, 4, MOSS[3 + (i > 0 ? 1 : 0)]); } }
  if (!winter) for (const [a, b, c] of [[-17, -17, WHITE], [-12, -26, stuff.yellow[4]], [2, -29, stuff.berry[4]], [21, -8, WHITE]]) { p.box(x + a - 1, f + b, 3, 1, c); p.box(x + a, f + b - 1, 1, 3, c); p.dot(x + a, f + b, stuff.yellow[3]); }
  const arch = (cx, w, h, c) => { for (let j = 0; j <= h; ++j) for (let i = -w; i <= w; ++i) { const v = Math.max(0, (h - w - (j - 0)) / 1); const jj = h - j; if (jj > h - w && Math.hypot(i, jj - (h - w)) > w + 0.3) continue; p.dot(cx + i, f - jj, c(i, jj)); } };
  arch(x - 6, 13, 24, (i, j) => EARTHY[(Math.floor(Math.atan2(j - 11, i) * 3.4 + 20) & 1) ? 4 : 3]); arch(x - 6, 10, 21, (i, j) => glow[j > 14 ? 1 : i > 3 ? 2 : 1]); arch(x - 9, 7, 19, (i, j) => (j > 19 - 1 ? OAK[5] : (i + 30) % 4 === 0 ? OAK[1] : i > 2 ? OAK[4] : OAK[3])); p.box(x - 4, f - 9, 2, 2, BRASS[5]); p.box(x + 3, f - 14, 2, 14, glow[4]);
  ball(p, x + 15, f - 14, 5.4, 5.4, OAK[3]); ball(p, x + 15, f - 14, 4, 4, (u, v) => glow[u - v > 0.4 ? 5 : u + v < -0.5 ? 3 : 4]); p.box(x + 15, f - 18, 1, 9, OAK[2]); p.box(x + 11, f - 14, 9, 1, OAK[2]);
  p.outline(); const q = new Px(THING.w, THING.h); p.d.forEach((c, i) => { if (Math.floor(i / p.w) <= f + 1) q.d[i] = c; }); return q;
}
/** a luggage label on a string */
function label() { const p = new Px(20, 24); p.line(9, 1, 9, 7, stuff.linen[4]); p.box(3, 7, 13, 13, PITH[4]); p.box(3, 7, 13, 1, PITH[5]); p.box(3, 19, 13, 1, PITH[3]); for (const [x, y] of [[3, 7], [15, 7]]) p.d[y * 20 + x] = 0; p.box(8, 9, 3, 3, INK); p.dot(9, 10, stuff.red[4]); p.box(6, 14, 7, 1, CARPET[2]); p.box(6, 16, 5, 1, CARPET[2]); return p.outline(); }

// ---------------------------------------------------------------- the signs in the tray, and whoever is speaking
const SIGN = { w: 54, h: 38 };
/** what is in the hand, small enough for a button: hit, loud, soft, roll, maybe, burrow */
function sign(what) {
  const p = new Px(SIGN.w, SIGN.h), x = 27, f = 36;
  if (what === 'burrow') {
    ball(p, x, f + 1, 21, 27, (u, v, w, i, j) => (j > f ? 0 : weave(MOSS, 0.18 + (u * SUN[0] + v * SUN[1] + w * SUN[2] + 0.35) * 0.62 + (hash(i, j >> 1) - 0.5) * 0.2, i, j, 0.5)));
    for (let i = -18; i < 19; i += 2) if (i < 6 || i > 14) p.box(x + i, f - 27 * Math.sqrt(1 - (i / 21.4) ** 2) - hash(i, 5) * 2, 1, 4, MOSS[i > 0 ? 4 : 3]);
    p.box(x + 8, f - 33, 5, 10, stuff.red[3]); p.box(x + 11, f - 33, 2, 10, stuff.red[4]); for (const j of [-30, -27]) p.box(x + 8, f + j, 5, 1, stuff.red[1]); p.box(x + 7, f - 35, 7, 2, OAK[4]);
    const door = (w, h, c) => { for (let j = 0; j <= h; ++j) for (let i = -w; i <= w; ++i) if (j <= h - w || Math.hypot(i, j - (h - w)) <= w + 0.3) p.dot(x - 5 + i, f - j, c(i, j)); };
    door(10, 19, i => EARTHY[i > 0 ? 4 : 3]); door(8, 17, i => OAK[(i + 30) % 4 === 0 ? 1 : i > 3 ? 4 : 3]); p.box(x, f - 8, 2, 2, BRASS[5]); ball(p, x + 12, f - 11, 4, 4, OAK[3]); ball(p, x + 12, f - 11, 2.8, 2.8, stuff.yellow[4]); p.box(x + 12, f - 14, 1, 7, OAK[2]); p.box(x + 9, f - 11, 7, 1, OAK[2]);
    p.outline(); return p;
  }
  if (what === 'roll') { for (const d of [-15, 0, 15]) { const one = new Px(SIGN.w, SIGN.h); draw(one, 'tick', 17, x + d, f, 0, 5.6); one.outline(); p.paste(one, 0, 0); } return p; }
  const h = { hit: 21, loud: 22, soft: 16, maybe: 22 }[what]; draw(p, 'tick', h, x, f, 0, what === 'loud' ? 8.4 : what === 'hit' ? 7 : 0); p.outline();
  if (what === 'loud') { const a = new Px(20, 13); a.rows(2, 1, ACCENT, GOLD); a.outline(GOLD.o); p.paste(a, x - 9, 0); }
  if (what === 'soft') for (const d of [-1, 1]) { const a = new Px(8, 18); a.rows(2, 2, BRACKET, GOLD, d > 0); a.outline(); p.paste(a, d < 0 ? x - 18 : x + 11, f - 16); }
  if (what === 'maybe') { const q = new Px(SIGN.w, SIGN.h); p.d.forEach((c, i) => { const y = Math.floor(i / p.w) + 8; if (c && y < f - 3) q.d[y * p.w + i % p.w] = c; }); for (const d of [-16, 13]) { const paw = new Px(10, 9); ball(paw, 4, 4, 3, 2.4, (u, v) => (u - v > 0.2 ? PINK : ROSE)); paw.outline(); q.paste(paw, x + d - 1, f - 12); } mound(q, x, f - 1); const ask = new Px(12, 15); ask.rows(1, 1, ['.YYYYYY.', 'YYYYYYYY', 'YYy..YYY', 'yy...YYY', '....YYYy', '...YYYy.', '...YYy..', '...yy...', '........', '...YY...', '...Yy...'], GOLD); ask.outline(GOLD.o); q.paste(ask, x - 5, 0); return q; }
  return p;
}
/** the head and shoulders of whoever is speaking, close to */
function portrait(who) {
  const S = 60, p = new Px(S, S), k = LOOK[who], fur = SUMMER[k.fur], cloth = stuff[k.cloth], cx = 30, cy = 33, shade = (r, more = 0) => (nx, ny, nz) => lit(r, nx, ny, nz, more), wide = (k.wide || 0) * 0.8;
  const layer = f => { const q = new Px(S, S); f(q); q.outline(); p.paste(q, 0, 0); };
  // shoulders, and what is on them
  layer(q => {
    tube(q, [[cx, 40, 9 + wide * 0.5], [cx, 54, 12 + wide * 0.5]], (nx, ny, nz, t, s, x) => lit(Math.abs(x - cx) < 7 ? CREAM : fur, nx, ny * 0.4, nz)); ball(q, cx, 66, 19 + wide, 15, (u, v, w, x, y) => { const d = Math.abs(x - cx); if (who === 'otto') return lit((y % 6) < 3 ? cloth : stuff.linen, u, v, w); if (who === 'maud') return d > 8 && d < 13 || y > 55 ? lit(cloth, u, v, w) : lit(d < 9 ? CREAM : fur, u, v, w); if (who === 'fenn' || who === 'tick') return lit(d < 8 ? CREAM : fur, u, v, w); if (who === 'alder') return d < 11 ? lit(cloth, u, v, w, 0.1) : lit(fur, u, v, w); return d < 6 - (59 - y) * 0.2 ? lit(who === 'bram' ? stuff.linen : CREAM, u, v, w, 0.05) : lit(cloth, u, v, w, (who === 'orrin' ? (x & 1 ? -0.1 : 0.05) : who === 'nettie' && (x + y) % 4 === 0 ? -0.14 : 0)); });
    if (who === 'fenn') tube(q, [[cx - 15, 50, 4], [cx, 54, 5], [cx + 15, 50, 4]], (nx, ny, nz, t, s, x) => lit((x >> 2) % 3 ? cloth : stuff.linen, nx, ny, nz)); if (who === 'tick') tube(q, [[cx - 13, 49, 3.4], [cx, 54, 5], [cx + 13, 49, 3.4]], shade(cloth, 0.04));
    if (who === 'bram') { for (const d of [-1, 1]) ball(q, cx + d * 5, 52, 4, 2.8, shade(stuff.red)); q.box(cx - 1, 51, 3, 3, stuff.red[2]); } if (who === 'maud') for (const d of [-10, 10]) { q.box(cx + d - 1, 55, 3, 3, BRASS[4]); q.dot(cx + d, 56, BRASS[2]); }
  });
  // ears, the broad flat head, the white below
  for (const d of [-1, 1]) layer(q => { ball(q, cx + d * 14.6, cy - 8, 4.6, 5, shade(fur)); ball(q, cx + d * 15.2, cy - 7.4, 2.4, 2.8, (u, v) => (u - v > 0.1 ? PINK : ROSE)); });
  layer(q => {
    for (const [y0, rx, ry] of [[cy - 3, 16.6 + wide * 0.4, 12.5], [cy + 3, 13, 11.4], [cy + 8, 9.4, 9.6]]) ball(q, cx, y0, rx, ry, (u, v, w, x, y) => { if (y0 > cy && y < y0 - 1) return 0; const tuft = (hash(x + y, y >> 1) - 0.5) * 0.12; return lit(fur, u, v * 0.9, w, tuft); });
    ball(q, cx, cy + 10.4, 8.8, 7.4, (u, v, w) => (v < -0.35 && Math.abs(u) < 0.3 ? 0 : lit(CREAM, u * 0.8, v, w, 0.12))); for (const d of [-1, 1]) ball(q, cx + d * 4, cy + 7.6, 4.6, 3.6, (u, v, w) => lit(CREAM, u, v, w, 0.2)); 
  });
  // the face: eyes that shine, a nose, the beginning of a smile
  const lidded = who === 'bram' ? 2 : who === 'maud' ? 1 : 0, large = who === 'tick' ? 1 : 0;
  for (const d of [-1, 1]) { const x = cx + d * 8; ball(p, x, cy - 1, 2.5 + large * 0.7, 3 + large * 0.7, BLACK); p.box(x, cy - 3 + (lidded ? 1 : 0), 2, 2, WHITE); p.dot(x - 2, cy + 1, ink('#5d4a63')); if (lidded) { p.box(x - 3, cy - 5, 6, lidded + 1, fur[3]); p.box(x - 3, cy - 4 + lidded, 6, 1, fur[1]); } p.box(x - 2, cy - 7 - large - (who === 'orrin' && d > 0 ? 1 : 0), 5, 1, fur[5]); }
  ball(p, cx, cy + 5, 2.8, 2, (u, v) => (u > 0 && v < -0.2 ? ink('#8a6a7a') : ink('#2a1620'))); p.box(cx, cy + 7, 1, 2, CREAM[0]); for (const d of [-1, 1]) { p.box(cx + (d < 0 ? -3 : 1), cy + 9, 3, 1, CREAM[0]); p.dot(cx + d * 4, cy + 8, CREAM[0]); for (const [a, b] of [[0, -1], [1, 2]]) p.line(cx + d * 8, cy + 8 + a * 2, cx + d * 18, cy + 6 + a * 2 + b * 2, CREAM[a ? 2 : 3]); for (const q of [6, 8]) p.dot(cx + d * (q - 1), cy + 7 + (q === 8 ? 1 : 0), CREAM[1]); }
  // and a hat
  layer(q => {
    const dome = (y, rx, ry, r, more) => ball(q, cx, y, rx, ry, (u, v, w, i, j) => (j > y ? 0 : more ? more(u, v, w, i, j) : lit(r, u, v, w)));
    if (who === 'maud') { dome(cy - 9, 18, 15, cloth, (u, v, w) => lit(stuff.yellow, u, v, w, Math.abs(u) < 0.12 ? 0.25 : 0)); tube(q, [[cx - 20, cy - 8, 1.8], [cx, cy - 7, 2.2], [cx + 20, cy - 8, 1.8]], shade(stuff.yellow, 0.1)); q.box(cx - 4, cy - 17, 9, 8, IRON[2]); ball(q, cx, cy - 13, 3, 3, (u, v) => (u - v > 0.2 ? WHITE : stuff.yellow[5])); }
    if (who === 'orrin') { dome(cy - 9, 17, 16, 0, (u, v, w, i, j) => lit((j % 8) < 2 ? stuff.linen : stuff.red, u, v, w, (i + (j & 1)) % 3 === 0 ? -0.14 : 0)); tube(q, [[cx - 17, cy - 8, 3], [cx, cy - 7, 3.4], [cx + 17, cy - 8, 3]], (nx, ny, nz, t, s, x) => lit(stuff.linen, nx, ny, nz, x % 3 === 0 ? -0.2 : 0.05)); ball(q, cx, cy - 26, 5.4, 5, (u, v, w, i, j) => lit(stuff.linen, u, v, w, (hash(i, j) - 0.5) * 0.3)); }
    if (who === 'alder') { dome(cy - 6, 20, 13, 0, (u, v, w, i, j) => ((i % 7 === 2 && j % 6 === 3) || (i % 7 === 5 && j % 6 === 0) ? WHITE : lit(stuff.berry, u, v, w))); for (const d of [-1, 1]) ball(q, cx - 19, cy - 3 + d * 3, 4, 2.6, shade(stuff.berry)); }
    if (who === 'nettie') { ball(q, cx - 1, cy - 13, 20, 7, (u, v, w, i, j) => lit(stuff.tweed, u, v, w, (i + j) % 4 === 0 || (i - j + 80) % 4 === 0 ? -0.14 : 0.04)); tube(q, [[cx - 9, cy - 8, 1.6], [cx + 4, cy - 7, 2.4], [cx + 18, cy - 9, 1.4]], shade(stuff.tweed, -0.2)); q.box(cx - 2, cy - 21, 3, 1, stuff.tweed[2]); }
    if (who === 'bram') { for (let y = 0; y < cy - 10; ++y) for (let i = -12; i <= 12; ++i) { const u = i / 12.5; q.dot(cx + i, y, y > cy - 16 ? stuff.red[u > 0.4 ? 4 : u < -0.4 ? 2 : 3] : lit(stuff.night, u, -0.1, Math.sqrt(1 - u * u), u > 0.3 && u < 0.5 ? 0.2 : 0)); } tube(q, [[cx - 18, cy - 11, 1.4], [cx, cy - 9.6, 1.9], [cx + 18, cy - 11, 1.4]], shade(stuff.night, 0.1)); }
    if (who === 'otto') { dome(cy - 11, 13, 13, 0, (u, v, w, i, j) => (j > cy - 16 ? lit(stuff.red, u, v, w) : lit(stuff.straw, u, v, w, (i + (j >> 1)) % 3 === 0 ? -0.16 : 0.04))); ball(q, cx, cy - 10, 25, 3.4, (u, v, w, i, j) => lit(stuff.straw, u, v, w, (i + j) % 3 === 0 ? -0.14 : 0.1)); }
  });
  return p;
}

root.S88StoatsArt = { SUMMER, WINTER, CREAM, COAL, OAK, IRON, BRASS, MOSS, EARTHY, PITH, CARPET, POT, CLOUD, INK, stuff, ramp, LINE, Px, canvas, bounds, ink, mix, HEX, weave, hash, BAYER, lit, tube, ball, trunk, sign, portrait, thing, mole, burrow, label, mound, THING, TALL, leg, arm, shoulder, ARMS, LOOK, CELL, HATS, HEAD, FACE };
})(window);
