// Dimensions used by the drawing. These reference values came from product listings and need physical verification.
// Cello body, length — 75 cm — [74](https://www.thomannmusic.com/gewa_ideale_vc2_cello_4_4.htm) to [76 cm](https://www.thomann.de/be/gewa_maestro_6_cello_4_4.htm); [an old one, 75](https://emuseum.nmmusd.org/objects/12462/violoncello)
// Cello string, nut to bridge — 69 cm — 69 to 69.5 cm (the same makers' lists); the old one 71.2
// Cello strings C, G, D, A — 1.65, 1.2, 0.9, 0.7 mm — [1.71, 1.17, 0.98, 0.75 mm](https://www.long-mcquade.com/267811/Band---Orchestral/Orchestral-Cases---Accessories/Jargar/Classic-4-4-Cello-String-Set---Medium-Tension.htm)
// The cello as it is drawn, from curves: on its spike and held at the neck, an arm with two joints that draws the bow, and a sled of four rubber
// fingers behind the fingerboard. Where the bow, the finger and the strings are is the engine's (src/stellate88/table/Cello.h). What a hand can
// move is blue.
(function () {
'use strict';
const PI = Math.PI, LOW = 12, TALL = 75, BRIDGE = 41, NUT = 110, FRONT = 5, VARNISH = [0.30, 0.075, 0.022], DARK = [0.10, 0.028, 0.012], EBONY = [0.035, 0.03, 0.03], SHOULDER = [-52, 96, -1], POST = [0, 106, -13], REACH = 33, PEGS = ['PEGC', 'PEGG', 'PEGD', 'PEGA'], MIDDLE = 35, BACK = -7;
/** how thick its strings are, cm: C, G, D, A. And the hair's ribbon, half as thick as it is */
const THICK = [0.165, 0.12, 0.09, 0.07], HAIR = 0.05, GUIDE = 9, ROD = 38, PITCH = 2, HIGH = 10.95, LEANS = 0.55; // (PITCH: the saw's teeth to the centimetre: Cello.h has it too. HIGH: the bridge's top over the edge of the front. LEANS: how far the stick leans over to the fingerboard, so that the hair lies on its edge)
const ease = (a, b, f) => a + (b - a) * (0.5 - 0.5 * Math.cos(PI * Math.max(0, Math.min(1, f))));
const clamp = v => Math.max(0, Math.min(1, v)), curve = (a, b, f, k) => a + (b - a) * Math.pow(Math.max(0, Math.min(1, f)), k);
/** half as wide as it is, so far up: a wide bout, a corner that stands out, the waist, another corner, and the upper bout */
const wide = f => (f < 0.2 ? 22 * Math.pow(Math.max(0, 1 - Math.pow(1 - f / 0.2, 2.4)), 0.48) : f < 0.335 ? ease(22, 17.2, (f - 0.2) / 0.135) : f < 0.375 ? curve(17.2, 18.1, (f - 0.335) / 0.04, 1.8) : f < 0.387 ? curve(18.1, 16.2, (f - 0.375) / 0.012, 1)
  : f < 0.5 ? curve(11.8, 16.2, (0.5 - f) / 0.113, 2.4) : f < 0.63 ? curve(11.8, 14.2, (f - 0.5) / 0.13, 2.4) : f < 0.642 ? curve(14.2, 15.4, (f - 0.63) / 0.012, 1) : f < 0.678 ? curve(14.4, 15.4, (0.678 - f) / 0.036, 1.8) : f < 0.82 ? ease(14.4, 17.1, (f - 0.678) / 0.142)
  : 17.1 * Math.pow(Math.max(0, 1 - Math.pow((f - 0.82) / 0.18, 2.4)), 0.5));
/** where it is measured, so that its corners are sharp: 0..1 to how far up */
const MARKS = [...Array.from({ length: 21 }, (_, i) => 0.335 * (1 - Math.pow(1 - i / 21, 1.5))), ...Array.from({ length: 13 }, (_, i) => 0.335 + 0.0045 * i), ...Array.from({ length: 14 }, (_, i) => 0.396 + 0.0165 * i), ...Array.from({ length: 13 }, (_, i) => 0.627 + 0.0045 * i), ...Array.from({ length: 23 }, (_, i) => 0.69 + 0.31 * Math.pow(i / 22, 0.75))];
const MANY = MARKS.length - 1, mark = u => { const k = Math.min(MANY - 1, Math.floor(u * MANY)), q = u * MANY - k; return MARKS[k] + (MARKS[k + 1] - MARKS[k]) * q; };
const arch = (f, v) => 2.4 * Math.pow(Math.max(0, 1 - v * v), 0.8) * Math.pow(Math.max(0, Math.sin(PI * f)), 0.55), topAt = (x, y) => { const f = (y - LOW) / TALL; return FRONT + arch(f, x / (wide(f) || 1)); };
/** an f-hole, from 7 cm under the bridge to 7 over it: where its middle is, and half as wide as it is there */
const holeAt = s => 7.9 - 0.5 * s - 1.7 * s * s * s, holeWide = s => { const eye = (at, r) => Math.sqrt(Math.max(0, r * r - Math.pow((s - at) * 7, 2))), stem = Math.abs(s) < 0.97 ? 0.16 + 0.26 * Math.pow(Math.max(0, 1 - s * s * 1.6), 0.8) : 0; return Math.max(Math.abs(s) > 0.999 ? 0 : stem, eye(0.9, 0.7), eye(-0.875, 0.875), Math.abs(s) < 0.035 ? 0.42 + 0.28 * (1 - Math.abs(s) / 0.035) : 0); };
const across = i => (i - 1.5), atBridge = i => [across(i) * 1.6, BRIDGE, FRONT + HIGH - 0.0885 * Math.pow(across(i) * 1.6, 2) + THICK[Math.round(i)] / 2], atNut = i => [across(i) * 0.75, NUT, 5.95 - Math.abs(across(i)) * 0.1], on = (i, f) => atNut(i).map((v, k) => v + (atBridge(i)[k] - v) * f);
const lies = f => on(1.5, f), front = f => { const y = LOW + TALL * (1 - f); return [0, y, FRONT + arch(1 - f, 0)]; };
/** its pegs in their box, as they stand: C and G on the left, D and A on the right, C and A the lower ones */
const pegAt = i => [i < 2 ? -1 : 1, 112.8 + [0, 3.8, 5.6, 1.9][i], 3];
const beam = (P, name, material, colour, a, b, how, thick = 1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[1]); P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], flat), size: [thick, l, thick], how })); };
const place = t => 0.03 + 0.0022 * t.v('PLACE'), string = t => (t.told.length ? (t.told[0] ?? 1) : 1), lean = t => -(string(t) - 1.5) * 0.27, kind = t => Math.round(t.at('BOW') / 50);
/** the string that is bowed, as it lies now: from the bridge to the nut, or to the finger that holds it down */
const heldAt = (s, f) => { const p = on(s, f); return [p[0], p[1], p[2] - 0.55 * (1 - f) - 0.2]; }, endOf = t => { const s = string(t), stop = t.told.length && !t.still ? (t.told[1] ?? 0) : 0; return stop > 0.5 ? heldAt(s, 1 - Math.pow(2, -stop / 12)) : atNut(s); };
/** as Bowed.cpp has it: a share of what is left of the string from the bridge to the finger, so the bow comes nearer the bridge as the hand goes up. Where the hair (or the wood, or the saw's teeth) then meets it: on it, by the string's own radius and its own */
const meets = t => { const b = atBridge(string(t)), e = endOf(t), f = Math.max(place(t), 1.3 / (e[1] - b[1])), r = THICK[Math.round(string(t))] / 2 + (kind(t) ? 0 : HAIR); return [b[0] + (e[0] - b[0]) * f - r * Math.sin(lean(t)), b[1] + (e[1] - b[1]) * f, b[2] + (e[2] - b[2]) * f + r * Math.cos(lean(t))]; };
const LEANT = way => ({ roll: -way * LEANS, y: -way * 0.55 * Math.cos(LEANS), z: 0.55 * Math.sin(LEANS) }); // (about the edge of the hair. way -1: in the bow's own place, which is turned over)
const bowAt = t => { const s = meets(t), over = t.told.length ? (1 - t.eased(3)) * 3 : 3, x = t.told.length ? t.eased(2) : 0; return [s[0] + x * Math.cos(lean(t)), s[1], s[2] + over + x * Math.sin(lean(t))]; }; // (it comes from the player's right, and that is our left)
const frog = t => { const c = bowAt(t), a = lean(t); return [c[0] - Math.cos(a) * MIDDLE, c[1], c[2] - Math.sin(a) * MIDDLE + 1.4]; };
/** where the guide stands that the bow is drawn through: always as far beside its string, whatever the bow does */
const guideAt = t => { const c = bowAt(t), a = lean(t), x = t.told.length ? t.eased(2) : 0; return [c[0] - Math.cos(a) * (x + GUIDE), c[1], c[2] - Math.sin(a) * (x + GUIDE)]; };
/** the elbow of two rods as long as each other, from S to F: square to the line between them, out and up */
const elbow = (S, F, out = [-0.92, 0.2, 0.34], ROD_ = ROD) => { const d = F.map((v, k) => v - S[k]), l = Math.hypot(...d) || 1, n = d.map(v => v / l), q = out.reduce((m, v, k) => m + v * n[k], 0), p = out.map((v, k) => v - q * n[k]), m = Math.hypot(...p) || 1, h = Math.sqrt(Math.max(0, ROD_ * ROD_ - l * l / 4)); return S.map((v, k) => v + d[k] / 2 + p[k] / m * h); };
/** its box, open: the boards as thing.spl's `box` has them, a bit each in what the engine says is off */
const BOX = () => S88Tabletop.kind('cello').bodies[0].slice(1).map(([, ...q]) => q), RAW = [0.58, 0.35, 0.16], OLD = [0.40, 0.22, 0.10];
const STEM = [3.4, BRIDGE - 1.6]; // (STEM: the sound post, a little under the bridge's right foot)
// The two end blocks carry the neck and the endpin. Neither has a body of its own.
function fittings(P, t, parts, slack) {
  if (parts & 1 << 18) {
    P.part('spike', 'springSteel'); P.part('gut', 'enamel', EBONY); P.part('tail', 'ebony');
  }
  if (parts & 1 << 19) {
    P.part('neck', 'shellac', DARK); P.part('scroll', 'shellac', DARK); P.part('board', 'ebony'); P.part('nut', 'ebony');
    for (let i = 0; i < 4; ++i) {
      const g = pegAt(i), d = g[0];
      P.in({ x: d * 1.4, y: g[1], z: g[2], turn: d > 0 ? 0 : PI }, () => {
        const how = { roll: t.v(PEGS[i]) * 0.5 }; P.part('peg', 'ebony', null, how); P.part('thumb', 'lacquer', t.taken === PEGS[i] ? [0.45, 0.68, 1] : 'blue', how);
      });
      if (slack) {
        const n = atNut(i);
        beam(P, 'string', 'springSteel', null, n, [n[0], g[1] - 0.1, g[2] + 0.5], undefined, THICK[i]);
        P.part('curl', 'springSteel', null, { x: n[0], y: n[1], z: n[2], tip: PI - 0.2 * across(i), turn: i });
      }
    }
  }
  if (parts & 2) {
    if (t.told[10] >> 4 & 1)
      P.in({ x: 1.5, y: BRIDGE - 1, z: FRONT + 1.4, turn: 0.2, roll: -1.45 },
        () => P.part('bridge', 'maple', null, { y: -BRIDGE, z: -FRONT - 1 }));
    else P.part('bridge', 'maple');
    const how = t.at('MUTE') > 50 ? { y: BRIDGE + 0.1, z: FRONT + HIGH + 0.65 } : { y: BRIDGE - 5.5, z: FRONT + 9.1 };
    P.part('mute', 'rubber', 'black', how); P.part('tab', 'rubber', 'blue', how);
  }
  if (slack && parts & 1 << 18) for (let i = 0; i < 4; ++i)
    P.part('curl', 'springSteel', null, { x: across(i) * 1.1, y: 31, z: FRONT + 5.6, turn: i });
}
function opened(P, parts) {
  P.cut('box', parts);
  for (let i = 0; i < 18; ++i) if (parts >> i & 1) P.part('brace' + i, 'spruce', i < 9 ? RAW : OLD);
  for (const k of [0, 1]) if (parts >> (18 + k) & 1) P.part('block' + k, 'maple');
  if (parts >> 9 & 1) P.part('stem', 'spruce', RAW, parts & 2 ? { x: STEM[0], y: STEM[1], z: BACK - 2 } : { x: STEM[0] + 3, y: 22, z: BACK - 1.1, tip: 0.35, roll: -PI / 2 });
}
S88TableLook('cello', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'strings', player: 'builtin', selfWhy: 'Built-in mechanical bow arm and four-finger left-hand sled',
    frets: 24, fretless: true, wide: 2.6, range: [36, 81], front: [0, 0, 1],
    strings: [36, 43, 50, 57].map((n, i) => [...[n], ...atNut(i), ...atBridge(i), ...on(i, 0.88)]),
  }) : {}),
  ends: { in: [[-10, 116, -3]], out: [[6, 14, 0]] }, front: true,
  shapes(K) {
    // the back and the sides go by MARKS. The front has the f-holes cut out of it: a piece under them, one over them, and three beside them
    const back = K.sheet((u, v) => { const f = mark(u), w = v * 2 - 1; return [w * (wide(f) + 0.35 * Math.min(1, 30 * f, 30 * (1 - f))), LOW + TALL * f, BACK - arch(f, w)]; }, MANY, 16, 0.3);
    const side = s => K.sheet((u, v) => [s * wide(mark(u)), LOW + TALL * mark(u), BACK + 0.1 + (FRONT - BACK - 0.2) * v], MANY, 2, 0.24), rod = (r, n = 10) => K.lathe([[r, 0], [r, 1]], n);
    const full = f => wide(f) + 0.35 * Math.min(1, 30 * f, 30 * (1 - f)), lie = (x, y) => [x, y, topAt(x / (1 + 0.35 / 15), y)], under = (BRIDGE - 7 - LOW) / TALL, over = (BRIDGE + 7 - LOW) / TALL;
    const part = (from, to) => { const list = [from, ...MARKS.filter(q => q > from + 1e-4 && q < to - 1e-4), to], n = list.length - 1, at = u => { const k = Math.min(n - 1, Math.floor(u * n)); return list[k] + (list[k + 1] - list[k]) * (u * n - k); }; return [at, n]; };
    const piece = (from, to) => { const [at, n] = part(from, to); return [K.sheet((u, v) => { const f = at(u), w = v * 2 - 1; return [w * full(f), LOW + TALL * f, FRONT + arch(f, w)]; }, n, 18, 0.3)]; };
    const beside = (l, r, nv) => [K.sheet((u, v) => { const s = u * 2 - 1, y = BRIDGE + s * 7, a = l(s, y), b = r(s, y), x = a + (b - a) * v; const f = (y - LOW) / TALL; return [x, y, FRONT + arch(f, x / full(f))]; }, 112, nv, 0.3)];
    const inner = s => holeAt(s) - holeWide(s), outer = s => holeAt(s) + holeWide(s), rimOf = (s, y) => full((y - LOW) / TALL);
    const wall = (e, w) => [K.sheet((u, v) => { const s = u * 2 - 1, y = BRIDGE + s * 7, x = w * e(s), f = (y - LOW) / TALL; return [x, y, FRONT + arch(f, x / full(f)) + 0.15 - 0.6 * v]; }, 112, 1, 0.04)];
    // Each slab is already solid. Use only the outward side of each sheet.
    const skin = (f, n, w, axis, sign) => {
      const m = K.sheet(f, n, w, 0), half = m.v.length / 2;
      const outer = m.v[8 * ((n >> 1) * (w + 1)) + 3 + axis] * sign > 0;
      m.v = outer ? m.v.slice(0, half) : m.v.slice(half);
      m.i.length /= 2;
      return m;
    };
    /** a piece of the bridge: between two edges l and r, from z0 up to z1, with its sides closed */
    const slab = (z0, z1, l, r, n = 12, thick = z => 1.05 - 0.07 * (z - 7.2)) => { const z = (u, x) => (typeof z1 === 'function' ? z0 + (z1(x) - z0) * u : z0 + (z1 - z0) * u), zz = u => z0 + ((typeof z1 === 'function' ? z1(0) : z1) - z0) * u;
      const face = q => [skin((u, v) => { const x = l(zz(u)) + (r(zz(u)) - l(zz(u))) * v, h = z(u, x); return [x, BRIDGE + q * thick(h) / 2, h]; }, n, typeof z1 === 'function' ? 6 : 1, 1, q)], edge = e => [skin((u, v) => { const x = e(zz(u)), h = z(u, x); return [x, BRIDGE + (v - 0.5) * thick(h), h]; }, n, 1, 0, e === l ? -1 : 1)];
      return [face(1), face(-1), edge(l), edge(r)]; };
    const mirror = f => z => -f(z), UP = [10.6, 11.2, 13.6], foot = z => (z < 7.7 ? 4.3 : 3.1 + 1.2 * Math.pow(Math.max(0, (UP[0] - z) / 2.9), 2.4)), leg = z => (z < 7.7 ? 2.5 : 2.5 * Math.sqrt(Math.max(0, 1 - Math.pow((z - 7.7) / 2.9, 2))));
    const bite = (z, a, b) => Math.sqrt(Math.max(0, 1 - Math.pow((z - (a + b) / 2) / ((b - a) / 2), 2))), waist = z => 3.1 + 0.4 * clamp((z - UP[0]) / 3) - 1.5 * bite(z, 10.8, 13.4), heart = z => 0.95 * Math.sqrt(Math.max(0, Math.sin(PI * Math.pow(clamp((z - UP[1]) / (UP[2] - UP[1])), 0.7)))), crown = x => FRONT + HIGH - 0.0885 * x * x;
    const scroll = Array.from({ length: 34 }, (_, i) => { const a = i / 33 * PI * 3.2, r = 2.6 * (1 - i / 38); return [0, 121.8 + Math.sin(a + 0.4) * r, 1.4 - Math.cos(a + 0.4) * r]; });
    return {
      foot: K.join([K.lathe([[0.001, 0], [15, 0], [15.4, 0.5], [15.4, 1.6], [15, 2], [0.001, 2]], 60)]), spike: K.join([K.lathe([[0.001, 1.8], [0.35, 3], [0.35, 10.2], [0.95, 10.4], [1.15, 11.2], [1.6, 12], [1.6, 13.5]], 16)]),
      // the gut that holds the tail: from it over a little saddle at the edge, and round the spike's button. And two dark lines let into the front, along its edge
      gut: K.join(...[-1, 1].map(s => [K.tube([[s * 0.75, 15.6, FRONT + 1.7], [s * 0.7, 13.4, FRONT + 1.35], [s * 0.65, 11.75, FRONT + 0.75], [s * 0.75, 11.3, FRONT - 1.6], [s * 1.05, 11, 1], [s * 0.6, 11, -1], [0, 11, -1.15]], 0.13, 8)]), [K.box(3.6, 0.7, 0.9, 0.2), K.at(0, 12.1, FRONT + 0.35)]),
      purfling: K.join(...[-1, 1].map(s => [K.tube(MARKS.filter(f => f > 0.012 && f < 0.988).map(f => { const x = s * (wide(f) - 0.75), y = LOW + TALL * f; return [x, y, topAt(x, y) + 0.17]; }), 0.1, 5)])),
      crack: K.tube([[0, 0, 0], [0.9, 2.1, 0], [0.2, 4.2, 0], [1.3, 6.6, 0], [0.7, 8.8, 0], [1.6, 11.5, 0]], 0.17, 5), curl: K.tube(Array.from({ length: 14 }, (_, i) => { const u = i / 13, a = u * 9; return [Math.sin(a) * 1.6 * u, u * 9, 1 + 4 * u + Math.cos(a) * 1.6 * u]; }), 0.055, 4), post: K.join([K.lathe([[0.9, 2], [0.9, POST[1]]], 18), K.at(0, 0, -13)], [K.box(1.4, 1.4, 12, 0.3), K.at(0, 88, -8)], [K.lathe([[2.4, -0.9], [2.9, -0.7], [2.9, 0.7], [2.4, 0.9]], 28), K.at(0, 88, 1.2)]),
      top: K.join(piece(0, under + 0.0015), piece(over - 0.0015, 1), beside((s, y) => -rimOf(s, y), s => -outer(s), 8), beside(s => -inner(s), s => inner(s), 14), beside(s => outer(s), rimOf, 8)), back, ribs: K.join([side(1)], [side(-1)]),
      // what is seen through the f-holes: how thick the front is, and the dark in there
      cuts: K.join(...[1, -1].flatMap(w => [wall(inner, w), wall(outer, w)])), inside: K.box(25, 18, 0.2, 0.05), stem: K.join([K.lathe([[0.001, 0], [0.55, 0], [0.55, 14], [0.001, 14]], 14), K.roll(PI / 2)]),
      block0: K.join([K.box(9, 2, FRONT - BACK - 0.6, 0.5), K.at(0, LOW + 1.5, (FRONT + BACK) / 2)]), block1: K.join([K.box(8, 2.4, FRONT - BACK - 0.6, 0.5), K.at(0, LOW + TALL - 1.7, (FRONT + BACK) / 2)]),
      neck: K.join([K.lathe([[1.5, 84], [1.45, 108], [1.3, 118]], 20), K.at(0, 0, 0.6)], [K.box(4.4, 5, 8, 0.8), K.at(0, 86, 1.5)], [K.box(3.4, 3, 4, 0.6), K.at(0, 110.4, 1.6)], [K.box(4.3, 10, 0.9, 0.3), K.at(0, 115, 0.6)], ...[-1, 1].map(s => [K.box(0.75, 10, 4.4, 0.3), K.at(s * 1.78, 115, 2.4)])), scroll: K.join([K.tube(scroll, 1.05, 12)], [K.lathe([[0.001, -1.7], [1.5, -1.5], [1.5, 1.5], [0.001, 1.7]], 24), K.mul(K.at(0, 121.8, 1.4), K.tip(PI / 2))]),
      board: K.sheet((u, v) => { const w = v * 2 - 1, y = 52 + 58 * u; return [w * (3.1 - 1.3 * u), y, 11.1 - 6.2 * u + (1 - w * w) * 0.5]; }, 4, 8, 1.1), nut: K.join([K.box(3.8, 0.7, 1.6, 0.2), K.at(0, NUT, 5.2)]),
      bridge: K.join(...[1, -1].flatMap(w => slab(topAt(3.4, BRIDGE) - 0.15, UP[0], w > 0 ? leg : mirror(foot), w > 0 ? foot : mirror(leg), 8)), ...slab(UP[0], UP[1], mirror(waist), waist, 5), ...slab(UP[1], UP[2], mirror(waist), mirror(heart), 8), ...slab(UP[1], UP[2], heart, waist, 8), ...slab(UP[2], crown, () => -3.5, () => 3.5, 2),
        ...[[crown, -3.5, 3.5], [() => UP[2], -3.5, 3.5]].map(([h, a, b]) => [K.sheet((u, v) => { const x = a + (b - a) * u; return [x, BRIDGE + (v - 0.5) * 0.52, h(x)]; }, 16, 1, 0.03)])), tail: K.sheet((u, v) => { const w = v * 2 - 1; return [w * (1.3 + 1.9 * u), 15 + 17 * u, FRONT + 1.6 + 3.6 * u + (1 - w * w) * 0.5]; }, 8, 8, 0.8),
      string: rod(0.5, 10), arm: rod(0.95, 16), joint: K.join([K.lathe([[0.001, -1.7], [1.8, -1.6], [2, 0], [1.8, 1.6], [0.001, 1.7]], 24), K.roll(PI / 2)]), pillar: K.join([K.lathe([[0.001, 0], [5.6, 0], [5.6, 1.4], [1.3, 1.9], [1.1, SHOULDER[1]], [0.001, SHOULDER[1] + 0.4]], 28), K.at(SHOULDER[0], 0, SHOULDER[2] - 5)], [K.box(1.4, 1.4, 6, 0.3), K.at(SHOULDER[0], SHOULDER[1], SHOULDER[2] - 2.5)]),
      peg: K.join([K.lathe([[0.001, -2.5], [0.42, -2.5], [0.55, 4], [0.9, 4.3], [0.9, 4.9], [0.4, 5.2]], 18), K.tip(-PI / 2)]), thumb: K.join([K.box(3.2, 0.9, 2.6, 0.4), K.at(6.4, 0, 0)]),
      // the bow: its stick bends toward the hair, its head holds one end of that, and the hair is a ribbon that lies flat on the string
      stick: K.join([K.tube(Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1; return [u * MIDDLE, 0, 1.35 + 0.95 * u * u]; }), 0.4, 12)], [K.box(1.1, 0.9, 2.6, 0.3), K.at(-MIDDLE - 0.1, 0, 1.2)]), bare: K.join([K.lathe([[0.42, -MIDDLE], [0.42, MIDDLE - 1]], 14), K.mul(K.at(0, 0, 0.42), K.tip(-PI / 2))]), hair: K.join([K.box(2 * MIDDLE - 4, 1.1, 2 * HAIR, 0.02), K.at(-1.2, 0, 0)]), frog: K.join([K.box(4.6, 1.3, 1.9, 0.3), K.at(0, 0, 1.05)]),
      guide: K.join([K.box(1.5, 0.5, 4.6, 0.2), K.at(0, 1.1, 1.3)], [K.box(1.5, 0.5, 4.6, 0.2), K.at(0, -1.1, 1.3)], [K.box(1.5, 2.7, 0.6, 0.25), K.at(0, 0, 3.6)]), clasp: K.join([K.lathe([[0.001, -2.4], [1.3, -2.2], [1.5, 0], [1.3, 2.2], [0.001, 2.4]], 22), K.tip(PI / 2)]),
      blade: K.join([K.sheet((u, v) => [(u * 2 - 1) * MIDDLE, 0.05 * Math.sin(u * 9), 0.45 + v * (3 + 5 * u)], 24, 3, 0.16)], [K.box(9, 1.6, 8, 0.8), K.at(MIDDLE + 2, 0, 4)]),
      teeth: K.sheet((u, v) => { const n = u * 2 * MIDDLE * PITCH, a = Math.abs((n % 1) * 2 - 1); return [(u * 2 - 1) * MIDDLE, (Math.floor(n) % 2 ? 0.07 : -0.07) * (1 - a), 0.5 - v * 0.5 * (1 - a)]; }, 2 * MIDDLE * PITCH * 2, 1, 0.1),
      hand: K.join([K.box(3.4, 9.5, 2.4, 0.7), K.at(4.6, 0, 1)], [K.box(3, 3, 3, 0.8), K.at(3.4, 0, -1.5)]), finger: K.join([K.tube([[4.6, 0, 1], [4.2, 0, 4.4], [2.4, 0, 5.6], [0.5, 0, 4.9], [0, 0, 3.7]], 0.62, 12)], [K.lathe(Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + PI * i / 8; return [Math.max(0.001, Math.cos(a) * 0.68), Math.sin(a) * 0.68]; }), 16), K.at(0, 0, 3.7)]),
      mute: K.join([K.box(5.4, 0.9, 2, 0.3)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(-2, 0, -1.4)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(0, 0, -1.4)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(2, 0, -1.4)]),
      tab: K.join([K.box(2.2, 1.1, 0.9, 0.3), K.at(0, 0, 1.2)]), band: K.lathe([[0.46, -1.6], [0.46, 1.6]], 12), pencil: K.join([K.lathe([[0.4, -7], [0.4, 6], [0.05, 7.4]], 6), K.tip(-PI / 2)]), slit: K.box(1, 0.5, 0.3, 0.05), wedge: K.box(1.8, 1.3, 2.4, 0.3), port: K.box(3, 26, 0.3, 0.12), sandy: K.box(2.6, 1, 0.34, 0.05), funnel: K.lathe([[0.7, 0], [0.7, 3], [3, 7], [3.2, 7]], 28), rim: K.lathe([[3, 6.8], [3.4, 6.8], [3.4, 7.3], [3, 7.3]], 28),
    };
  },
  surfaces(form) {
    if (form !== 'box') return []; // the stand and neck use their own solid sections
    const front = { ids: [0,1,2,3,4,5,6,7,8], axes: [1,0], grain: 1 };
    return [
      { ...front, name: 'top', material: 'shellac', colour: VARNISH, skin: 0.42, side: 1, stride: [3,3], dense: { 112: [7,4] }, wood: 'spruce' },
      { ...front, name: 'purfling', material: 'ebony' },
      { name: 'back', material: 'shellac', colour: DARK, ids: [9,10,11], axes: [1,0], grain: 1, skin: 0.46, side: -1, stride: [3,4] },
      { name: 'ribs', rib: true, stride: [2,2], material: 'shellac', colour: DARK, ids: [12,13,14,15,16,17], axes: [1,0], grain: 1, skin: 0.32, how: [60,11,1] },
    ];
  },
  piece(P, b, t) { opened(P, b.parts); fittings(P, t, b.parts, true); },
  more(K, name) {
    if (!name.startsWith('brace')) return null;
    const line = (s, from, to, z) => K.tube(MARKS.map(f => LOW + TALL * f).filter((y, i) => !(i % 2) && y > from && y < to).map(y => [s * (wide((y - LOW) / TALL) - 0.45), y, z]), 0.32, 4);
    // under the front its bass bar, as long as the three boards in the middle; and round the sides the thin strips that both faces are glued to, with a block in each corner
    const braces = i => {
      const [x, , z, , , h] = BOX()[i];
      if (i < 9) return i % 3 === 1 ? [[K.sheet((u, v) => { const y = Math.max(z, 21) + (Math.min(z + h, 77) - Math.max(z, 21)) * u, e = Math.sin(PI * (y - 20) / 58); return [-3.3, y, topAt(-3.3, y) - 0.1 - 2.3 * e * v]; }, 8, 1, 0.95)]] : null;
      return i > 11 && i < 18 ? [...[0.366, 0.65].filter(f => LOW + TALL * f > z && LOW + TALL * f < z + h).map(f => [K.box(2, 3, FRONT - BACK - 0.6, 0.6), K.at(Math.sign(x) * (wide(f) - 1.5), LOW + TALL * f, (FRONT + BACK) / 2)]), [line(Math.sign(x), z + 0.5, z + h - 0.5, FRONT - 0.55)], [line(Math.sign(x), z + 0.5, z + h - 0.5, BACK + 0.55)]] : null;
    };
    const list = braces(+name.slice(5));
    return list?.length ? { ...K.join(...list), transient: true } : null;
  },
  draw(P, t) {
    const told = t.told.length > 9 && !t.still, s = t.told.length ? (t.told[0] ?? 1) : 1, stop = told ? (t.told[1] ?? 0) : 0, low = told ? t.told[3] : 0, shake = told ? t.eased(8) : 0, bow = kind(t), broke = told ? Math.round(t.told[10] || 0) : 0, gone = i => (broke >> i & 1) > 0, split = told ? Math.round(t.told[11] || 0) : 0, sings = i => (told ? Math.min(1, t.eased(4 + i)) : 0), lost = Math.round(t.told[12] || 0) | (t.detached?.(0) || 0), has = i => !(lost / 2 ** i & 1), frontAt = (x, y) => { const k = BOX().findIndex(([a, , z, w, , h], i) => i < 9 && y >= z && y < z + h && Math.abs(x - a) <= w / 2); return k < 0 || has(k); };
    P.part('foot', 'walnut'); P.part('post', 'springSteel'); P.part('pillar', 'springSteel');
    P.in({ y: shake * 0.35 }, () => {
      const hum = [Math.min(0.5, sings(s) * 0.5)];
      const fell = broke >> 4 & 1, slack = !has(1) || !has(18) || !has(19);
      fittings(P, t, ~lost, slack);
      if (!lost) { P.part('top', 'shellac', VARNISH, { how: hum }); P.part('purfling', 'ebony'); P.part('back', 'shellac', DARK); P.part('ribs', 'shellac', DARK, { how: [60, 11, 1] }); P.part('cuts', 'spruce', [0.16, 0.07, 0.03]); P.part('inside', 'spruce', [0.07, 0.035, 0.02], { y: BRIDGE, z: FRONT - 5 }); }
      else opened(P, ~lost);
      // ---- the strings: to the nut, or to where a finger holds one down
      const down = f => heldAt(s, f), at = 1 - Math.pow(2, -stop / 12);
      if (!slack) for (let i = 0; i < 4; ++i) {
        const g = pegAt(i);
        if (gone(i)) { const n = atNut(i), b = atBridge(i); P.part('curl', 'springSteel', null, { x: b[0], y: b[1], z: b[2] - 1, turn: i }); P.part('curl', 'springSteel', null, { x: n[0], y: n[1], z: n[2], tip: PI - 0.2 * (i - 1.5), turn: i }); beam(P, 'string', 'springSteel', null, b, [across(i) * 1.1, 31, FRONT + 5.6], undefined, THICK[i]); continue; } // (it snapped)
        const held = i === s && stop > 0.5 && low, nut = atNut(i), end = held ? down(at) : nut, b = fell ? [across(i) * 2.2, BRIDGE, FRONT + 5.2 - Math.abs(across(i)) * 0.3] : atBridge(i), wave = sings(i) * 0.34, line = (p, q) => beam(P, 'string', 'springSteel', null, p, q, undefined, THICK[i]);
        const swung = f => [b[0] + (end[0] - b[0]) * f + wave * Math.sin(PI * f) * Math.sin(t.secs * 83 + i), b[1] + (end[1] - b[1]) * f, b[2] + (end[2] - b[2]) * f];
        if (wave > 0.004) for (let j = 0; j < 4; ++j) line(j ? swung(j / 4) : b, j < 3 ? swung((j + 1) / 4) : end); else line(b, end);
        if (held) line(end, nut); line(b, [across(i) * 1.1, 31, FRONT + 5.6]);
        line(nut, [nut[0], g[1] - 0.1, g[2] + 0.5]);
      }
      // ---- the hand
      // It hangs from two rods on the post. Which of its fingers comes down goes with the note: each is a semitone from the next, and the hand moves along for them
      const y = stop > 0.5 ? down(at) : on(1.5, 0.1), k = t.keep, which = stop > 0.5 && low ? (Math.max(1, Math.round(t.told[1])) - 1) % 4 : -1, quick = k.f && which < 0 ? Math.min(1, t.dt * 30) : 1; k.f ||= [1, 1, 1, 1]; k.n ??= 0;
      if (which >= 0) k.n += (which - k.n) * quick;
      // Pivot around the stopped finger as the wrist clears the neck.
      const turn = ease(0, 1, (98 - y[1]) / 5);
      k.turn ??= turn;
      k.turn += (turn - k.turn) * Math.min(1, t.dt * 12);
      const wide_ = y[0] * (1 - k.turn), round = 1.3 * k.turn, hand = { x: y[0], y: y[1], z: y[2], turn: round };
      P.in(hand, () => P.in({ y: (k.n - 1.5) * 1.9, z: -3.3 }, () => {
        P.part('hand', 'rubber', 'red', { x: -wide_ });
        for (let i = 0; i < 4; ++i) { k.f[i] += ((i === which ? 0 : 1) - k.f[i]) * quick; P.part('finger', 'rubber', 'red', { y: (1.5 - i) * 1.9, z: k.f[i] * 1.1, x: 0.4 * k.f[i], size: [1 - wide_ / 4.6, 1, 1] }); }
      })); // (the hand is behind the neck, and where the body begins, over it)
      { const q = [4.6 - wide_, (k.n - 1.5) * 1.9, -3.3], H = [y[0] + q[0] * Math.cos(round) - q[2] * Math.sin(round), y[1] + q[1], y[2] + q[0] * Math.sin(round) + q[2] * Math.cos(round)], A = POST, E = elbow(A, H, [0.9, 0.1, 0.1], REACH);
        beam(P, 'arm', 'springSteel', null, A, E, undefined, 0.7); beam(P, 'arm', 'springSteel', null, E, H, undefined, 0.7); for (const j of [A, E, H]) P.part('joint', 'rubber', 'black', { x: j[0], y: j[1], z: j[2], size: 0.75 }); }
      for (let i = 0; i < 3; ++i) { const c = Math.floor(split / 256 ** i) % 256, h = c % 128; if (!h) continue; const right = c > 127 ? 1 : -1, yy = Math.max(LOW + 7, Math.min(LOW + TALL - 13, h - 5)), x = right * wide((yy + 6 - LOW) / TALL) * 0.34; if (frontAt(x, yy + 5)) P.part('crack', 'flat', 'black', { x, y: yy, z: topAt(x, yy + 6) + 0.12 }); }
      // ---- what hands have done to it
      let sand = 0; for (const [what, much, where] of t.lies) {
        if (what === 'pencil') { const p = lies(where / 100); const how = { x: 0, y: p[1], z: p[2] + 0.35, tip: 0.05, size: [1, 0.6 + much / 30, 0.6 + much / 30] }; P.part('pencil', 'lacquer', [0.62, 0.36, 0.05], how); P.part('band', 'rubber', 'blue', { ...how, x: 4.2, tip: 0.05 - PI / 2, size: [0.6 + much / 30, 1, 0.6 + much / 30] }); }
        else if (what === 'cut') { const p = front(where / 100), w = Math.min(much, 2 * wide(1 - where / 100)); for (let i = 0; i < 9; ++i) { const x = (i - 4) / 9 * w, u = 1 - where / 100; if (!frontAt(x, p[1])) continue; P.part('slit', 'flat', 'black', { x, y: p[1], z: FRONT + arch(u, x / (wide(u) || 1)) + 0.1, size: [w / 9 + 0.1, 1, 1] }); } P.part('wedge', 'wood', 'blue', { y: p[1], z: p[2] + 0.9 }); }
        else sand += much;
      }
      if (sand) { const h = Math.min(25, sand), y0 = LOW + 5; P.part('port', 'glass', [0.85, 0.92, 0.95], { x: 14.6, y: y0 + 13, z: FRONT + 1.4 }); P.part('sandy', 'felt', [0.62, 0.47, 0.25], { x: 14.6, y: y0 + h / 2, z: FRONT + 1.3, size: [1, h, 1] }); P.in({ x: 8, y: BRIDGE + 5, z: FRONT + 1.6, roll: 0.5 }, () => { P.part('funnel', 'brass'); P.part('rim', 'rubber', 'blue'); }); }
    });
    // ---- the arm and what it draws
    const c = bowAt(t), a = lean(t), F = frog(t), S = SHOULDER, E = elbow(S, F), g = guideAt(t);
    P.in({ x: c[0], y: c[1], z: c[2], turn: a }, () => P.in({ tip: PI }, () => {
      if (bow === 2) { P.part('blade', 'springSteel'); P.part('teeth', 'springSteel'); }
      else if (bow) P.part('bare', 'rosewood', DARK);
      else P.in(LEANT(-1), () => { P.part('stick', 'rosewood', DARK); P.part('hair', 'horsehair'); P.part('frog', 'ebony', null, { x: MIDDLE - 3.4 }); });
    }));
    if (bow < 2) P.in({ x: g[0], y: g[1], z: g[2], turn: a }, () => P.in(bow ? {} : LEANT(1), () => P.part('guide', 'rubber', 'blue')));
    P.part('clasp', 'rubber', 'black', { x: F[0], y: F[1], z: F[2] }); beam(P, 'arm', 'springSteel', null, S, E); beam(P, 'arm', 'springSteel', null, E, F); P.part('joint', 'rubber', 'black', { x: E[0], y: E[1], z: E[2] }); P.part('joint', 'rubber', 'blue', { x: S[0], y: S[1], z: S[2] });
    P.light(0, BRIDGE, 26, 40, 'sound', told ? Math.min(0.18, t.told[9] * 0.25) : 0);
  },
  /** what a hand can take hold of: the guide on the bow, the arm's shoulder (what it holds), the pegs, the mute, the body, and what lies on it */
  grips(t) {
    const g = guideAt(t), list = [...(kind(t) < 2 ? [{ dial: 'PLACE', at: [g[0], g[1] + 0.8, g[2] + 2], by: [0, 0.22 * (endOf(t)[1] - BRIDGE), 0] }] : []), { dial: 'BOW', tap: true, at: SHOULDER }, { dial: 'MUTE', tap: true, at: [0, t.at('MUTE') > 50 ? BRIDGE : BRIDGE - 5.5, t.at('MUTE') > 50 ? FRONT + HIGH + 1.8 : FRONT + 10.2] }];
    PEGS.forEach((dial, i) => list.push({ dial, at: [pegAt(i)[0] * 7.8, pegAt(i)[1], pegAt(i)[2]], by: [0, 16, 0], r: 20 }));
    list.push({ part: 0, along: 0.2, at: [-12, LOW + 14, FRONT + 1], r: 30 });
    t.lies.forEach((q, i) => list.push(q[0] === 'sand' ? { lies: i, at: [8, BRIDGE + 11, FRONT + 5], way: () => [8, BRIDGE + 11, FRONT + 5] } : { lies: i, at: (q[0] === 'cut' ? front : lies)(q[2] / 100), way: f => (q[0] === 'cut' ? front : lies)(f / 100) }));
    return list;
  },
  /** its strings, for a finger: from the bridge to a little under half way to the middle, as far as the engine has it (Cello.h hand) */
  wires: () => [36, 43, 50, 57].map((key, i) => ({ key, name: 'CGDA'[i], a: atBridge(i), b: on(i, 1 - 0.28) })),
});
})();
