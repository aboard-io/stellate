// STELLATE 88 core: MOTION's pure part (roadmap 2.2; docs/STELLATE88.md 43.33): a scene is shapes on a stage of
// 320 x 200, each with keys on a timeline counted in sixteenths (a beat is 4, a bar 16); a key is a whole pose (where,
// how big, turned how far, how far along its path) and the tween that leaves it. The VSE-88 draws a scene itself
// (src/vse88/Motion.cpp): the screen builds each shape's outline (or a solid's mesh, solid-core.js) once, as it is
// edited, and loads the scene into the chip as a list of integers (MO.encode, 43.33's scene list); the chip works
// out every pose at the song's place, in fixed point with its own sines (the DVE's table), and fills, strokes and
// shades it into the slot's frame, its cost counted in the frame's. This file is both halves: the screen's (the data,
// the outlines, MO.encode) and the chip's written out in JavaScript integer for integer (MO.decode, MO.drawList: the
// same arithmetic as Motion.cpp, held to it on random scenes by tests/vse88.test.mjs), which the stage on the screen
// and the tests draw with when they want a frame. MO.poseAt and MO.place give a pose in plain numbers for the
// screen's handles. Nothing here reads the song, the screen or the chip, so tests/motion.test.mjs runs it in node.
// SOLID's shapes (solid-core.js) are drawn through MO.solid when that file is loaded. Defines window.S88Motion (and
// module.exports in node).
(function (root) {
'use strict';
const R = root.S88Raster || require('./raster.js'), DV = root.S88Dve || require('./dve.js');
const MO = /** @type {S88MotionApi} */ ({});
MO.W = 320; MO.H = 200;
MO.SCENE_PAGE = 4; MO.MAX_SHAPES = 16; MO.MAX_KEYS = 32; MO.MAX_PTS = 64; MO.MAX_PATH = 128; MO.MAX_BARS = 16;
MO.KINDS = ['LINE', 'BOX', 'OVAL', 'POLY', 'TEXT', 'SPRITE'];
MO.SOLIDS = ['CUBE', 'BALL', 'TUBE', 'CONE', 'RING', 'LATHE', 'LETTER', 'TEAPOT', 'MODEL', 'CHART']; // (MODEL: the LIBRARY's, solid-lib.js, or a model brought in; CHART: numbers drawn as a pie, bars or a line, solid-core.js)
MO.ALL = MO.KINDS.concat(MO.SOLIDS); // (a shape's kind in the scene list: its place here)
// the kinds the chip knows (Motion.cpp's ALL_KINDS): a solid is a mesh to it whatever its kind, so a MODEL (and a
// CHART's pieces) go in the list as the last solid it knows
MO.CHIP_KINDS = 14;
MO.isSolid = k => MO.SOLIDS.indexOf(k) >= 0;
// the solids and shapes a scene sends the chip, sixteen at most: a shape one, a chart one a piece (solid-core.js)
MO.chipShapes = sc => (sc.shapes || []).reduce((/** @type {number} */ n, /** @type {MotionShape} */ sh) => n + (sh && sh.kind === 'CHART' && MO.solid ? MO.solid.chart(sh).pieces.length : 1), 0);
// the tweens: the four eases of PAINT's MOVE, then the lanes' five shapes (spec 11) as a move between two keys
MO.EASES = ['LINEAR', 'EASE IN', 'EASE OUT', 'BOTH', 'STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL'];
MO.PITCHES = ['OFF', 'X', 'Y', 'PATH'];
MO.SHADES = ['FLAT', 'SMOOTH', 'WIRE'];
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => v < lo ? lo : v > hi ? hi : v;
// ======================================================================= the chip's arithmetic
// a quotient rounded down (toward minus infinity), exact for integers up to 2^53: the C++'s fdiv
/** @param {number} a @param {number} b */
const fdiv = (a, b) => {
  if (b < 0) { a = -a; b = -b; }
  let q = Math.floor(a / b);
  if (q * b > a) q--; else if ((q + 1) * b <= a) q++;
  return q;
};
MO.fdiv = fdiv;
// the whole square root, rounded down
/** @param {number} n */
const isqrt = n => { if (n <= 0) return 0; let s = Math.floor(Math.sqrt(n)); while (s * s > n) s--; while ((s + 1) * (s + 1) <= n) s++; return s; };
MO.isqrt = isqrt;
// the way (x, y) points, in 1024ths of a turn (0 to the right, a quarter down the screen), the nearest the DVE's sines
// give: found in the first eighth of a turn by halving, then turned into place
/** @param {number} y @param {number} x */
const atan = (y, x) => {
  if (!x && !y) return 0;
  const ax = Math.abs(x), ay = Math.abs(y);
  const oct = (/** @type {number} */ b, /** @type {number} */ s) => {
    let lo = 0, hi = 128;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b * DV.sin(m) <= s * DV.cos(m)) lo = m; else hi = m - 1; }
    if (lo < 128 && Math.abs(s * DV.cos(lo + 1) - b * DV.sin(lo + 1)) < Math.abs(s * DV.cos(lo) - b * DV.sin(lo))) lo++;
    return lo;
  };
  let a = ay <= ax ? oct(ax, ay) : 256 - oct(ay, ax);
  if (x < 0) a = 512 - a;
  if (y < 0) a = -a;
  return ((a % 1024) + 1024) % 1024;
};
MO.atan = atan;
// degrees (in 256ths) as the chip's 1024ths of a turn: the nearest, a half up (S88Dve.deg's rule)
const turnQ = (/** @type {number} */ d) => fdiv(2048 * d + 360 * 256, 720 * 256);
// FALL's curve, 1 - e^-4u made to arrive, at 64 steps of u (Q12): the chip's table
const FALL = [0, 253, 490, 713, 923, 1120, 1305, 1479, 1642, 1795, 1939, 2074, 2202, 2321, 2433, 2538, 2637, 2730, 2818, 2900, 2977, 3049, 3117, 3181, 3241, 3298, 3351,
  3401, 3447, 3491, 3533, 3571, 3608, 3642, 3674, 3704, 3733, 3759, 3784, 3808, 3830, 3851, 3870, 3888, 3906, 3922, 3937, 3951, 3965, 3977, 3989, 4000, 4011, 4020, 4030,
  4038, 4046, 4054, 4061, 4068, 4074, 4080, 4086, 4091, 4096];
