// The kick drum as it is drawn, from curves: the shell on its spurs, a clear skin at the player's side, a white one in front with its hole, the
// pillow between them, and a beater on a shaft. When it struck, how far it is held in and how high the coins are is the engine's
// (src/stellate88/table/Kick.h). What a hand can move is blue.
(function () {
'use strict';
const PI = Math.PI, WIDE = 25.4, HALF = 18, HIGH = 28.4, HOOP = 27.2, LUGS = 8, HOLE = 6.4, HOLE_X = 9.5, HOLE_Z = -8.5, CHROME = 'steel', SHELL = [0.42, 0.055, 0.035], SKIN = [0.70, 0.68, 0.61];
const AXLE = [3, 4.2, 25.4], HEAD = 2.5; // where the beater's shaft turns, and how thick its head is before the middle of it
const lands = place => HIGH - 20 * place;
/** the beater: how far its shaft leans when it is on the skin (0 upright, towards the skin less than nothing), and how long it is */
const reach = place => { const y = lands(place) - AXLE[1], z = HALF + HEAD - AXLE[2]; return { lean: Math.atan2(z, y), long: Math.hypot(y, z) }; };
const floor = x => HIGH - Math.sqrt(Math.max(0, 24.2 ** 2 - x * x)); // the shell's inside, at its bottom
const deep = /* litres */ cl => { let h = 0; const want = cl * 1000 / (2 * HALF); for (let i = 0; i < 40; ++i) { const m = 0.5 * 2 ** -i * 40, u = h + m; if (u < 24 && 24.2 ** 2 * Math.acos(1 - u / 24.2) - (24.2 - u) * Math.sqrt(2 * 24.2 * u - u * u) < want) h = u; } return h; };
const lie = (q, i, f) => (q[0] === 'coin' ? (x => [x, floor(x) + 0.2, (f / 100 - 0.5) * 28])([-5, 4, -1, 8, -9, 2][i % 6]) : q[0] === 'water' ? [-9, HIGH + 24.6, (f / 100 - 0.5) * 26] : (a => [Math.cos(a) * f * 0.2, HIGH + Math.sin(a) * f * 0.2, HALF + 0.1])(2.3 + i * 1.3));
S88TableLook('kick', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'drums', player: 'builtin', selfWhy: 'Built-in kick beater on axle',
    wide: WIDE, range: [36, 38], front: [0, 0, 1],
    heads: [[36, 0, HIGH, HALF, WIDE, 0, 0, 1]],
  }) : {}),
  ends: { in: [[-14, 4, -20]], out: [[16, 4, 20]] }, front: true,
  shapes(K) {
    const ring = (r, a, b, t) => K.lathe([[r - t, a], [r, a], [r, b], [r - t, b], [r - t, a]], 88), flat = (l, n = 88) => K.lathe(l, n), rod = (r, l, n = 12) => K.lathe([[0.001, 0], [r, 0], [r, l], [0.001, l]], n);
    const ball = r => K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + PI * i / 12; return [Math.max(0.001, r * Math.cos(a)), r * Math.sin(a)]; }), 22);
    const metal = [], claws = [];
    for (let i = 0; i < LUGS; ++i) { const a = PI / LUGS + 2 * PI * i / LUGS, x = Math.cos(a), z = Math.sin(a);
      for (const s of [-1, 1]) { metal.push([K.box(1.8, 6, 2.2, 0.5), K.mul(K.at(x * 25.6, s * 8.5, z * 25.6), K.turn(a))]); claws.push([K.box(2.6, 1.1, 2.4, 0.3), K.mul(K.at(x * 26.9, s * 20.2, z * 26.9), K.turn(a))], [K.box(0.5, 3.6, 2.4, 0.15), K.mul(K.at(x * 27.6, s * 18.6, z * 27.6), K.turn(a))]);
        claws.push([rod(0.3, 9), K.at(x * 28.2, s > 0 ? 11.4 : -20.4, z * 28.2)]); } }
    const soft = (w, h, d) => K.sheet((u, v) => { const a = u * 2 * PI, b = (v - 0.5) * PI, p = (c, k) => Math.sign(c) * Math.abs(c) ** k; return [w * p(Math.cos(b), 0.45) * p(Math.cos(a), 0.6), h * p(Math.sin(b), 0.75) * (1 + 0.05 * Math.sin(5 * a)), d * p(Math.cos(b), 0.45) * p(Math.sin(a), 0.6)]; }, 48, 20, 0);
    return {
      shell: flat([[24.4, -17.4], [WIDE, -17.4], [WIDE, 17.4], [24.4, 17.4], [24.4, -17.4]]), hoops: K.join([ring(HOOP, 16.2, 20, 1.5)], [ring(HOOP, -20, -16.2, 1.5)]), lugs: K.join(...metal), claws: K.join(...claws),
      tee: K.join([rod(0.32, 2.6), K.at(0, 20.6, 0)], [K.lathe([[0.001, -2.3], [0.4, -2.2], [0.4, 2.2], [0.001, 2.3]], 10), K.mul(K.at(0, 23.2, 0), K.roll(PI / 2))]),
      skin: flat([[24.9, 0], ...Array.from({ length: 11 }, (_, i) => [24 - 2.35 * i, 0.05]), [0.001, 0.05]]), rim: ring(25.3, -0.5, 0.35, 0.9), patch: K.lathe([[2.9, 0], [2.9, 0.12], [0.001, 0.12]], 40),
      whole: flat([[0.001, 0], ...Array.from({ length: 11 }, (_, i) => [0.5 + 2.4 * i, 0]), [24.9, 0]]),
      holed: K.sheet((u, v) => { const a = -u * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = v; return [(HOLE_X + HOLE * c) * (1 - k) + 24.9 * c * k, 0, (-HOLE_Z + HOLE * s) * (1 - k) + 24.9 * s * k]; }, 72, 12, 0), lip: ring(HOLE + 0.7, -0.35, 0.35, 0.9),
      spur: K.join(...[-1, 1].flatMap(s => [[K.tube([[s * 24.6, HIGH - 4, -9], [s * 28, 14, -12], [s * 30, 1.6, -15]], 0.75, 12)], [ball(1.5), K.at(s * 30, 1.5, -15)], [K.box(1.4, 6.4, 4.4, 0.4), K.at(s * 25.4, HIGH - 4, -9)]])),
      foot: K.join([K.box(12, 1.1, 8, 0.3), K.at(AXLE[0], 0.6, 23.6)], ...[-1, 1].map(s => [K.box(1, 4.6, 2, 0.3), K.at(AXLE[0] + s * 3.4, 2.6, AXLE[2])]), [K.box(5, 2.4, 1.2, 0.3), K.at(AXLE[0], 2.2, 20.9)]), axle: K.join([K.lathe([[0.001, -4.4], [0.5, -4.4], [0.5, 4.4], [0.001, 4.4]], 16), K.tip(PI / 2)], [K.box(1.6, 1.9, 1.6, 0.4)]), coil: K.tube(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * 12 * PI; return [i / 96 * 2.2 - 1.1, Math.cos(a) * 0.85, Math.sin(a) * 0.85]; }), 0.13, 6),
      shaft: rod(0.32, 1), collar: K.lathe([[0.001, 0], [0.8, 0.1], [0.8, 1.5], [0.001, 1.6]], 20),
      felt: K.join([K.lathe([[0.001, 0], [2.1, 0], [2.6, 0.5], [2.6, 1.9], [2.1, 2.5], [0.001, 2.5]], 32), K.roll(-PI / 2)]), wood: K.join([K.lathe([[0.001, 0], [2.2, 0], [2.2, 2.1], [1.7, 2.5], [0.001, 2.5]], 32), K.roll(-PI / 2)]),
      pillow: soft(17, 7.4, 1), lump: soft(13, 6, 7), coin: K.lathe([[0.001, 0], [1.15, 0], [1.2, 0.06], [1.2, 0.2], [1.1, 0.26], [0.95, 0.2], [0.001, 0.2]], 30), jug: K.lathe([[0.001, 0], [3, 0], [3.4, 6.5], [3.8, 7.2], [3.4, 7.2], [2.8, 0.7], [0.001, 0.7]], 28), clip: K.box(1.6, 2.2, 1, 0.25),
      slit: K.sheet((u, v) => [(u - 0.5), (v - 0.5) * 0.11 * Math.sin(PI * u), 0], 30, 2, 0.001), hole: K.plate(a => 1 + 0.16 * Math.sin(3 * a + 1) + 0.13 * Math.sin(7 * a) + 0.07 * Math.sin(13 * a), 0, 0, 0.05, 96),
      face: K.box(1, 0.05, 1, 0.01),
    };
  },
  more(K, name) { // the water in the shell, so many half centimetres deep
    const [what, n] = name.split('_'); if (what !== 'pool') return null; const h = +n / 2, r = 24.1, mid = -(r - h / 2), top = -(r - h);
    return K.join([K.plate(a => { const c = Math.cos(a), s = Math.sin(a), up = s > 1e-4 ? (top - mid) / s : 1e9, b = mid * s, round = -b + Math.sqrt(Math.max(0, b * b - mid * mid + r * r)); return Math.min(up, round); }, 0, -17, 17, 180), K.mul(K.at(0, mid, 0), K.roll(PI / 2))]);
  },
  draw(P, t) {
    const told = t.told.length > 11 && !t.still, k = t.keep, hits = t.told[0] || 0, front = Math.round(t.v('FRONT')), soft = t.v('PILLOW') / 100, place = t.v('PLACE') / 100;
    if (told && k.hits != null && hits !== k.hits) { k.since = 0; k.high = t.told[2]; } else k.since = Math.min(9, (k.since ?? 9) + t.dt); k.hits = hits;
    const much = told ? Math.min(1, t.told[1]) * Math.min(1, 0.3 + t.loud) : 0, held = told ? t.told[4] : 0, torn = told ? t.told[11] : 0, more = i => (told && t.more ? t.more(i) : 0);
    P.part('spur', 'metal', CHROME);
    P.in({ y: HIGH, roll: PI / 2 }, () => { // (in here y goes to the player and z down)
      P.part('shell', 'lacquer', SHELL); P.part('hoops', 'lacquer', 'black'); P.part('lugs', 'metal', CHROME); P.part('claws', 'metal', CHROME);
      for (let i = 0; i < LUGS; ++i) { const a = PI / LUGS + 2 * PI * i / LUGS, one = i === 5; P.part('tee', one ? 'rubber' : 'metal', one ? 'blue' : CHROME, { x: Math.cos(a) * 28.2, y: one ? 1.4 * t.v('LUG') / 100 : 0, z: Math.sin(a) * 28.2, turn: a + (one ? t.v('LUG') * 0.12 : 0) }); }
      if (front) { P.part(front > 1 ? 'whole' : 'holed', 'skin', SKIN, { y: -HALF, how: [-0.6 * much, WIDE, 1] }); if (front === 1) P.part('lip', 'rubber', 'black', { x: HOLE_X, y: -HALF, z: -HOLE_Z }); }
      P.part('rim', 'skin', SKIN, { y: HALF });
    });
    // ---- what stands in it
    const long = 1.5 + 15.2 * soft; if (soft > 0.03) P.part('pillow', 'felt', 'blue', { y: floor(0) + 7.2, z: 17 - long, size: [1, 1, long] });
    if (soft < 0.97) { const s = Math.sqrt(1 - soft); P.part('lump', 'felt', 'blue', { x: 2, y: 6 * s, z: -21 - 7 * s, size: s }); }
    let coin = 0, cl = 0; t.lies.forEach(q => { if (q[0] === 'water') cl += q[1]; }); cl = front ? Math.min(cl, front === 1 ? 9.7 : 1e9) : 0;
    if (cl) { const h = Math.max(1, Math.round(2 * deep(cl))); P.part('pool_' + h, 'glass', [0.42, 0.66, 0.74], { y: HIGH }); const top = h / 2; P.part('face', 'water', [0.30, 0.95, 1], { y: HIGH - 24.1 + top, size: [2 * Math.sqrt(2 * 24.1 * top - top * top) - 0.3, 1, 34], how: [0.5 * much, 1, 0] }); }
    t.lies.forEach((q, i) => {
      const p = lie(q, i, q[2]);
      if (q[0] === 'coin') { const up = told ? t.told[5 + coin] || 0 : 0; ++coin; P.part('coin', 'enamel', 'blue', { x: p[0], y: p[1] + up, z: p[2], turn: i + up, roll: up > 0.2 ? up * 1.7 : 0, size: 0.75 + q[1] / 40 }); }
      else if (q[0] === 'water') P.part('jug', 'rubber', 'blue', { x: p[0], y: p[1], z: p[2] });
      else { const l = Math.min(q[1], 40); P.in({ x: p[0], y: p[1], z: p[2], tip: 0.7 + i }, () => { P.part('slit', 'flat', 'black', { z: 0.12, size: [l, l, 1] }); P.part('clip', 'rubber', 'blue', { z: 0.4 }); }); }
    });
    // ---- the skin that is struck: one sees through it
    P.in({ y: HIGH, z: HALF, roll: PI / 2 }, () => P.part('skin', 'glass', [0.86, 0.90, 0.92], { how: [-0.7 * much, WIDE, 1] })); P.in({ x: 0, y: lands(place), z: HALF, roll: PI / 2 }, () => { P.part('patch', 'felt', 'black', { x: AXLE[0] }); if (torn > 0.2) P.part('hole', 'flat', 'black', { x: 0, y: 0.16, size: [torn, 1, torn] }); });
    for (let i = 0; i < Math.min(3, more(0)); ++i) { const q = 1 + 4 * i, l = Math.max(2, more(q + 3) / 5); P.part('slit', 'flat', 'black', { x: (more(q) - 128) / 4, y: HIGH + (more(q + 1) - 128) / 4, z: HALF + 0.12, tip: more(q + 2) / 255 * PI, size: [l, l, 1] }); }
    // ---- the beater: on the skin when it struck, held there while it is buried, and thrown back by its spring
    const { lean, long: l } = reach(place), s = k.since, free = 1 - Math.min(1, held * 1.4), wait = 0.42, off = s < 2 ? wait * (1 - Math.exp(-s * 16) * Math.cos(s * 13)) : wait, a = lean + 0.015 + off * free;
    P.part('foot', 'metal', [0.10, 0.10, 0.11]); P.in({ x: AXLE[0], y: AXLE[1], z: AXLE[2] }, () => { P.part('coil', 'steel', 'steel', { x: 2.2, tip: 0 }); P.in({ roll: a }, () => { P.part('axle', 'steel', 'steel'); P.part('shaft', 'steel', 'steel', { size: [1, l, 1] }); P.part('collar', 'rubber', 'blue', { y: Math.min(l - 3.6, 5) });
      const wood = t.v('BEATER') > 50; P.in({ y: l, roll: -lean }, () => P.in({ turn: wood ? PI : 0 }, () => { P.part('felt', 'felt', 'cream'); P.in({ turn: PI }, () => P.part('wood', 'wood', 'beech')); })); }); });
    P.light(0, HIGH, HALF + 9, 44, 'sound', 0.4 * much);
  },
  HALF, HIGH, lands, reach, AXLE, HEAD,
  close: (what, at, wide = 58) => ({ pts: [[-wide / 2, HIGH, HALF], [wide / 2, HIGH, HALF], [0, 2, HALF + 8], [0, HIGH + 24, HALF]], pitch: 0.3, turn: -PI / 2 + 0.5 }),
  /** what a hand can take hold of: the pillow, the shaft's collar, one lug, the skin itself, and what lies in it */
  grips(t) {
    const soft = t.v('PILLOW') / 100, a = PI / LUGS * 11, { lean, long } = reach(t.v('PLACE') / 100), y = Math.min(long - 3.6, 5) + 0.8;
    const list = [{ dial: 'PILLOW', at: soft > 0.03 ? [-7, 16, 15] : [2, 6, -28], by: [18, 0, 0] }, { dial: 'PLACE', at: [AXLE[0], AXLE[1] + y * Math.cos(lean), AXLE[2] + y * Math.sin(lean) + 1], by: [0, -14, 0], r: 26 }, { dial: 'LUG', at: [Math.cos(a) * 28.2, HIGH - Math.sin(a) * 28.2, 23], by: [0, 14, 0], r: 26 }, { part: 0, along: 0.35, at: [-6, HIGH + 8, HALF], r: 34 }];
    t.lies.forEach((q, i) => list.push({ lies: i, at: lie(q, i, q[2]), way: f => lie(q, i, f) })); return list;
  },
});
})();
