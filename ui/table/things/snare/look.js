// The snare drum as it is drawn, from curves: the shell on its stand, two sticks on arms, and what was laid on the skin. Which stick struck, and
// where each coin is over the skin, is the engine's (src/stellate88/table/Snare.h). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, HIGH = 72, DEEP = 14, WIDE = 17.8, LUGS = 8, CHROME = 'steel', SHELL = [0.42, 0.055, 0.035], SKIN = [0.70, 0.68, 0.61], TURN = 2.4;
const beam = (P, name, material, colour, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [1, l, 1] })); };
const reach = t => t.v('PLACE') / 100 * 0.9 * WIDE, lands = (t, s) => [s * (1.6 + reach(t) * 0.75), HIGH + 0.7, 1 + reach(t) * 0.55];
// where a thing lies: on a way of its own from the middle to the rim, so that two do not lie on one another
const lie = (i, f) => { const a = PI + i * TURN * 0.55, r = f / 100 * (WIDE - 2.2); return [Math.cos(a) * r, HIGH + 0.05, -Math.sin(a) * r]; };
S88TableLook('snare', {
  ends: { in: [[-10, 4, -10]], out: [[10, 4, 6]] }, front: true,
  shapes(K) {
    const ball = r => K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, r * Math.cos(a)), r * Math.sin(a)]; }), 22);
    const round = (r, z0, z1, thick) => K.lathe([[r - thick, z0], [r + thick, z0], [r + thick, z1], [r - thick, z1], [r - thick, z0]], 72), lug = [], rod = [];
    for (let i = 0; i < LUGS; ++i) { const a = PI / LUGS + 2 * PI * i / LUGS, x = Math.cos(a), z = Math.sin(a); lug.push([K.box(1.5, 4.4, 1.7, 0.4), K.mul(K.at(x * 18.4, HIGH - 7, z * 18.4), K.turn(-a))]); rod.push([K.lathe([[0.22, 0], [0.22, DEEP - 0.4]], 8), K.at(x * 18.9, HIGH - DEEP + 0.2, z * 18.9)], [K.lathe([[0.42, 0], [0.42, 0.9], [0.001, 0.95]], 8), K.at(x * 18.9, HIGH + 0.3, z * 18.9)]); }
    const leg = [0, 1, 2].flatMap(i => { const a = 0.5 + i * 2 * PI / 3, x = Math.cos(a), z = Math.sin(a); return [[K.tube([[0, 20, 0], [x * 14, 5, z * 14], [x * 20, 1, z * 20]], 0.7, 10)], [ball(1.4), K.at(x * 20, 1.4, z * 20)], [K.tube([[0, 48, 0], [x * 10, 52, z * 10], [x * 18.6, 56.4, z * 18.6], [x * 19.6, 59.6, z * 19.6]], 0.6, 10)]]; });
    return {
      stand: K.join([K.lathe([[1.1, 8], [1.1, 50], [0.7, 50.2]], 20)], ...leg, [K.lathe([[1.9, 18], [1.9, 23]], 20)], [K.lathe([[1.9, 45], [1.9, 49]], 20)]),
      shell: K.lathe([[17.5, HIGH - DEEP + 0.6], [17.5, HIGH - 0.6]], 80), hoops: K.join([round(18.2, HIGH - 1.7, HIGH + 0.55, 0.3)], [round(18.2, HIGH - DEEP, HIGH - DEEP + 1.9, 0.3)]), lugs: K.join(...lug), rods: K.join(...rod),
      skin: K.lathe([[17.9, HIGH - 0.3], [17.6, HIGH], [0.001, HIGH]], 80), wires: K.join(...Array.from({ length: 13 }, (_, i) => [K.box(0.16, 0.16, 27, 0.02), K.at((i - 6) * 0.42, 0, 0)]), [K.box(6, 0.3, 1.4, 0.1), K.at(0, 0, 13.6)], [K.box(6, 0.3, 1.4, 0.1), K.at(0, 0, -13.6)]),
      lever: K.join([K.box(1.4, 4.8, 0.8, 0.3), K.at(0, 2, 0)], [K.lathe([[0.7, -0.6], [0.7, 0.6]], 16), K.roll(PI / 2)]), key: K.join([K.box(0.9, 1.6, 0.9, 0.2), K.at(0, 0.8, 0)], [K.box(3.4, 1, 0.7, 0.3), K.at(0, 2, 0)]),
      post: K.join([K.lathe([[0.8, 1.4], [0.8, 86]], 14)], [K.lathe([[7, 0], [7, 0.8], [2, 1.5], [0.001, 1.5]], 36)], [K.box(2.6, 2.6, 2.6, 0.5), K.at(0, 82, 0)]), stick: K.lathe([[0.001, 0], [0.34, 0.3], [0.42, 1.1], [0.3, 1.8], [0.45, 5], [0.72, 12], [0.75, 36], [0.5, 37], [0.001, 37.2]], 18), wool: ball(1.5), knob: ball(1.5),
      coin: K.lathe([[0.001, 0], [1.15, 0], [1.2, 0.06], [1.2, 0.2], [1.1, 0.26], [0.95, 0.2], [0.001, 0.2]], 30), cloth: K.sheet((u, v) => [(u - 0.5) * 11, 0.35 + 0.22 * Math.sin(u * 9 + v * 4) + 0.18 * Math.cos(v * 11), (v - 0.5) * 8], 24, 18, 0.12),
      pool: K.lathe([[17.4, 0], [17.2, 0.12], [0.001, 0.14]], 64), slit: K.sheet((u, v) => [(u - 0.5), 0, (v - 0.5) * 0.11 * Math.sin(PI * u)], 30, 2, 0.001), lip: K.tube(Array.from({ length: 21 }, (_, i) => [i / 20 - 0.5, 0.1, 0]), 0.02, 6), clip: K.box(1, 1, 1, 0.2), jug: K.lathe([[0.001, 0], [2, 0], [2.3, 4.5], [2.6, 5], [2.3, 5], [1.8, 0.6], [0.001, 0.6]], 28), arm: K.lathe([[0.45, 0], [0.45, 1]], 10),
    };
  },
  draw(P, t) {
    const told = t.told.length > 9 && !t.still, k = t.keep, hits = t.told[0] || 0; k.up ||= [0, 0];
    if (told && k.hits != null && hits !== k.hits) { k.hand = 1 - (k.hand || 0); k.up[k.hand] = 1; } k.hits = hits; for (const i of [0, 1]) k.up[i] *= Math.exp(-t.dt * 13);
    const swing = told ? t.told[1] : 0, side = told && t.told[3] > 0.5, much = Math.min(1, swing), off = t.at('WIRES') <= 0.5, soft = 1 - t.v('STICK') / 100;
    P.part('stand', 'metal', CHROME); P.part('shell', 'lacquer', SHELL); P.part('hoops', 'metal', CHROME); P.part('lugs', 'metal', CHROME); P.part('rods', 'metal', CHROME);
    P.part('skin', 'paper', SKIN, { y: 0.16 * much * Math.sin(t.secs * 90) }); P.part('wires', 'metal', CHROME, { y: HIGH - DEEP - (off ? 1 : 0.1) });
    P.part('lever', 'rubber', 'blue', { x: -18.9, y: HIGH - DEEP + 2, z: 4, turn: PI / 2, roll: off ? 2.5 : 0.2 }); // (the wires, thrown off)
    const a = PI / LUGS * 3; P.part('key', 'rubber', 'blue', { x: Math.cos(a) * 18.9, y: HIGH + 0.6 + 1.6 * t.v('LUG') / 100, z: Math.sin(a) * 18.9, turn: -t.v('LUG') * 0.12 }); // (the lug that can be let go)
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, hold = [s * 30, HIGH + 11, 14], down = 1 - k.up[i], rest = 3.4 * (1 - Math.exp(-down * 3)) + (side && i === (k.hand || 0) ? -2.6 : 0), to = side && i === (k.hand || 0) ? [s * 3, HIGH + 0.8, 6] : lands(t, s), at = [to[0], to[1] + Math.max(0, rest), to[2]];
      P.part('post', 'metal', 'black', { x: s * 34, z: 21 }); beam(P, 'arm', 'metal', CHROME, [s * 34, 82, 21], hold);
      const d = [hold[0] - at[0], hold[1] - at[1], hold[2] - at[2]]; P.in({ x: at[0], y: at[1], z: at[2], tip: Math.atan2(-d[0], d[1]) }, () => { P.part('stick', 'wood', 'beech', { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])) }); });
      if (soft > 0.6) P.part('wool', 'felt', 'cream', { x: at[0], y: at[1] + 0.8, z: at[2] }); if (i) P.part('knob', 'rubber', 'blue', { x: hold[0], y: hold[1], z: hold[2] });
    }
    let coin = 0; t.lies.forEach(([what, size, where], i) => {
      const p = lie(i, where);
      if (what === 'coin') { const up = told ? t.told[4 + coin] || 0 : 0; ++coin; P.part('coin', 'enamel', 'blue', { x: p[0], y: p[1] + up, z: p[2], turn: i + up, roll: up > 0.2 ? up * 1.7 : 0, size: 0.75 + size / 40 }); }
      else if (what === 'cloth') P.part('cloth', 'felt', 'blue', { x: p[0], y: p[1], z: p[2], turn: i, size: [0.7 + size / 60, 1, 0.7 + size / 60] });
      else if (what === 'water') { const f = Math.sqrt(size / 40); P.part('pool', 'glass', [0.55, 0.7, 0.78], { y: HIGH + 0.03, size: [0.3 + 0.7 * f, 1, 0.3 + 0.7 * f] }); P.part('jug', 'rubber', 'blue', { x: p[0], y: p[1], z: p[2] }); }
      else { const l = Math.min(size, 2 * Math.sqrt(Math.max(4, WIDE * WIDE - p[0] * p[0] - p[2] * p[2])) - 2), turn = Math.atan2(-p[2], p[0]) + PI / 2; P.part('slit', 'flat', 'black', { x: p[0], y: HIGH + 0.05, z: p[2], turn, size: [l, 1, l] }); P.in({ x: p[0], y: HIGH + 0.4, z: p[2], turn }, () => P.part('clip', 'rubber', 'blue', { size: [1.4, 0.7, 2] })); }
    });
    P.light(0, HIGH + 9, 0, 40, 'sound', told ? 0.4 * much : 0);
  },
  /** what a hand can take hold of: a stick's end, the wires' lever, a lug, the skin itself, and what lies on it */
  grips(t) {
    const a = PI / LUGS * 3, list = [{ dial: 'PLACE', at: [30, HIGH + 11, 14], by: [16, 0, 0] }, { dial: 'WIRES', at: [-19.6, HIGH - DEEP + 3, 4], by: [0, 14, 0] }, { dial: 'LUG', at: [Math.cos(a) * 18.9, HIGH + 2.4, Math.sin(a) * 18.9], by: [0, 14, 0], r: 26 }, { part: 0, along: 0.5, at: [-7, HIGH, 9.5], r: 28 }];
    t.lies.forEach((q, i) => list.push({ lies: i, at: lie(i, q[2]), way: f => lie(i, f) })); return list;
  },
});
})();
