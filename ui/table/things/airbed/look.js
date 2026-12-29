// The airbed as it is drawn: five tubes of blue rubber, a horn or a reed in each of the six valves of its front edge, a
// suitcase on top, and a foot pump with its regulator beside it. It faces along x. Sizes are the engine's
// (src/stellate88/table/Airbed.h): 15 cm high, the edge at 13, the suitcase at -9, -13, the plug at the far end.
(function () {
'use strict';
const TOP = 15, EDGE = 12.6, CASE = [-9, -13], FILL = [-9, 20], PUMP = [23, -39], BAG = [21.5, -23];
/** the valves: where along the edge, and how wide the horn in it is */
const VALVES = [[-7.5, 6.6], [7, 5.6], [19, 4.8], [29, 4], [37, 3.4], [43.8, 2.9]];
const soft = u => u * u * (3 - 2 * u);
/** one tube of the bed, lying along z: round ends, and drawn in a little where it is welded */
const sausage = K => K.lathe(Array.from({ length: 33 }, (_, i) => { const u = i / 32 * 2 - 1, y = Math.sin(u * Math.PI / 2) * 48; return [Math.max(0.01, Math.pow(1 - Math.pow(Math.abs(y / 48), 7), 0.5) * (1 - 0.035 * (1 + Math.cos(y / 12 * K.TAU)))), y]; }), 20);
/** a horn one wide at its mouth: straight out of the valve, then up, and open at the end */
const horn = (u, v) => {
  const a = u * 1.02, x = 3.1 * (Math.sin(a) / 1.02) + 0.1 * u, y = 3.1 * (1 - Math.cos(a)) / 1.02, r = 0.15 + 0.13 * u + 0.72 * Math.pow(u, 7), q = v * Math.PI * 2, c = Math.cos(q) * r;
  return [x - Math.sin(a) * c, y + Math.cos(a) * c, Math.sin(q) * r];
};
/** a bellows of five folds, one high and one wide */
const folds = K => K.lathe([[0.001, 0], ...Array.from({ length: 11 }, (_, i) => [i & 1 ? 0.78 : 1, i / 10]), [0.001, 1]], 36);
/** the suitcase: the more is in it the higher it is */
const packed = (P, kg) => { const size = [1, 0.75 + kg / 60, 1]; P.part('case', 'enamel', 'red', { size }); P.part('brass', 'brass', null, { size }); };
S88TableLook('airbed', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'self', selfWhy: 'Pressurized airbed valves sound horns and reeds',
    wide: 5, range: [48, 60], front: [0, 0, 1], up: [0, 1, 0],
    items: [0, 2, 4, 7, 9, 12].map((s, k) => [48 + s, -18 + k * 7, 10, 12, 5, 5, 6, 0, 0]),
  }) : {}),
  ends: { out: [[14, 2.2, 13]] },
  shapes(K) {
    const along = K.roll(Math.PI / 2);
    const hose = pts => K.tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24, q = 1 - t; return [0, 1, 2].map(k => q * q * q * pts[0][k] + 3 * q * q * t * pts[1][k] + 3 * q * t * t * pts[2][k] + t * t * t * pts[3][k]); }), 0.75, 12);
    return {
      bed: K.join(...[0, 1, 2, 3, 4].map(i => [sausage(K), K.mul(K.mul(K.at(-26.6 + i * 8.8, TOP / 2, 0), K.size(5.1, TOP / 2, 1)), along)])),
      trim: K.join([hose([[PUMP[0] - 3, 1.2, PUMP[1] + 6], [PUMP[0] - 4, 0.8, PUMP[1] + 10], [BAG[0], 0.8, BAG[1] - 12], [BAG[0], 1.2, BAG[1] - 3]])], [hose([[BAG[0] - 3, 1.2, BAG[1]], [BAG[0] - 9, 1, BAG[1]], [16, 1.5, BAG[1] + 3], [EDGE - 2, 3.4, BAG[1] + 3]])]),
      horn: K.sheet(horn, 20, 24, 0.05),
      reed: K.join([K.box(1.2, 0.95, 1.5, 0.12), K.at(0.75, 0, 0)], [K.box(0.18, 1.25, 1.9, 0.07), K.at(1.4, 0, 0)], [K.box(0.1, 0.8, 0.3, 0.03), K.at(1.62, 0.04, -0.42)], [K.box(0.1, 0.8, 0.3, 0.03), K.at(1.62, 0.04, 0.42)], [K.lathe([[0.2, 0], [0.2, 0.4]], 16), K.tip(-Math.PI / 2)]),
      mouth: K.lathe([[1, 0], [0.86, 0.06], [0.5, 0.12], [0.001, 0.14]], 32),
      collar: K.join([K.lathe([[0.72, -0.6], [0.72, 0], [0.62, 0.22], [0.3, 0.3], [0.3, 0.75], [0.001, 0.75]], 28), K.tip(-Math.PI / 2)]),
      case: K.join([K.box(34, 7.3, 40, 1.1), K.at(0, 3.75, 0)], [K.box(34, 6.3, 40, 1.1), K.at(0, 10.85, 0)]),
      brass: K.join(...[-1, 1].flatMap(z => [[K.box(0.7, 2.6, 2.6, 0.2), K.at(17, 7.6, z * 12)], [K.box(0.9, 1, 1, 0.2), K.at(17.6, 7.6, z * 5)], ...[-1, 1].flatMap(x => [0.9, 13.2].map(y => [K.box(3.4, 1.8, 3.4, 0.7), K.at(x * 15.6, y, z * 18.6)]))]),
        [K.tube([[17.6, 7.6, -5], [19.4, 7.4, -4.4], [20, 7.2, -2.5], [20, 7.2, 2.5], [19.4, 7.4, 4.4], [17.6, 7.6, 5]], 0.55, 12)]),
      board: K.box(1, 1, 1, 0.07), folds: folds(K), ball: K.lathe(Array.from({ length: 17 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 16; return [Math.max(0.001, Math.cos(a)), Math.sin(a)]; }), 24),
    };
  },
  draw(P, t) {
    const kpa = t.eased(0), high = Math.max(0.12, 1 - t.eased(1) / TOP), sunk = t.eased(2), limp = Math.max(0, 1 - kpa / Math.max(0.05, t.v('TAUT') * 0.8)), kind = t.v('VOICE'), kg = t.v('LOAD');
    // (the welds hold it in; between them it swells as hard as it is blown up)
    P.part('bed', 'skin', 'blue', { size: [1, high, 1], glow: limp, how: [0.5 * Math.min(1.5, kpa / 1.2) * (1 - limp), 12, 2] });
    P.part('trim', 'rubber');
    // what is in the valves hangs as the air goes, and lifts its head to speak
    const held = Math.round((t.told[5] % 1 || 0) * 10) - 1, inside = Math.floor((t.told[5] || 0) + 0.001);
    VALVES.forEach(([z, r], i) => {
      const way = t.eased(6 + i), brass = kind === 2 || kind === 1 && i < 3, on = Math.max(0, Math.min(1, way * 1.4));
      P.in({ x: EDGE, y: Math.max(r * 0.42, 7.5 * high), z, tip: -0.42 * limp + 0.07 * on }, () => {
        P.part('collar', 'rubber', null, { size: brass ? r * 0.62 : r * 0.75 });
        if (brass) P.part('horn', 'brass', null, { size: r, x: r * 0.2 }); else P.part('reed', 'metal', 'grey', { size: r * 0.92, x: r * 0.15 });
        const at = brass ? { x: r * 2.48, y: r * 1.24, tip: 1.02 - Math.PI / 2, size: r * 0.46 } : { x: r * 1.61, y: 0, tip: -Math.PI / 2, size: [r * 0.36, 0.3, r * 0.1] };
        if (on > 0.02) { P.part('mouth', 'lamp', 'sound', { ...at, glow: (brass ? 1.2 : 0.75) * on }); P.light(at.x + r * 0.5, at.y + r * 0.6, 0, 3 * r, 'sound', (brass ? 0.34 : 0.07) * on); }
        if (held === i && inside > 0) P.part('ball', 'marble', 'green', { x: at.x, y: at.y + (brass ? 0.5 : 0), size: [0.8, 0.8, 0.8 + 0.35 * on] });
      });
    });
    // the marbles that wait lie against the skin and show through it
    for (let i = held >= 0 ? 1 : 0; i < inside; ++i) P.part('ball', 'skin', 'blue', { x: 4.2, y: TOP * high - 0.35, z: -30 + i * 7, size: 1.1 });
    if (kg > 0.3 && !t.told.length) P.in({ x: CASE[0], y: Math.max(0.2, TOP * high - sunk - 0.3), z: CASE[1] }, () => packed(P, kg));
    // the valve it is filled by, and the plug: in, or beside its hole
    P.part('collar', 'rubber', null, { x: FILL[0], y: TOP * high - 0.4, z: FILL[1], tip: Math.PI / 2, size: 2.2 });
    P.part('collar', 'rubber', null, { x: -9, y: 6 * high, z: 47, turn: Math.PI / 2, size: 2.4 });
    if (t.v('PLUG')) P.part('ball', 'rubber', 'white', { x: -3, y: 0.9, z: 52, size: [1.3, 0.9, 1.3] }); else P.part('ball', 'rubber', 'white', { x: -9, y: 6 * high, z: 49, size: [1.3, 1.3, 0.9] });
    // the foot pump: hinged at the back, its bellows between two boards
    const down = soft(Math.max(0, Math.min(1, t.eased(3)))), lift = 0.44 - 0.36 * down;
    P.in({ x: PUMP[0], z: PUMP[1] }, () => {
      P.part('board', 'beech', null, { y: 0.7, size: [14.5, 1.3, 13] });
      P.part('folds', 'rubber', null, { x: 0.8, y: 1.3, size: [5.2, 0.6 + 7.6 * Math.sin(lift), 5.2], tip: lift * 0.5 });
      P.in({ x: -6.8, y: 1.7, tip: lift }, () => P.part('board', 'beech', null, { x: 6.8, y: 0.5, size: [14, 1.1, 11.5] }));
    });
    // the regulator: a small bellows with a board on it, that stands as high as it is full
    const bag = 1.4 + 7 * Math.max(0, Math.min(1, t.eased(4)));
    P.part('folds', 'rubber', 'red', { x: BAG[0], y: 0.5, z: BAG[1], size: [4.4, bag, 4.4] });
    P.part('board', 'walnut', null, { x: BAG[0], y: bag + 0.9, z: BAG[1], size: [9.4, 0.9, 9.4] });
  },
  /** the suitcase, as the engine has it: its middle lies 1.6 cm before the case's own, for the handle */
  body(P, b, t) { if (b.form === 'suitcase') P.in({ x: CASE[0] + 7.4, y: -0.3 }, () => packed(P, t ? t.v('LOAD') : 20)); },
  loose(P, b) { P.part('ball', 'marble', 'green', { size: b.r, roll: b.rolled || 0 }); },
});
})();
