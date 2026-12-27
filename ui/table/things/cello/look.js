// The cello as it is drawn, from curves: on its spike and held at the neck, an arm with two joints that draws the bow, and a sled of four rubber
// fingers behind the fingerboard. Where the bow, the finger and the strings are is the engine's (src/stellate88/table/Cello.h). What a hand can
// move is blue.
(function () {
'use strict';
const PI = Math.PI, LOW = 12, TALL = 75, BRIDGE = 41, NUT = 110, FRONT = 5, VARNISH = [0.30, 0.075, 0.022], DARK = [0.10, 0.028, 0.012], EBONY = [0.035, 0.03, 0.03], SHOULDER = [52, 96, -1], PEGS = ['PEGC', 'PEGG', 'PEGD', 'PEGA'], MIDDLE = 35, BACK = -7;
const ease = (a, b, f) => a + (b - a) * (0.5 - 0.5 * Math.cos(PI * Math.max(0, Math.min(1, f))));
/** half as wide as it is, so far up: two bouts and a waist with corners */
const wide = f => 1.044 * (f < 0.2 ? 21.5 * Math.pow(Math.max(0, 1 - Math.pow(1 - f / 0.2, 2.4)), 0.48) : f < 0.40 ? ease(21.5, 17, (f - 0.2) / 0.2) : f < 0.44 ? 17 - (f - 0.40) / 0.04 * 3.6 : f < 0.52 ? ease(13.4, 11.6, (f - 0.44) / 0.08) : f < 0.60 ? ease(11.6, 12.6, (f - 0.52) / 0.08) : f < 0.635 ? 12.6 + (f - 0.60) / 0.035 * 2.4 : f < 0.8 ? ease(15, 17, (f - 0.635) / 0.165) : 17 * Math.pow(Math.max(0, 1 - Math.pow((f - 0.8) / 0.2, 2.4)), 0.5));
const arch = (f, v) => 2.4 * Math.pow(Math.max(0, 1 - v * v), 0.8) * Math.pow(Math.max(0, Math.sin(PI * f)), 0.55);
const across = i => (i - 1.5), atBridge = i => [across(i) * 1.6, BRIDGE, FRONT + 9.6 - Math.abs(across(i)) * 0.5], atNut = i => [across(i) * 0.75, NUT, 5.9 - Math.abs(across(i)) * 0.1], on = (i, f) => atNut(i).map((v, k) => v + (atBridge(i)[k] - v) * f);
const lies = f => on(1.5, f), front = f => { const y = LOW + TALL * (1 - f); return [0, y, FRONT + arch(1 - f, 0)]; };
const beam = (P, name, material, colour, a, b, how) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[1]); P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], flat), size: [1, l, 1], how })); };
const place = t => 0.06 + 0.0022 * (t.told.length ? t.v('PLACE') : t.v('PLACE'));
const string = t => (t.told.length ? t.told[0] : 1), lean = t => -(string(t) - 1.5) * 0.17, bowAt = t => { const s = on(string(t), 1 - place(t)), y = s[1], over = t.told.length ? (1 - t.eased(3)) * 3 : 3; return [s[0] - (t.told.length ? t.eased(2) : 0) * Math.cos(lean(t)), y, s[2] + 0.5 + over - (t.told.length ? t.eased(2) : 0) * Math.sin(lean(t))]; };
const frog = t => { const c = bowAt(t), a = lean(t); return [c[0] + Math.cos(a) * MIDDLE, c[1], c[2] + Math.sin(a) * MIDDLE + 0.6]; };
S88TableLook('cello', {
  ends: { in: [[-10, 116, -3]], out: [[6, 14, 0]] }, front: true,
  shapes(K) {
    const plate = (z, s, y = f => LOW + TALL * f) => K.sheet((u, v) => { const w = v * 2 - 1; return [w * (wide(u) + 0.35), y(u), z + s * arch(u, w)]; }, 96, 20, 0.3);
    const side = s => K.sheet((u, v) => [s * wide(u), LOW + TALL * u, BACK + 0.1 + (FRONT - BACK - 0.2) * v], 110, 2, 0.24), rod = (r, n = 10) => K.lathe([[r, 0], [r, 1]], n);
    const f = s => { const list = []; for (let i = 0; i <= 26; ++i) { const u = i / 26, a = (u - 0.5) * 2, y = BRIDGE + a * 7.4, x = s * (7.6 + 1.7 * a * -1 + 1.0 * Math.sin(a * PI)); list.push([x, y, FRONT + arch((y - LOW) / TALL, x / wide((y - LOW) / TALL)) + 0.12]); } return [[K.tube(list, 0.42, 8)], [K.lathe([[0.85, 0], [0.85, 0.1], [0.001, 0.1]], 18), K.mul(K.at(...list[0].map((v, k) => v + (k === 2 ? 0.05 : 0))), K.roll(PI / 2))], [K.lathe([[0.7, 0], [0.7, 0.1], [0.001, 0.1]], 18), K.mul(K.at(...list[26].map((v, k) => v + (k === 2 ? 0.05 : 0))), K.roll(PI / 2))]]; };
    const scroll = Array.from({ length: 34 }, (_, i) => { const a = i / 33 * PI * 3.2, r = 2.9 * (1 - i / 38); return [0, 121 + Math.sin(a + 0.4) * r, 0.6 - Math.cos(a + 0.4) * r]; });
    return {
      foot: K.join([K.lathe([[0.001, 0], [15, 0], [15.4, 0.5], [15.4, 1.6], [15, 2], [0.001, 2]], 60)]), spike: K.lathe([[0.001, 1.8], [0.35, 3], [0.35, 12], [1.6, 12], [1.6, 13.5]], 16), post: K.join([K.lathe([[0.9, 2], [0.9, 89]], 18), K.at(0, 0, -13)], [K.box(1.4, 1.4, 12, 0.3), K.at(0, 88, -8)], [K.lathe([[2.4, -0.9], [2.9, -0.7], [2.9, 0.7], [2.4, 0.9]], 28), K.at(0, 88, 1.2)]),
      top: plate(FRONT, 1), back: plate(BACK, -1), ribs: K.join([side(1)], [side(-1)]), holes: K.join(...f(1), ...f(-1)),
      neck: K.join([K.lathe([[1.5, 84], [1.45, 108], [1.3, 118]], 20), K.at(0, 0, 0.6)], [K.box(4.4, 5, 7, 0.8), K.at(0, 86, 1)], [K.box(3.4, 9, 3.6, 0.6), K.at(0, 114.5, 0.8)]), scroll: K.join([K.tube(scroll, 1.05, 12)], [K.lathe([[0.001, -1.7], [1.5, -1.5], [1.5, 1.5], [0.001, 1.7]], 24), K.mul(K.at(0, 121, 0.6), K.tip(PI / 2))]),
      board: K.sheet((u, v) => { const w = v * 2 - 1, y = 52 + 58 * u; return [w * (3.1 - 1.3 * u), y, 9.9 - 5.0 * u + (1 - w * w) * 0.5]; }, 12, 8, 1.1), nut: K.join([K.box(3.8, 0.7, 1.6, 0.2), K.at(0, NUT, 5.2)]),
      bridge: K.join([K.sheet((u, v) => { const w = v * 2 - 1; return [w * (4.4 - 1.4 * u), BRIDGE + 0.35 * (1 - u), FRONT + 1.9 + u * (7.6 - 1.3 * w * w)]; }, 10, 10, 0.75)]), tail: K.sheet((u, v) => { const w = v * 2 - 1; return [w * (1.3 + 1.9 * u), 15 + 17 * u, FRONT + 1.6 + 3.6 * u + (1 - w * w) * 0.5]; }, 8, 8, 0.8),
      string: rod(0.11, 8), thin: rod(0.32, 8), arm: rod(0.95, 16), joint: K.join([K.lathe([[0.001, -1.7], [1.8, -1.6], [2, 0], [1.8, 1.6], [0.001, 1.7]], 24), K.roll(PI / 2)]), pillar: K.join([K.lathe([[0.001, 0], [5.6, 0], [5.6, 1.4], [1.3, 1.9], [1.1, SHOULDER[1]], [0.001, SHOULDER[1] + 0.4]], 28), K.at(SHOULDER[0], 0, SHOULDER[2] - 5)], [K.box(1.4, 1.4, 6, 0.3), K.at(SHOULDER[0], SHOULDER[1], SHOULDER[2] - 2.5)]),
      peg: K.join([K.lathe([[0.45, 0], [0.55, 4], [0.9, 4.3], [0.9, 4.9], [0.4, 5.2]], 18), K.tip(-PI / 2)], [K.box(3.2, 0.9, 2.6, 0.4), K.at(6.4, 0, 0)]),
      stick: K.join([K.lathe([[0.42, -MIDDLE], [0.36, MIDDLE - 1]], 14), K.tip(-PI / 2)], [K.box(1.2, 0.8, 2.2, 0.3), K.at(-MIDDLE - 0.2, 0, -0.9)]), hair: K.box(2 * MIDDLE - 4, 0.9, 0.12, 0.03), frog: K.box(4.4, 1.2, 2, 0.3), clasp: K.join([K.lathe([[0.001, -2.4], [1.3, -2.2], [1.5, 0], [1.3, 2.2], [0.001, 2.4]], 22), K.tip(PI / 2)]),
      blade: K.join([K.sheet((u, v) => [(u * 2 - 1) * MIDDLE, 0.06 * Math.sin(u * 9), -(v * (3 + 5 * u))], 24, 3, 0.16)].map(q => q), [K.box(9, 1.6, 8, 0.8), K.at(MIDDLE + 2, 0, -4)]), teeth: K.join(...Array.from({ length: 2 * MIDDLE }, (_, i) => [K.box(0.5, 0.18, 0.7, 0.02), K.at(-MIDDLE + 1 + i, i % 2 ? 0.08 : -0.08, 0.25)])),
      hand: K.join([K.box(3.4, 9.5, 2.4, 0.7), K.at(-4.6, 0, 1)], [K.box(3, 3, 3, 0.8), K.at(-3.4, 0, -1.5)]), finger: K.join([K.tube([[-4.6, 0, 1], [-4.2, 0, 4.4], [-2.4, 0, 5.6], [-0.5, 0, 4.9], [0, 0, 3.7]], 0.62, 12)], [K.lathe(Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + PI * i / 8; return [Math.max(0.001, Math.cos(a) * 0.68), Math.sin(a) * 0.68]; }), 16), K.at(0, 0, 3.7)]),
      mute: K.join([K.box(5.4, 0.9, 2, 0.3)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(-2, 0, -1.4)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(0, 0, -1.4)], [K.box(1.3, 0.8, 1.6, 0.2), K.at(2, 0, -1.4)]),
      pencil: K.join([K.lathe([[0.4, -7], [0.4, 6], [0.05, 7.4]], 6), K.tip(-PI / 2)]), slit: K.box(1, 0.5, 0.3, 0.05), wedge: K.box(1.8, 1.3, 2.4, 0.3), port: K.box(3, 26, 0.3, 0.12), sandy: K.box(2.6, 1, 0.34, 0.05), funnel: K.lathe([[0.7, 0], [0.7, 3], [3, 7], [3.2, 7]], 28), rim: K.lathe([[3, 6.8], [3.4, 6.8], [3.4, 7.3], [3, 7.3]], 28),
    };
  },
  draw(P, t) {
    const told = t.told.length > 9 && !t.still, s = string(t), stop = told ? t.eased(1) : 0, low = told ? t.told[3] : 0, shake = told ? t.eased(8) : 0, bow = Math.round(t.at('BOW') / 50), sings = i => (told ? Math.min(1, t.eased(4 + i)) : 0);
    P.part('foot', 'wood', 'walnut'); P.part('spike', 'metal', 'steel'); P.part('post', 'metal', 'steel'); P.part('pillar', 'metal', 'steel');
    P.in({ y: shake * 0.35 }, () => {
      const hum = [Math.min(0.5, sings(s) * 0.5)];
      P.part('top', 'lacquer', VARNISH, { how: hum }); P.part('back', 'lacquer', DARK); P.part('ribs', 'lacquer', DARK); P.part('holes', 'flat', 'black'); P.part('neck', 'lacquer', DARK); P.part('scroll', 'lacquer', DARK); P.part('board', 'lacquer', EBONY); P.part('nut', 'lacquer', EBONY); P.part('tail', 'lacquer', EBONY); P.part('bridge', 'wood', [0.62, 0.44, 0.24]);
      // ---- the strings: to the nut, or to where a finger holds one down
      const down = f => { const p = on(s, f); return [p[0], p[1], p[2] - 0.55 * (1 - f) - 0.2]; }, at = 1 - Math.pow(2, -stop / 12);
      for (let i = 0; i < 4; ++i) {
        const w = 1 + sings(i) * 4.5 * Math.sin(t.secs * 71 + i), end = i === s && stop > 0.5 && low ? down(at) : atNut(i), b = atBridge(i), wave = sings(i) * 0.34, mid = [(end[0] + b[0]) / 2 + wave * Math.sin(t.secs * 83 + i), (end[1] + b[1]) / 2, (end[2] + b[2]) / 2]; void w;
        beam(P, 'string', 'metal', 'steel', b, mid); beam(P, 'string', 'metal', 'steel', mid, end); if (end !== atNut(i)) beam(P, 'string', 'metal', 'steel', end, atNut(i)); beam(P, 'string', 'metal', 'steel', b, [across(i) * 1.1, 31, FRONT + 5.6]);
        const y = 112 + i * 1.8, d = i % 2 ? 1 : -1; P.in({ x: d * 1.4, y, z: 0.8, turn: d > 0 ? 0 : PI }, () => P.part('peg', 'lacquer', 'blue', { roll: t.v(PEGS[i]) * 0.5 }));
      }
      // ---- the hand
      const y = stop > 0.5 ? down(at) : on(1.5, 0.1), tip_ = stop > 0.5 && low ? 0 : 1; P.in({ y: y[1], z: y[2], turn: -1.3 * Math.max(0, Math.min(1, (94 - y[1]) * 2)), x: y[0] }, () => P.in({ z: -3.3 }, () => { const wide_ = y[1] > 94 ? y[0] : 0; P.part('hand', 'rubber', 'red', { x: -wide_ }); for (let i = 0; i < 4; ++i) P.part('finger', 'rubber', 'red', { y: 5.7 - i * 1.9 - 3.8, z: i === 2 ? tip_ * 0.9 : 1.2, x: i === 2 ? 0 : -0.4, size: [1 + wide_ / 4.6, 1, 1] }); })); // (the hand is behind the neck, and where the body begins, over it)
      P.part('mute', 'rubber', 'blue', t.at('MUTE') > 50 ? { y: BRIDGE + 0.1, z: FRONT + 10.2 } : { y: BRIDGE - 5.5, z: FRONT + 8.7 });
      // ---- what hands have done to it
      let sand = 0; for (const [what, much, where] of t.lies) {
        if (what === 'pencil') { const p = lies(where / 100); P.part('pencil', 'lacquer', 'blue', { x: 0, y: p[1], z: p[2] + 0.35, tip: 0.05, size: [1, 0.6 + much / 30, 0.6 + much / 30] }); }
        else if (what === 'cut') { const p = front(where / 100), w = Math.min(much, 2 * wide(1 - where / 100)); for (let i = 0; i < 9; ++i) { const x = (i - 4) / 9 * w, u = 1 - where / 100; P.part('slit', 'flat', 'black', { x, y: p[1], z: FRONT + arch(u, x / (wide(u) || 1)) + 0.1, size: [w / 9 + 0.1, 1, 1] }); } P.part('wedge', 'wood', 'blue', { y: p[1], z: p[2] + 0.9 }); }
        else sand += much;
      }
      if (sand) { const h = Math.min(25, sand), y0 = LOW + 5; P.part('port', 'glass', [0.85, 0.92, 0.95], { x: 14.6, y: y0 + 13, z: FRONT + 1.4 }); P.part('sandy', 'felt', [0.62, 0.47, 0.25], { x: 14.6, y: y0 + h / 2, z: FRONT + 1.3, size: [1, h, 1] }); P.in({ x: 8, y: BRIDGE + 5, z: FRONT + 1.6, roll: 0.5 }, () => { P.part('funnel', 'metal', 'brass'); P.part('rim', 'rubber', 'blue'); }); }
    });
    // ---- the arm and what it draws
    const c = bowAt(t), a = lean(t), F = frog(t), S = SHOULDER, d = [F[0] - S[0], F[1] - S[1], F[2] - S[2]], l = Math.min(75.8, Math.hypot(...d)), A = 38, h = Math.sqrt(Math.max(0, A * A - l * l / 4)), E = [S[0] + d[0] / 2 + h * 0.92, S[1] + d[1] / 2 + h * 0.2, S[2] + d[2] / 2 + h * 0.34];
    P.in({ x: c[0], y: c[1], z: c[2], turn: a }, () => {
      if (bow === 2) { P.part('blade', 'metal', 'steel', { z: 0.5, roll: PI }); P.part('teeth', 'metal', 'steel', { z: 0.1 }); }
      else { P.part('stick', 'lacquer', DARK, { z: bow ? 0.4 : 2.1 }); if (!bow) P.part('hair', 'paper', 'paper', { x: 1 }); P.part('frog', 'lacquer', EBONY, { x: MIDDLE - 3, z: bow ? 1.4 : 1.1 }); }
    });
    P.part('clasp', 'rubber', 'blue', { x: F[0], y: F[1], z: F[2] + 1 }); beam(P, 'arm', 'metal', 'steel', S, E); beam(P, 'arm', 'metal', 'steel', E, [F[0], F[1], F[2] + 1]); P.part('joint', 'rubber', 'black', { x: E[0], y: E[1], z: E[2] }); P.part('joint', 'rubber', 'blue', { x: S[0], y: S[1], z: S[2] });
    P.light(0, BRIDGE, 26, 40, 'sound', told ? Math.min(0.4, t.told[9] * 0.5) : 0);
  },
  /** what a hand can take hold of: the bow's end, the arm's shoulder (what it holds), the pegs, the mute, the body, and what lies on it */
  grips(t) {
    const F = frog(t), list = [{ dial: 'PLACE', at: [F[0], F[1], F[2] + 1], by: [0, 15.2, 0] }, { dial: 'BOW', tap: true, at: SHOULDER }, { dial: 'MUTE', tap: true, at: [0, t.at('MUTE') > 50 ? BRIDGE : BRIDGE - 5.5, FRONT + 9.5] }];
    PEGS.forEach((dial, i) => list.push({ dial, at: [(i % 2 ? 1 : -1) * 7.8, 112 + i * 1.8, 0.8], by: [0, 16, 0], r: 20 }));
    list.push({ part: 0, along: 0.2, at: [-12, LOW + 14, FRONT + 1], r: 30 });
    t.lies.forEach((q, i) => list.push(q[0] === 'sand' ? { lies: i, at: [8, BRIDGE + 11, FRONT + 5], way: () => [8, BRIDGE + 11, FRONT + 5] } : { lies: i, at: (q[0] === 'cut' ? front : lies)(q[2] / 100), way: f => (q[0] === 'cut' ? front : lies)(f / 100) }));
    return list;
  },
});
})();