// how far a tween is at u (Q12, 0..4096) of the way from its key to the next, Q12: LINEAR; EASE IN (u^2), EASE OUT,
// BOTH (3u^2 - 2u^3); STEP (holds, the next key snaps in); GLIDE (holds, then slides over the last half); CURVE (even
// in time: the place curves through the keys); RISE (straight, half way, the next key snaps in); FALL (fast, then
// slowing, as a pluck: 1 - e^-4u, made to arrive; the table, a straight line between its steps)
/** @param {number} e the tween's place in MO.EASES @param {number} u */
const easeQ = (e, u) => {
  u = clamp(u, 0, 4096);
  switch (e) {
    case 1: return fdiv(u * u, 4096);
    case 2: return 4096 - fdiv((4096 - u) * (4096 - u), 4096);
    case 3: return fdiv(u * u * (3 * 4096 - 2 * u), 4096 * 4096);
    case 4: return 0;
    case 5: return Math.max(0, 2 * u - 4096);
    case 7: return fdiv(u, 2);
    case 8: { const i = u >> 6, f = u & 63; return i >= 64 ? 4096 : FALL[i] + fdiv((FALL[i + 1] - FALL[i]) * f, 64); }
    default: return u;
  }
};
MO.ease = (name, u) => easeQ(MO.EASES.indexOf(name), Math.round(u * 4096)) / 4096;
// ======================================================================= a scene's data, as the song keeps it
const NUMS = ['x', 'y', 'z', 's', 'r', 'rx', 'ry', 'p'];
MO.POSE = NUMS;
MO.defKey = (t = 0) => ({ t, x: 160, y: 100, z: 0, s: 100, r: 0, rx: 0, ry: 0, p: 0, ease: 'LINEAR', wait: 0 });
MO.defShape = (kind, o = {}) => Object.assign({ kind, col: MO.isSolid(kind) ? 120 : 1, fill: 1, w: MO.isSolid(kind) ? 80 : kind === 'LINE' ? 120 : 80, h: kind === 'LINE' ? 2 : kind === 'TEXT' ? 28 : 60, n: MO.isSolid(kind) ? 12 : 5,
  pts: [], text: kind === 'TEXT' ? 'STELLATE' : kind === 'LETTER' ? 'S' : '', clip: 0, path: [], follow: 0, vel: 0, pitch: 'OFF', shade: 'FLAT', dither: 1, keys: [MO.defKey(0)] },
  kind === 'CHART' ? { col: 40, data: 'SALES 12, RENT 7, ADS 4, TAX 5', chart: 'PIE', pull: 1 } : {}, o); // (a chart: its numbers, its style, the slice pulled out of a pie; its first slice red)
