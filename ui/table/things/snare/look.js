// The snare drum as it is drawn, from curves: the shell on its stand, two sticks on arms, and what was laid on the skin. Which stick struck, and
// where each coin is over the skin, is the engine's (src/stellate88/table/Snare.h). What a hand can move is blue.
(function () {
'use strict';
const FLIGHT = 25; // (where in t.more the coins' heights begin)
const PI = Math.PI, HIGH = 72, DEEP = 14, WIDE = 17.8, LUGS = 8, SHELL = [0.42, 0.055, 0.035], TURN = 2.4;
const beam = (P, name, material, colour, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [1, l, 1] })); };
// the wires lie across the lower skin on one line, from the throw-off at the player's left to the butt plate opposite
const LINE = PI * 3 / 4, LOW = HIGH - DEEP, STRANDS = 20, SPAN = 12.6, TURNS = 58;
// a stick, from its tip on: how far along, and how thick there. LEAN: how far its middle line lies over what its tip rests on
const STICK = [[0, 0.001], [0.15, 0.24], [0.45, 0.38], [0.85, 0.42], [1.25, 0.36], [1.7, 0.28], [4, 0.4], [8, 0.62], [12, 0.72], [36, 0.74], [37, 0.5], [37.2, 0.001]];
const lean = up => { const c = Math.sqrt(1 - up * up); let h = -9; for (const [a, r] of STICK) h = Math.max(h, r * c - a * up); return h; };
// from its tip at `at`, whose lowest point is on it, towards `to`: where the tip's end is drawn, so that it touches and does not go in
const touching = (at, to) => { let y = at[1]; for (let i = 0; i < 4; ++i) { const d = Math.hypot(to[0] - at[0], to[1] - y, to[2] - at[2]); y = at[1] + lean((to[1] - y) / d); } return [at[0], y, at[2]]; };
const hold = (s, place) => [s * (25 + 8 * place), HIGH + 11, 15], lands = (s, place) => { const r = place * 0.93 * WIDE; return [s * (0.9 + r * 0.8), HIGH, 0.6 + r * 0.55]; };
// laid over the rim: the tip's end stays on the skin, the shaft comes down on the hoop
const OVER = HIGH + 0.55, REST = [7.5, HIGH, -1.5], AWAY = [-Math.cos(0.4), Math.sin(0.4)];
const laid = lift => { const b = REST[0] * AWAY[0] + REST[2] * AWAY[1], l = -b + Math.sqrt(b * b + 18.2 * 18.2 - REST[0] ** 2 - REST[2] ** 2), rise = (OVER + 0.74 + lift - HIGH - 0.38) / l; return { at: [REST[0], HIGH + 0.38, REST[2]], to: k => [REST[0] + AWAY[0] * k, HIGH + 0.38 + rise * k, REST[2] + AWAY[1] * k], l }; };
// where a finger strikes the skin: close enough together that the one under it is as far from the middle as the finger is
const SPOTS = [[0, 1], [0.3, 6], [0.62, 12], [0.95, 18]].flatMap(([r, n]) => Array.from({ length: n }, (_, i) => [r, 2 * PI * (i + r) / n]));
// where a thing lies: on a way of its own from the middle to the rim, so that two do not lie on one another
/** the throw-off: up, and it holds the wires; over, and they hang */ const leans = held => 0.12 + 1.6 * (1 - held), thrownAt = t => (t.at('LEVER') > 50 ? 1 : 0);
const lie = (i, f) => { const a = PI + i * TURN * 0.55, r = f / 100 * (WIDE - 2.2); return [Math.cos(a) * r, HIGH + 0.05, -Math.sin(a) * r]; };
S88TableLook('snare', {
  ends: { out: [[10, 4, 6]] }, front: true,
  shapes(K) {
    const ball = r => K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, r * Math.cos(a)), r * Math.sin(a)]; }), 22);
    const ear = [], round = (r, z0, z1, thick) => K.lathe([[r - thick, z0], [r + thick, z0], [r + thick, z1], [r - thick, z1], [r - thick, z0]], 72), lug = [], rod = [];
    for (let i = 0; i < LUGS; ++i) { const a = PI / LUGS + 2 * PI * i / LUGS, x = Math.cos(a), z = Math.sin(a); lug.push([K.box(1.5, 4.4, 1.7, 0.4), K.mul(K.at(x * 18.4, HIGH - 7, z * 18.4), K.turn(a))]); for (const [y, h] of [[HIGH - 0.35, 0.5], [LOW + 0.15, 0.5]]) ear.push([K.box(1.7, h, 1.5, 0.15), K.mul(K.at(x * 18.8, y, z * 18.8), K.turn(a))]);
      rod.push([K.lathe([[0.001, -0.95], [0.42, -0.9], [0.42, 0], [0.22, 0], [0.22, 5]], 4), K.at(x * 18.9, LOW - 0.1, z * 18.9)]); }
    const way = (a, l) => l.map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]); // (the basket's arms keep clear of the wires' ends)
    const leg = [0, 1, 2].flatMap(i => { const a = 0.5 + i * 2 * PI / 3, foot = way(a, [[0, 20], [14, 5], [20, 1]]); return [[K.tube(foot, 0.7, 10)], [ball(1.4), K.at(foot[2][0], 1.4, foot[2][2])], [K.tube(way(PI * 7 / 12 + i * 2 * PI / 3, [[0, 48], [10, 52], [18.6, 56.4], [19.6, 59.6]]), 0.6, 10)]]; });
    return {
      stand: K.join([K.lathe([[1.1, 8], [1.1, 50], [0.7, 50.2]], 20)], ...leg, [K.lathe([[1.9, 18], [1.9, 23]], 20)], [K.lathe([[1.9, 45], [1.9, 49]], 20)]),
      tips: K.join(...[0, 1, 2].map(i => [ball(0.95), K.at(...way(PI * 7 / 12 + i * 2 * PI / 3, [[19.5, 59.3]])[0])])),
      shell: K.lathe([[17.5, HIGH - DEEP + 0.6], [17.5, HIGH - 0.6]], 80), hoops: K.join([round(18.2, HIGH - 1.7, HIGH + 0.55, 0.3)], [round(18.2, HIGH - DEEP, HIGH - DEEP + 1.9, 0.3)]), lugs: K.join(...lug), ears: K.join(...ear), rods: K.join(...rod),
      // (each lug is drawn from both its ends: a rod from above and one from below. The upper one turns)
      bolt: K.lathe([[0.22, -5.4], [0.22, 0], [0.5, 0.02], [0.5, 0.2], [0.36, 0.22], [0.36, 1], [0.001, 1.02]], 4),
      skin: K.lathe([[17.9, -0.3], [17.6, 0], ...Array.from({ length: 11 }, (_, i) => [16 - 1.55 * i, 0]), [0.001, 0]], 80), under: K.lathe([[0.001, 0], ...Array.from({ length: 11 }, (_, i) => [0.5 + 1.55 * i, 0]), [17.6, 0], [17.9, 0.3]], 80),
      // twenty wound wires, each a coil from plate to plate, and a strap from each plate, under the hoop and up
      wires: K.join(...Array.from({ length: STRANDS }, (_, i) => [K.tube(Array.from({ length: TURNS * 6 + 1 }, (_, k) => { const a = k * PI / 3 + i; return [Math.cos(a) * 0.115, Math.sin(a) * 0.115, (k / (TURNS * 3) - 1) * SPAN]; }), 0.036, 3), K.at((i - (STRANDS - 1) / 2) * 0.3, 0, 0)]), ...[-1, 1].map(e => [K.box(6.4, 0.16, 1.5, 0.06), K.at(0, 0.02, e * (SPAN + 0.4))])),
      strap: K.join([K.box(3.2, 0.07, 5.4, 0.02), K.at(0, 0, 2.6)], [K.box(3.2, 3.4, 0.07, 0.02), K.at(0, 1.7, 5.3)]),
      strainer: K.join([K.box(2.8, 5.2, 1, 0.3)], [K.box(3.6, 1, 0.8, 0.2), K.at(0, -1.9, 0.5)], [K.lathe([[0.001, 0.4], [0.3, 0.4], [0.3, 1.3], [0.001, 1.3]], 14), K.mul(K.at(0, 1.2, 0), K.roll(PI / 2))]),
      butt: K.join([K.box(3.4, 3, 1, 0.3)], [K.box(3.6, 1, 0.8, 0.2), K.at(0, -0.8, 0.5)], ...[-1, 1].map(e => [K.lathe([[0.32, 0], [0.32, 0.5], [0.001, 0.55]], 10), K.mul(K.at(e * 1.1, -0.8, 0.8), K.roll(PI / 2))])),
      screw: K.lathe([[0.001, -1.5], [0.8, -1.5], [0.95, -1.3], [0.95, -0.4], [0.8, -0.2], [0.3, -0.2], [0.3, 0.4], [0.001, 0.4]], 8), lever: K.join([K.box(1.2, 5, 0.6, 0.25), K.at(0, 2.2, 0)], [K.lathe([[0.001, -0.4], [0.75, -0.4], [0.75, 0.4], [0.001, 0.4]], 18), K.roll(PI / 2)]), key: K.join([K.box(0.9, 1.6, 0.9, 0.2), K.at(0, 0.8, 0)]), wing: K.join([K.box(3.4, 1, 0.7, 0.3), K.at(0, 2, 0)]),
      post: K.join([K.lathe([[0.8, 1.4], [0.8, 86]], 14)], [K.lathe([[7, 0], [7, 0.8], [2, 1.5], [0.001, 1.5]], 36)], [K.box(2.6, 2.6, 2.6, 0.5), K.at(0, 82, 0)]), stick: K.lathe(STICK.map(([a, r]) => [r, a]), 18), wool: ball(1.5), knob: ball(1.5),
      coin: K.lathe([[0.001, 0], [1.15, 0], [1.2, 0.06], [1.2, 0.2], [1.1, 0.26], [0.95, 0.2], [0.001, 0.2]], 30), cloth: K.sheet((u, v) => [(u - 0.5) * 11, 0.35 + 0.22 * Math.sin(u * 9 + v * 4) + 0.18 * Math.cos(v * 11), (v - 0.5) * 8], 24, 18, 0.12),
      tab: K.box(1.7, 0.16, 1.1, 0.07), dab: K.lathe([[0.55, 0], [0.55, 0.03], [0.001, 0.04]], 20), ear: K.tube(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [2.05 + 1.5 * Math.cos(a), 2.6 + 1.6 * Math.sin(a), 0]; }), 0.3, 8), pool: K.lathe([[17.4, 0], [17.2, 0.12], [0.001, 0.14]], 64), slit: K.sheet((u, v) => [(u - 0.5), 0, (v - 0.5) * 0.11 * Math.sin(PI * u)], 30, 2, 0.001), lip: K.tube(Array.from({ length: 21 }, (_, i) => [i / 20 - 0.5, 0.1, 0]), 0.02, 6), clip: K.box(1, 1, 1, 0.2), jug: K.lathe([[0.001, 0], [2, 0], [2.3, 4.5], [2.6, 5], [2.3, 5], [1.8, 0.6], [0.001, 0.6]], 28), arm: K.lathe([[0.45, 0], [0.45, 1]], 10),
    };
  },
  draw(P, t) {
    const told = t.told.length > 11 && !t.still, k = t.keep, hits = [t.told[0] || 0, t.told[10] || 0], fell = t.told[11] ?? 0.25, how = t.told[2] || 0;
    k.since ||= [9, 9]; k.place ||= [t.v('PLACE') / 100, t.v('PLACE') / 100]; k.high ||= [0.5, 0.5];
    for (const i of [0, 1]) if (told && k.hits && hits[i] !== k.hits[i]) { k.since[i] = 0; k.place[i] = fell; k.high[i] = how; k.over = i ? k.over : t.told[3] > 0.5; } else k.since[i] = Math.min(9, k.since[i] + t.dt);
    k.hits = hits;
    const much = told ? Math.min(1, t.told[1]) : 0, held = told ? t.told[4] : thrownAt(t), soft = 1 - t.v('STICK') / 100, slack = 0.12 + 2 * (1 - held) + (told ? 0.12 * t.told[6] * (k.flip = -(k.flip || 1)) * held : 0);
    P.part('stand', 'chrome'); P.part('tips', 'rubber'); P.part('shell', 'maplePly', SHELL, { how: [0, 0, 2] }); P.part('hoops', 'chrome'); P.part('lugs', 'chrome'); P.part('rods', 'chrome');
    // (as far out as it is loud: down where the stick drove it, the lower one after it)
    const out = told ? Math.min(1, Math.max(Math.min(1, t.loud * 1.2) * much, 0.7 * t.told[5])) : 0; P.part('skin', 'polyester', null, { y: HIGH, how: [-0.55 * out, WIDE, 1] }); P.part('under', 'polyester', null, { y: LOW, how: [-0.35 * out, WIDE, 1] }); P.part('ears', 'chrome');
    const more = i => (told && t.more ? t.more(i) : 0), lug = i => (told && t.more ? (more(i) - 128) / 10 : 0);
    for (let i = 0; i < LUGS; ++i) { const b = PI / LUGS * (2 * i + 1); P.part('bolt', 'chrome', null, { x: Math.cos(b) * 18.9, y: HIGH - 0.05 - 0.03 * lug(i), z: Math.sin(b) * 18.9, turn: -lug(i) * 1.96 }); }
    for (let i = 0; i < Math.min(4, more(LUGS)); ++i) { // (what a blade cut)
      const q = LUGS + 1 + 4 * i, x = (more(q) - 128) / 6, z = (more(q + 1) - 128) / 6, turn = -more(q + 2) / 255 * PI, l = Math.max(2, Math.min(more(q + 3) / 5, 2 * Math.sqrt(Math.max(4, WIDE * WIDE - x * x - z * z)) - 1));
      P.part('slit', 'flat', 'black', { x, y: HIGH + 0.05, z, turn, size: [l, 1, l] });
    }
    P.in({ y: LOW - slack, turn: LINE - PI / 2 }, () => {
      P.part('wires', 'springSteel');
      for (const e of [0, 1]) P.in({ turn: e * PI }, () => P.part('strap', 'damperFelt', 'black', { z: SPAN + 1, y: -0.02 }));
      P.in({ y: slack + 4.6 }, () => { P.part('strainer', 'chrome', null, { z: 18.7 }); P.in({ turn: PI }, () => P.part('butt', 'chrome', null, { z: 18.7, y: -1 })); P.part('lever', 'rubber', 'blue', { y: 1.2, z: 19.9, roll: leans(held) }); P.part('screw', 'rubber', 'blue', { y: -3, z: 18.9, turn: t.v('WIRES') * 0.12 }); }); // (what throws them off, and what draws them tight)
    });
    const a = PI / LUGS * 3; for (const [part, what, colour] of [['key', 'chrome', null], ['wing', 'rubber', 'blue']]) P.part(part, what, colour, { x: Math.cos(a) * 18.9, y: HIGH + 0.6 + 1.6 * t.v('LUG') / 100, z: Math.sin(a) * 18.9, turn: -t.v('LUG') * 0.12 }); // (the lug that can be let go)
    for (const i of [0, 1]) {
      // (down on what it struck when that is told, and up from there: a soft stroke comes back a little way)
      const s = i ? 1 : -1, up = (2.4 + 6 * k.high[i]) * (1 - Math.exp(-k.since[i] * 20)), over = i === 0 && k.over, to = over ? laid(up * 0.45) : null;
      const h = over ? to.to(31) : hold(s, t.v('PLACE') / 100), q = over ? to.at : touching(lands(s, k.since[i] < 1.5 ? k.place[i] : t.v('PLACE') / 100), h), at = over ? q : [q[0], q[1] + up, q[2]];
      // A rebounding stick swings about the player's grip.
      const leap = told ? Math.max(0, s * t.eased(12)) : 0;
      if (leap) {
        const a = leap * .95, x = at[0] - h[0], y = at[1] - h[1];
        at[0] = h[0] + x * Math.cos(a) + s * y * Math.sin(a);
        at[1] = h[1] + y * Math.cos(a) - s * x * Math.sin(a);
      }
      P.part('post', 'iron', 'black', { x: s * 34, z: 21 }); beam(P, 'arm', 'chrome', null, [s * 34, 82, 21], h);
      const d = [h[0] - at[0], h[1] - at[1], h[2] - at[2]]; P.in({ x: at[0], y: at[1], z: at[2], tip: Math.atan2(-d[0], d[1]) }, () => { P.part('stick', t.made('STICKS'), null, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])) }); });
      if (soft > 0.6) P.part('wool', 'damperFelt', { x: at[0], y: at[1] + 1.1, z: at[2] }); if (i) P.part('knob', 'rubber', 'blue', { x: h[0], y: h[1], z: h[2] });
    }
    let coin = 0; t.lies.forEach(([what, size, where], i) => {
      const p = lie(i, where);
      if (what === 'coin') { const up = more(FLIGHT + coin) / 10, k = 0.75 + size / 40; ++coin; P.in({ x: p[0], y: p[1] + up, z: p[2], turn: i + up, roll: up > 0.2 ? up * 1.7 : 0 }, () => { P.part('coin', 'brass', null, { size: k }); P.part('dab', 'enamel', 'blue', { y: 0.2 * k, size: [k, 1, k] }); }); }
      else if (what === 'cloth') { const k = 0.7 + size / 60; P.in({ x: p[0], y: p[1], z: p[2], turn: i }, () => { P.part('cloth', 'felt', 'grey', { size: [k, 1, k] }); P.part('tab', 'rubber', 'blue', { x: 4.6 * k, y: 0.75, z: 0 }); }); }
      else if (what === 'water') { const f = Math.sqrt(size / 40); P.part('pool', 'glass', [0.55, 0.7, 0.78], { y: HIGH + 0.03, size: [0.3 + 0.7 * f, 1, 0.3 + 0.7 * f] }); P.part('jug', 'enamel', 'cream', { x: p[0], y: p[1], z: p[2] }); P.part('ear', 'rubber', 'blue', { x: p[0], y: p[1], z: p[2] }); }
      else { const l = Math.min(size, 2 * Math.sqrt(Math.max(4, WIDE * WIDE - p[0] * p[0] - p[2] * p[2])) - 2), turn = Math.atan2(-p[2], p[0]) + PI / 2; P.part('slit', 'flat', 'black', { x: p[0], y: HIGH + 0.05, z: p[2], turn, size: [l, 1, l] }); P.in({ x: p[0], y: HIGH + 0.4, z: p[2], turn }, () => P.part('clip', 'rubber', 'blue', { size: [1.4, 0.7, 2] })); }
    });
    P.light(0, HIGH + 9, 0, 40, 'sound', 0.4 * much);
  },
  LINE, touching, lands, hold, laid, STICK,
  /** near enough to play it: the skin, whole */
  close: (what, at, wide = 44) => ({ pts: [[-wide / 2, HIGH + 3, 0], [wide / 2, HIGH + 3, 0], [0, LOW, 19], [0, HIGH, -18]], pitch: 0.62, turn: -PI / 2 }),
  parts: t => [0, 1].map(i => ({ part: 'STICKS', at: hold(i, t.v('PLACE') / 100), r: 60 })),
  /** what a hand can take hold of: a stick's end, the wires' lever and their screw, a lug, the skin itself, and what lies on it */
  grips(t) {
    const a = PI / LUGS * 3, tilt = leans(thrownAt(t)), o = 19.9 + 4 * Math.sin(tilt);
    const list = [{ dial: 'PLACE', at: hold(1, t.v('PLACE') / 100), by: [16, 0, 0] }, { dial: 'LEVER', tap: true, at: [Math.cos(LINE) * o, LOW + 5.8 + 4 * Math.cos(tilt), Math.sin(LINE) * o] }, { dial: 'WIRES', at: [Math.cos(LINE) * 18.9, LOW + 0.8, Math.sin(LINE) * 18.9], by: [0, 14, 0] }, { dial: 'LUG', at: [Math.cos(a) * 18.9, HIGH + 2.4, Math.sin(a) * 18.9], by: [0, 14, 0], r: 26 }, ...SPOTS.map(([r, a]) => ({ part: 0, along: r, at: [Math.cos(a) * r * WIDE, HIGH, Math.sin(a) * r * WIDE], r: 28 }))];
    t.lies.forEach((q, i) => list.push({ lies: i, at: lie(i, q[2]), way: f => lie(i, f) })); return list;
  },
});
})();
