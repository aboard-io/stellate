// The guitar as it is drawn, from curves: on a stand, six rubber fingertips on a rail over its strings, and two rails along its neck with a finger
// for each string. Where they are is the engine's (src/stellate88/table/Guitar.h). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, LOW = 7, TALL = 49, BRIDGE = 23, SCALE = 65, NUT = BRIDGE + SCALE, FRONT = 4.6, HOLE = 39, TOP = [0.62, 0.36, 0.13], ROSE = [0.12, 0.035, 0.018], EBONY = [0.035, 0.03, 0.03], PEGS = ['PEG1', 'PEG2', 'PEG3', 'PEG4', 'PEG5', 'PEG6'];
const ease = (a, b, f) => a + (b - a) * (0.5 - 0.5 * Math.cos(PI * Math.max(0, Math.min(1, f))));
const wide = f => (f < 0.28 ? 18.5 * Math.pow(Math.max(0, 1 - Math.pow(1 - f / 0.28, 2.3)), 0.5) : f < 0.6 ? ease(18.5, 12, (f - 0.28) / 0.32) : f < 0.78 ? ease(12, 14, (f - 0.6) / 0.18) : 14 * Math.pow(Math.max(0, 1 - Math.pow((f - 0.78) / 0.22, 2.4)), 0.5));
const fretAt = n => BRIDGE + SCALE * Math.pow(2, -n / 12), across = (i, y) => (i - 2.5) * (1.16 - 0.3 * (y - BRIDGE) / SCALE), over = y => FRONT + 1.25 - 0.1 * (y - BRIDGE) / SCALE, lies = f => { const y = NUT - SCALE * f; return [0, y, over(y)]; }, front = f => [0, LOW + TALL * (1 - f), FRONT + 0.2];
const beam = (P, name, material, colour, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [1, l, 1] })); };
const placeAt = t => BRIDGE + 13.28 * Math.pow(2, (t.v('PLACE') / 100 - 0.5) * 2.4), capo = t => Math.round(t.at('CAPO') / 100 * 9), capoAt = t => { const n = capo(t); return n ? fretAt(n) + 0.9 : NUT + 3.4; }, peg = i => [(i < 3 ? -1 : 1) * 5.2, NUT + 5.6 + (i < 3 ? 2 - i : i - 3) * -1 * -3.6, 0.6];
S88TableLook('guitar', {
  ends: { in: [[-8, 98, -3]], out: [[8, 9, 0]] }, front: true,
  shapes(K) {
    const face = (z, rim) => K.sheet((u, v) => { const w = v * 2 - 1; return [w * (wide(u) + 0.15), LOW + TALL * u, z]; }, 96, 12, rim), side = s => K.sheet((u, v) => [s * wide(u), LOW + TALL * u, -FRONT + 2 * FRONT * v], 100, 2, 0.24);
    const edge = [1, -1].map(s => [K.tube(Array.from({ length: 81 }, (_, i) => [s * wide(i / 80), LOW + TALL * i / 80, FRONT + 0.05]), 0.24, 6)]), flat = r => K.roll(PI / 2), disc = r => K.join([K.lathe([[r, 0], [r, 0.06], [0.001, 0.07]], 48), flat(r)]);
    const frets = Array.from({ length: 19 }, (_, i) => [K.box(5.6 + 0.02 * i, 0.16, 0.2, 0.04), K.at(0, fretAt(i + 1), FRONT + 0.86)]);
    return {
      base: K.join([K.box(30, 1.4, 20, 0.5), K.at(0, 0.7, -2)], [K.box(1.8, 94, 1.8, 0.4), K.at(0, 47, -10)], [K.box(1.8, 1.8, 9, 0.4), K.at(0, 90, -6)], ...[-1, 1].map(s => [K.box(2, 2, 13, 0.6), K.at(s * 9, 6.4, -3)]), ...[-1, 1].map(s => [K.box(1.6, 6, 1.6, 0.4), K.at(s * 9, 3.4, -8)])),
      top: face(FRONT, 0.24), back: face(-FRONT, 0.24), ribs: K.join([side(1)], [side(-1)]), edge: K.join(...edge), rose: K.join([K.lathe([[4.3, 0.0], [5.4, 0.0], [5.4, 0.16], [4.3, 0.16]], 60), K.mul(K.at(0, HOLE, FRONT + 0.05), flat())]), hole: K.join([disc(4.25), K.at(0, HOLE, FRONT + 0.14)]),
      bridge: K.join([K.box(17, 2.6, 0.9, 0.25), K.at(0, BRIDGE - 0.5, FRONT + 0.5)], [K.box(7.6, 0.35, 0.5, 0.05), K.at(0, BRIDGE, FRONT + 1.05)]), neck: K.join([K.sheet((u, v) => { const a = PI * v; return [Math.cos(a) * (2.9 - 0.3 * u), 53 + 36 * u, FRONT - 0.2 - Math.sin(a) * 2.2]; }, 6, 14, 0.3)], [K.box(5.4, 4, 6.5, 0.8), K.at(0, 55, 1)], [K.box(7.2, 19, 1.7, 0.5), K.mul(K.at(0, NUT + 9.6, FRONT - 2.4), K.roll(-0.16))]),
      board: K.join([K.box(5.7, NUT - HOLE - 5, 0.8, 0.1), K.at(0, (NUT + HOLE + 5) / 2, FRONT + 0.4)]), frets: K.join(...frets), nut: K.join([K.box(5.6, 0.5, 1.2, 0.1), K.at(0, NUT + 0.2, FRONT + 0.6)]),
      string: K.lathe([[0.055, 0], [0.055, 1]], 7), wound: K.lathe([[0.09, 0], [0.09, 1]], 7), peg: K.join([K.lathe([[0.35, -2.2], [0.35, 0.8]], 12), K.tip(-PI / 2)], [K.box(1.5, 1.6, 2.2, 0.4), K.at(1.4, 0, 0)]), post: K.join([K.lathe([[0.4, 0], [0.4, 1.7], [0.001, 1.8]], 14), K.roll(PI / 2)]),
      rail: K.join([K.box(16, 1.3, 1.3, 0.3)], ...[-1, 1].map(s => [K.box(1, 1, 9, 0.2), K.at(s * 7.8, 0, -4)])), tip: K.join([K.lathe([[0.001, -0.9], [0.38, -0.8], [0.52, -0.2], [0.5, 1.6], [0.3, 1.8]], 18), K.roll(PI / 2)]), runs: K.join(...[-1, 1].flatMap(s => [[K.lathe([[0.4, 53], [0.4, 89]], 12), K.at(s * 5.3, 0, 1.8)], [K.box(2.6, 0.9, 0.9, 0.2), K.at(s * 4.4, 88.4, 1.8)], [K.box(2.6, 0.9, 0.9, 0.2), K.at(s * 4.4, 54, 1.8)]])), knob: K.join([K.lathe([[0.001, -1.4], [1.0, -1.3], [1.1, 0], [1.0, 1.3], [0.001, 1.4]], 22), K.tip(PI / 2)]),
      sleeve: K.lathe([[0.4, -0.7], [0.85, -0.6], [0.85, 0.6], [0.4, 0.7]], 18), arm: K.lathe([[0.3, 0], [0.3, 1]], 10), cap: K.lathe(Array.from({ length: 11 }, (_, i) => { const a = -PI / 2 + PI * i / 10; return [Math.max(0.001, Math.cos(a) * 0.5), Math.sin(a) * 0.6]; }), 16),
      capo: K.join([K.box(7.4, 1.1, 1, 0.35), K.at(0, 0, 0.9)], [K.box(1, 1.1, 5, 0.3), K.at(3.7, 0, -1.4)], [K.box(6, 1, 0.9, 0.3), K.at(1, 0, -3.6)]),
      screw: K.join([K.lathe([[0.001, -1.8], [0.2, -1.4], [0.2, 0.9], [0.6, 1.1], [0.6, 1.5], [0.001, 1.6]], 16), K.roll(PI / 2)], ...[0, 1, 2, 3].map(i => [K.lathe([[0.2, 0], [0.32, 0.08], [0.2, 0.16]], 12), K.mul(K.at(0, 0, -1.1 + i * 0.4), K.roll(PI / 2))])), cloth: K.box(8, 1, 0.8, 0.3), dark: disc(1), oring: K.join([K.lathe([[0.94, 0], [1.1, 0], [1.1, 0.24], [0.94, 0.24]], 40), flat()]), brick: K.box(6, 2.2, 2.6, 0.18), band: K.box(1.4, 2.3, 2.7, 0.1),
    };
  },
  draw(P, t) {
    const told = t.told.length > 11 && !t.still, k = t.keep; k.s ||= PEGS.map(() => ({ plucks: null, flick: 0, way: 1, fret: 0, on: 0 }));
    P.part('base', 'wood', 'walnut'); P.part('back', 'lacquer', ROSE); P.part('ribs', 'lacquer', ROSE); P.part('top', 'wood', TOP); P.part('edge', 'lacquer', ROSE); P.part('rose', 'lacquer', ROSE); P.part('hole', 'flat', 'black'); P.part('bridge', 'lacquer', ROSE); P.part('neck', 'lacquer', [0.22, 0.09, 0.035]); P.part('board', 'lacquer', EBONY); P.part('frets', 'metal', 'steel'); P.part('nut', 'paper', 'paper'); P.part('runs', 'metal', 'steel');
    const y0 = placeAt(t), at = capo(t); let sum = 0;
    for (let i = 0; i < 6; ++i) {
      const q = k.s[i], raw = t.told.length > 11 ? t.told[i] : 0, held = raw % 32, plucks = Math.floor(raw / 32), swing = told ? t.told[6 + i] : 0; sum += swing;
      if (plucks !== q.plucks) { if (q.plucks != null) { q.flick = 1; q.way = -q.way; } q.plucks = plucks; } q.flick *= Math.exp(-t.dt * 9);
      if (held > 1) q.fret += (held - 1 - q.fret) * Math.min(1, t.dt * 40); q.on += ((held > 1 && held - 1 > at ? 1 : 0) - q.on) * Math.min(1, t.dt * 30);
      const name = i < 3 ? 'wound' : 'string', colour = i < 3 ? 'copper' : 'cream', b = [across(i, BRIDGE), BRIDGE, over(BRIDGE)], stop = held > 1 ? held - 1 : at, y = stop ? fretAt(stop) : NUT, e = [across(i, y), y, over(y) - (stop ? 0.35 : 0)], m = [(b[0] + e[0]) / 2 + Math.min(0.42, swing * 1.4) * Math.sin(t.secs * 77 + i), (b[1] + e[1]) / 2, (b[2] + e[2]) / 2];
      beam(P, name, i < 3 ? 'metal' : 'enamel', colour, b, m); beam(P, name, i < 3 ? 'metal' : 'enamel', colour, m, e); if (stop) beam(P, name, i < 3 ? 'metal' : 'enamel', colour, e, [across(i, NUT), NUT, over(NUT)]);
      const p = peg(i); beam(P, name, i < 3 ? 'metal' : 'enamel', colour, [across(i, NUT), NUT, over(NUT)], [p[0] * 0.46, p[1], FRONT + 0.75 - (p[1] - NUT) * 0.16]); P.part('post', 'metal', 'steel', { x: p[0] * 0.46, y: p[1], z: FRONT - 0.7 - (p[1] - NUT) * 0.16 });
      P.in({ x: p[0], y: p[1], z: FRONT - 2.6 - (p[1] - NUT) * 0.16, turn: i < 3 ? PI : 0 }, () => P.part('peg', 'lacquer', 'blue', { roll: t.v(PEGS[i]) * 0.6 }));
      // the finger that plucks it, and the one that stops it
      P.part('tip', 'rubber', 'red', { x: across(i, y0) + q.way * (0.5 - q.flick * 0.9), y: y0, z: over(y0) + 0.9 + q.flick * 0.8 });
      const f = fretAt(Math.max(1, q.fret)) + 0.8, s = i < 3 ? -1 : 1, z = over(f) + 0.35 + (1 - q.on) * 1.6, slot = f + (i % 3 - 1) * 0.25; P.part('sleeve', 'metal', 'brass', { x: s * 5.3, y: slot, z: 1.8 }); beam(P, 'arm', 'metal', 'steel', [s * 5.3, slot, 1.8], [s * 5, slot, z + 0.8]); beam(P, 'arm', 'metal', 'steel', [s * 5, slot, z + 0.8], [across(i, f), f, z + 0.3]); P.part('cap', 'rubber', 'red', { x: across(i, f), y: f, z });
    }
    P.in({ y: y0, z: FRONT + 4.9 }, () => { P.part('rail', 'wood', 'beech'); P.part('knob', 'rubber', 'blue', { x: 9.4 }); });
    P.part('capo', 'rubber', 'blue', { y: capoAt(t), z: at ? over(NUT) - 0.4 : FRONT - 0.7 });
    let bricks = 0; for (const [what, much, where] of t.lies) {
      if (what === 'screw') { const p = lies(where / 100); for (const x of [-1, 1]) P.part('screw', 'metal', 'blue', { x: across(2.5 + x, p[1]) + 0.05, y: p[1], z: p[2] + 0.5, size: 0.7 + much / 9 }); }
      else if (what === 'cloth') { const p = lies(where / 100); P.part('cloth', 'felt', 'blue', { y: p[1], z: p[2] - 0.45, size: [1, Math.max(0.5, much / 10), 0.8] }); }
      else if (what === 'hole') { const p = front(where / 100), r = Math.min(much / 20, wide(1 - where / 100) * 0.9); P.part('dark', 'flat', 'black', { x: -7, y: p[1], z: p[2], size: [r, r, 1] }); P.part('oring', 'rubber', 'blue', { x: -7, y: p[1], z: p[2] - 0.05, size: [r, r, 1] }); }
      else bricks += Math.round(much);
    }
    for (let i = 0; i < Math.min(7, bricks); ++i) P.in({ x: (i % 2 ? 0.7 : -0.7) * 0.6, y: HOLE - 3 + (i % 3) * 2.35, z: FRONT - 1.3 + 0.3 * (i % 2) - (i > 2 ? 3 : 0) }, () => { P.part('brick', 'paper', [0.40, 0.11, 0.06]); if (i === 0) P.part('band', 'rubber', 'blue', { x: 2.2 }); });
    P.light(0, HOLE, 18, 30, 'sound', told ? Math.min(0.4, sum * 0.4) : 0);
  },
  /** what a hand can take hold of: the plucking rail, the capo, the pegs, the box, and what lies on it */
  grips(t) {
    const list = [{ dial: 'PLACE', at: [9.4, placeAt(t), FRONT + 4.9], by: [0, 24.7, 0] }, { dial: 'CAPO', tap: true, at: [0, capoAt(t), FRONT + 1.4] }, { part: 0, along: 0.2, at: [-11, LOW + 11, FRONT], r: 30 }];
    PEGS.forEach((dial, i) => { const p = peg(i); list.push({ dial, at: [p[0] + (i < 3 ? -1.6 : 1.6), p[1], 1], by: [0, 14, 0], r: 18 }); });
    t.lies.forEach((q, i) => { if (q[0] === 'brick') list.push({ lies: i, at: [2, HOLE - 3, FRONT + 1], way: () => [2, HOLE - 3, FRONT + 1] }); else { const way = q[0] === 'hole' ? f => { const p = front(f / 100); return [-7, p[1], p[2]]; } : f => lies(f / 100); list.push({ lies: i, at: way(q[2]), way }); } });
    return list;
  },
});
})();