MO.defScene = () => ({ name: 'SCENE', slot: 7, bars: 2, loop: 1, bg: 0, track: -1, shapes: [], cam: { yaw: 0, pitch: 0, eye: 400 }, lights: [{ az: -40, el: 40, level: 80 }, { az: 120, el: 10, level: 0 }], amb: 20 });
MO.len = sc => clamp((sc.bars | 0) || 1, 1, MO.MAX_BARS) * 16;
// the camera and the lights as keys (43.34): a scene's own (sc.camKeys), or one key of its camera, lights and room.
// A camera key: { t, ease, yaw, pitch, eye, amb, lights: [{ az, el, level }, { az, el, level }] }
MO.CAM_NUMS = ['yaw', 'pitch', 'eye', 'amb', 'az0', 'el0', 'level0', 'az1', 'el1', 'level1'];
MO.camKey = (sc, t = 0) => {
  const d = MO.defScene(), cam = Object.assign({}, d.cam, sc.cam), l = [0, 1].map(i => Object.assign({}, d.lights[i], (sc.lights || [])[i]));
  return { t, ease: 'LINEAR', yaw: cam.yaw | 0, pitch: cam.pitch | 0, eye: cam.eye == null ? 400 : cam.eye | 0, amb: sc.amb == null ? 20 : sc.amb | 0, az0: l[0].az | 0, el0: l[0].el | 0, level0: l[0].level | 0, az1: l[1].az | 0, el1: l[1].el | 0, level1: l[1].level | 0 };
};
MO.camKeys = sc => (sc.camKeys && sc.camKeys.length ? sc.camKeys : [MO.camKey(sc, 0)]);
// ======================================================================= the timeline
// the notes of a pattern (len steps long) laid along a scene of n steps: [{ s, n, v }] in time order
MO.unroll = (notes, len, n) => {
  const out = []; len = Math.max(1, len | 0);
  for (const q of notes || []) { if (!q || q.n == null || q.n < 0) continue; for (let s = (q.s | 0) % len; s < n; s += len) out.push({ s, n: q.n | 0, v: (q.v | 0) || 100 }); }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
};
// the last note at or before t (null: none yet)
MO.noteAt = (notes, t) => { let hit = null; for (const q of notes || []) { if (q.s <= t) hit = q; else break; } return hit; };
const NEVER = 1 << 30; // (a key that waits for a note that never comes: the chip's for ever)
// when each key is reached (keys [{ t, wait }]): its own time, moved on by every wait before it. A key that waits holds
// its pose until the first note at or after it (none: for ever, NEVER), and the keys after it come that much later
/** @param {{ t: number, wait: number }[]} keys @param {{ s: number }[]} notes */
const timesQ = (keys, notes) => {
  let shift = 0; const out = [];
  for (const k of keys) {
    let t = shift >= NEVER ? NEVER : k.t + shift;
    if (k.wait && t < NEVER) { const q = notes.find(n => n.s >= t); if (q) { shift += q.s - t; t = q.s; } else { shift = NEVER; t = NEVER; } }
    out.push(t);
  }
  return out;
};
MO.times = (shape, notes) => timesQ(shape.keys.map(k => ({ t: Math.round(k.t), wait: k.wait ? 1 : 0 })), notes || []).map(t => t >= NEVER ? Infinity : t);
// ======================================================================= the letters: strokes on a grid of 4 by 6
// (the machine's own drawing letters: each a few straight strokes, so they scale, turn, and SOLID can extrude them)
const GL = {
  A: '06 02 20 42 46,04 44', B: '06 00 30 41 42 33 03,33 44 45 36 06', C: '41 30 10 01 05 16 36 45', D: '06 00 30 41 45 36 06', E: '40 00 06 46,03 33', F: '40 00 06,03 33',
  G: '41 30 10 01 05 16 36 45 43 23', H: '00 06,40 46,03 43', I: '10 30,20 26,16 36', J: '40 45 36 16 05', K: '00 06,40 03 46', L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40',
  O: '10 30 41 45 36 16 05 01 10', P: '06 00 30 41 42 33 03', Q: '10 30 41 45 36 16 05 01 10,24 46', R: '06 00 30 41 42 33 03,23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40,20 26',
  U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40', X: '00 46,40 06', Y: '00 23 40,23 26', Z: '00 40 06 46',
  0: '10 30 41 45 36 16 05 01 10,05 41', 1: '11 20 26,16 36', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 44 45 36 16 05,23 33', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 16 05',
  6: '40 20 02 05 16 36 45 44 33 03', 7: '00 40 16', 8: '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33', 9: '06 26 44 41 30 10 01 02 13 43',
  '.': '26 26', ',': '25 16', '!': '20 24,26 26', '?': '01 10 30 41 42 23 24,26 26', '-': '13 33', '+': '03 43,21 25', ':': '22 22,25 25', '\'': '20 21', '/': '40 06',
};
MO.GLYPHS = Object.keys(GL).join('');
// a line of text as strokes [x0, y0, x1, y1] in grid units (a letter 4 wide and 6 tall, 6 from one to the next), its
// middle at 0, 0
MO.strokes = text => {
  const s = String(text || '').toUpperCase().slice(0, 24), out = [], ox = -(s.length * 6 - 2) / 2;
  for (let i = 0; i < s.length; ++i) {
    const g = /** @type {Record<string, string>} */ (GL)[s[i]]; if (!g) continue;
    for (const line of g.split(',')) { const p = line.split(' ').map(q => [+q[0] + ox + i * 6, +q[1] - 3]); for (let k = 1; k < p.length; ++k) out.push([p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]]); }
  }
  return out;
};
// a stroke as a four-cornered shape wt thick, its ends carried half of that past its points (a point is a square)
MO.strokeQuad = (q, wt) => {
  let dx = q[2] - q[0], dy = q[3] - q[1]; const d = Math.hypot(dx, dy), h = wt / 2;
  if (d < 1e-9) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
  const ax = q[0] - dx * h, ay = q[1] - dy * h, bx = q[2] + dx * h, by = q[3] + dy * h, nx = -dy * h, ny = dx * h;
  return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
};
// ======================================================================= the screen's half: a shape's outline
// Broadcast capitals. Each pair is x,y in hex on a 12-unit cap height.
// A comma starts a counter. Retracing the bridge cancels it in the even-odd fill.
const caps = '20 80 a2 aa 8c 2c 0a 02,33 73 79 39';
/** @type {Record<string,string>} */
const display = {
  A: '0c 40 80 cc 9c 8a 4a 3c,47 87 63',
  B: '00 80 a2 a5 96 a7 aa 8c 0c,32 72 75 35,37 77 7a 3a',
  C: '20 80 a2 a4 74 73 33 39 79 78 a8 aa 8c 2c 0a 02',
  D: '00 70 a3 a9 7c 0c,33 63 74 78 69 39',
  E: '00 a0 a3 33 35 95 97 37 39 a9 ac 0c',
  F: '00 a0 a3 33 35 95 98 38 3c 0c',
  G: '20 80 a2 a4 74 73 33 39 79 77 57 55 a5 aa 8c 2c 0a 02',
  H: '00 30 35 75 70 a0 ac 7c 78 38 3c 0c',
  I: '00 30 3c 0c',
  J: '70 a0 aa 8c 2c 0a 07 37 39 79',
  K: '00 30 35 70 b0 66 bc 7c 48 39 3c 0c',
  L: '00 30 39 a9 ac 0c',
  M: '00 40 66 80 c0 cc 9c 96 7b 5b 36 3c 0c',
  N: '00 30 77 70 a0 ac 7c 35 3c 0c',
  O: caps,
  P: '00 80 a2 a6 88 38 3c 0c,33 73 75 35',
  Q: '20 80 a2 a9 bb 9d 8c 2c 0a 02,33 73 77 66 48 59 39',
  R: '00 80 a2 a6 87 bc 7c 58 38 3c 0c,33 73 75 35',
  S: '20 80 a2 a4 74 73 33 34 87 a9 aa 8c 2c 0a 08 38 39 79 78 25 03 02',
  T: '00 b0 b3 73 7c 4c 43 03',
  U: '00 30 39 79 70 a0 aa 8c 2c 0a',
  V: '00 30 68 90 c0 8c 4c',
  W: '00 30 48 63 83 a8 b0 e0 cc 9c 78 5c 2c',
  X: '00 40 64 80 c0 86 cc 8c 68 4c 0c 46',
  Y: '00 40 65 80 c0 88 8c 4c 48',
  Z: '00 a0 a3 49 a9 ac 0c 09 63 03',
  0: caps, 1: '02 40 70 79 a9 ac 0c 09 49 44 06',
  2: '02 20 80 a2 a5 38 39 a9 ac 0c 07 74 73 33 34 04',
  3: '02 20 80 a2 a5 96 a7 aa 8c 2c 0a 08 38 39 79 77 47 45 75 73 33 34 04',
  4: '50 90 97 b7 ba 9a 9c 6c 6a 0a 07,37 67 63',
  5: '00 a0 a3 33 34 84 a6 aa 8c 2c 0a 08 38 39 79 77 07',
  6: '20 90 93 33 35 85 a7 aa 8c 2c 0a 02,37 77 7a 3a',
  7: '00 a0 a3 5c 1c 63 03',
  8: '20 80 a2 a5 96 a7 aa 8c 2c 0a 07 16 05 02,32 72 75 35,37 77 7a 3a',
  9: '20 80 a2 aa 8c 1c 19 79 77 27 05 02,32 72 75 35',
  '.': '09 39 3c 0c', ',': '09 39 3c 0e', ':': '03 33 36 06,09 39 3c 0c',
  '!': '00 30 38 08,09 39 3c 0c', '?': '02 20 80 a2 a5 78 48 45 75 73 33 34 04,49 79 7c 4c',
  '-': '05 85 88 08', '+': '30 60 64 94 97 67 6b 3b 37 07 04 34', "'": '00 30 34 04', '/': '70 a0 3c 0c',
  '&': '20 70 92 94 76 98 a6 d6 ba dc 9c 8b 6c 2c 0a 08 26 04 02,32 62 64 45 34,38 47 69 5a 3a',
  '"': '00 30 34 04,50 80 84 54', '(': '30 60 33 39 6c 3c 09 03', ')': '00 30 63 69 3c 0c 39 33',
  '=': '03 93 95 05,07 97 99 09', '_': '0a aa ac 0c', ';': '03 33 36 06,09 39 3c 0e',
  '#': '20 40 43 73 70 90 93 b3 b5 95 97 b7 b9 99 9c 7c 79 49 4c 2c 29 09 07 27 25 05 03 23,45 75 77 47',
  '%': '90 c0 3c 0c,00 50 55 05,22 32 33 23,77 c7 cc 7c,99 a9 aa 9a',
};
/** @param {number[][]} points @param {string} data */
function addRings(points, data, dx = 0, dy = 0) {
  for (const ring of data.split(',')) {
    const path = ring.split(' ').map(pair => [dx + parseInt(pair[0], 16), dy + parseInt(pair[1], 16)]);
    if (!points.length) points.push(...path);
    else points.push(...path, path[0], points[points.length - 1]);
  }
}
const glyphs = new Map(Object.entries(display).map(([letter, data]) => {
  const points = /** @type {number[][]} */ ([]);
  addRings(points, data);
  return [letter, { points, width: Math.max(...points.map(p => p[0])) }];
}));
// Bridge the accent like a counter so the chip still gets one polygon per letter.
/** @param {string} letters @param {string} data */
function accent(letters, data, width = 8, y = -4) {
  for (const letter of letters) {
    const base = glyphs.get(letter.normalize('NFD')[0]);
    if (!base) continue;
    const points = base.points.slice();
    addRings(points, data, (base.width - width) / 2, y);
    glyphs.set(letter, { points, width: base.width });
  }
}
accent('ÁÉÍÓÚÝĆŃŚŹ', '30 70 33 03');
accent('ÀÈÌÒÙ', '00 40 73 43');
accent('ÂÊÎÔÛ', '03 30 50 83 53 42 33');
accent('ÄËÏÖÜŸ', '01 31 33 03,51 81 83 53');
accent('ÃÑÕ', '02 20 51 60 80 62 53 22 13 03');
accent('ČĎĚŇŘŠŤŽ', '00 30 41 50 80 53 33');
accent('ÅŮ', '10 50 53 13,21 41 42 22', 6);
accent('ÇŞ', '20 50 62 44 04 02 32', 6, 12);
for (const [variants, key] of [['‘’', "'"], ['“”', '"'], ['–—−', '-']]) {
  const g = glyphs.get(key);
  if (g) for (const letter of variants) glyphs.set(letter, g);
}
/** @param {MotionShape} shape */
function displayText(shape) {
  const letters = Array.from(String(shape.text || '').normalize('NFC').toUpperCase().slice(0, 24),
    c => c.trim() ? glyphs.get(c) || glyphs.get('?') : undefined);
  const advance = letters.map(g => g ? g.width + 2 : 6);
  const unit = shape.h / 12, lean = shape.face === 2 ? 0.22 : 0;
  let x = 1 - advance.reduce((a,b) => a+b, 0) / 2;
  const paths = [];
  for (const [i, g] of letters.entries()) {
    if (g) paths.push(g.points.map(([u,v]) => [(x + u + (6-v)*lean)*unit, (v-6)*unit]));
    x += advance[i];
  }
  return paths;
}

