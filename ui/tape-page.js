// THE TAPE WARREN's picture (docs/TAPE-WARREN.md): one page of a picture book, seen flat. The tape is a long brown ribbon
// that wanders over it, and the rabbits are the machine: one turns each log, one swings each magnet, one stands at each head,
// one mends the splice and one sweeps up what has come off. It shows only what the engine says it is doing.
//   S88TapePage.make(stage) -> page       (stage: an element; the page fills it, and scrolls sideways in a narrow one)
//   page.table(t), .names(id => name), .now(status), .map(bytes), .bark(kind, heights), .select(id), .still(on), .draw(seconds)
//   page.point(event) -> [x, y] on the page; .tape(x, y) -> how far that is from the tape; .spot(id) -> where it stands
// A page is 180 by 96, 0, 0 its middle: ui/os/core/tape-path.js's units. Behind the tape an SVG (hills, wheels, logs), the
// tape on a canvas, and before it an SVG (the tower, the rabbits, their signs). Everything that can be chosen is a button with
// a name. The rabbits are drawn twelve times a second, and only when they have moved. Its inks are ui/tape-ink.js.
// Defines window.S88TapePage.
(function (root) {
'use strict';
const I = root.S88TapeInk, Path = root.S88TapePath, { C, INK } = I;
const U = 10, W = 180, H = 100, MID = 4, RS = 1.25, HALF = 1.7, BINS = 1024, TAU = Math.PI * 2, TOWER = [-15, 45], HEAP = [3, 48.5];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), fract = v => v - Math.floor(v), nearer = v => v - Math.round(v), isLog = t => Path.wraps(t) && t.kind !== 'POST', f1 = v => Math.round(v * 10) / 10;

// ======================================================================= lettering: each letter a few strokes of the brush
const GLYPHS = { A: '0,6 2,0 4,6|.8,4 3.2,4', B: '.3,0 .3,6|.3,0 2.6,.2 3,1.5 2.4,2.7 .3,2.9|2.4,2.7 3.6,4.2 2.8,5.8 .3,6', C: '3.7,.9 2.2,0 .5,1.2 .2,3.4 .9,5.4 2.4,6 3.8,5.1', D: '.3,0 .3,6|.3,0 2.4,.3 3.8,2.2 3.6,4.4 2.2,5.8 .3,6', E: '3.4,0 .4,.1 .4,6 3.6,5.9|.4,2.9 2.9,2.8', F: '3.4,0 .4,.1 .4,6|.4,2.9 2.8,2.8', G: '3.7,.9 2.2,0 .5,1.2 .2,3.4 .9,5.4 2.4,6 3.7,5 3.7,3.4 2.3,3.4', H: '.3,0 .3,6|3.7,0 3.7,6|.3,3 3.7,2.9', I: '.8,0 .8,6', J: '3,0 3,4.6 2,6 .8,5.6 .2,4.5', K: '.3,0 .3,6|3.5,0 .4,3.4 3.7,6', L: '.4,0 .4,5.9 3.4,5.9', M: '.1,6 .6,0 2.4,3.8 4.2,0 4.7,6', N: '.3,6 .3,0 3.6,6 3.6,0', O: '2,0 .4,1.2 .2,3.6 1,5.6 2.3,6 3.7,4.8 3.8,2.2 3,.4 2,0', P: '.3,0 .3,6|.3,0 2.8,.2 3.5,1.7 2.7,3.1 .3,3.4', Q: '2,0 .4,1.2 .2,3.6 1,5.6 2.3,6 3.7,4.8 3.8,2.2 3,.4 2,0|2.4,4.4 4,6.4', R: '.3,0 .3,6|.3,0 2.8,.2 3.4,1.6 2.6,3 .3,3.2|1.9,3.2 3.7,6', S: '3.4,.8 2,0 .6,.9 .8,2.4 2.8,3.3 3.5,4.6 2.4,6 .3,5.2', T: '0,.1 4,0|2,.1 2,6', U: '.3,0 .3,4 1,5.7 2.4,6 3.5,5 3.7,0', V: '0,0 2,6 4,0', W: '0,0 1.2,6 2.6,1.8 3.9,6 5,0', X: '.2,0 3.7,6|3.7,0 .1,6', Y: '.1,0 1.9,3 3.8,0|1.9,3 1.8,6', Z: '.2,.1 3.6,0 .2,6 3.8,5.9', 0: '1.9,0 .4,1.3 .3,4.5 1.6,6 3.1,5.2 3.5,2.6 3,.6 1.9,0', 1: '.5,1.2 1.7,0 1.7,6', 2: '.3,1.3 1.6,0 3.2,.8 3,2.6 .2,6 3.6,5.9', 3: '.4,.5 2.2,0 3.2,1.3 1.4,2.8 3.3,3.6 3,5.4 1.5,6 .2,5.3', 4: '2.8,6 2.8,0 .1,4.2 3.8,4.1', 5: '3.3,0 .7,.1 .5,2.7 2.4,2.5 3.4,4 2.7,5.7 .3,5.7', 6: '2.9,.1 .9,1.8 .3,4 1.2,5.9 2.9,5.5 3.2,3.8 2,2.9 .5,3.8', 7: '.2,.1 3.5,0 1.4,6', 8: '1.8,0 .5,1.2 1.6,2.7 3.2,4.2 2.4,5.9 1,5.8 .3,4.4 1.8,2.8 3,1.3 1.8,0', 9: '.6,5.9 2.6,4.4 3.3,2 2.3,.1 .7,.5 .4,2.1 1.7,3.1 3.1,2.3', '%': '3.8,.2 .4,6|.9,.3 .2,1.1 .9,1.9 1.6,1.1 .9,.3|3.2,4.1 2.5,4.9 3.2,5.7 3.9,4.9 3.2,4.1', '.': '.4,5.6 .7,6', '-': '.3,3.2 2.6,3.1' };
const letters = {}; for (const k in GLYPHS) { const l = GLYPHS[k].split('|').map(s => s.split(' ').map(q => q.split(',').map(Number))); letters[k] = { l, w: Math.max(...l.flat().map(q => q[0])) }; }
const wide = (t, k) => [...t].reduce((a, ch) => a + (letters[ch] ? letters[ch].w + 1.5 : 2.4), -1.5) * k;
/** words, their middle at x and their top at y, k: the size of a sixth of a letter */
const write = (text, x, y, k = 2, ink = INK) => { const t = String(text).toUpperCase(); let at = x - wide(t, k) / 2, d = '', n = 0; for (const ch of t) { const g = letters[ch]; if (!g) { at += 2.4 * k; continue; } for (const s of g.l) d += I.brush(s.map(q => [at + q[0] * k, y + (q[1] + 0.25 * I.wob(n * 1.7, 5)) * k]), k * 1.15, { raw: true, even: true, seed: ++n }); at += (g.w + 1.5) * k; } return `<path d="${d}" fill="${ink}"/>`; };
/** a sign with words on it */
const sign = (text, x, y, on, k = 2.3) => { const w = wide(text.toUpperCase(), k) / 2 + 9, h = 3 * k + 6; return `<g class="tp-sign">${I.shape([[-w, -h], [0, -h - 1.5], [w, -h + 1], [w + 2, 0], [w - 1, h], [0, h + 1.5], [-w, h - 1], [-w - 2, 0]].map(q => [x + q[0], y + q[1]]), on ? INK : C.cream, { line: 2, per: 5 })}${write(text, x, y - 3 * k, k, on ? C.cream : INK)}</g>`; };

// ======================================================================= the country behind
const tree = (x, y, k, c, kind = 0) => I.line([[x, y], [x + 1.5 * k, y - 34 * k], [x - 1, y - 62 * k]], 8 * k, { ink: C.bark, seed: x }) + (kind === 1 // (a fir)
  ? [0, 1, 2].map(i => I.shape([[x, y - (112 - i * 26) * k], [x + (17 + i * 7) * k, y - (70 - i * 24) * k], [x, y - (66 - i * 24) * k], [x - (17 + i * 7) * k, y - (70 - i * 24) * k]], c, { line: 1.7, per: 4, seed: x + i })).reverse().join('')
  : kind === 2 ? [[-15, -72, 21], [15, -76, 20], [0, -96, 22]].map((q, i) => I.shape(I.oval(x + q[0] * k, y + q[1] * k, q[2] * k, q[2] * k * 0.92, i), c, { line: i > 1 ? 1.8 : 0, seed: x + i })).join('') + I.shape(I.oval(x, y - 84 * k, 24 * k, 22 * k), c, { line: 0 }) + [[-14, -70], [10, -64], [2, -98], [17, -84], [-9, -88]].map(q => I.dot(x + q[0] * k, y + q[1] * k, 3.4 * k, C.red)).join('')
  : I.shape(I.oval(x, y - 82 * k, 26 * k, 36 * k, 0, 9).map((p, i) => [p[0] + I.wob(i, x) * 4 * k, p[1]]), c, { line: 2, seed: x }) + I.strokes([[x - 8 * k, y - 94 * k, x - 3 * k, y - 78 * k], [x + 9 * k, y - 104 * k, x + 4 * k, y - 88 * k], [x + 12 * k, y - 80 * k, x + 5 * k, y - 66 * k]], 1.6));
/** a burrow: a round door in a grassy bank, a chimney and a window */
const burrow = (x, y, k, door, c) => I.shape([[x + 26 * k, y - 62 * k], [x + 38 * k, y - 62 * k], [x + 37 * k, y - 34 * k], [x + 26 * k, y - 34 * k]], C.rust, { raw: true, line: 1.8 }) + I.shape([[x - 74 * k, y], [x - 58 * k, y - 34 * k], [x - 18 * k, y - 60 * k], [x + 26 * k, y - 50 * k], [x + 62 * k, y - 22 * k], [x + 76 * k, y], [x, y + 4 * k]], c, { line: 2, seed: x }) + I.shape([[x - 17 * k, y + 1], [x - 18 * k, y - 22 * k], [x, y - 41 * k], [x + 18 * k, y - 22 * k], [x + 17 * k, y + 1]], C.wood, { line: 1.8, per: 5 }) + I.shape([[x - 12 * k, y + 1], [x - 13 * k, y - 20 * k], [x, y - 34 * k], [x + 13 * k, y - 20 * k], [x + 12 * k, y + 1]], door, { line: 1.5, per: 5 }) + I.dot(x + 7 * k, y - 14 * k, 1.8 * k, C.gold) + I.shape(I.oval(x + 38 * k, y - 20 * k, 8 * k, 8 * k), C.gold, { line: 1.6 }) + I.strokes([[x + 38 * k, y - 28 * k, x + 38 * k, y - 12 * k], [x + 30 * k, y - 20 * k, x + 46 * k, y - 20 * k]], 1.4) + I.strokes([[x - 52 * k, y - 28 * k, x - 56 * k, y - 38 * k], [x - 48 * k, y - 30 * k, x - 48 * k, y - 41 * k], [x + 12 * k, y - 57 * k, x + 13 * k, y - 66 * k]], 1.5, C.moss);
const country = () => {
  const far = 3200, hill = (l, c) => I.shape([[-far, l[0][1]], ...l, [far, l[l.length - 1][1]], [far, 1600], [-far, 1600]], c, { line: 0, off: [0, 0] });
  let s = I.shape(I.oval(330, -395, 47, 47), C.gold, { line: 0 });
  s += hill([[-1500, -300], [-900, -330], [-560, -400], [-200, -325], [170, -290], [520, -370], [900, -330], [1500, -310]], C.sky) + hill([[-1500, -170], [-900, -210], [-480, -160], [-60, -215], [420, -150], [900, -215], [1500, -180]], '#c9cf8d') + hill([[-1500, 90], [-900, 60], [-420, 105], [80, 62], [560, 100], [900, 70], [1500, 90]], '#aeb867') + hill([[-1500, 345], [-900, 350], [-300, 335], [300, 350], [900, 338], [1500, 345]], C.leaf);
  // a path from door to door
  s += I.line([[-640, 172], [-560, 215], [-430, 208], [-330, 250], [-230, 330], [-150, 440]], 13, { ink: '#d9cd93' }) + I.line([[560, 168], [470, 220], [330, 215], [210, 290], [60, 360], [-120, 440]], 13, { ink: '#d9cd93' });
  s += [[-690, -178, 0.5, C.moss, 1], [-655, -170, 0.4, C.teal, 1], [-330, -160, 0.42, C.moss, 1], [-296, -164, 0.5, C.moss, 1], [610, -176, 0.45, C.moss, 1], [642, -182, 0.55, C.teal, 1], [690, -180, 0.42, C.moss, 1]].map(t => tree(...t)).join('');
  s += burrow(-585, 172, 1.05, C.red, C.leaf) + burrow(560, 170, 0.95, C.teal, C.leaf);
  s += [[-470, 80, 0.75, C.moss, 0], [-700, 120, 0.72, C.leaf, 2], [430, 90, 0.72, C.leaf, 2], [690, 150, 0.8, C.moss, 0], [-1010, 200, 1.3, C.moss, 0], [-1130, 380, 1.5, C.teal, 1], [1010, 230, 1.35, C.leaf, 2], [1140, 400, 1.5, C.moss, 1], [-1290, 260, 1.4, C.leaf, 2], [1290, 240, 1.4, C.teal, 0]].map(t => tree(...t)).join('');
  for (let i = 0; i < 74; ++i) { const x = (I.hash(i, 31) - 0.5) * 2600, y = 110 + I.hash(i, 32) * 380; s += i % 6 ? I.strokes([[x, y, x - 3, y - 8], [x + 3, y, x + 4, y - 9], [x + 6, y, x + 10, y - 6]], 1.3, C.moss) : I.line([[x, y], [x + 1, y - 9]], 1.3, { ink: C.moss }) + I.dot(x + 1, y - 11, 3.4, i % 4 ? C.cream : C.pink) + I.dot(x + 1, y - 11, 1.3, C.gold); }
  return s;
};
/** the tower: the tape goes in at one window and out at the other, its one hand goes round once a lap, its board counts them */
const tower = () => { const x = TOWER[0] * U, y = TOWER[1] * U, p = (l, c, o) => I.shape(l.map(q => [x + q[0], y + q[1]]), c, { raw: true, line: 2.2, ...o });
  return p([[-62, 0], [-57, -252], [57, -252], [62, 0]], C.pink) + p([[-72, -247], [0, -334], [72, -247]], C.red) + I.line([[x, y - 332], [x, y - 360]], 2.4) + p([[0, -360], [26, -352], [0, -343]], C.gold, { line: 1.7 })
    + [-1, 1].map(q => p([[q * 58.5, -207], [q * 44, -207], [q * 36, -197], [q * 36, -164], [q * 59.5, -164]], '#4a332b', { line: 2 })).join('')
    + p([[-16, 0], [-17, -30], [0, -44], [17, -30], [16, 0]], C.teal, { line: 2 }) + I.dot(x + 9, y - 18, 2.2, C.gold) + I.strokes([[x - 46, y - 24, x - 34, y - 24], [x + 34, y - 62, x + 48, y - 62], [x - 50, y - 84, x - 40, y - 84], [x + 30, y - 16, x + 44, y - 16]], 1.6, C.rust)
    + I.shape(I.oval(x, y - 218, 27, 27, 0, 12), C.cream, { line: 2.4 }) + [0, 1, 2, 3].map(i => { const a = i * TAU / 4; return I.dot(x + Math.sin(a) * 20, y - 218 - Math.cos(a) * 20, 2); }).join(''); };

// ======================================================================= the rabbits
const WHO = { h0: { coat: C.cream, cloth: C.red, wear: 'dress' }, h1: { coat: C.fawn, cloth: C.teal, wear: 'jersey' }, h2: { coat: C.grey, cloth: C.gold, wear: 'smock' }, h3: { coat: C.cream, cloth: C.plum, wear: 'dress' }, PINE: { coat: C.cream, cloth: C.teal, shirt: C.red, wear: 'overall' }, BIRCH: { coat: C.grey, cloth: C.red, shirt: C.gold, wear: 'overall' }, OAK: { coat: C.fawn, cloth: C.moss, shirt: C.pink, wear: 'overall' }, MAGNET: { coat: C.fawn, cloth: C.red, wear: 'jersey', hat: 'straw' }, splice: { coat: C.grey, cloth: C.sky, wear: 'smock', hat: 'scarf' }, dust: { coat: C.fawn, cloth: C.teal, wear: 'dress', hat: 'scarf' } };
const body = (r, mid = '', over = '') => r.back + r.trunk + mid + r.arms[0] + r.arms[1] + r.head + over;
const shade = (k = 1) => I.dot(0, 2, 32 * k, 'rgba(42,32,27,.2)', 5);
const ASLEEP = { eyes: 'shut', ears: [-1.75, 1.75], bend: 0.7, lean: 5, hands: [[-15, -24], [15, -24]] };
const zz = () => write('z', 40, -112, 1.7) + write('z', 52, -128, 1.3);
/** a tube that opens out from a to b */
const horn = (a, b, wa, wb, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, at = (t, w) => [a[0] + dx * t + nx * w / 2, a[1] + dy * t + ny * w / 2], w = [[0, wa], [0.55, wa + (wb - wa) * 0.18], [0.82, wa + (wb - wa) * 0.5], [1, wb]]; return I.shape([...w.map(q => at(...q)), ...w.reverse().map(q => at(q[0], -q[1]))], c, { raw: true, line: 2.2 }) + I.line([at(1, wb), at(1.03, 0), at(1, -wb)], 3.4); };
/** the rabbit at a head: where the tape is from its feet (t), what it does, how loud it is (0..1) */
const atHead = (id, kind, t, o) => {
  const who = WHO[id], seed = +id[1] + 2, side = t[0] < 0 ? -1 : 1, up = -(1.75 - 1.6 * o.loud), look = [clamp(o.pan / 60, -1, 1), t[1] < -110 ? -0.7 : 0];
  if (kind === 'OFF') return shade() + body(I.rabbit({ ...who, ...ASLEEP, seed })) + zz();
  if (kind === 'PLAY') { const a = [side * 17, -88], m = [a[0] + (t[0] - a[0]) * 0.42, a[1] + (t[1] - a[1]) * 0.42], r = I.rabbit({ ...who, seed, look, ears: [up, -up], eyes: o.loud > 0.86 ? 'wide' : 'open', hands: side < 0 ? [[m[0] - 3, m[1] + 7], [22, -30]] : [[-22, -30], [m[0] + 3, m[1] + 7]] }); return shade() + r.back + r.trunk + r.head + horn(a, t, 7, 34, C.gold) + r.arms[0] + r.arms[1]; }
  if (kind === 'RECORD') { const a = [side * 6, -66], m = [a[0] + (t[0] - a[0]) * 0.5, a[1] + (t[1] - a[1]) * 0.5], r = I.rabbit({ ...who, seed, look: [side * 0.6, -0.5], ears: [-0.35, 0.35], eyes: o.busy ? 'wide' : 'open', mouth: 'o', hands: side < 0 ? [[m[0] - 4, m[1] + 6], [a[0] + 8, a[1] + 14]] : [[a[0] - 8, a[1] + 14], [m[0] + 4, m[1] + 6]] }); return shade() + r.back + r.trunk + r.head + horn(a, t, 6, 42, C.red) + r.arms[0] + r.arms[1]; }
  if (kind === 'ERASE') { const rub = o.busy ? o.beat * 7 : 0, q = [t[0] + rub, t[1]], h = [side * 26, -40], g = [h[0] + (q[0] - h[0]) * 0.45, h[1] + (q[1] - h[1]) * 0.45], r = I.rabbit({ ...who, seed, look, ears: [-0.7, 0.7], mouth: 'grit', lean: side * 5, hands: side < 0 ? [g, h] : [h, g] }); return shade() + body(r, I.line([h, q], 6, { ink: INK }) + I.line([h, q], 3, { ink: C.wood }) + I.shape([[-19, -9], [17, -10], [19, 7], [-17, 9]].map(e => [q[0] + e[0], q[1] + e[1]]), C.pink, { raw: true, line: 2.2 })); }
  const b = [t[0] * 0.75, Math.max(t[1] + 34, -118)], r = I.rabbit({ ...who, seed, look: [0, -0.9], ears: [-(1.75 - 0.8 * o.loud), 1.75 - 0.8 * o.loud], eyes: o.loud > 0.3 ? 'wide' : 'open', hands: [[b[0] - 23, b[1] + 6], [b[0] + 23, b[1] + 6]] }); // (LOSS: a basket under the tape)
  return shade() + r.back + r.trunk + r.head + I.shape([[b[0] - 25, b[1] - 9], [b[0] + 25, b[1] - 9], [b[0] + 17, b[1] + 15], [b[0] - 17, b[1] + 15]], C.wood, { raw: true, line: 2.2 }) + I.strokes([[b[0] - 21, b[1], b[0] + 21, b[1]], [b[0] - 19, b[1] + 7, b[0] + 19, b[1] + 7]], 1.4, C.rust) + I.shape([[b[0] - 20, b[1] - 9], [b[0], b[1] - 11 - 13 * o.loud], [b[0] + 20, b[1] - 9]], C.gold, { line: 1.6, per: 5 }) + r.arms[0] + r.arms[1];
};
const atLog = (t, c, a, k, o) => { // (c: the log's middle from its feet; a: the crank's angle; k: how long it is)
  const e = [c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k], rest = o.rest || !t.spin, side = c[0] < 0 ? -1 : 1, hard = (t.press || 0) > 55, bar = I.line([c, e], 11, { ink: INK }) + I.line([c, e], 6, { ink: C.red }) + I.shape(I.oval(c[0], c[1], 9, 9, 0, 8), C.red, { line: 2 });
  if (rest) return shade() + bar + body(I.rabbit({ ...WHO[t.kind], ...(o.rest ? ASLEEP : { ears: [-0.5, 0.5] }), seed: 3 })) + (o.rest ? zz() : '');
  const lx = clamp((e[0] - c[0]) / k, -1, 1), r = I.rabbit({ ...WHO[t.kind], seed: 3, lean: side * (hard ? 9 : 5) + lx * 5, look: [side, clamp((e[1] + 74) / 40, -1, 1) * 0.6], ears: [-0.1 - lx * 0.25, 0.45 - lx * 0.25], bend: 0.5, mouth: hard ? 'grit' : 'smile', step: 17, hands: [[e[0] - 5, e[1] - 4], [e[0] + 6, e[1] + 6]] });
  return shade() + bar + body(r);
};
/** a horseshoe on a line from a rod: the tip and the magnet from the feet, tilt: how the line hangs */
const atMagnet = (tip, m, tilt, k, o) => { const h = [24, -44], g = [h[0] + (tip[0] - h[0]) * 0.22, h[1] + (tip[1] - h[1]) * 0.22], s = 0.8 + 0.5 * k, r = I.rabbit({ ...WHO.MAGNET, ...(o.rest ? { ...ASLEEP, hands: [[-14, -26], h] } : { look: [clamp(m[0] / 60, -1, 1), -0.8], ears: [-0.6, 0.6], hands: [h, g], lean: clamp(m[0] / 14, -7, 7) }), seed: 6 });
  return shade() + I.line([h, [(h[0] + tip[0]) / 2 + 9, (h[1] + tip[1]) / 2], tip], 5) + body(r) + I.line([tip, [m[0], m[1] - 24 * s]], 1.8) + `<g transform="translate(${f1(m[0])} ${f1(m[1])}) rotate(${f1(tilt)}) scale(${s.toFixed(2)})">${I.shape([[-15, 0], [-15, -14], [-8, -24], [8, -24], [15, -14], [15, 0], [7, 0], [7, -12], [0, -16], [-7, -12], [-7, 0]], C.red, { raw: true, line: 2 })}${[-11, 11].map(x => I.shape([[x - 4, -7], [x + 4, -7], [x + 4, 1], [x - 4, 1]], C.cream, { raw: true, line: 1.7 })).join('')}</g>` + (o.rest ? zz() : ''); };
const mending = (t, o) => { const side = t[0] < 0 ? -1 : 1, r = I.rabbit({ ...WHO.splice, seed: 7, ...(o.rest ? ASLEEP : { look: [side * 0.5, -0.8], ears: o.near ? [-0.15, 0.15] : [-0.9, 0.9], mouth: o.near ? 'o' : 'smile', hands: o.near ? (side < 0 ? [[t[0], t[1] + 8], [25, -46]] : [[-25, -46], [t[0], t[1] + 8]]) : [[-20, -44], [25, -46]] }) });
  return shade() + body(r, '', o.rest ? '' : I.shape(I.oval(31, -50, 13, 13, 0, 9), C.gold, { line: 2.2 }) + I.shape(I.oval(31, -50, 5, 5, 0, 7), C.cream, { line: 1.6 }) + I.line([[31, -37], [40, -30]], 4, { ink: C.gold })) + (o.rest ? zz() : ''); };
const sweeping = (gone, o) => { const x = -52, hi = 5 + 50 * gone, w = 13 + 38 * gone, b = o.busy ? o.beat * 7 : 0, foot = [-22 + b, -3], top = [18 + b * 0.4, -88], at = t => [top[0] + (foot[0] - top[0]) * t, top[1] + (foot[1] - top[1]) * t], r = I.rabbit({ ...WHO.dust, seed: 9, ...(o.rest ? ASLEEP : { lean: -6 + b * 0.4, look: [-0.8, 0.5], ears: [-0.8, 0.8], hands: [at(0.56), at(0.3)] }) });
  return shade() + (gone > 0.004 ? I.shape([[x - w, 0], [x - w * 0.5, -hi * 0.62], [x, -hi], [x + w * 0.55, -hi * 0.55], [x + w, 0], [x, 3]], C.tape, { line: 2 }) + I.strokes([[x - w * 0.3, -hi * 0.4, x - w * 0.1, -hi * 0.5], [x + w * 0.2, -hi * 0.24, x + w * 0.4, -hi * 0.2]], 1.6, C.gold) : '') + body(r, I.line([top, foot], 5.5) + I.line([top, foot], 2.6, { ink: C.wood }) + I.shape([[foot[0] - 5, -15], [foot[0] + 4, -14], [foot[0] + 6, 1], [foot[0] - 14, 1]], C.gold, { raw: true, line: 2 })) + (o.rest ? zz() : ''); };

// ======================================================================= the page
const NS = 'http://www.w3.org/2000/svg';
let grainUrl = '';
const grain = () => { if (grainUrl) return grainUrl; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), m = g.createImageData(256, 256); for (let i = 0; i < 65536; ++i) { const v = I.hash(i, 3), a = v > 0.93 ? 70 : v < 0.07 ? -1 : v * 16; m.data.set(a < 0 ? [255, 250, 235, 95] : [70, 45, 25, a], i * 4); } g.putImageData(m, 0, 0); return (grainUrl = c.toDataURL()); };

