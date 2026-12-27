// The marimba as it is drawn, from curves: two rows of bars on their cords, a tube under each, and four mallets on two carriages. Where a mallet
// is and when it falls is the engine's (src/stellate88/table/Marimba.h). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, BARS = 37, HIGH = 84, RAIL = [106, 30], WOOD = [0.30, 0.105, 0.05], BRASS = 'brass', SHARP = [1, 3, 6, 8, 10], END = 62.5;
const sharp = i => SHARP.includes(i % 12), white = i => Math.floor(i / 12) * 7 + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][i % 12], broad = i => (sharp(i) ? 0.92 : 1) * (5.2 - 1.2 * i / (BARS - 1)), barX = i => { const w = white(i) + 0.5; return -60 + 6 * w - 0.025 * w * w; }, long = i => 36 - 15 * i / (BARS - 1), barY = i => HIGH + (sharp(i) ? 3.4 : 0), barZ = i => (sharp(i) ? -long(i) / 2 - 1.2 : long(i) / 2 - 1.2), tube = i => Math.min(62, 8575 / (130.81 * Math.pow(2, i / 12)));
const barAt = f => Math.max(0, Math.min(BARS - 1, Math.round(f / 100 * (BARS - 1)))), over = f => { const i = barAt(f); return [barX(i), barY(i) + 1.8, barZ(i)]; };
const beam = (P, name, material, colour, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [1, l, 1] })); };
S88TableLook('marimba', {
  ends: { in: [[-64, 6, -10]], out: [[64, 6, 10]] }, front: true,
  shapes(K) {
    const ball = r => K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, r * Math.cos(a)), r * Math.sin(a)]; }), 22);
    const pipes = Array.from({ length: BARS }, (_, i) => [K.lathe([[1.75, 0], [2, 0.1], [2, tube(i)], [1.8, tube(i)], [1.75, 0.4], [0.001, 0.4]], 18), K.at(barX(i), barY(i) - 2.4 - tube(i), sharp(i) ? -8 : 7)]);
    const run = (z, y) => [K.box(2 * END, 2.4, 1.8, 0.4), K.at(0, y, z)], end = s => [[K.box(3, 74, 3, 0.5), K.at(s * END, 41, 14)], [K.box(3, 78, 3, 0.5), K.at(s * END, 43, -14)], [K.box(3.4, 3, 40, 0.6), K.at(s * END, 4, 0)], [K.box(3, 3, 34, 0.5), K.at(s * END, 77, 0)], ...[-17, 17].map(z => [K.join([K.lathe([[2, -0.8], [2, 0.8]], 24), K.tip(PI / 2)]), K.at(s * END, 2, z)])];
    return {
      frame: K.join(run(15, 80), run(3, 80), run(-4, 83), run(-19, 83), [K.box(122, 5, 2, 0.5), K.at(0, 14, 0)], ...end(-1), ...end(1)), pipes: K.join(...pipes), bar: K.box(1, 1, 1, 0.06), pin: K.join([K.lathe([[0.16, -2.6], [0.16, 1.4], [0.001, 1.6]], 8)]),
      rail: K.join([K.join([K.lathe([[0.75, -70], [0.75, 70]], 16), K.tip(PI / 2)])], ...[-1, 1].flatMap(s => [[K.box(2.4, 28, 2.4, 0.4), K.at(s * 69, -13, 0)], [K.box(2.2, 2.2, 18, 0.4), K.at(s * 69, -26, -9)], [K.box(8, 2.2, 2.4, 0.4), K.at(s * 65.8, -26, -16)]])), carriage: K.join([K.box(6, 3.4, 3.4, 0.6)], [K.lathe([[1.2, 0], [1.2, 3.4], [0.9, 3.6]], 18), K.at(0, 1.4, 0)]), knob: K.lathe([[0.7, 0], [1.6, 0.5], [1.7, 2], [0.001, 2.6]], 22),
      rod: K.lathe([[0.3, 0], [0.3, 1]], 10), head: K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, 1.75 * Math.pow(Math.cos(a), 0.7)), 1.4 * Math.sin(a)]; }), 26), clay: ball(1.3), cut: K.box(0.5, 1, 1, 0.05), tag: K.box(1.6, 1.4, 1.2, 0.35), cloth: K.sheet((u, v) => [(u - 0.5) * 18, 0.25 + 0.2 * Math.sin(u * 13) * Math.cos(v * 7) - 5 * Math.pow(Math.max(0, v - 0.86) / 0.14, 2), (v - 0.5) * 22], 36, 24, 0.2), slide: K.join([K.box(5, 2, 1.6, 0.5)]), jug: K.lathe([[0.001, 0], [2.4, 0], [2.8, 5.5], [3.2, 6], [2.8, 6], [2.2, 0.6], [0.001, 0.6]], 28),
    };
  },
  draw(P, t) {
    const told = t.told.length > 8 && !t.still, k = t.keep; k.m ||= [7, 14, 21, 28].map(i => ({ hits: null, up: 0, p: [barX(i), barY(i), barZ(i)] })); k.ring ||= new Float32Array(BARS);
    P.part('frame', 'wood', 'walnut'); P.part('pipes', 'metal', BRASS);
    const off = new Set(); for (const [what, n, where] of t.lies) if (what === 'lifted') for (let i = 0; i < Math.round(n); ++i) off.add(barAt(where) + i);
    const place = t.v('PLACE') / 100, hard = t.v('HARD') / 100; let sum = 0;
    for (let j = 0; j < 4; ++j) {
      const m = k.m[j], bar = t.told.length > 8 ? t.told[j] : [7, 14, 21, 28][j], hits = t.told.length > 8 ? t.told[4 + j] : 0; if (m.hits != null && hits !== m.hits && told) { m.up = 1; k.ring[bar] = 1; } m.hits = hits; m.up *= Math.exp(-t.dt * 9);
      const to = [barX(bar), barY(bar), barZ(bar) + (sharp(bar) ? -1 : 1) * (place - 0.5) * long(bar) * 0.5], f = 1 - Math.exp(-t.dt * 45); for (let i = 0; i < 3; ++i) m.p[i] += (to[i] - m.p[i]) * (t.still ? 1 : f);
    }
    for (let i = 0; i < BARS; ++i) { k.ring[i] *= Math.exp(-t.dt * 5); sum += k.ring[i]; if (!off.has(i)) P.part('bar', 'wood', WOOD, { x: barX(i), y: barY(i) + 0.14 * k.ring[i] * Math.sin(t.secs * 80), z: barZ(i), size: [broad(i), 1.8, long(i)] }); }
    P.in({ y: RAIL[0], z: RAIL[1] }, () => P.part('rail', 'metal', 'steel'));
    for (const h of [0, 1]) {
      const [a, b] = [k.m[h * 2], k.m[h * 2 + 1]], x = Math.max(-64, Math.min(64, (a.p[0] + b.p[0]) / 2)); P.part('carriage', 'enamel', 'black', { x, y: RAIL[0], z: RAIL[1] });
      for (const m of [a, b]) { const lift = 5 * (1 - m.up) * (1 - Math.exp(-(1 - m.up) * 4)), at = [m.p[0], m.p[1] + 2.3 + lift, m.p[2]]; beam(P, 'rod', 'wood', 'beech', at, [x, RAIL[0] + 2, RAIL[1]]); P.part('head', hard > 0.8 ? 'wood' : hard > 0.55 ? 'rubber' : 'felt', hard > 0.8 ? 'beech' : hard > 0.55 ? 'black' : 'red', { x: at[0], y: at[1], z: at[2] }); }
    }
    P.part('knob', 'rubber', 'blue', { x: 64, y: RAIL[0], z: RAIL[1] }); P.part('slide', 'rubber', 'blue', { x: -END, y: 40 + 16 * t.v('TUBES') / 100, z: 16.2 });
    for (const [what, much, where] of t.lies) {
      const p = over(where), i = barAt(where);
      if (what === 'clay') { const s = Math.cbrt(much / 12); P.part('clay', 'rubber', 'blue', { x: p[0], y: p[1] - 0.7, z: p[2], size: [Math.min(1.3, 0.75 * s), 0.55 * s, s] }); }
      else if (what === 'saw') { P.part('tag', 'rubber', 'blue', { x: p[0], y: p[1] - 0.6, z: p[2] }); P.in({ x: p[0], y: barY(i) - 0.9 + much / 20, z: p[2] }, () => P.part('cut', 'flat', 'black', { turn: PI / 2, size: [1, 0.3 + much / 12, broad(i) + 0.06] })); }
      else if (what === 'cloth') P.part('cloth', 'felt', 'blue', { x: p[0], y: p[1] + (sharp(i) ? -2.4 : 0.6), z: 6 });
      else if (what === 'water') P.part('jug', 'rubber', 'blue', { x: p[0], y: 81.3, z: 18.6, size: 0.7 + much / 50 });
      else P.part('tag', 'rubber', 'blue', { x: p[0], y: barY(i) - 2.4, z: p[2] });
    }
    P.light(0, HIGH + 10, 10, 60, 'sound', told ? Math.min(0.4, sum * 0.2) : 0);
  },
  /** what a hand can take hold of: the carriages' knob, the slide that shuts the tubes, the bars, and what lies on them */
  grips(t) {
    const list = [{ dial: 'PLACE', at: [64, RAIL[0] + 1.6, RAIL[1]], by: [0, 24, 0] }, { dial: 'TUBES', at: [-END, 40 + 16 * t.v('TUBES') / 100, 17], by: [0, 16, 0] }];
    for (const i of [2, 9, 16, 23, 28, 35]) list.push({ part: 0, along: (i + 0.5) / BARS, at: [barX(i), barY(i) + 1, barZ(i) + 7], r: 22 });
    t.lies.forEach((q, i) => { const way = q[0] === 'water' ? f => { const p = over(f); return [p[0], 84, 18.6]; } : q[0] === 'lifted' ? f => { const p = over(f); return [p[0], p[1] - 3, p[2]]; } : over; list.push({ lies: i, at: way(q[2]), way }); }); return list;
  },
});
})();