// a shape's outlines in its own pixels, its middle at 0, 0, before its pose: each a list of corners (a letter's
// strokes are each their own; else one outline, filled even-odd). Made by the screen once a shape, as it is edited,
// and loaded into the chip in sixteenths of a pixel
MO.local = shape => {
  const w = shape.w / 2, h = shape.h / 2;
  switch (shape.kind) {
    case 'LINE': return shape.h < 2 ? [[[-w, 0], [w - 1, 0]]] : [[[-w, -h], [w, -h], [w, h], [-w, h]]]; // (a pixel thick: its two ends, walked)
    case 'BOX': return [[[-w, -h], [w, -h], [w, h], [-w, h]]];
    case 'OVAL': { const n = 40, p = []; for (let i = 0; i < n; ++i) p.push([w * DV.cos(Math.round(i * 1024 / n)) / 4096, h * DV.sin(Math.round(i * 1024 / n)) / 4096]); return [p]; }
    case 'POLY': {
      if (shape.pts && shape.pts.length >= 3) return [shape.pts.map((/** @type {number[]} */ q) => [q[0], q[1]])];
      const n = clamp(shape.n | 0, 3, 12), p = []; for (let i = 0; i < n; ++i) { const a = Math.round(i * 1024 / n) - 256; p.push([w * DV.cos(a) / 4096, h * DV.sin(a) / 4096]); } return [p];
    }
    case 'TEXT': {
      const u = shape.h / 6;
      const paths = shape.face === 1 || shape.face === 2 ? displayText(shape)
        : MO.strokes(shape.text).map((/** @type {number[]} */ q) => MO.strokeQuad(q.map(v => v * u), Math.max(1, u * 0.9)));
      if (shape.fit) {
        let width = 0;
        for (const path of paths) for (const [x] of path) width = Math.max(width,2*Math.abs(x));
        if (width > shape.fit) {
          const scale = shape.fit / width;
          for (const path of paths) for (const point of path) { point[0] *= scale; point[1] *= scale; }
        }
      }
      return paths;
    }
    default: return [];
  }
};
// what the chip is charged (cycles; a frame has 512,000 at 30 a second): a pixel filled 1, an edge's pixel 2, a corner
// 32, a sprite's pixel 2 (3 scaled or turned); SOLID's are its own (solid-core.js)
MO.COST = { fill: 1, edge: 2, corner: 32, sprite: 2, spriteMoved: 3, shape: 64 };
// ======================================================================= the scene list (43.33)
// What the screen loads into the chip for a scene: integers, in this order. The scene: LIST_ID, its length in
// sixteenths, loop, background, base (1: the slot's own clip's first frame is under it), its slot. The camera's keys:
// a count, each t, tween, then MO.CAM_NUMS (whole numbers). The notes that drive it: a count, each step, pitch,
// velocity. The shapes: a count, each kind (its place in MO.ALL), colour, filled, follow, velocity, pitch (its place
// in MO.PITCHES), shading (MO.SHADES), dither, picture slot, width; its keys: a count, each t, tween (MO.EASES), wait,
// then x, y, z, size, turn, tip, spin, along (whole numbers); its path: a count of points, each x, y; then a flat
// shape's outlines (a count, each a count of corners, each x, y in sixteenths of a pixel) or a solid's mesh
// (solid-core.js's SO.encode)
MO.LIST_ID = 0x4D4F3031; // ('MO01')
MO.LIMITS = { notes: 1024, polys: 512, corners: 128, verts: 2048, faces: 4096, faceN: 8, edges: 8192 };
const I = (/** @type {unknown} */ v) => Math.round(+(/** @type {any} */ (v)) || 0);
// Bake the chart key once, after expanding the solids. A stationary plane
// keeps names legible through a spin without spending a slot per label.
const KEY_PLANE = 0x4b455931;
/** @param {MotionScene} sc */
const chartLayout = sc => {
  const charts = (sc.shapes || []).filter(sh => sh?.kind === 'CHART' && sh.keys?.length)
    .sort((a,b) => a.keys[0].x-b.keys[0].x);
  if (!charts.length || !MO.solid) return null;
  const groups = charts.map(sh => {
    const {style,items} = MO.solid.chart(sh);
    return items.map((/** @type {{name:string,v:number}} */ item, /** @type {number} */ i) => ({
      col: MO.solid.chartCol(sh.col, style === 'LINE' || style === 'AREA' ? 0 : i),
      name: item.name || String(i+1), value: String(item.v)
    }));
  });
  const labels = groups.flat();
  if (!labels.length) return null;
  const longest = Math.max(...labels.map(q => q.name.length+1+q.value.length));
  const cols = Math.min(labels.length, Math.max(Math.ceil(labels.length/8),longest<=10 ? 4 : longest<=14 ? 3 : 2));
  const w = Math.floor(320/cols), rows = Math.ceil(labels.length/cols);
  const length=320*(rows*11+3);
  return {length,groups,cols,w,rows};
};
MO.chartKey = (/** @type {MotionScene} */ sc) => {
  const layout = chartLayout(sc); if (!layout) return null;
  const {length,groups,cols,w,rows} = layout;
  const px = new Uint8Array(length).fill(17);
  px.fill(24,0,320);
  // Pair two charts side by side when each fits half the key.
  const paired = groups.length === 2 && cols%2 === 0 && groups.every(g => g.length <= rows*cols/2);
  let index = 0;
  groups.forEach((group,g) => group.forEach((/** @type {{name:string,value:string,col:number}} */ q, /** @type {number} */ j) => {
    const k = paired ? Math.floor(j/(cols/2))*cols + g*cols/2 + j%(cols/2) : index++;
    const x = (k%cols)*w+5, y = Math.floor(k/cols)*11+3;
    const cap = Math.floor((w-16)/6);
    const value = q.value.length <= cap-2 ? q.value : Number(q.value).toExponential(2);
    const name = q.name.slice(0,Math.max(0,cap-1-value.length));
    const text = (name+' '+value).trim().slice(0,cap);
    for (let r=0;r<7;r++) px.fill(q.col,(y+r)*320+x,(y+r)*320+x+7);
    for (const [a,b,c,d] of MO.strokes(text)) {
      const cx = x+10+text.length*3-1;
      R.walk(cx+a,y+3+b,cx+c,y+3+d,(/** @type {number} */ u, /** @type {number} */ v) => { px[v*320+u]=1; });
    }
  }));
  return px;
};
// the list for a scene. o: notes (MO.unroll's), base (the slot's clip is under it)
MO.encode = (sc, o = {}) => {
  const out = [MO.LIST_ID, MO.len(sc), sc.loop ? 1 : 0, sc.bg & 255, o.base ? 1 : 0, clamp(sc.slot | 0, 0, 8)];
  const ck = MO.camKeys(sc).slice(0, MO.MAX_KEYS); out.push(ck.length);
  for (const k of ck) out.push(clamp(I(k.t), 0, 1 << 20), Math.max(0, MO.EASES.indexOf(k.ease)), ...MO.CAM_NUMS.map(q => clamp(I(k[q]), -32767, 32767)));
  const notes = (o.notes || []).slice(0, MO.LIMITS.notes); out.push(notes.length);
  for (const q of notes) out.push(clamp(q.s | 0, 0, 1 << 20), clamp(q.n | 0, 0, 127), clamp(q.v | 0, 0, 127));
  const shapes = (sc.shapes || []).filter((/** @type {MotionShape} */ sh) => sh && sh.keys && sh.keys.length && MO.ALL.includes(sh.kind))
    .flatMap((/** @type {MotionShape} */ sh) => sh.kind === 'CHART' && MO.solid ? MO.solid.pieces(sh) : [sh]).slice(0, MO.MAX_SHAPES); out.push(shapes.length); // (a chart: a solid a piece)
  for (const sh of shapes) {
    const kind = Math.min(MO.ALL.indexOf(sh.kind), MO.CHIP_KINDS - 1);
    out.push(kind, sh.col & 255, sh.fill ? 1 : 0, sh.follow ? 1 : 0, clamp(sh.vel | 0, 0, 100), Math.max(0, MO.PITCHES.indexOf(sh.pitch)), Math.max(0, MO.SHADES.indexOf(sh.shade)), sh.dither ? 1 : 0, sh.clip & 7, clamp(I(sh.w), 1, 640));
    const keys = sh.keys.slice(0, MO.MAX_KEYS); out.push(keys.length);
    for (const k of keys) out.push(clamp(I(k.t), 0, 1 << 20), Math.max(0, MO.EASES.indexOf(k.ease)), k.wait ? 1 : 0, ...NUMS.map(q => clamp(I(q === 's' && k.s == null ? 100 : k[q]), -32767, 32767)));
    const path = (sh.path || []).slice(0, MO.MAX_PATH); out.push(path.length);
    for (const q of path) out.push(clamp(I(q[0]), -9999, 9999), clamp(I(q[1]), -9999, 9999));
    if (kind >= MO.KINDS.length) { if (MO.solid) MO.solid.encode(out, sh); else out.push(0, 0, 0); continue; }
    // TEXT with a type mask uses -1 in place of the polygon count,
    // then dimensions, four palette rows and coverage, four bytes per word.
    const type = kind === 4 && sh.face >= 3 && o.type?.mask(sh);
    if (type) {
      out.push(-1, type.w, type.h);
      for (let i=0; i<type.bytes.length; i+=4) {
        const b=type.bytes;
        out.push(b[i] | b[i+1]<<8 | b[i+2]<<16 | b[i+3]<<24);
      }
      continue;
    }
    const polys = kind === 5 ? [] : MO.local(sh).slice(0, MO.LIMITS.polys).map((/** @type {number[][]} */ p) => p.slice(0, MO.LIMITS.corners)); out.push(polys.length);
    for (const p of polys) { out.push(p.length); for (const q of p) out.push(clamp(Math.round(q[0] * 16), -32767, 32767), clamp(Math.round(q[1] * 16), -32767, 32767)); }
  }
  const legend = MO.chartKey(sc);
  if (legend) {
    out.push(KEY_PLANE,legend.length/MO.W);
    for (let i=0;i<legend.length;i+=4) out.push(legend[i] | legend[i+1]<<8 | legend[i+2]<<16 | legend[i+3]<<24);
  }
  return Int32Array.from(out);
};
// ======================================================================= the chip's half (src/vse88/Motion.cpp)
// The list read back as the chip reads it (null: refused, as the chip refuses it): the values Q8 (256ths)
/** @param {ArrayLike<number>} ints */
MO.decode = ints => {
  let i = 0, bad = false; const n = ints.length, Lm = MO.LIMITS;
  const get = () => { if (i < n) return ints[i++] | 0; bad = true; return 0; };
  const count = (/** @type {number} */ max, /** @type {number} */ min = 0) => { const c = get(); if (c < min || c > max) bad = true; return bad ? 0 : c; };
  const q8 = () => clamp(get(), -32767, 32767) * 256;
  if (get() !== MO.LIST_ID) return null;
  const L = /** @type {any} */ ({ len: clamp(get(), 1, 4096), loop: get() ? 1 : 0, bg: get() & 255, base: get() ? 1 : 0, slot: clamp(get(), 0, 8), cams: [], notes: [], shapes: [] });
  for (let c = count(MO.MAX_KEYS); c > 0 && !bad; --c) { const t = clamp(get(), 0, 1 << 20), ease = clamp(get(), 0, 8), v = []; for (let k = 0; k < 10; ++k) v.push(q8()); L.cams.push({ t, ease, wait: 0, v }); }
  for (let c = count(Lm.notes); c > 0 && !bad; --c) L.notes.push({ s: clamp(get(), 0, 1 << 20), n: clamp(get(), 0, 127), v: clamp(get(), 0, 127) });
  for (let c = count(MO.MAX_SHAPES); c > 0 && !bad; --c) {
    const kind = get(); if (kind < 0 || kind >= MO.ALL.length) { bad = true; break; }
    const sh = /** @type {any} */ ({ kind, col: get() & 255, fill: get() ? 1 : 0, follow: get() ? 1 : 0, vel: clamp(get(), 0, 100), pitch: clamp(get(), 0, 3), shade: clamp(get(), 0, 2), dither: get() ? 1 : 0, clip: get() & 7, w: clamp(get(), 1, 640), keys: [], path: [], polys: [], mesh: null });
    for (let k = count(MO.MAX_KEYS, 1); k > 0 && !bad; --k) { const t = clamp(get(), 0, 1 << 20), ease = clamp(get(), 0, 8), wait = get() ? 1 : 0, v = []; for (let q = 0; q < 8; ++q) v.push(q8()); sh.keys.push({ t, ease, wait, v }); }
    for (let k = count(MO.MAX_PATH); k > 0 && !bad; --k) sh.path.push([clamp(get(), -9999, 9999), clamp(get(), -9999, 9999)]);
    if (kind >= MO.KINDS.length) {
      const m = /** @type {any} */ ({ v: [], vn: [], f: [], fn: [], e: [] });
      const nv = count(Lm.verts); for (let k = 0; k < nv && !bad; ++k) { const g = () => clamp(get(), -8192, 8192); m.v.push([g(), g(), g()]); m.vn.push([g(), g(), g()]); }
      for (let k = count(Lm.faces); k > 0 && !bad; --k) { const f = []; for (let q = count(Lm.faceN, 3); q > 0 && !bad; --q) { const x = get(); if (x < 0 || x >= nv) bad = true; f.push(x); } m.f.push(f); m.fn.push([clamp(get(), -8192, 8192), clamp(get(), -8192, 8192), clamp(get(), -8192, 8192)]); }
      for (let k = count(Lm.edges); k > 0 && !bad; --k) { const a = get(), b = get(); if (a < 0 || b < 0 || a >= nv || b >= nv) bad = true; m.e.push([a, b]); }
      sh.mesh = m;
    } else if (kind === 4 && ints[i] === -1) {
      ++i;
      const w=count(MO.W,1), h=count(MO.H,1), bytes=new Uint8Array(1024+w*h);
      for (let k=0;k<bytes.length && !bad;k+=4) {
        const word=get();
        for (let j=0;j<4 && k+j<bytes.length;j++) {
          bytes[k+j]=word >>> (8*j);
          if (k+j>=1024 && bytes[k+j]>4) bad=true;
        }
      }
      sh.type={w,h,px:bytes.subarray(1024),ink:bytes.subarray(0,1024)};
    } else for (let k = count(Lm.polys); k > 0 && !bad; --k) { const p = []; for (let q = count(Lm.corners); q > 0 && !bad; --q) p.push([clamp(get(), -32767, 32767), clamp(get(), -32767, 32767)]); sh.polys.push(p); }
    L.shapes.push(sh);
  }
  if (!bad && i<n) {
    if (get() !== KEY_PLANE) return null;
    const size = count(96,1)*MO.W;
    if (bad || n-i !== size/4) return null;
    L.legend = new Uint8Array(size);
    for (let k=0;k<size;k+=4) {
      const word = get();
      for (let j=0;j<4;j++) L.legend[k+j] = word >>> (8*j);
    }
  }
  return bad || i !== n ? null : L;
};
// ---- the timeline, in fixed point: T is the time in 256ths of a sixteenth, the values Q8
// the four-point cubic through b and c at w (Q12), a before and d after: it passes through every key
/** @param {number} a @param {number} b @param {number} c @param {number} d @param {number} w */
const crom = (a, b, c, d, w) => { const w2 = fdiv(w * w, 4096), w3 = fdiv(w2 * w, 4096); return fdiv(2 * b * 4096 + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w2 + (3 * b - a - 3 * c + d) * w3, 8192); };
// the last note at or before T (null: none yet)
/** @param {{ s: number, n: number, v: number }[]} notes @param {number} T */
const noteQ = (notes, T) => { let hit = null; for (const q of notes) { if (q.s * 256 <= T) hit = q; else break; } return hit; };
// keys [{ t, ease, wait, v }] at T: their values between the two keys about it. vel: how far the velocity of the note
// sounding as the move began scales it (0..100); curve: how many of the values (the first) CURVE bends
/** @param {any[]} keys @param {{ s: number, n: number, v: number }[]} notes @param {number} T @param {number} vel @param {number} curve @returns {number[]} */
const keyedQ = (keys, notes, T, vel, curve) => {
  const at = timesQ(keys, notes);
  let i = 0; while (i + 1 < keys.length && at[i + 1] * 256 <= T) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || T <= at[i] * 256 || at[i + 1] >= NEVER) return a.v.slice();
  let w = easeQ(a.ease, fdiv((T - at[i] * 256) * 4096, Math.max(1, (at[i + 1] - at[i]) * 256)));
  if (vel) { const q = MO.noteAt(notes, at[i]); w = fdiv(w * (12700 - vel * 127 + vel * (q ? q.v : 127)), 12700); }
  const out = a.v.map((/** @type {number} */ v, /** @type {number} */ k) => v + fdiv((b.v[k] - v) * w, 4096));
  if (a.ease === 6) { const z = keys[i - 1] || a, d = keys[i + 2] || b; for (let k = 0; k < curve; ++k) out[k] = crom(z.v[k], a.v[k], b.v[k], d.v[k], w); }
  return out;
};
// a shape's pose at T: [x, y, z, s, r, rx, ry, p], Q8. A pitch picks a position: the newest note's, from C1 (36) to
// C5 (84), across the stage, up it, or along the path
/** @param {any} sh @param {number} T @param {{ s: number, n: number, v: number }[]} notes */
const poseQ = (sh, T, notes) => {
  const p = keyedQ(sh.keys, notes, T, sh.vel, 3);
  if (sh.pitch) {
    const q = noteQ(notes, T);
    if (q) { const c = clamp(q.n - 36, 0, 48); if (sh.pitch === 1) p[0] = 16 * 256 + fdiv(c * 288 * 256, 48); else if (sh.pitch === 2) p[1] = 184 * 256 - fdiv(c * 168 * 256, 48); else p[7] = fdiv(c * 256000, 48); }
  }
  return p;
};
// a place p (thousandths, Q8) along a drawn path [[x, y]], by its length: { x, y } (Q8) and a, the way it heads there
// (1024ths of a turn, 0 to the right)
/** @param {number[][]} path @param {number} p */
const pathQ = (path, p) => {
  if (path.length === 1) return { x: path[0][0] * 256, y: path[0][1] * 256, a: 0 };
  const seg = []; let total = 0;
  for (let i = 1; i < path.length; ++i) { const dx = path[i][0] - path[i - 1][0], dy = path[i][1] - path[i - 1][1], d = isqrt((dx * dx + dy * dy) * 65536); seg.push(d); total += d; }
  let want = fdiv(clamp(p, 0, 256000) * total, 256000), i = 0;
  while (i < seg.length - 1 && want > seg[i]) { want -= seg[i]; i++; }
  const u = seg[i] > 0 ? Math.min(4096, fdiv(want * 4096, seg[i])) : 0, a = path[i], b = path[i + 1];
  let j = i; while (j < seg.length - 1 && seg[j] === 0) j++;
  return { x: a[0] * 256 + fdiv((b[0] - a[0]) * 256 * u, 4096), y: a[1] * 256 + fdiv((b[1] - a[1]) * 256 * u, 4096), a: atan(path[j + 1][1] - path[j][1], path[j + 1][0] - path[j][0]) };
};
// where the shape is drawn: { x, y, z, s, rx, ry } (Q8) and turn (1024ths): its pose, or on its path, turned to follow
// it if asked
/** @param {any} sh @param {number[]} p */
const placeQ = (sh, p) => {
  const out = { x: p[0], y: p[1], z: p[2], s: p[3], turn: turnQ(p[4]), rx: p[5], ry: p[6] };
  if (sh.path.length) { const at = pathQ(sh.path, p[7]); out.x = at.x; out.y = at.y; if (sh.follow) out.turn += at.a; }
  return out;
};
MO.placeQ = placeQ; MO.poseQ = poseQ; MO.turnQ = turnQ; MO.keyedQ = keyedQ;
// ---- the shapes, in sixteenths of a pixel (Q4)
const BIG = 1 << 18; // (a corner further off the stage than this is drawn from here)
// outlines put on the stage by a place: scaled, turned about the middle (clockwise on the screen), moved
/** @param {number[][][]} polys @param {any} at */
const posedQ = (polys, at) => {
  const c = DV.cos(at.turn), s = DV.sin(at.turn), k = at.s, X = fdiv(at.x, 16), Y = fdiv(at.y, 16), D = 4096 * 25600;
  return polys.map(p => p.map(q => [clamp(X + fdiv((q[0] * c - q[1] * s) * k, D), -BIG, BIG), clamp(Y + fdiv((q[0] * s + q[1] * c) * k, D), -BIG, BIG)]));
};
// an outline filled, even-odd, a pixel in when its centre is; the pixels written
/** @param {{ w: number, h: number, px: Uint8Array }} bm @param {number[][]} pts @param {number} c */
const fillQ = (bm, pts, c) => {
  let y0 = Infinity, y1 = -Infinity, n = 0;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const ya = Math.max(0, fdiv(y0 + 7, 16)), yb = Math.min(bm.h - 1, fdiv(y1 - 8, 16));
  for (let y = ya; y <= yb; ++y) {
    const cy = y * 16 + 8, xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const p = pts[i], q = pts[j];
      if ((p[1] <= cy) !== (q[1] <= cy)) xs.push(p[0] + fdiv((cy - p[1]) * (q[0] - p[0]), q[1] - p[1]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, fdiv(xs[k] + 7, 16)), xb = Math.min(bm.w - 1, fdiv(xs[k + 1] + 7, 16) - 1);
      if (xb >= xa) { bm.px.fill(c, y * bm.w + xa, y * bm.w + xb + 1); n += xb - xa + 1; }
    }
  }
  return n;
};
// an outline's edge, a pixel wide; the pixels walked (off the stage too)
/** @param {{ w: number, h: number, px: Uint8Array }} bm @param {number[][]} pts @param {number} c */
const strokeQ = (bm, pts, c) => {
  let n = 0;
  for (let i = pts.length === 2 ? 1 : 0, j = pts.length === 2 ? 0 : pts.length - 1; i < pts.length; j = i++) R.walk(fdiv(pts[j][0], 16), fdiv(pts[j][1], 16), fdiv(pts[i][0], 16), fdiv(pts[i][1], 16), (/** @type {number} */ x, /** @type {number} */ y) => { R.plot(bm, x, y, c); n++; });
  return n;
};
// a picture's part that is not its key (index 0), found once a picture: { x, y, w, h } (null: all key)
/** @type {WeakMap<Uint8Array, { x: number, y: number, w: number, h: number } | null>} */
const boxes = new WeakMap();
MO.spriteBox = (px, w, h) => {
  if (boxes.has(px)) return boxes.get(px) || null;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) if (px[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const b = x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; boxes.set(px, b); return b;
};
// a sprite: the picture's part that is not key, its middle at the place, scaled and turned (each stage pixel's centre
// traced back to the picture's pixel it falls in); the pixels written
/** @param {{ w: number, h: number, px: Uint8Array }} bm @param {{ w: number, h: number, px: Uint8Array, ink?: Uint8Array }} src @param {any} at */
const spriteQ = (bm, src, at) => {
  const box = MO.spriteBox(src.px, src.w, src.h); if (!box) return 0;
  const k = Math.max(256, at.s), c = DV.cos(at.turn), s = DV.sin(at.turn), X = fdiv(at.x, 16), Y = fdiv(at.y, 16);
  const rad = fdiv((box.w + box.h) * k, 51200) + 2, cx = fdiv(X, 16), cy = fdiv(Y, 16), D = 65536 * k;
  const xa = Math.max(0, cx - rad), xb = Math.min(bm.w - 1, cx + rad), ya = Math.max(0, cy - rad), yb = Math.min(bm.h - 1, cy + rad);
  const sample = (/** @type {number} */ dx, /** @type {number} */ dy) => {
    const u = fdiv(fdiv((dx * c + dy * s) * 51200, D) + box.w, 2), v = fdiv(fdiv((dy * c - dx * s) * 51200, D) + box.h, 2);
    if (u < 0 || v < 0 || u >= box.w || v >= box.h) return 0;
    return src.px[(box.y + v) * src.w + box.x + u];
  };
  let n = 0;
  for (let y = ya; y <= yb; ++y) for (let x = xa; x <= xb; ++x) {
    const dx = x * 16 + 8 - X, dy = y * 16 + 8 - Y;
    const q = src.ink && k < 25600
      ? Math.round((sample(dx-4,dy-4)+sample(dx+4,dy-4)+sample(dx-4,dy+4)+sample(dx+4,dy+4))/4)
      : sample(dx,dy);
    if (q) {
      const i=y*bm.w+x;
      bm.px[i]=src.ink ? src.ink[(q-1)*256+bm.px[i]] : q;
      n++;
    }
  }
  return n;
};
// a shape drawn at its place; what it cost: { px, cost, tris }
/** @param {{ w: number, h: number, px: Uint8Array }} bm @param {any} sh @param {any} at @param {any} ctx */
const drawQ = (bm, sh, at, ctx) => {
  const P = MO.COST;
  if (sh.kind >= MO.KINDS.length) return MO.solid ? MO.solid.drawQ(bm, sh, at, ctx) : { px: 0, cost: 0, tris: 0 };
  if (sh.kind === 5 || sh.type) {
    const src = sh.type || ctx.sprite(sh.clip); if (!src) return { px: 0, cost: P.shape, tris: 0 };
    const n = spriteQ(bm, src, at); return { px: n, cost: P.shape + n * (at.s === 25600 && at.turn === 0 ? P.sprite : P.spriteMoved), tris: 0 };
  }
  const polys = posedQ(sh.polys, at); let px = 0, cost = P.shape;
  for (const p of polys) {
    cost += p.length * P.corner;
    if (p.length > 2 && (sh.fill || sh.kind === 4 || sh.kind === 0)) { const n = fillQ(bm, p, sh.col); px += n; cost += n * P.fill; }
    else { const n = strokeQ(bm, p, sh.col); px += n; cost += n * P.edge; }
  }
  return { px, cost, tris: 0 };
};
// the scene list at T (256ths of a sixteenth; looped, or held on its last pose): a frame of palette indexes, and what
// it cost. o: base (the slot's clip's first frame, when the list says it is under it), sprite(slot) -> { w, h, px } |
// null (never the scene's own slot)
MO.drawList = (L, T, o = {}) => {
  const W = MO.W, H = MO.H, bm = { w: W, h: H, px: L.base && o.base && o.base.length === W * H ? o.base.slice() : new Uint8Array(W * H).fill(L.bg) };
  const n = L.len * 256, tt = L.loop && T !== n ? ((T % n) + n) % n : clamp(T, 0, n);
  const ctx = { cam: L.cams.length ? keyedQ(L.cams, [], tt, 0, 0) : null, z: null, sprite: (/** @type {number} */ k) => k === L.slot || !o.sprite ? null : o.sprite(k) };
  let px = 0, cost = 0, tris = 0;
  for (const sh of L.shapes) { const r = drawQ(bm, sh, placeQ(sh, poseQ(sh, tt, L.notes)), ctx); px += r.px; cost += r.cost; tris += r.tris; }
  if (L.legend) {
    bm.px.set(L.legend,bm.px.length-L.legend.length);
    px += L.legend.length;
    cost += MO.COST.shape + L.legend.length*MO.COST.sprite;
  }
  return { px: bm.px, pixels: px, cost, tris };
};
// ======================================================================= the screen's own use
// the list of a scene, made again only when its data or its notes change
/** @type {WeakMap<object, { key: string, ints: Int32Array, list: any }>} */
const made = new WeakMap();
MO.listOf = (sc, o = {}) => {
  const key = (o.base ? 'B' : '') + JSON.stringify(sc) + JSON.stringify(o.notes || []) + (o.type?.key || ''), was = made.get(sc);
  if (was && was.key === key) return was;
  const ints = MO.encode(sc, o), got = { key, ints, list: MO.decode(ints) }; made.set(sc, got); return got;
};
// the scene at t (sixteenths, a fraction allowed): a frame of palette indexes, and what it cost, as the chip draws it.
// o: notes (MO.unroll's), sprite(slot) -> { w, h, px } | null, base (the slot's picture under it)
MO.timeIn = (sc, t) => { const n = MO.len(sc); return sc.loop && t !== n ? ((t % n) + n) % n : clamp(t, 0, n); }; // (its very end is its last pose, looped or not: the cursor there shows the last key)
MO.render = (sc, t, o = {}) => MO.drawList(MO.listOf(sc, { notes: o.notes, base: !!o.base, type:o.type }).list, Math.floor(t * 256), o);
// ---- a pose in plain numbers, for the screen's handles: its keys as the chip reads them
/** @param {MotionShape} shape */
const keysOf = shape => shape.keys.map(k => ({ t: clamp(I(k.t), 0, 1 << 20), ease: Math.max(0, MO.EASES.indexOf(k.ease)), wait: k.wait ? 1 : 0, v: NUMS.map(q => clamp(I(q === 's' && k.s == null ? 100 : k[q]), -32767, 32767) * 256) }));
const pathOf = (/** @type {MotionShape} */ shape) => (shape.path || []).slice(0, MO.MAX_PATH).map(q => [clamp(I(q[0]), -9999, 9999), clamp(I(q[1]), -9999, 9999)]);
// a shape's pose at t (sixteenths, a fraction allowed): { x, y, z, s, r, rx, ry, p }, numbers
MO.poseAt = (shape, t, notes) => {
  const p = poseQ({ keys: keysOf(shape), vel: clamp(shape.vel | 0, 0, 100), pitch: Math.max(0, MO.PITCHES.indexOf(shape.pitch)) }, Math.floor(t * 256), notes || []), pose = /** @type {any} */ ({});
  NUMS.forEach((k, i) => { pose[k] = p[i] / 256; });
  return pose;
};
// a place f (0..1) along a drawn path, by its length: { x, y, a } (a: the way it heads there, in degrees, 0 to the right)
MO.pathAt = (path, f) => {
  if (!path || !path.length) return null;
  const at = pathQ(pathOf(/** @type {any} */ ({ path })), Math.round(f * 256000));
  return { x: at.x / 256, y: at.y / 256, a: at.a * 360 / 1024 };
};
// where the shape is drawn: its pose, or on its path (p thousandths along it), turned to follow it if asked
MO.place = (shape, pose) => {
  const out = Object.assign({}, pose), path = pathOf(shape);
  if (path.length) { const at = pathQ(path, Math.round((pose.p || 0) * 256)); out.x = at.x / 256; out.y = at.y / 256; if (shape.follow) out.r = (pose.r || 0) + at.a * 360 / 1024; }
  return out;
};
// what a scene takes of the clip memory: the frame it is drawn into, and its own data (a shape 24 bytes, a point 4,
// a key 20, a letter 1; a solid's mesh as solid-core.js counts it)
MO.bytes = sc => MO.W * MO.H + 32 + (sc.shapes?.some((/** @type {MotionShape} */ sh)=>sh.kind==='CHART')
  ? (chartLayout(sc)?.length || 0) : 0) + (sc.shapes || []).reduce((/** @type {number} */ n, /** @type {MotionShape} */ sh) => n + 24 + ((sh.pts || []).length + (sh.path || []).length) * 4 + (sh.keys || []).length * 20 + String(sh.text || '').length
  + (MO.isSolid(sh.kind) && MO.solid ? MO.solid.bytes(sh) : 0), 0) + (sc.camKeys || []).length * 24;
// the frames a second a frame's cost leaves (the chip drops the rate, never the frame: 30, 15, 10 ...)
MO.rate = (cost, budget, fps) => fps / Math.max(1, Math.ceil(cost / Math.max(1, budget)));
root.S88Motion = MO;
if (typeof module !== 'undefined' && module.exports) module.exports = MO;
})(typeof window !== 'undefined' ? window : globalThis);
