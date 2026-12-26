// The pictures of Stoats (docs/STOATS.md), every one of them pixels made here: the stoats, the things they hit, the hill and
// its weather. A picture is a grid of colours; `canvas` makes it one. Nothing here knows about notes or time.
(function (root) {
'use strict';

// ---------------------------------------------------------------- a grid of colours
class Px {
  constructor(w, h) { this.w = Math.max(1, Math.round(w)); this.h = Math.max(1, Math.round(h)); this.d = Array(this.w * this.h).fill(''); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '' : this.d[y * this.w + x]; }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (c != null && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  box(x, y, w, h, c) { for (let j = 0; j < h; ++j) for (let i = 0; i < w; ++i) this.dot(x + i, y + j, c); }
  line(x0, y0, x1, y1, c, fat = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; ++i) for (let f = 0; f < fat; ++f) this.dot(Math.round(x0 + (x1 - x0) * i / n) + (Math.abs(y1 - y0) > Math.abs(x1 - x0) ? f : 0), Math.round(y0 + (y1 - y0) * i / n) + (Math.abs(y1 - y0) > Math.abs(x1 - x0) ? 0 : f), c);
  }
  /** a filled ellipse whose colour is asked for by where in it a dot is, -1 to 1 */
  oval(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; ++y) for (let x = Math.floor(cx - rx); x <= cx + rx; ++x) {
      const u = (x - cx) / (rx + 0.3), v = (y - cy) / (ry + 0.3); if (u * u + v * v <= 1) this.dot(x, y, typeof c === 'function' ? c(u, v, x, y) : c);
    }
  }
  /** rows of letters, each a colour of the palette; a full stop is nothing */
  rows(x, y, rows, pal) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.' && pal[c]) this.dot(x + i, y + j, pal[c]); })); }
  paste(p, x, y) { p.d.forEach((c, i) => { if (c) this.dot(x + i % p.w, y + Math.floor(i / p.w), c); }); }
  /** a dark line round everything drawn */
  outline(c) {
    const was = this.d.slice(), at = (x, y) => x < 0 || y < 0 || x >= this.w || y >= this.h ? '' : was[y * this.w + x];
    for (let y = 0; y < this.h; ++y) for (let x = 0; x < this.w; ++x) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.d[y * this.w + x] = c;
    return this;
  }
}
const rgb = new Map();
function bytes(c) { let v = rgb.get(c); if (!v) rgb.set(c, v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); return v; }
function canvas(px) {
  const el = document.createElement('canvas'); el.width = px.w; el.height = px.h;
  const g = el.getContext('2d'), im = g.createImageData(px.w, px.h);
  px.d.forEach((c, i) => { if (c) { const v = bytes(c); im.data[i * 4] = v[0]; im.data[i * 4 + 1] = v[1]; im.data[i * 4 + 2] = v[2]; im.data[i * 4 + 3] = 255; } });
  g.putImageData(im, 0, 0); return el;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
/** a colour of a ramp at v (0 to 1), two neighbours mixed in a weave */
const weave = (ramp, v, x, y) => { const q = Math.max(0, Math.min(ramp.length - 1.001, v * (ramp.length - 1))), k = Math.floor(q); return ramp[k + (q - k > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)]; };
const hash = (a, b = 0) => { let h = Math.imul(a + 11, 0x9E3779B1) ^ Math.imul(b + 5, 0x85EBCA77); h = Math.imul(h ^ h >>> 15, 0xC2B2AE3D); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
/** hills: a smooth line that meets itself after `w` */
const ridge = (seed, w, parts) => x => parts.reduce((s, [n, a]) => s + a * Math.sin((x / w * n + hash(seed, n)) * Math.PI * 2), 0);

// ---------------------------------------------------------------- the stoats
const INK = '#2b1a24';
const SUMMER = { russet: ['#6e3322', '#a4532b', '#cf7d3f'], chestnut: ['#4e2a26', '#7d4430', '#a96542'], sandy: ['#80502c', '#bd8142', '#e2b063'], fox: ['#7a2f1c', '#bd5526', '#e58740'] };
const WINTER = ['#a9b4c8', '#dfe6ee', '#ffffff'];
// F fur, D its shade, L its light, C the cream front, K the cream's shade, E eye, N nose, P the pink of an ear
const HEAD = [
  '.LL......',
  'DFPFF....',
  'DFFFFFL..',
  'FFFFEFFF.',
  'DFFFEFFFN',
  'DFFCCCCCC',
  '.DFCCCC..',
];
// the same head turned to whoever is making that sound, ears up
const FACE = [
  'DD.....DD',
  'DPF...FPD',
  'DPFFFFFPD',
  '.FEFFFEF.',
  'DFFFFFFFD',
  'DFCCNCCFD',
  '.DCCCCCD.',
];
const BODY = [
  '.DFCCC..',
  '.DFCCC..',
  '.DFFCCC.',
  'DFFFCCC.',
  'DFFFCCCK',
  'DFFFCCCK',
  'DFFFFCCK',
  '.DFFFKK.',
];
// legs: A is the near one, B the far one. A stride is four pictures, then the same with the legs changed over
const LEGS = {
  stand: ['..BBAAA..', '..BB.AA..', '..BB.AA..', '..BBBAAA.'],
  land: ['..BBAAAA.', '.BB...AAA', 'BB.....AA', 'B......AAA'],
  under: ['..BBAAA..', '.BBB.AA..', '.BB..AA..', '....AAAA.'],
  push: ['..AAABBB.', '.AAA..BBB', 'AAA....BB', 'AA.......'],
  tap: ['..BBAAA..', '..BB..AA.', '..BB...AA', '..BBB....'],
  fly: ['.AAAABBBB', 'AAA....BBB', 'AA.......B', '..........'],
};
const LOOK = {
  maud: { fur: 'chestnut', wide: 3, hat: 'helmet', cloth: ['#27446b', '#3b6aa0'], tool: 'rammer' },
  orrin: { fur: 'russet', hat: 'bobble', cloth: ['#2f5a3b', '#4b8a50'], tool: 'hatchet' },
  alder: { fur: 'sandy', wide: 1, hat: 'scarf', cloth: ['#c9c3b4', '#fbf4e2'], tool: 'beater' },
  tick: { fur: 'fox', short: 4, hat: 'ears', cloth: ['#c98a1a', '#f5c53c'], tool: 'spoon' },
  fenn: { fur: 'chestnut', hat: 'none', cloth: ['#8f2d57', '#d9507f'], tool: 'bellows' },
  nettie: { fur: 'fox', hat: 'cap', cloth: ['#4f4a3a', '#827a5a'], tool: 'cracker' },
  bram: { fur: 'russet', hat: 'top', cloth: ['#2a2740', '#47436a'], tool: 'stick' },
  otto: { fur: 'sandy', wide: 2, hat: 'straw', cloth: ['#2f6f7a', '#e9efe6'], tool: 'ladles' },
};
const SIZE = { w: 44, h: 40, x: 17, foot: 37 }; // (one picture, where its middle is, and where its feet stand)
const WOOD = ['#5b3a21', '#8d5f33', '#bd8a4e'], IRON = ['#4a5162', '#8b96a8', '#d5dee6'];

function hat(p, kind, x, y, cloth) {
  const pal = { a: cloth[0], b: cloth[1], w: '#fff6e0', y: '#f7c93e', o: '#c98a1a', k: '#1d1a2b', g: '#4a4668', r: '#c93b32', R: '#ef6a4c', s: '#d6b25c', S: '#f3dc8e', t: '#6d6a45', T: '#9a9460' };
  if (kind === 'helmet') p.rows(x - 1, y - 3, ['...yyyy...', '..yyyyyyw.', '.oyyyyyyww', 'oooooooo..'], pal);
  if (kind === 'bobble') p.rows(x - 1, y - 6, ['...ww.....', '..wwww....', '...rR.....', '..rRRR....', '.rRRRRR...', '.rRrRrR...', '.wwwwwww..'], pal);
  if (kind === 'scarf') p.rows(x - 3, y - 1, ['....rRRR...', '...rRRRRR..', 'r.rRRwRR...', '.rrRR......', 'r.rR.......'], { ...pal, r: '#a8456a', R: '#e27d97' });
  if (kind === 'ears') p.rows(x - 1, y - 2, ['.DD..DD.', 'DPPDDPPD', 'DPPFFPPD'], { D: '#7a2f1c', F: '#bd5526', P: '#f0a48a' });
  if (kind === 'cap') p.rows(x - 2, y - 2, ['...tTTTT...', '..tTTtTTT..', '.ttTTTTTTTT', '.......tttt'], pal);
  if (kind === 'top') p.rows(x - 1, y - 9, ['..gkkkkk..', '..gkkkkk..', '..gkkkkk..', '..gkkkkk..', '..gkkkkk..', '..gkkkkk..', '..rrrrrr..', '..gkkkkk..', '.gkkkkkkkk'], pal);
  if (kind === 'straw') p.rows(x - 3, y - 3, ['....SSSSS....', '...sSSSSSS...', '...rrrrrrr...', 'ssSSSSSSSSSSS'], pal);
}
/** a stoat's tool in the hand at (x, y), turned: 0 is level and ahead, up is less */
function tool(p, kind, x, y, turn) {
  const at = (d, side = 0) => [x + Math.cos(turn) * d - Math.sin(turn) * side, y + Math.sin(turn) * d + Math.cos(turn) * side];
  const rod = (a, b, c, fat = 1) => p.line(...at(a), ...at(b), c, fat);
  if (kind === 'rammer') { // (it goes up and down: the turn is how high)
    const up = Math.round((0.6 - turn) * 6); p.box(x + 4, y - 9 - up, 2, 16, WOOD[1]); p.box(x + 2, y - 10 - up, 6, 1, WOOD[2]); p.box(x + 1, y + 6 - up, 8, 5, IRON[1]); p.box(x + 1, y + 6 - up, 8, 1, IRON[2]); p.box(x + 1, y + 10 - up, 8, 1, IRON[0]); return;
  }
  if (kind === 'hatchet') { rod(-3, 9, WOOD[1], 2); for (const s of [0, 1, 2, 3, 4]) p.line(...at(6 - (s > 2 ? 1 : 0), s), ...at(9 + (s > 2 ? 1 : 0), s), s > 3 ? IRON[2] : IRON[1]); return; }
  if (kind === 'beater') { rod(-2, 7, WOOD[1]); for (const [r, c] of [[3.2, WOOD[2]], [1.2, WOOD[1]]]) for (let a = 0; a < 20; ++a) { const [cx, cy] = at(10.4); p.dot(cx + Math.cos(a / 20 * 6.29) * r, cy + Math.sin(a / 20 * 6.29) * r, c); } return; }
  if (kind === 'spoon') { rod(-1, 6, IRON[1]); const [cx, cy] = at(8); p.oval(cx, cy, 1.6, 1.6, IRON[2]); return; }
  if (kind === 'bellows') { rod(-1, 4, WOOD[0], 2); const [cx, cy] = at(5); const fat = turn > 0 ? 1.8 : turn > -0.6 ? 2.8 : 3.8; p.oval(cx, cy, 4, fat, (u, v) => v < -0.3 ? '#c8553d' : '#8b3230'); p.line(cx + 4, cy, cx + 7, cy, IRON[2], 2); return; }
  if (kind === 'cracker') { const open = turn < -0.5 ? 2 : 0; p.line(x, y, ...at(9, -open), IRON[1], 1); p.line(x, y + 1, ...at(9, 1 + open), IRON[0], 1); p.dot(...at(9, -open), IRON[2]); p.dot(...at(9, 1 + open), IRON[2]); return; }
  if (kind === 'stick') { rod(-3, 11, WOOD[2]); const [cx, cy] = at(12); p.oval(cx, cy, 1.5, 1.5, '#fff6e0'); return; }
  if (kind === 'ladles') for (const [far, c] of [[1, 0], [0, 1]]) { const t = turn + (far ? 0.5 : 0), hx = x - far * 2, hy = y - far; p.line(hx, hy, hx + Math.cos(t) * 8, hy + Math.sin(t) * 8, IRON[c]); p.oval(hx + Math.cos(t) * 10, hy + Math.sin(t) * 10 + 1, 2, 1.6, IRON[c + 1]); }
}
const TURN = { carry: -1.05, up: -1.75, half: -0.5, hit: 0.35, after: 0.1 };
/** one picture of a stoat. leg: a key of LEGS (and `swap`); arm: a key of TURN; lift: how far off the ground; tail 0 to 2
 *  @param {string} who @param {{ leg?: string, swap?: boolean, arm?: string, lift?: number, tail?: number, blink?: boolean, winter?: boolean, wave?: number }} o */
function stoat(who, o = {}) {
  const k = LOOK[who], p = new Px(SIZE.w, SIZE.h), fur = o.winter ? WINTER : SUMMER[k.fur], [dark, mid, light] = fur, lean = o.leg && !['stand', 'tap'].includes(o.leg) ? 1 : 0;
  const pal = { F: mid, D: dark, L: light, C: '#fff1d0', K: '#d9bf97', E: o.blink ? dark : '#1a1016', N: '#1a1016', P: '#f0a48a', A: mid, B: dark };
  if (o.winter) { pal.C = '#ffffff'; pal.K = '#cfd8e4'; }
  const wide = k.wide || 0, body = k.short ? BODY.slice(0, BODY.length - k.short) : BODY, foot = SIZE.foot - (o.lift || 0), x = SIZE.x - 5 - Math.floor(wide / 2);
  const hip = foot - 4, neck = hip - body.length, top = neck - HEAD.length + 1;
  // the tail, behind: long, and black at the end in every season
  const t = o.tail || 0, tail = [[0, 0], [-2, 0 - t % 2], [-4, -1 - t], [-6, -3 - t], [-7, -5 - t], [-7, -8 - t], [-6, -10 - t]];
  for (let i = 0; i + 1 < tail.length; ++i) p.line(x + 1 + tail[i][0], hip - 1 + tail[i][1], x + 1 + tail[i + 1][0], hip - 1 + tail[i + 1][1], i > 3 ? '#1a1016' : i > 1 ? mid : dark, i > 4 ? 1 : 2);
  if (o.arm && k.tool === 'ladles') p.line(x + 5 + lean, neck + 3, x + 8, neck + 4, dark, 2);
  // legs
  const legs = LEGS[o.leg || 'stand'], swap = c => o.swap ? (c === 'A' ? 'B' : c === 'B' ? 'A' : c) : c;
  p.rows(x + Math.floor(wide / 2), hip, legs.map(r => [...r].map(swap).join('')), pal);
  // body, wider for the broad ones, and what they wear
  body.forEach((r, j) => { const cut = 4, long = r.slice(0, cut) + r[cut - 1].repeat(Math.ceil(wide / 2)) + r[cut].repeat(Math.floor(wide / 2)) + r.slice(cut); p.rows(x + (j < 3 ? lean : 0), neck + j, [long], pal); });
  const w = 8 + wide, [c0, c1] = k.cloth;
  if (who === 'maud') { p.box(x + 1, neck + 4, w - 2, 4, c1); p.box(x + 1, neck + 4, 2, 4, c0); p.box(x + 3, neck + 1, 1, 3, c1); p.box(x + w - 3, neck + 2, 1, 2, c1); p.dot(x + w - 3, neck + 4, '#f7c93e'); }
  if (who === 'orrin') { p.box(x + 1, neck + 1, 3, 5, c1); p.box(x + 1, neck + 1, 1, 5, c0); p.box(x + 1, neck + 5, 5, 1, c0); }
  if (who === 'alder') { p.box(x + 4, neck + 2, 5, 7, c1); p.box(x + 4, neck + 7, 5, 1, c0); p.box(x, neck + 4, 4, 1, c0); p.dot(x + 6, neck + 5, '#e27d97'); }
  if (who === 'tick') { p.box(x + 1 + lean, neck, 6, 2, c1); p.box(x + 1 + lean, neck + 1, 3, 1, c0); }
  if (who === 'nettie') { p.box(x + 1, neck + 1, 4, 5, c1); p.box(x + 1, neck + 1, 1, 5, c0); p.dot(x + 4, neck + 3, '#f7c93e'); p.dot(x + 4, neck + 5, '#f7c93e'); }
  if (who === 'bram') { p.box(x, neck + 1, 4, 7, c1); p.box(x, neck + 1, 1, 8, c0); p.box(x - 1, neck + 6, 2, 4, c0); p.box(x + 5, neck, 2, 1, '#c93b32'); }
  if (who === 'otto') for (let j = 1; j < 7; ++j) p.box(x + (j < 3 ? 1 : 0), neck + j, w - 2, 1, j % 2 ? c0 : c1);
  if (who === 'fenn') { // (a very long scarf, that flies out behind)
    p.box(x + 1 + lean, neck - 1, 7, 2, c1); p.box(x + 1 + lean, neck, 7, 1, c0); const f = o.wave || 0;
    for (let i = 0; i < 12; ++i) { const y = neck + 1 + Math.round(Math.sin(i / 2.2 + f * 1.6) * 1.4 + i * (lean ? 0.1 : 0.55)), c = i % 4 < 2 ? c1 : '#fff1d0'; p.box(x - i, y, 1, 3, c); }
  }
  // head
  const hx = x + Math.ceil(wide / 2) + lean, turned = o.head === 'back' ? HEAD.map(q => [...q].reverse().join('')) : o.head === 'face' ? FACE : HEAD;
  p.rows(hx - (o.head ? 1 : 0), top - (o.head === 'back' ? 1 : 0), turned, pal);
  // (a hat sits further back on a head that listens, and the ears are out in front of it)
  hat(p, k.hat, hx - (o.head ? 1 : 0), top + (o.head ? 0 : 1), k.cloth); if (o.head === 'face') p.rows(hx - 1, top, FACE.slice(0, 2), pal);
  // the arm, and what is in it
  const arm = o.arm || 'carry', low = ['bellows', 'cracker'].includes(k.tool) && arm === 'carry', turn = low ? 0.35 : TURN[arm], sx = x + 4 + wide + lean, sy = neck + 2;
  const reach = low ? [3, 4] : { carry: [4, 2], up: [1, -2], half: [4, -1], hit: [5, 2], after: [4, 3] }[arm];
  tool(p, k.tool, sx + reach[0], sy + reach[1], turn); p.line(sx, sy, sx + reach[0], sy + reach[1], o.winter ? WINTER[0] : dark, 2);
  return p.outline(INK);
}
/** the pictures of a stoat on the move, in order over two paces, and how it swings */
const STRIDE = [['land', false, 0], ['under', false, 0], ['push', true, 1], ['fly', true, 3], ['land', true, 0], ['under', true, 0], ['push', false, 1], ['fly', false, 3]];
const ARMS = ['carry', 'up', 'half', 'hit', 'after'];
/** and how it listens: to whoever is making that sound, a foot that taps, over its shoulder, with its eyes shut */
const EARS = [{ head: 'face' }, { head: 'face', leg: 'tap', tail: 1 }, { head: 'back', tail: 1 }, { head: 'face', blink: true, tail: 2 }, { head: 'back', leg: 'tap', tail: 2 }];
/** all of them on one sheet: a row for each stoat, first standing, then its stride with each arm */
function sheet(winter) {
  const who = Object.keys(LOOK), wide = 2 + STRIDE.length * ARMS.length + EARS.length, p = document.createElement('canvas'); p.width = wide * SIZE.w; p.height = who.length * SIZE.h; const g = p.getContext('2d');
  who.forEach((id, r) => {
    const put = (i, o) => g.drawImage(canvas(stoat(id, { winter, ...o })), i * SIZE.w, r * SIZE.h);
    put(0, { arm: 'carry' }); put(1, { arm: 'carry', blink: true, tail: 1 });
    ARMS.forEach((arm, a) => STRIDE.forEach(([leg, swap, lift], s) => put(2 + a * STRIDE.length + s, { leg, swap, lift, arm, tail: [0, 0, 1, 2][s % 4], wave: s })));
    EARS.forEach((o, n) => put(2 + ARMS.length * STRIDE.length + n, o));
  });
  return { el: p, who, at: (id, stride, arm) => ({ x: (stride < -2 ? ARMS.length * STRIDE.length - 1 - stride : stride < 0 ? -1 - stride : 2 + ARMS.indexOf(arm) * STRIDE.length + stride) * SIZE.w, y: who.indexOf(id) * SIZE.h, w: SIZE.w, h: SIZE.h }) };
}

// ---------------------------------------------------------------- what they hit
const BARK = ['#4b2c1e', '#74452b', '#9c653c'], PITH = ['#c08a50', '#e6b878', '#f9dda6'];
const THING = { w: 44, h: 32, x: 21, foot: 30 };
/** a thing of a stoat's, `h` high. state 0 as it stands, 1 just struck, 2 a moment after
 *  @param {string} who @param {number} h @param {number} [state] */
function draw(p, who, h, x, foot, state = 0, many = false) {
  const sq = state === 1 ? Math.max(1, Math.round(h * 0.18)) : 0, H = h - sq, top = foot - H; // (struck, it gives)
  if (who === 'maud') {
    const r = Math.max(2, Math.round(h * 0.52)) + (sq ? 1 : 0), tilt = Math.max(1, Math.round(r * 0.34));
    for (let i = -r; i <= r; ++i) p.line(x + i, top + tilt, x + i, foot - (Math.abs(i) === r ? 1 : 0), i < -r * 0.4 ? BARK[0] : (i + 40) % 3 ? BARK[1] : BARK[2]);
    if (h > 9) { p.box(x - r - 2, foot - 2, 3, 2, BARK[0]); p.box(x + r, foot - 2, 3, 2, BARK[1]); }
    p.oval(x, top + tilt, r, tilt, (u, v) => u * u + v * v > 0.55 ? PITH[0] : u * u + v * v > 0.2 ? PITH[2] : PITH[1]);
  } else if (who === 'orrin') {
    const r = Math.max(2, H * 0.4), len = many ? Math.round(r) : Math.max(3, Math.round(h * 0.68)), cy = foot - r - (h > 9 ? 2 : 0);
    if (h > 9) { p.box(x - len + 1, foot - 3, 3, 3, BARK[0]); p.box(x + len - 5, foot - 3, 3, 3, BARK[0]); }
    for (let j = -Math.floor(r); j <= r; ++j) p.box(x - len + 1, Math.round(cy + j), len * 2 - Math.round(r * 0.6), 1, j < -r * 0.35 ? BARK[2] : j > r * 0.45 ? BARK[0] : BARK[1]);
    p.oval(x + len - r * 0.7, cy, r * 0.62, r, (u, v) => u * u + v * v > 0.6 ? PITH[0] : u * u + v * v > 0.18 ? PITH[2] : PITH[1]);
    if (state === 1) p.line(x - 1, top, x + 1, foot - 2, INK); else if (h > 9) p.dot(x - 2, Math.round(cy), BARK[0]);
  } else if (who === 'alder') {
    const w = Math.max(2, Math.round(h * 0.42)), hang = Math.round(h * 0.7), lean = state === 1 ? 2 : state === 2 ? -1 : 0;
    if (h > 6) { p.box(x - w - 2, foot - h, 1, h, WOOD[1]); p.box(x + w + 2, foot - h, 1, h, WOOD[0]); }
    p.line(x - w - 2, foot - h, x + w + 2, foot - h, '#fff6e0');
    for (let j = 0; j < hang; ++j) for (let i = -w; i <= w; ++i) { const edge = Math.abs(i) === w || j === hang - 1, dx = Math.round(lean * j / hang), mid = Math.abs(i) + Math.abs(j - hang / 2) < w * 0.6; p.dot(x + i + dx, foot - h + 1 + j, j === hang - 1 && i % 2 ? '#fff1d0' : edge ? '#8a2438' : mid ? '#f5c53c' : j % 4 === 1 ? '#e27d97' : '#c93b4a'); }
  } else if (who === 'tick') {
    const r = Math.max(1, Math.round(h * 0.34)) + (sq ? 1 : 0); for (let i = -r; i <= r; ++i) p.line(x + i, top + 1, x + i, foot, i < -r * 0.3 ? IRON[0] : i > r * 0.4 ? IRON[1] : IRON[2]);
    if (H > 5) { for (let j = Math.round(H * 0.3); j < H * 0.8; ++j) p.box(x - r, top + j, r * 2 + 1, 1, '#3b8f8a'); p.box(x - r, top + Math.round(H * 0.3), Math.max(1, Math.round(r * 0.7)), Math.round(H * 0.5), '#2a6468'); if (r > 2) p.box(x, top + Math.round(H * 0.45), 2, 2, '#f5c53c'); }
    p.box(x - r, top, r * 2 + 1, 1, '#ffffff');
  } else if (who === 'fenn') {
    const r = Math.max(1.6, h * 0.34), cy = foot - h + r; p.line(x, foot, x, Math.round(cy), '#4b7a3a', h > 9 ? 2 : 1); if (h > 9) { p.line(x - 3, foot - 2, x, foot, '#6fa04a'); p.line(x + 4, foot - 3, x + 1, foot, '#6fa04a'); }
    if (state) p.oval(x, cy, 1, 1, '#c3a05c'); else p.oval(x, cy, r, r, (u, v, i, j) => u * u + v * v < 0.08 ? '#a9885a' : u * u + v * v > 0.62 && (i + j) % 2 ? '#dfe6ee' : u + v > 0.5 ? '#c5cfdd' : '#ffffff');
  } else if (who === 'nettie') {
    const r = Math.max(1.4, h * 0.33), cap = Math.max(1, Math.round(h * 0.3)), open = state === 1 ? 1 : 0;
    p.oval(x, foot - r * 1.1, r, r * 1.15, u => u > 0.35 ? '#a86a2a' : u < -0.4 ? '#8d5520' : '#d9943c'); if (r > 2) p.dot(x - 1, foot - r * 1.5, '#ffdf96');
    p.oval(x, foot - h + cap, r * 1.2, cap, (u, v, i, j) => (i + j) % 2 ? '#5d4426' : '#7f6236'); p.box(x, foot - h - 1 - open, 1, 2, '#5d4426');
  } else if (who === 'bram') {
    const r = Math.max(1.5, h * 0.27), arm = Math.round(r + 2), sway = state === 1 ? 2 : state === 2 ? -1 : 0, by = foot - h + 3 + r; if (h > 6) { p.box(x + arm, foot - h, 2, h, WOOD[1]); p.box(x - 1, foot - h, arm + 3, 1, WOOD[2]); p.box(x + arm - 2, foot - 1, 6, 1, WOOD[0]); }
    p.box(x + (sway ? sway > 0 ? 1 : 0 : 0), foot - h + 1, 1, 2, INK);
    p.oval(x + sway, by, r, r, u => u > 0.4 ? '#b9791c' : u < -0.2 ? '#fff0a0' : '#f2bd37'); p.box(Math.round(x + sway - r - 1), Math.round(by + r * 0.7), Math.round(r * 2 + 3), Math.max(1, Math.round(r * 0.35)), '#d99a24'); p.dot(x + sway * 1.5, by + r + 1, '#7a4a12');
  } else if (who === 'otto') {
    const r = Math.max(2, h * 0.5) + (sq ? 0.6 : 0), cy = foot - H * 0.45; p.oval(x, cy, r, H * 0.45, (u, v) => u < -0.45 ? '#28323e' : u > 0.1 && u < 0.45 && v < 0 ? '#93a5b4' : '#4a5c6c');
    p.box(Math.round(x - r + 1), top, Math.round(r * 2 - 1), h > 9 ? 2 : 1, '#93a5b4'); if (h > 9) { p.box(Math.round(x - r - 1), Math.round(cy - 2), 2, 3, '#28323e'); p.box(Math.round(x + r), Math.round(cy - 2), 2, 3, '#28323e'); }
    if (state && h > 9) p.oval(x, top - 1, r * 0.7, 1, '#fff6e0');
  }
}
const TALL = { soft: 8, hit: 14, loud: 20 }, tall = (who, tile) => Math.round(TALL[tile] * (['tick', 'nettie'].includes(who) ? 0.82 : 1));
/** a thing as it stands on a path: how big, how many, and how much of it is out of the mole's hole
 *  @param {string} who @param {string} tile @param {{ state?: number, count?: number, chance?: number }} [o] */
function thing(who, tile, o = {}) {
  const p = new Px(THING.w, THING.h), n = o.count || 1, chance = o.chance ?? 100;
  if (n === 1) draw(p, who, tall(who, tile), THING.x, THING.foot, o.state);
  else { const h = Math.round(tall(who, tile) * 0.55) + 1, step = Math.min(7, 22 / n); for (let i = 0; i < n; ++i) { const one = new Px(THING.w, THING.h); draw(one, who, Math.max(4, h - Math.floor(n / 4)), Math.round(THING.x + (i - (n - 1) / 2) * step), THING.foot, o.state, true); one.outline(INK); p.paste(one, 0, 0); } }
  // (written over it as in music: an accent over a loud one, brackets round a soft one. Its size is not the only sign)
  if (tile === 'loud') p.rows(THING.x - 4, THING.foot - tall(who, tile) * (n > 1 ? 0.55 : 1) - 9, ['yyy......', '.yyyy....', '...yyyyy.', '.....yyyy', '...yyyyy.', '.yyyy....', 'yyy......'], { y: '#ffe08a' });
  if (tile === 'soft') { const side = n === 1 ? 9 : 14; p.rows(THING.x - side - 1, THING.foot - 9, ['.y', 'y.', 'y.', 'y.', 'y.', 'y.', '.y'], { y: '#fff6e0' }); p.rows(THING.x + side, THING.foot - 9, ['y.', '.y', '.y', '.y', '.y', '.y', 'y.'], { y: '#fff6e0' }); }
  p.outline(INK);
  if (chance >= 100) return p;
  // (let down into the hole: the less likely, the less of it shows)
  const h = n === 1 ? tall(who, tile) : Math.round(tall(who, tile) * 0.55) + 1, down = Math.round(h * (0.75 - 0.6 * chance / 100)), q = new Px(THING.w, THING.h);
  p.d.forEach((c, i) => { const y = Math.floor(i / p.w) + down; if (c && y < THING.foot - 1) q.dot(i % p.w, y, c); });
  mound(q, THING.x, THING.foot); return q;
}
function mound(q, x, foot) {
  q.oval(x, foot - 1, 11, 2, INK); q.oval(x, foot, 11, 2, (u, v) => v < 0 ? INK : '#7a4a2e'); q.box(x - 12, foot - 1, 4, 2, '#8d5a38'); q.box(x + 9, foot - 1, 4, 2, '#6a3f28');
}
/** the mole, who holds it up or does not: up is 0 to 3 */
function mole(up) {
  const p = new Px(THING.w, THING.h), y = THING.foot - up * 3; p.oval(THING.x, y + 5, 6, 7, (u, v) => u < -0.3 ? '#2e2b3d' : '#4b475f'); p.oval(THING.x + 2, y + 1, 2.4, 1.6, '#f0a48a'); p.dot(THING.x + 4, y, '#ffd2c2');
  p.box(THING.x - 4, y - 1, 3, 2, '#fff1d0'); p.box(THING.x + 1, y - 2, 2, 1, INK); p.box(THING.x - 8, THING.foot - 4, 3, 3, '#f0a48a'); p.box(THING.x + 6, THING.foot - 4, 3, 3, '#f0a48a');
  p.outline(INK); const q = new Px(THING.w, THING.h); p.d.forEach((c, i) => { if (c && Math.floor(i / p.w) < THING.foot - 1) q.dot(i % p.w, Math.floor(i / p.w), c); }); mound(q, THING.x, THING.foot); return q;
}
/** the way home: a burrow with a lit window */
function burrow() {
  const p = new Px(30, 30); p.oval(14, 28, 13, 15, (u, v, x, y) => weave(['#3f6b35', '#6fa04a', '#a3c95e'], 0.5 - v * 0.5 - u * 0.3, x, y)); p.oval(12, 28, 7, 10, '#3a2030'); p.oval(12, 28, 6, 9, (u, v) => v < -0.4 ? '#8d5f33' : '#1a1016');
  p.box(20, 18, 4, 4, '#ffd76a'); p.box(22, 18, 1, 4, WOOD[0]); p.box(20, 20, 4, 1, WOOD[0]); p.box(18, 8, 3, 7, '#8b3230'); p.box(17, 7, 5, 2, '#c8553d'); p.outline(INK); const q = new Px(30, 30); p.d.forEach((c, i) => { if (c && Math.floor(i / 30) < 29) q.d[i] = c; }); return q;
}
/** a luggage label on a string */
function label() { const p = new Px(9, 10); p.line(4, 0, 4, 3, '#fff6e0'); p.box(1, 3, 7, 6, '#f3dc8e'); p.box(1, 3, 7, 1, '#fff6e0'); p.dot(4, 4, INK); p.box(3, 6, 3, 1, '#8a2438'); return p.outline(INK); }

// ---------------------------------------------------------------- the hill
// skies top to bottom, the far hills, the near ones, grass, leaves, earth. `falls` is what comes down
const SKY = {
  spring: { sky: ['#4f9fc9', '#7cc0d6', '#b4dcd8', '#e6eecb'], far: ['#7fb0ac', '#9cc6b4'], near: ['#4c8a5c', '#6ba564'], grass: ['#2f5e34', '#4d8a3c', '#86b84a', '#c7dd72'], leaf: ['#2c5a3a', '#43843f', '#79b04a', '#f3b7c8'], sun: ['#fff6c8', 0.82, 0.2], falls: '' },
  dawn: { sky: ['#4a4a86', '#8d5f97', '#d97c88', '#f8b27f', '#ffe3a3'], far: ['#7d6594', '#a07a9c'], near: ['#4a5674', '#5f6f7c'], grass: ['#2c4a42', '#46714a', '#7ba254', '#e2c871'], leaf: ['#33454f', '#4c6a55', '#7f9a5c', '#f0b978'], sun: ['#fff1b8', 0.8, 0.62], falls: '' },
  noon: { sky: ['#2b86c5', '#4fabd9', '#8fd0e2', '#d3eedd'], far: ['#6fa7b9', '#92c1bf'], near: ['#3f8463', '#62a262'], grass: ['#2a5b34', '#45893a', '#7fba44', '#cfe36c'], leaf: ['#23573a', '#3a8142', '#70af45', '#b9d95a'], sun: ['#fffbe0', 0.84, 0.16], falls: '' },
  dusk: { sky: ['#2c2a5e', '#5b3a7c', '#a8497f', '#e8705f', '#fbb35c'], far: ['#5a3f72', '#7b4f7d'], near: ['#39375c', '#4c4a68'], grass: ['#27394a', '#3a5c4f', '#648552', '#d9a355'], leaf: ['#2a3350', '#40535a', '#6f7d55', '#e08d54'], sun: ['#ffd27a', 0.78, 0.7], falls: '' },
  rain: { sky: ['#4c5f74', '#657a8b', '#8597a0', '#a9b4b0'], far: ['#6d818c', '#7f939a'], near: ['#42605f', '#54736a'], grass: ['#25483a', '#3a6b42', '#648e4d', '#9db86a'], leaf: ['#244740', '#386849', '#5f8a50', '#8fae62'], sun: null, falls: 'rain' },
  autumn: { sky: ['#5f86a8', '#94abb0', '#d5c7a0', '#f3dba0'], far: ['#9a8f94', '#b8a48f'], near: ['#8a6a4c', '#a9814e'], grass: ['#4d4a2c', '#7a7034', '#b09a3f', '#e8c659'], leaf: ['#8a3a22', '#c4592a', '#e88d35', '#f8c94e'], sun: ['#fff1c0', 0.8, 0.34], falls: 'leaves' },
  storm: { sky: ['#1f2338', '#343a55', '#4f5a70', '#7a8286'], far: ['#3d4860', '#4c5870'], near: ['#2a3f4a', '#375058'], grass: ['#1c3432', '#2d5140', '#4c754c', '#86a05e'], leaf: ['#1b3438', '#2c4f47', '#497052', '#7a965a'], sun: null, falls: 'storm' },
  night: { sky: ['#0f1130', '#1a1f4c', '#2a3468', '#445a86'], far: ['#27335f', '#33426f'], near: ['#1c2c4c', '#28405a'], grass: ['#14283a', '#1f4147', '#386453', '#7d9c6a'], leaf: ['#16273f', '#234148', '#3a6153', '#6c8a66'], sun: ['#f4f0d2', 0.8, 0.2, 'moon'], falls: 'fireflies' },
  fog: { sky: ['#93a5a8', '#abbab6', '#c5cec2', '#dee0cd'], far: ['#a9b8b3', '#b7c3b9'], near: ['#7f988c', '#90a797'], grass: ['#3d5b48', '#5b7d55', '#8aa568', '#c4d088'], leaf: ['#45614f', '#64845e', '#8ea770', '#bcc98a'], sun: ['#f7f4dc', 0.76, 0.3], falls: 'mist' },
  snow: { sky: ['#5a6fa0', '#8b9dc0', '#bccbdc', '#ecdfdc'], far: ['#a3b1cd', '#c3cddf'], near: ['#7f93b3', '#a9b9d0'], grass: ['#7387aa', '#b4c4da', '#e6eef6', '#ffffff'], leaf: ['#556a80', '#8fa4bb', '#dfe8f2', '#ffffff'], sun: ['#fff4dc', 0.8, 0.4], falls: 'snow', winter: true },
};
const EARTH = ['#3a2430', '#553240', '#74463f', '#93603f'], HALL = ['#3f2636', '#5c3838', '#7c4e3f', '#a56f48', '#cf9a5c'];

/** the sky, behind everything @param {any} s @param {number} w @param {number} h @param {number} ground where the grass is */
function sky(s, w, h, ground, part = 0, parts = 1) {
  const p = new Px(w, h), deep = Math.max(40, ground);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) p.d[y * w + x] = weave(s.sky, y / deep, x, y);
  if (s.sun) {
    const [c, fx, fy, moon] = s.sun, r = moon ? 9 : 11, cx = Math.round(w * parts * fx - part * w), cy = Math.round(Math.max(r + 5, deep * fy));
    for (let y = -r * 2; y <= r * 2; ++y) for (let x = -r * 2; x <= r * 2; ++x) { const d = Math.hypot(x, y) / r; if (d > 1 && d < 1.75 && (1.75 - d) * 0.75 > BAYER[(cy + y & 3) * 4 + (cx + x & 3)]) p.dot(cx + x, cy + y, s.sky[Math.min(s.sky.length - 1, 1 + Math.floor((cy + y) / deep * s.sky.length))]); }
    p.oval(cx, cy, r, r, c); if (moon) { p.oval(cx - 3, cy - 2, 2, 2, '#d9d3b0'); p.oval(cx + 3, cy + 3, 1.5, 1.5, '#d9d3b0'); p.oval(cx + 4, cy - 3, 1, 1, '#d9d3b0'); }
    if (moon) for (let i = 0; i < w * deep / 260; ++i) { const x = Math.floor(hash(i, 1) * w), y = Math.floor(hash(i, 2) * deep * 0.8); if (Math.hypot(x - cx, y - cy) > r + 4) p.dot(x, y, hash(i, 3) > 0.7 ? '#ffffff' : '#a9b6d8'); }
  }
  return p;
}
/** a row of clouds that meets itself */
function clouds(s, w, h) {
  const p = new Px(w, h), heavy = ['rain', 'storm'].includes(s.falls), n = Math.max(2, Math.round(w / (heavy ? 46 : 90)));
  const [top, low] = [s.sky[s.sky.length - 1], s.sky[Math.max(1, s.sky.length - 3)]];
  for (let i = 0; i < n; ++i) {
    const cx = (i + hash(i, 7) * 0.6) * w / n, cy = 7 + hash(i, 8) * (h - 18), wide = 12 + hash(i, 9) * 14;
    for (let q = 0; q < 6; ++q) { const u = (q / 5 - 0.5) * 2, r = (1 - u * u * 0.8) * (4 + hash(i * 9 + q, 3) * 4) + 1; for (const wrap of [-w, 0, w]) p.oval(cx + u * wide + wrap, cy - r * 0.4, r * 1.5, r, (a, b, x, y) => y > cy + 1 ? null : b < -0.05 || (b < 0.35 && (x + y) % 2) ? top : low); }
  }
  return p;
}
/** a line of hills that meets itself, trees on the near one */
function hills(s, w, h, near) {
  const p = new Px(w, h), [a, b] = near ? s.near : s.far, line = ridge(near ? 5 : 2, w, near ? [[1, h * 0.12], [2, h * 0.1], [5, h * 0.03]] : [[1, h * 0.16], [3, h * 0.14], [7, h * 0.05]]), base = h * (near ? 0.52 : 0.4);
  for (let x = 0; x < w; ++x) { const y0 = Math.round(base + line(x)), slope = line(x + 2) - line(x - 2); for (let y = y0; y < h; ++y) p.dot(x, y, weave([b, a], (y - y0) / (h * 0.45) + Math.max(-0.15, Math.min(0.35, 0.1 + slope * 0.14)), x, y)); }
  if (s.winter && !near) for (let x = 0; x < w; ++x) { const y0 = Math.round(base + line(x)); for (let k = 0; k < 4 + hash(x >> 1) * 4; ++k) p.dot(x, y0 + k, '#ffffff'); }
  if (near) for (let i = 0; i < w / 7; ++i) {
    const x = Math.floor(hash(i, 21) * w), y = Math.round(base + line(x)) + 2 + Math.floor(hash(i, 22) * 5), t = 4 + Math.floor(hash(i, 23) * 6), pine = hash(i, 24) > 0.45, dark = s.near[0], lit = s.falls === 'leaves' ? s.leaf[1] : s.near[1];
    for (const q of [-w, 0, w]) if (pine) for (let k = 0; k < t + 3; ++k) p.box(x + q - (k >> 1), y - t - 3 + k, (k >> 1) * 2 + 1, 1, k % 3 === 2 ? dark : k < 3 && s.winter ? '#ffffff' : dark); else { p.oval(x + q, y - t * 0.6, t * 0.55, t * 0.6, (u, v) => u + v < -0.3 ? lit : dark); p.box(x + q, y - 1, 1, 3, dark); }
  }
  return p;
}
/** the paths themselves and all that stands still about them. rows: { kind: 'branch' | 'grass' | 'tunnel', y: where feet stand, x0, x1, beats: [x], paces: [x] }
 *  @param {any} s @param {number} w @param {number} h @param {any[]} rows @param {number} seed */
function ground(s, w, h, rows, seed) {
  const p = new Px(w, h), grass = rows.find(r => r.kind === 'grass'), top = grass ? grass.y : h - 6;
  const line = x => top + (x < 0 || x >= w ? 0 : 0);
  // the earth, darker as it goes down, with stones in it and what people have lost
  for (let y = top; y < h; ++y) for (let x = 0; x < w; ++x) p.d[y * w + x] = weave(EARTH, 1 - (y - top) / Math.max(30, h - top) * 1.1 + (hash(x >> 2, y >> 1) - 0.5) * 0.2, x, y);
  for (let i = 0; i < w * (h - top) / 420; ++i) { const x = hash(i, seed + 1) * w, y = top + 9 + hash(i, seed + 2) * (h - top), r = 1 + hash(i, 5) * 2.4; p.oval(x, y, r * 1.4, r, (u, v) => u + v < -0.2 ? '#a08b84' : '#6b5a60'); }
  // the halls: cut out, lit from inside, roots through the roof
  const lamps = r => r.beats.map((x, i) => (i ? r.beats[i - 1] : -4) + (x - (i ? r.beats[i - 1] : -4)) / 2).concat(r.beats.length ? (r.beats[r.beats.length - 1] + w) / 2 : [w / 2]);
  const glow = (x, y, r, roof) => Math.max(0, 0.95 - Math.min(...lamps(r).map(l => Math.hypot((x - l) * 0.8, y - roof - 9))) / 46);
  for (const r of rows) if (r.kind === 'tunnel') {
    const roof = r.y - r.room;
    for (let x = 0; x < w; ++x) {
      const up = roof + Math.round(1.5 + Math.sin(x / 9 + r.y) * 1.2 + Math.sin(x / 3.7) * 0.8);
      for (let y = up; y < r.y + 1; ++y) p.dot(x, y, y < up + 2 ? EARTH[0] : weave(HALL, glow(x, y, r, roof), x, y));
      p.dot(x, r.y + 1, EARTH[3]); p.dot(x, r.y + 2, hash(x, 3) > 0.4 ? EARTH[3] : EARTH[2]);
    }
    for (let i = 0; i < w / 26; ++i) { let x = hash(i, r.y) * w; const len = 3 + hash(i, r.y + 1) * Math.min(9, r.room * 0.3); for (let k = 0; k < len; ++k) { p.dot(x, roof + 2 + k, k < len / 2 ? '#c69a6a' : '#8d5f43'); x += (hash(i * 31 + k) - 0.5) * 1.4; } }
    for (const x of r.beats) { p.box(x - 1, roof + 2, 2, r.room - 1, '#5b3a2a'); p.box(x - 1, roof + 2, 1, r.room - 1, '#7d5236'); p.box(x - 4, roof + 1, 8, 2, '#7d5236'); }
    for (const x of lamps(r).map(Math.round)) { p.line(x, roof + 1, x, roof + 5, INK); p.box(x - 2, roof + 6, 5, 6, INK); p.box(x - 1, roof + 7, 3, 4, '#ffd76a'); p.dot(x, roof + 8, '#ffffff'); p.box(x - 1, roof + 5, 3, 1, '#8b96a8'); }
  }
  if (grass) {
    for (let x = 0; x < w; ++x) {
      const deep = 4 + Math.floor(hash(x >> 1, seed) * 3); for (let k = 0; k < deep; ++k) p.dot(x, top + 1 + k, k < 1 ? s.grass[3] : k < 3 ? s.grass[2] : s.grass[k < 5 ? 1 : 0]);
      p.dot(x, top, hash(x, seed) > 0.55 ? s.grass[2] : null);
    }
    for (let i = 0; i < w / 5; ++i) { const x = Math.floor(hash(i, seed + 4) * w), t = 1 + Math.floor(hash(i, seed + 5) * 3); p.line(x, top, x + (hash(i, 9) > 0.5 ? 1 : -1), top - t, s.grass[hash(i, 6) > 0.5 ? 1 : 2]); if (!s.winter && hash(i, seed + 6) > 0.8) p.dot(x, top - t - 1, ['#fff6e0', '#f5c53c', '#e27d97'][i % 3]); }
  }
  // the boughs
  rows.forEach((r, n) => { if (r.kind === 'branch') bough(p, s, w, r, n + seed); });
  // a pebble where each pace is heard, a flat stone at each beat
  for (const r of rows) {
    const y = r.y + (r.kind === 'grass' ? 1 : 1);
    r.paces.forEach((x, i) => { if (x == null) return; const n = r.beats4[i] ? 5 : 2; p.box(x - n - 1, y, n * 2 + 2, 3, INK); p.box(x - n, y - 1, n * 2, 4, INK); p.box(x - n, y, n * 2, 2, r.beats4[i] ? '#fff6e0' : '#d8c9b2'); p.box(x - n, y + 2, n * 2, 1, '#a08d80'); });
  }
  return p;
}
function bough(p, s, w, r, n) {
  const y = r.y + 1, fat = x => 4 + Math.round((1 - x / w) * 2 + Math.sin(x / 13 + n) * 0.8);
  const clump = (cx, cy, rad, back) => { for (let q = 0; q < 5; ++q) { const a = hash(n * 7 + q, Math.floor(cx)) * 6.28, x = cx + Math.cos(a) * rad * 0.7, y0 = cy + Math.sin(a) * rad * 0.35, k = rad * (0.4 + hash(q, Math.floor(cx) + 1) * 0.35); p.oval(x, y0, k * 1.25, k * 0.8, (u, v, i, j) => back ? s.leaf[(u + v < -0.5 && (i + j) % 2) ? 1 : 0] : u + v * 1.4 < -0.75 ? s.leaf[3] : u + v < -0.1 || ((i + j) % 2 && u + v < 0.3) ? s.leaf[2] : s.leaf[1]); } };
  for (let i = 0; i < w / 30; ++i) clump((i + hash(i, n) * 0.8) * 30, y + 6, 8 + hash(i, n + 3) * 4, true);
  for (let x = 0; x < w; ++x) { const f = fat(x); for (let k = 0; k < f; ++k) p.dot(x, y + k, k === 0 ? '#c08a5a' : k < f * 0.5 ? BARK[2] : k < f - 1 ? BARK[1] : BARK[0]); if (hash(x, n) > 0.9) p.box(x, y + 2, 3, 1, BARK[0]); if (s.winter) { p.dot(x, y, '#ffffff'); if (hash(x >> 1, n) > 0.35) p.dot(x, y + 1, '#dfe8f2'); } }
  for (let i = 0; i < w / 44; ++i) { const x = (i + 0.2 + hash(i, n + 9) * 0.6) * 44, f = fat(x); p.line(x, y + f - 1, x + 5, y + f + 4, BARK[1]); clump(x + 6, y + f + 5, 6 + hash(i, n + 5) * 3, false); }
}
/** the big tree the boughs grow from, at the left edge of the hill */
function trunk(s, h, from, to) {
  const w = 15, p = new Px(w, h); for (let y = from; y <= to; ++y) { const e = 8 + Math.round(Math.sin(y / 11) + Math.max(0, (y - to + 9)) * 0.7); for (let x = 0; x < Math.min(w, e); ++x) p.dot(x, y, x > e - 2 ? BARK[0] : (x + (y >> 4)) % 5 === 0 ? BARK[0] : x > e * 0.55 ? BARK[1] : BARK[2]); if (hash(y, 4) > 0.93) p.box(1, y, 4, 1, '#c08a5a'); }
  return p;
}

root.S88StoatsArt = { SKY, sky, clouds, hills, ground, trunk,  Px, canvas, weave, hash, ridge, stoat, sheet, STRIDE, ARMS, EARS, SIZE, LOOK, INK, thing, mole, burrow, label, THING, TALL, BARK, WOOD };
})(window);