function make(stage) {
  const el = (tag, cls, to) => { const e = document.createElement(tag); e.className = cls; to.append(e); return e; }, svg = (cls, to) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', cls); to.append(e); return e; };
  const g = (to, cls = '') => { const e = document.createElementNS(NS, 'g'); if (cls) e.setAttribute('class', cls); to.append(e); return e; };
  const wrap = el('div', 'tp-scroll', stage), sheet = el('div', 'tp-sheet', wrap), back = svg('tp-svg', sheet), canvas = el('canvas', 'tp-tape', sheet), front = svg('tp-svg tp-front', sheet), paper = el('div', 'tp-grain', sheet), ctx = canvas.getContext('2d');
  sheet.setAttribute('role', 'group'); sheet.setAttribute('aria-label', 'The page'); canvas.setAttribute('aria-hidden', 'true'); paper.style.backgroundImage = `url(${grain()})`;
  const land = g(back); land.innerHTML = country(); const poles = g(back), stands = g(back), town = g(front, 'tp-b'), crowd = g(front), hand = g(town), board = g(town);
  const S = { t: null, path: null, n: null, pos: 0, run: 0, w: 0, h: 0, k: 1, ox: 0, oy: 0, sel: '', still: false, spots: {}, flakes: [], turns: [], swings: [], loud: [0, 0, 0, 0], bark: {}, shape: '', last: 0, posed: 0 };
  let name = id => id, nodes = {}, posts = [], pts = [], ink = null, map = null, edge = null;

  const button = (e, id) => { e.setAttribute('role', 'button'); e.setAttribute('tabindex', '0'); e.dataset.id = id; e.setAttribute('class', 'tp-b'); nodes[id] = e; };
  town.innerHTML = ''; town.append(g(town), hand, board); town.firstChild.innerHTML = tower();

  // ------------------------------------------------------------------ how big it is
  const size = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight, d = Math.min(2, root.devicePixelRatio || 1); if (!w || !h || (w === S.w && h === S.h && d === S.d)) return; const mid = S.sw ? (wrap.scrollLeft + S.w / 2) / S.sw : 0.5;
    S.w = w; S.h = h; S.d = d; const narrow = w < 700; S.k = narrow ? h / H : Math.min(h / H, w / W); S.sw = narrow ? Math.round(W * S.k) : w; S.ox = S.sw / 2; S.oy = h / 2 - MID * S.k;
    sheet.style.width = S.sw + 'px'; sheet.style.height = h + 'px'; const v = U / S.k; for (const e of [back, front]) e.setAttribute('viewBox', [-S.ox * v, -S.oy * v, S.sw * v, h * v].map(f1).join(' '));
    canvas.width = Math.round(S.sw * d); canvas.height = Math.round(h * d); wrap.scrollLeft = mid * S.sw - w / 2; trace();
  };

  // ------------------------------------------------------------------ where the tape goes
  const trace = () => {
    if (!S.path || !S.w) return; const n = Math.max(300, Math.round(S.path.length * S.k / 3)); pts = new Float32Array((n + 1) * 5); const up = [], dn = [];
    for (let i = 0; i <= n; ++i) { const p = Path.point(S.path, i / n), o = i * 5, x = p.x * S.k + S.ox, y = p.y * S.k + S.oy; pts[o] = x; pts[o + 1] = y; pts[o + 2] = -p.uy * HALF * S.k; pts[o + 3] = p.ux * HALF * S.k; if (i < n) { up.push([x - pts[o + 2], y - pts[o + 3]]); dn.push([x + pts[o + 2], y + pts[o + 3]]); } }
    const w = Math.max(1.3, 0.26 * S.k); ink = new Path2D(I.brush(up, w, { raw: true, closed: true, seed: 3 })); ink.addPath(new Path2D(I.brush(dn, w, { raw: true, closed: true, seed: 4 })));
  };
  /** the way out from the tape on which a rabbit stands, and its feet */
  const stand = (s, aside = 0) => { const p = Path.point(S.path, s); let nx = -p.uy, ny = p.ux; if (ny < 0) { nx = -nx; ny = -ny; } if (ny < 0.4) { const want = p.x > 0 ? -1 : 1; if (nx * want < 0) { nx = -nx; ny = -ny; } } const f = [p.x + (nx * 9 + aside * Math.max(0, ny)) * RS, p.y + (Math.max(-0.2, ny) * 9 + 7.5) * RS]; return { p, n: [nx, ny], f, t: [(p.x + nx * HALF - f[0]) * U / RS, (p.y + ny * HALF - f[1]) * U / RS] }; };

  const SKIN = { PINE: C.bark, BIRCH: '#e9e1d0', OAK: '#5f4a3c' }, WOODS = { PINE: C.wood, BIRCH: '#f0d3a0', OAK: '#d3a468' };
  const logDraw = (t, r) => { const h = S.bark[t.kind], N = 160, at = i => (h ? h[Math.floor(i / N * h.length) % h.length] : 0.5), R = (r - HALF) * U, p = (k, i) => { const a = i / N * TAU; return [Math.cos(a) * R * k, Math.sin(a) * R * k]; }; let s = I.shape(Array.from({ length: N }, (_, i) => p(0.88 + 0.12 * at(i), i)), SKIN[t.kind], { raw: true, line: 2.6 });
    for (let i = 0; i < N; i += 2) if (at(i) < 0.24) s += I.strokes([[...p(0.79, i), ...p(0.89, i)]], 2); s += I.shape(I.oval(0, 0, R * 0.8, R * 0.8, 0, 14).map((q, i) => [q[0] + I.wob(i, 2) * 1.5, q[1] + I.wob(i, 8) * 1.5]), WOODS[t.kind], { line: 2 }); [0.62, 0.45, 0.29].forEach((k, j) => { s += I.line(I.spline(I.oval(j, -j, R * k, R * k * 0.97, j, 12), true).slice(4 * j, -6 - 3 * j), 1.6, { raw: true, ink: C.rust, seed: j + 4 }); }); return s + I.line([[3, 2], [R * 0.4, -R * 0.28], [R * 0.72, -R * 0.33]], 1.8, { ink: C.rust }); };
  const wheel = r => { const R = (r - HALF) * U; let s = I.shape(I.oval(0, 0, R, R, 0, 12), C.gold, { line: 2.4 }); s += I.shape(I.oval(0, 0, R * 0.7, R * 0.7, 0, 10), C.cream, { line: 1.7 }); for (let i = 0; i < 5; ++i) { const a = i / 5 * TAU; s += I.line([[0, 0], [Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72]], 3); } return s + I.shape(I.oval(0, 0, 4.5, 4.5, 0, 7), C.red, { line: 1.6 }); };

  /** everything put where the song has it */
  const lay = () => {
    const t = S.t, path = S.path = Path.solve(t.things), kinds = t.things.map(x => x.kind + (Path.wraps(x) ? Path.radius(x) : '')).join() + '|' + t.heads.length + '|' + Object.keys(S.bark).length;
    if (kinds !== S.shape) {
      const was = document.activeElement && document.activeElement.dataset && sheet.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      S.shape = kinds; nodes = {}; stands.replaceChildren(); crowd.replaceChildren(); button(town, 'tape');
      posts = t.things.map((x, k) => { if (!Path.wraps(x)) return null; const box = g(stands), r = Path.radius(x), legs = g(poles), turning = g(box); turning.innerHTML = isLog(x) ? logDraw(x, r) : wheel(r); if (!isLog(x)) { button(box, 't' + k); const ring = g(box, 'tp-ring'); ring.innerHTML = `<circle r="${r * U + 1}"/>`; } else box.dataset.id = 't' + k; box.style.cursor = 'grab'; return { box, turning, legs, r }; });
      t.heads.forEach((_, k) => button(g(crowd), 'h' + k)); t.things.forEach((x, k) => { if (x.kind !== 'POST') button(g(crowd), 't' + k); }); button(g(crowd), 'splice'); button(g(crowd), 'dust');
      poles.replaceChildren(...posts.filter(Boolean).map(q => q.legs)); for (const e of Object.values(nodes)) e.key = ''; if (was && nodes[was]) nodes[was].focus({ preventScroll: true });
    }
    const at = S.spots = {};
    t.heads.forEach((h, k) => { at['h' + k] = stand(h.at, h.kind === 'LOSS' || h.kind === 'OFF' ? 0 : 3.4); });
    t.things.forEach((x, k) => {
      const q = posts[k]; if (!q) { at['t' + k] = stand(x.at, -1); return; }
      q.box.setAttribute('transform', `translate(${f1(x.x * U)} ${f1(x.y * U)})`); const p = Path.point(path, path.at[k]), face = Math.atan2(p.y - x.y, p.x - x.x), R = q.r - HALF; q.face = face;
      if (isLog(x)) { const side = Math.cos(face) > 0.25 ? -1 : 1, held = Path.nearest(path, x.x, x.y + q.r).d < 1.5, foot = held ? x.y + R - 0.2 : x.y + R + 3.2, X = x.x * U, Y = x.y * U, F = foot * U, D = R * U; // (its rabbit stands on the side the tape is not)
        q.legs.innerHTML = held ? '' : I.shape([[X - D * 0.62, F], [X - 7, Y], [X + 7, Y], [X + D * 0.62, F], [X + D * 0.42, F], [X, Y + 34], [X - D * 0.42, F]], C.wood, { raw: true, line: 2.2 }); at['t' + k] = { f: [x.x + side * (R * 0.5 + 7), foot + 0.4], c: [-side * (R * 0.5 + 7) * U / RS, (x.y - foot - 0.4) * U / RS], r: R };
      } else { const X = x.x * U, Y = x.y * U, F = (x.y + R + 8) * U; q.legs.innerHTML = I.dot(X, F, 15, 'rgba(42,32,27,.18)', 3.5) + I.shape([[X - 4, Y], [X + 4, Y], [X + 5.5, F], [X - 5.5, F]], C.wood, { raw: true, line: 2.2 }) + I.strokes([[X - 7, F + 1, X - 11, F - 9], [X + 7, F + 1, X + 10, F - 10], [X + 11, F + 1, X + 17, F - 6]], 1.5, C.moss); at['t' + k] = { f: [x.x, x.y], r: q.r }; }
    });
    at.splice = stand(Path.nearest(path, -60, 31).s, 3); at.dust = { f: [HEAP[0] + 5.2 * RS, HEAP[1]] }; at.tape = { f: [TOWER[0], TOWER[1] - 10] };
    for (const id in nodes) { const e = nodes[id]; if (id !== 'tape' && !(id[0] === 't' && posts[+id.slice(1)] && !isLog(t.things[+id.slice(1)]))) { const f = at[id].f; e.setAttribute('transform', `translate(${f1(f[0] * U)} ${f1(f[1] * U)}) scale(${RS})`); } }
    trace(); S.posed = 0;
  };
  const words = () => { for (const id in nodes) { const e = nodes[id], on = String(S.sel === id); e.setAttribute('aria-label', name(id)); e.setAttribute('aria-pressed', on); } };
  const put = (e, key, html) => { if (!e || e.key === key) return; e.key = key; e.innerHTML = html(); };

  // ------------------------------------------------------------------ the tape as worn as it is
  /** the oxide's edges and the sound, for each part of the tape: ragged where it is thin, and the rag stays with the tape */
  const wear = u => {
    if (!edge) edge = new Float32Array(BINS * 3); map = u;
    for (let i = 0; i < BINS; ++i) { const o = i * 5, l = u[o] / 255, r = u[o + 1] / 255, rag = k => (I.wob(i / 1.3, k) * 0.5 + I.wob(i / 5, k + 3) * 0.6), one = (v, k) => (v > 0.985 ? 1 : clamp(v * 1.3 - 0.12 + rag(k) * 0.42 * Math.min(1, (1 - v) * 3), -0.15, 1)); edge[i * 3] = one(l, 11); edge[i * 3 + 1] = one(r, 17); edge[i * 3 + 2] = Math.sqrt(u[o + 4] / 255) * 0.95 * (0.3 + 0.7 * Math.abs(I.wob(i * 0.37, 21)) ** 0.7) * (i % 2 ? 1 : 0.45); }
  };
  const ribbon = () => {
    const n = pts.length / 5 - 1, c = ctx, have = S.n && S.n.state !== 'EMPTY' && edge; if (n < 2) return;
    const band = (a, b, up, dn) => { c.moveTo(pts[a * 5] - pts[a * 5 + 2] * up(a), pts[a * 5 + 1] - pts[a * 5 + 3] * up(a)); for (let i = a + 1; i <= b; ++i) { const o = i * 5, k = up(i); c.lineTo(pts[o] - pts[o + 2] * k, pts[o + 1] - pts[o + 3] * k); } for (let i = b; i >= a; --i) { const o = i * 5, k = dn(i); c.lineTo(pts[o] + pts[o + 2] * k, pts[o + 1] + pts[o + 3] * k); } c.closePath(); }, one = () => 1;
    c.fillStyle = '#e6ede4'; c.beginPath(); band(0, n, one, one); c.fill();
    if (!have) { c.fillStyle = C.tape; c.beginPath(); band(0, n, one, one); c.fill(); } else {
      const rec = S.n.state === 'REC' ? S.n.done || 0 : 1, at = (i, k) => { const u = fract(S.pos - i / n) * BINS, a = u | 0, f = u - a, b = (a + 1) % BINS; return edge[a * 3 + k] * (1 - f) + edge[b * 3 + k] * f; };
      c.fillStyle = C.tape; c.beginPath(); let from = -1; for (let i = 0; i <= n; ++i) { const on = at(i, 0) + at(i, 1) > 0.12; if (on && from < 0) from = i; if (from >= 0 && (!on || i === n)) { if (i - from > 1) band(from, on ? i : i - 1, j => at(j, 0), j => at(j, 1)); from = -1; } } c.fill();
      if (rec > 0) { c.fillStyle = C.gold; c.beginPath(); const w = i => at(i, 2) + 0.02; band(0, n, w, w); c.fill(); }
      if (S.n.state === 'PLAY') { const s = fract(S.pos - (S.n.splice || 0)), p = Path.point(S.path, s), k = S.k; c.save(); c.translate(p.x * k + S.ox, p.y * k + S.oy); c.rotate(Math.atan2(p.uy, p.ux)); c.fillStyle = C.cream; c.strokeStyle = INK; c.lineWidth = Math.max(1, 0.17 * k); c.beginPath(); c.moveTo(-1.9 * k, HALF * 1.12 * k); c.lineTo(-0.9 * k, -HALF * 1.12 * k); c.lineTo(1.9 * k, -HALF * 1.12 * k); c.lineTo(0.9 * k, HALF * 1.12 * k); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    }
    c.fillStyle = INK; c.fill(ink, 'evenodd');
  };
  const flakes = dt => {
    const n = S.n, t = S.t, k = S.k, add = (x, y, floor, c, w) => { if (S.flakes.length < 240) S.flakes.push({ x: x + (Math.random() - 0.5) * w, y, vx: (Math.random() - 0.5) * 5, vy: 0, floor, a: Math.random() * 3, r: 0.18 + Math.random() * 0.3, c }); };
    if (n && !S.still && n.state === 'PLAY' && !t.hold && S.run > 0) {
      t.things.forEach((x, i) => { if (!isLog(x)) return; const much = Math.min(1, (n.taking[i] || 0) * 9); if (Math.random() < much * dt * 40) { const p = Path.point(S.path, S.path.at[i] + 0.012); add(p.x, p.y + HALF, S.spots['t' + i].f[1] + 1, C.tape, 5); } });
      t.heads.forEach((x, i) => { if (x.kind !== 'LOSS') return; const q = S.spots['h' + i]; if (Math.random() < S.loud[i] * dt * 26) add(q.p.x, q.p.y + HALF, q.f[1] - 11.6 * RS, C.gold, 3); });
    }
    S.flakes = S.flakes.filter(f => { f.vy += 26 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 5; if (f.y > f.floor) return false; ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(f.x * k + S.ox, f.y * k + S.oy, f.r * k * 1.3, f.r * k * 0.7, f.a, 0, TAU); ctx.fill(); return true; });
  };

  // ------------------------------------------------------------------ the rabbits, as the engine has them
  const poses = beat => {
    const t = S.t, n = S.n, st = n && n.state, on = st === 'PLAY', going = on && S.run > 0, rest = !!t.hold, sel = S.sel, lead = t.heads.findIndex(h => h.kind === 'PLAY'), taking = n && (st === 'REC' || st === 'ARMED' || n.dub);
    t.heads.forEach((h, k) => { const id = 'h' + k, q = S.spots[id], kind = k === lead && taking ? 'RECORD' : h.kind, idle = rest && (kind === 'RECORD' || kind === 'ERASE') && !taking, loud = on ? Math.round(S.loud[k] * 8) / 8 : 0, busy = kind === 'ERASE' ? going && h.level > 0 : taking || (going && h.level > 0), b = kind === 'ERASE' && busy && !S.still ? beat : 0, tt = q.t.map(Math.round);
      put(nodes[id], [kind, idle, loud, busy, b, tt, h.pan >> 3, id === sel].join(), () => (idle ? shade() + body(I.rabbit({ ...WHO[id], ...ASLEEP, seed: k + 2 })) + zz() : atHead(id, kind, tt, { loud, busy, beat: b, pan: h.pan })) + sign(h.kind, 0, 17, id === sel)); });
    t.things.forEach((x, k) => { const id = 't' + k, q = S.spots[id]; if (x.kind === 'POST') return;
      if (x.kind === 'MAGNET') { const cm = S.path.length / Math.max(20, (t.speed || 19) * (n && n.frames ? n.frames / (n.rate || 48000) : 16)), sw = Math.sin(TAU * (S.swings[k] || 0)) * (x.swing ?? 3) * clamp(cm, 0.5, 2.5) * U / RS, p = q.p, hi = (x.dist ?? 1.5) * 5 + 17 * 0.6, base = [(p.x - q.f[0]) * U / RS, (p.y - q.f[1]) * U / RS], m = [base[0] + sw * p.ux, base[1] - hi - Math.abs(sw) * 0.05 + sw * p.uy].map(Math.round), tip = [base[0] + sw * 0.25, base[1] - 105].map(Math.round), tilt = Math.round(-Math.atan2(m[0] - tip[0], m[1] - tip[1]) * 57.3);
        put(nodes[id], [m, tip, rest, x.strength >> 3, id === sel].join(), () => atMagnet(tip, m, tilt, (x.strength || 0) / 100, { rest }) + sign('Magnet', 0, 17, id === sel)); return; }
      const step = S.still ? 0 : S.turns[k] || 0, a = Math.round((0.9 - (step + (x.turn || 0) / 360) * TAU) * 14) / 14; put(nodes[id], [a, rest, x.kind, x.press > 55, !x.spin, q.c.map(Math.round), id === sel].join(), () => atLog(x, q.c, a, q.r * U * 0.5 / RS, { rest }) + sign(x.kind, 0, 17, id === sel)); });
    const near = on && Math.abs(nearer(S.pos - (n.splice || 0) - Path.nearest(S.path, S.spots.splice.p.x, S.spots.splice.p.y).s)) < 0.03, st2 = S.spots.splice.t.map(Math.round); put(nodes.splice, [near, rest, st2].join(), () => mending(st2, { near, rest }) + sign('Splice', 0, 17, false));
    const gone = on ? Math.round((1 - (n.left ?? 1)) * 100) / 100 : 0, busy = going && !rest && !S.still && n.taking.some(v => v > 0.0005); put(nodes.dust, [gone, rest, busy ? beat : 0].join(), () => sweeping(gone, { rest, busy, beat }) + sign(on ? Math.round((1 - gone) * 100) + '% left' : 'Wear', -20, 18, false));
    const text = st === 'REC' ? 'Rec ' + Math.round((n.done || 0) * 100) + '%' : st === 'ARMED' ? 'Wait' : on ? 'Lap ' + (Math.floor(n.laps || 0) + 1) : 'Tape'; put(board, text + (sel === 'tape'), () => sign(text, TOWER[0] * U, TOWER[1] * U - 92, sel === 'tape', 2.7));
  };

  // ------------------------------------------------------------------ a frame
  const draw = time => {
    const dt = clamp(time - S.last, 0, 0.1); S.last = time; size(); const n = S.n; if (!S.t || !S.w) return;
    const secs = n && n.frames ? n.frames / (n.rate || 48000) : 0, per = n && (n.state === 'PLAY' || n.state === 'REC') ? n.speed / (S.t.speed || 19.05) / (secs || 16) : 0; S.run = per;
    if (n && n.state !== 'EMPTY') { S.pos += per * dt; const e = nearer((n.pos || 0) + per * clamp((n.age || 0) / 1000, 0, 0.3) - S.pos); S.pos = fract(S.pos + (Math.abs(e) > 0.02 ? e : e * Math.min(1, dt * 6))); }
    S.t.things.forEach((x, k) => { const ease = (is, to) => { const e = nearer(to - is); return is + (Math.abs(e) > 0.15 ? e : e * Math.min(1, dt * 14)); }; if (n && n.state !== 'EMPTY') { S.turns[k] = ease(S.turns[k] || 0, n.turns[k] || 0); S.swings[k] = ease(S.swings[k] || 0, n.swings[k] || 0); }
      const q = posts[k]; if (!q) return; const a = isLog(x) ? q.face - ((S.still ? 0 : S.turns[k] || 0) + (x.turn || 0) / 360) * TAU : S.still ? 0 : (S.path.side[k] < 0 ? -1 : 1) * S.pos * Math.round(S.path.length / (q.r * TAU)) * TAU; q.turning.setAttribute('transform', `rotate(${f1(a * 57.29578)})`); });
    S.t.heads.forEach((h, k) => { const v = n && n.heads ? n.heads[k] || 0 : 0, to = v > 1e-5 ? clamp((20 * Math.log10(v) + 52) / 44, 0, 1) : 0; S.loud[k] += (to - S.loud[k]) * Math.min(1, dt * (to > S.loud[k] ? 18 : 6)); });
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(S.d, 0, 0, S.d, 0, 0); ribbon(); flakes(dt);
    if (!S.posed || time - S.posed > 1 / 12) { S.posed = time || 1e-6; const b = Math.sin(time * 7); poses(Math.round(b * 3) / 3); const x = TOWER[0] * U, y = TOWER[1] * U - 218, a = n && n.state !== 'EMPTY' ? S.pos * TAU : 0; put(hand, a.toFixed(2), () => I.line([[x, y], [x + Math.sin(a) * 17, y - Math.cos(a) * 17]], 4, { ink: C.red }) + I.dot(x, y, 3.4)); }
  };
  return {
    el: sheet, canvas, state: S, BINS, draw,
    table(t) { S.t = t; lay(); words(); }, names(f) { name = f; }, now(n) { S.n = n; }, map: wear, bark(kind, l) { S.bark[kind] = l; if (S.t) { lay(); words(); } }, still(on) { S.still = !!on; }, select(id) { S.sel = id; words(); S.posed = 0; },
    point(ev) { const r = sheet.getBoundingClientRect(); return [(ev.clientX - r.left - S.ox) / S.k, (ev.clientY - r.top - S.oy) / S.k]; }, tape: (x, y) => (S.path ? Math.max(0, Path.nearest(S.path, x, y).d - HALF) : Infinity),
    spot: id => (S.spots[id] ? S.spots[id].f : null), node: id => nodes[id] || null, show(id) { const f = S.spots[id] && S.spots[id].f; if (f && S.sw > S.w + 2) wrap.scrollTo({ left: f[0] * S.k + S.ox - S.w / 2, behavior: S.still ? 'auto' : 'smooth' }); }, end() { wrap.remove(); },
  };
}
root.S88TapePage = { make, BINS };
})(window);
