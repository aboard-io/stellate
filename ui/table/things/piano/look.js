// The piano as it is drawn: a small grand with its lid off. It faces along x: the keys at one end, the tail at the other, the bass
// at -z and the treble at +z. Forty-nine keys at a real piano's width, so the case is as wide as a third of a grand's and the strings are
// drawn half as long as they sound. Sizes the engine shares (src/stellate88/table/PreparedPiano.h): HEAD, APART, OVER, long().
// A key goes down, a hammer rises and a damper is off its strings when the engine says so, and a string is drawn as wide as it swings.
(function () {
'use strict';
const LOW = 36, KEYS = 49, HEAD = -33, APART = 1.37, OVER = 21.4, WHITE = 2.35, LAP = 17.7, HINGE = -38, BACK = -44.6, FRONT = -59.4;
const TRAY = [46, 26], clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const BLACK = [1, 3, 6, 8, 10], isBlack = k => BLACK.includes(k % 12), OBJECTS = ['bolt', 'screw', 'eraser', 'felt', 'coin', 'paper', 'chain', 'ball'];
/** the speaking length of a key's strings, and where it lies across */
const long = k => 15 + 69 * Math.pow(clamp((LOW + KEYS - 1 - k) / (KEYS - 1), 0, 1), 1.25), across = k => (k - 60) * APART;
const whites = k => Math.floor(k / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][k % 12], SKEW = { 1: -0.28, 3: 0.28, 6: -0.34, 8: 0, 10: 0.34 };
const keyAt = k => (whites(k) - whites(60) + (isBlack(k) ? 0.5 : 0)) * WHITE + (SKEW[k % 12] || 0);
const hit = k => HEAD + long(k) * 0.12, damps = k => hit(k) + 1.7 + long(k) * 0.03;
const all = Array.from({ length: KEYS }, (_, i) => LOW + i), strings = k => (k < 43 ? 1 : k < 52 ? 2 : 3), wound = k => k < 52;
/** how high the case is off the floor, and its feet */
const LOW_ = 10, FEET = [[-52, -35], [-52, 35], [52, -30]], SHELF = 23.4;
/** the case seen from above: down the bass side, round the tail, and back along the bent side */
const CORNERS = [[-61, -41], [-30, -41], [10, -41], [48, -41], [57, -40], [60.6, -35.5], [61, -28], [59.6, -20.5], [54.5, -13.5], [46, -7.5], [36, -1], [27, 7], [20, 16], [15, 25], [11, 33], [4.5, 38.8], [-5, 41], [-30, 41], [-61, 41]];
const outline = (() => {
  const l = []; for (let i = 0; i + 1 < CORNERS.length; ++i) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => CORNERS[clamp(i + k, 0, CORNERS.length - 1)]); for (let j = 0; j < 8; ++j) { const t = j / 8, q = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); l.push([q(0), q(1)]); } }
  l.push(CORNERS.at(-1)); return l;
})();
const normal = i => { const a = outline[Math.max(0, i - 1)], b = outline[Math.min(outline.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; };
/** a wall that goes along the case, from `out` to `in_` cm inside it, `low` to `high`; high may be a function of x */
const wall = (out, in_, low, high, which = 'oti', from = -99) => {
  const m = { v: [], i: [] }, up = typeof high === 'function' ? high : () => high, l = outline.map((p, i) => ({ p, n: normal(i) })).filter(q => q.p[0] >= from);
  const add = (p, n, u, v) => { m.v.push(...p, ...n, u, v); return m.v.length / 8 - 1; }, at = (q, off, y) => [q.p[0] - q.n[0] * off, y, q.p[1] - q.n[1] * off];
  const strip = (a, b, n) => l.forEach((q, i) => { const k = add(a(q), n(q), i, 0); add(b(q), n(q), i, 1); if (i) m.i.push(k - 2, k - 1, k, k, k - 1, k + 1); });
  const h = q => up(q.p[0]);
  if (which.includes('o')) strip(q => at(q, out, low), q => at(q, out, h(q)), q => [q.n[0], 0, q.n[1]]);
  if (which.includes('t')) strip(q => at(q, out, h(q)), q => at(q, in_, h(q)), () => [0, 1, 0]);
  if (which.includes('i')) strip(q => at(q, in_, h(q)), q => at(q, in_, low), q => [-q.n[0], 0, -q.n[1]]);
  return m;
};
/** how far the bent side is from the middle, at a place along the case */
const bend = x => { let z = 41; for (let i = 1; i < outline.length; ++i) { const [a, b] = [outline[i - 1], outline[i]]; if (b[0] < a[0] && x <= a[0] && x >= b[0]) { z = a[1] + (b[1] - a[1]) * (a[0] - x) / (a[0] - b[0]); break; } } return z; };
const wide = x => { let z = -41; for (let i = 1; i < outline.length; ++i) { const [a, b] = [outline[i - 1], outline[i]]; if (b[0] >= a[0] && x >= a[0] && x <= b[0] && a[1] < -20) { z = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); break; } } return z; };
/** a floor of the case from one x to another, at one height */
const deck = (from, to, y, inside = 1) => { const m = { v: [], i: [] }, n = 48; for (let i = 0; i <= n; ++i) { const x = from + (to - from) * i / n; for (const z of [wide(x) + inside, bend(x) - inside]) m.v.push(x, y, z, 0, 1, 0, i / n, z > 0 ? 1 : 0); if (i) { const b = (i - 1) * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } return m; };
/** the case comes down in front, where the arms are */
const brow = x => { const t = clamp((x + 50) / 7, 0, 1); return 20.2 + 6.4 * t * t * (3 - 2 * t); };
const struts = [48.5, 60.5, 71.5].map(k => ({ z: across(k), to: 0 })).map(s => { let x = 60; while (bend(x) < s.z + 2.6 && x > -20) x -= 0.5; return { ...s, to: Math.min(x - 2.5, 56) }; });
const bay = i => [TRAY[0] - 10.2 + (i % 4) * 6.8, TRAY[1] + (i < 4 ? -5.8 : 5.8)];

S88TableLook('piano', {
  ends: { in: [[-20, 9, -41]], out: [[59.5, 9, -19]] },
  sits: true, steep: 0.98, // (seen from so far above, one looks in)
  long, across, LAID: OBJECTS, bay,
  /** where a finger goes for a key: [along, high, across] */ spot: (_what, k) => [isBlack(k) ? BACK - 5 : FRONT + 3, LAP + (isBlack(k) ? 1.2 : 0), keyAt(k)],
  shapes(K) {
    const at = K.at, M = K.mul, hex = (r, y0, y1) => K.lathe([[0.001, y0], [r, y0], [r, y1], [r * 0.86, y1 + 0.12], [0.001, y1 + 0.12]], 6);
    const pins = all.flatMap(k => Array.from({ length: strings(k) }, (_, i) => [[-35.6 - (i * 1.9 + (k % 2) * 0.95), 19.9, across(k) + (i - (strings(k) - 1) / 2) * 0.3]])).flat();
    const link = K.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * K.TAU; return [0, Math.sin(a) * 0.34, Math.cos(a) * 0.52]; }), 0.12, 6), row = (name, r) => K.join(...all.filter(k => (name === 'wound') === wound(k)).flatMap(k => Array.from({ length: strings(k) }, (_, i) => [K.tube([[HEAD - 2.4, OVER - 0.15, 0], [HEAD, OVER, 0], [HEAD + long(k), OVER, 0], [HEAD + long(k) + 3, OVER - 1.5, 0]], r(k), 6), at(0, 0, across(k) + (i - (strings(k) - 1) / 2) * 0.3)])));
    const crowd = (list, one) => K.join(...list.map(p => [one, at(...p)]));
    return {
      case: K.join([wall(0, 1.7, LOW_, brow, 'ot')], [K.box(1.4, 5.4, 82, 0.3), at(-60.4, 13.8, 0)], [K.box(18, 1.6, 81, 0.3), at(-52, 11, 0)], ...[-1, 1].flatMap(s => [[K.box(15.8, 9, 1.7, 0.25), at(-52.9, 15.6, s * 40.1)], [K.box(14.6, 7.2, 4.6, 0.4), at(-52.2, 15.2, s * 36.9)]]),
        [K.box(1.5, 7.2, 78.6, 0.35), M(at(-43.4, 22, 0), K.tip(0.09))], ...FEET.map(([x, z]) => [K.lathe([[1.0, 1.9], [1.35, 2.2], [1.2, 3], [2.3, 8.4], [2.8, 9], [2.8, 11], [0.001, 11]], 24), at(x, 0, z)]),
        ...[-1, 1].map(s => [K.box(0.9, 8, 0.9, 0.2), at(-51, 6.4, s * 3.4)]), [K.box(3.4, 1.7, 10.4, 0.4), at(-51.4, 2.7, 0)]),
      casters: K.join(...FEET.map(([x, z]) => [K.lathe([[0.001, -0.5], [0.8, -0.5], [0.95, -0.3], [0.95, 0.3], [0.8, 0.5], [0.001, 0.5]], 20), K.mul(at(x, 0.95, z), K.roll(Math.PI / 2))]), ...FEET.map(([x, z]) => [K.lathe([[0.001, 1.1], [1.15, 1.1], [1.15, 2.1], [0.001, 2.1]], 20), at(x, 0, z)])),
      inside: wall(1.7, 1.7, LOW_, 26.55, 'i', -43), board: deck(-42, 60.2, 16.2, 1.5),
      plate: K.join([wall(1.7, 5.6, 17.6, 19.1, 'oti', -40)], [K.box(10.2, 2.1, 78.6, 0.4), at(-37.6, 18.9, 0)], [K.box(1.5, 1.5, 78, 0.3), at(HEAD - 0.4, 20.4, 0)],
        ...struts.flatMap(s => [[K.box(s.to - HEAD + 1, 1.5, 0.62, 0.2), at((s.to + HEAD) / 2, OVER + 1.5, s.z)], [K.box(1.4, 4.4, 0.62, 0.2), at(s.to, OVER - 0.2, s.z)], [K.box(1.4, 3.2, 0.62, 0.2), at(HEAD - 0.5, OVER + 0.3, s.z)]])),
      hitch: crowd(all.flatMap(k => [[HEAD + long(k) + 3, 18.8, across(k)]]), K.lathe([[0.16, 0], [0.16, 1.4], [0.001, 1.5]], 8)),
      pins: crowd(pins, K.lathe([[0.24, 0], [0.24, 1.9], [0.17, 2.15], [0.001, 2.15]], 8)),
      bridge: K.join([K.tube(all.map(k => [HEAD + long(k) + 0.2, OVER - 1.15, across(k)]), 0.95, 8)]),
      wound: row('wound', k => 0.075 + (52 - k) * 0.0042), plain: row('plain', () => 0.05),
      cloth: K.box(0.35, 0.5, 68.6, 0.1),
      white: K.join([K.box(BACK - FRONT, 1.5, 2.26, 0.16), at((FRONT + BACK) / 2 - HINGE, -0.75, 0)]), black: K.join([K.box(9, 2.2, 1.12, 0.22), at(BACK - 4.5 - HINGE, 0.12, 0)]),
      hammer: K.join([K.lathe([[0.001, 0], [0.2, 0.05], [0.42, 0.55], [0.5, 1.1], [0.36, 1.65], [0.001, 1.95]], 12), K.size(1.7, 1, 1)]), shank: K.join([K.box(6, 0.28, 0.34, 0.06), at(-3, 0.25, 0)], [K.box(0.6, 0.9, 0.5, 0.1), at(0, -0.1, 0)]),
      damper: K.join([K.box(1, 1.1, 0.92, 0.12), at(0, 0.75, 0)]), pad: K.join([K.box(1, 0.34, 0.84, 0.08), at(0, 0.1, 0)]),
      belly: K.sheet((u, v) => [u, 0, (v - 0.5) * 2 * Math.abs(Math.sin(Math.PI * u)) * 0.999 + (v - 0.5) * 0.02], 20, 2, 0.02),
      pedal: K.join([K.box(6.4, 0.5, 1.5, 0.22), at(-1, 0, 0)], [K.lathe([[0.001, -0.25], [1.15, -0.25], [1.3, 0], [1.15, 0.25], [0.001, 0.25]], 24), at(-4, 0, 0)]),
      tray: K.join([K.box(28, 0.7, 25, 0.2), at(0, 0.35, 0)], ...[-1, 1].flatMap(s => [[K.box(28, 2.8, 0.7, 0.2), at(0, 1.8, s * 12.15)], [K.box(0.7, 2.8, 25, 0.2), at(s * 13.65, 1.8, 0)]]), [K.box(27, 1.9, 0.4, 0.1), at(0, 1.4, 0)], ...[-1, 0, 1].map(i => [K.box(0.4, 1.9, 24, 0.1), at(i * 6.8, 1.4, 0)])),
      lining: K.box(27, 0.2, 24, 0.05), stem: K.join([K.lathe([[6.4, 0], [6.4, 0.5], [5.6, 1.1], [1.5, 2], [1, 3.4], [0.85, 12], [1.2, 20], [3.6, 22.8], [3.6, 23.6], [0.001, 23.6]], 36), at(0, 0, 0)]),
      // what one lays on the strings, each about the place where it touches them
      bolt: K.join([hex(0.72, 1.3, 1.95)], [K.lathe([[0.001, -1.8], [0.24, -1.8], [0.3, -1.6], ...Array.from({ length: 22 }, (_, i) => [i % 2 ? 0.3 : 0.24, -1.5 + i * 0.13]), [0.3, 1.4]], 12)]),
      screw: K.join([K.lathe([[0.16, 1.3], [0.3, 1.45], [0.62, 1.75], [0.62, 1.86], [0.1, 1.86], [0.001, 1.74]], 20)], [K.lathe([[0.001, -1.9], ...Array.from({ length: 26 }, (_, i) => [i % 2 ? 0.2 : 0.14, -1.7 + i * 0.12])], 10)]), nut: K.lathe([[0.22, 0], [0.5, 0], [0.5, 0.42], [0.22, 0.42], [0.22, 0]], 6),
      eraser: K.join([K.box(2.4, 2.6, 0.95, 0.22), at(0, 0.5, 0)]), sleeve: K.join([K.box(1.5, 1.7, 1.04, 0.12), at(0, 1.1, 0)]),
      felt: K.sheet((u, v) => [(v - 0.5) * 2.4, 0.12 + 0.26 * Math.cos((u - 0.5) * 5 * 2 * Math.PI), (u - 0.5) * 7.4], 60, 3, 0.34),
      coin: K.lathe([[0.001, 0], [1.1, 0], [1.18, 0.04], [1.18, 0.17], [1.1, 0.21], [1, 0.21], [0.96, 0.17], [0.001, 0.17]], 40),
      paper: K.sheet((u, v) => [(v - 0.5) * 4.6, 0.05 + 0.55 * Math.pow(Math.abs(u - 0.5) * 2, 3) + 0.12 * Math.sin(v * 5) * (u - 0.5), (u - 0.5) * 6.2], 20, 10, 0.05),
      chain: K.join(...Array.from({ length: 9 }, (_, i) => [link, M(at(Math.sin(i * 1.1) * 0.35, 0.18, (i - 4) * 0.72), M(K.turn(Math.sin(i * 1.7) * 0.5), K.tip(i % 2 ? 1.32 : 0.2)))])),
      ball: K.lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a) * 1.95), 1.95 + Math.sin(a) * 1.95]; }), 32),
    };
  },
  /** one of them, lying at 0 0 0 or standing so */
  put(P, what, o) {
    const B = 'blue'; // (all that a hand can take is blue)
    P.in(o, () => {
      if (what === 'bolt') P.part('bolt', 'enamel', B); else if (what === 'screw') { P.part('screw', 'enamel', B); P.part('nut', 'metal', 'brass', { y: 0.25 + (o.jump || 0) }); }
      else if (what === 'eraser') { P.part('eraser', 'rubber', 'cream'); P.part('sleeve', 'paper', B); } else if (what === 'felt') P.part('felt', 'felt', B);
      else if (what === 'coin') P.part('coin', 'enamel', B); else if (what === 'paper') P.part('paper', 'paper', [0.20, 0.32, 0.58]); else if (what === 'chain') P.part('chain', 'enamel', B); else P.part('ball', 'enamel', B);
    });
  },
  draw(P, t) {
    const q = t.keep, ease = (k, to, rate) => { const was = q[k] ?? to; return (q[k] = was + (to - was) * Math.min(1, t.dt * rate)); };
    P.part('case', 'enamel', [0.012, 0.012, 0.014]); P.part('casters', 'metal', 'brass'); P.part('inside', 'wood', [0.30, 0.13, 0.055]); P.part('board', 'wood', [0.40, 0.215, 0.085]); P.part('plate', 'metal', [0.86, 0.60, 0.25]);
    P.part('bridge', 'wood', [0.26, 0.14, 0.07]); P.part('hitch', 'steel', 'steel'); P.part('pins', 'steel', 'steel'); P.part('wound', 'metal', 'copper'); P.part('plain', 'steel', 'steel'); P.part('cloth', 'felt', [0.42, 0.02, 0.03], { x: BACK + 0.3, y: LAP + 0.35 });
    for (let i = 0; i < KEYS; ++i) {
      const k = LOW + i, raw = t.more(i), down = !!(raw & 64), up = !!(raw & 128), swing = raw & 63, x = HEAD + long(k), z = across(k);
      const dip = ease('k' + i, down ? 1 : 0, 26), off = ease('d' + i, up ? 1 : 0, 22), wide_ = ease('w' + i, swing / 63, swing / 63 > (q['w' + i] || 0) ? 40 : 14);
      if (swing > (q['s' + i] || 0) + 2 && down) q['h' + i] = 1; q['s' + i] = swing; const kick = (q['h' + i] = Math.max(0, (q['h' + i] || 0) - t.dt * 7)), rise = kick > 0.55 ? 1 : down ? 0.45 : kick;
      P.part(isBlack(k) ? 'black' : 'white', isBlack(k) ? 'dark' : 'enamel', isBlack(k) ? [0.02, 0.02, 0.023] : [0.70, 0.665, 0.575], { x: HINGE, y: LAP, z: keyAt(k), tip: dip * 0.05 });
      P.part('hammer', 'felt', [0.74, 0.69, 0.58], { x: hit(k), y: OVER - 3.3 + rise * 1.25, z }); P.part('shank', 'wood', [0.58, 0.38, 0.2], { x: hit(k), y: OVER - 3.4 + rise * 1.25, z, tip: -rise * 0.12 });
      const l = 1.7 + long(k) * 0.035; P.part('damper', 'dark', [0.02, 0.02, 0.023], { x: damps(k) + l / 2, y: OVER + 0.05 + off * 0.75, z, size: [l, 1, 1] }); P.part('pad', 'felt', [0.72, 0.68, 0.58], { x: damps(k) + l / 2, y: OVER + 0.05 + off * 0.75, z, size: [l, 1, 1] });
      if (wide_ < 0.012) continue; const w = 0.5 * Math.pow(wide_, 0.6), n = strings(k), fine = wound(k) ? 0.11 : 0.06;
      for (let s = 0; s < n; ++s) P.part('belly', 'string', wound(k) ? 'copper' : 'steel', { x: HEAD, y: OVER + 0.06 + s * 0.012, z: z + (s - (n - 1) / 2) * 0.3, size: [x - HEAD, 1, w], glow: 0.25 + 1.5 * Math.min(1, wide_ * 1.6), how: [Math.min(1, 1.6 * fine / w)] });
    }
    const loft = i => t.more(KEYS + i) / 20;
    t.lies.forEach(([what, k, a], i) => { const h = ease('o' + i, loft(i), 30), free = what === 'coin' || what === 'paper' || what === 'chain' || what === 'ball'; this.put(P, what, { x: HEAD + long(k) * a / 100, y: OVER + 0.06 + (free ? Math.min(3, h) : 0), z: across(k) + (what === 'bolt' ? 0.15 : 0), turn: what === 'coin' ? 0.4 : what === 'bolt' ? k : 0, roll: free ? Math.min(0.12, h * 0.1) : what === 'eraser' ? 0.05 : 0.03, jump: Math.min(1, h) }); });
    // the tray, with one of each in it
    P.in({ x: TRAY[0], z: TRAY[1] }, () => P.part('stem', 'dark', [0.03, 0.03, 0.034])); P.in({ x: TRAY[0], y: SHELF, z: TRAY[1] }, () => { P.part('tray', 'wood', [0.24, 0.115, 0.05]); P.part('lining', 'felt', [0.16, 0.15, 0.14], { y: 0.72 }); });
    OBJECTS.forEach((what, i) => { const [x, z] = bay(i), lie = what === 'bolt' || what === 'screw'; this.put(P, what, { x, z, y: SHELF + 0.85 + (what === 'eraser' ? 0.8 : lie ? 0.7 : 0.1), turn: what === 'paper' ? 1.57 : what === 'felt' ? 1.75 : 0.5 + i * 0.7, roll: lie ? Math.PI / 2 : 0, jump: 0 }); });
    const foot = [ease('ps', t.at('SOFT') / 100, 20), ease('pp', t.at('PEDAL') / 100, 20)]; [-3.2, 3.2].forEach((z, i) => P.part('pedal', 'enamel', 'blue', { x: -57, y: 2.6, z, tip: foot[i] * 0.22 }));
    P.light(-6, OVER + 5, -4, 40, 'sound', t.loud * 0.22);
  },
  /** what is under a finger: up(h) is where it is, h over the floor */
  touch(up, t, only) {
    const on = () => { const s = up(OVER); if (!s) return null; const near = 60 + s[1] / APART, k = Math.round(near), along = (s[0] - HEAD) / long(k) * 100; return k >= LOW && k < LOW + KEYS && along > 1 && along < 101 ? { is: 'string', key: k, near, along } : null; };
    if (only === 'strings') return on();
    const o = up(OVER + 0.6);
    if (o) { let best = null, d = 2.4; t.lies.forEach(([, k, a], i) => { const l = Math.hypot(o[0] - HEAD - long(k) * a / 100, (o[1] - across(k)) * 1.1); if (l < d) { d = l; best = i; } }); if (best != null) return { is: 'lies', one: best }; }
    const b = up(SHELF + 1.4); if (b && Math.abs(b[0] - TRAY[0]) < 14 && Math.abs(b[1] - TRAY[1]) < 12.5) return { is: 'tray', what: OBJECTS[clamp(Math.floor((b[0] - TRAY[0] + 13.6) / 6.8), 0, 3) + (b[1] > TRAY[1] ? 4 : 0)] };
    const f = up(2.6); if (f && f[0] < -59 && f[0] > -66 && Math.abs(Math.abs(f[1]) - 3.2) < 2.2) return { is: 'pedal', key: f[1] < 0 ? 'SOFT' : 'PEDAL' };
    const high = up(LAP + 1.2), low = up(LAP); // (a black key is higher than a white one)
    if (high && high[0] > BACK - 9.2 && high[0] < BACK) for (const k of all) if (isBlack(k) && Math.abs(high[1] - keyAt(k)) < 0.72) return { is: 'key', key: k, how: clamp((BACK - high[0]) / 9, 0, 1) };
    if (low && low[0] > FRONT - 1 && low[0] < BACK) { let best = LOW, d = 9; for (const k of all) if (!isBlack(k) && Math.abs(low[1] - keyAt(k)) < d) { d = Math.abs(low[1] - keyAt(k)); best = k; } if (d < 1.6) return { is: 'key', key: best, how: clamp((BACK - low[0]) / 15, 0, 1) }; }
    return on();
  },
});
})();
