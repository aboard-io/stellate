// The wind chimes as they are drawn: six brass tubes on cords round a wooden clapper, and under it a sail that takes the wind. The
// clapper, the sail and the tubes are where the engine has them (src/stellate88/table/Chimes.h: the ring, the clapper and the
// lengths are the same numbers there).
(function () {
'use strict';
const T = Math.PI * 2, HUNG = 90, TOP = 88.5, MEETS = 24 + HUNG - TOP, SAIL = 82.6, STANDS = [2, 0, 4, 5, 1, 3], RING = 6.4;
const SCALE = [0, 2, 4, 5, 7, 9, 11], FIVE = [0, 1, 2, 4, 5], CHORD = [0, 2, 4];
/** how long the k-th tube is: a longer one for a lower note */
const long = (t, k) => { const how = t.v('TUNED'), d = t.v('DEGREE') - 1 + (how === 0 ? k : how === 1 ? FIVE[k % 5] + 7 * Math.floor(k / 5) : CHORD[k % 3] + 7 * Math.floor(k / 3)); return 42 * Math.pow(2, 0.5 * (6 - (12 * (t.v('OCTAVE') + 1) + SCALE[d % 7] + 12 * Math.floor(d / 7)) / 12)); };
S88TableLook('chimes', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'self', selfWhy: 'Wind-driven wooden clapper strikes the hanging brass tubes',
    wide: 3.5, range: [48, 67], front: [0, 0, 1], up: [0, 0, 1],
    items: [0, 4, 7, 12, 16, 19].map((s, k) => { const a = ((STANDS[k] ?? 0) + .5) / 6 * T; return [48 + s, Math.cos(a) * RING, HUNG - MEETS, Math.sin(a) * RING, 2.2, 22, 2.2, 2, 0]; }),
  }) : {}),
  ends: { out: [[13, 1, 0]] },
  shapes(K) {
    return {
      stand: K.join([K.lathe([[0.001, 0], [13.2, 0], [13.3, 0.3], [13.1, 1.3], [12.7, 1.6], [0.001, 1.6]], 72)], [K.box(1.7, 92, 1.7, 0.3), K.at(-12.2, 47.4, 0)], [K.box(16.2, 1.7, 1.7, 0.3), K.at(-4.8, 93.2, 0)], [K.box(5, 1, 1.1, 0.2), K.mul(K.at(-10.4, 90.6, 0), K.tip(0.8))]),
      disc: K.join([K.lathe([[0.001, 89.8], [7.6, 89.8], [7.9, 90.1], [7.6, 90.7], [0.001, 90.9]], 64)], [K.lathe([[0.12, 90.8], [0.12, 92.5]], 8)]),
      cords: K.join(...STANDS.map(k => { const a = (k + 0.5) / 6 * T; return [K.lathe([[0.09, 84.5], [0.09, 90]], 6), K.at(Math.cos(a) * RING, 0, Math.sin(a) * RING)]; })),
      tube: K.lathe([[0.86, -1], [1.1, -1], [1.1, 0], [0.86, 0], [0.86, -1]], 32),
      line: K.lathe([[0.08, -1], [0.08, 0]], 8), clapper: K.lathe([[0.001, -0.95], [2.1, -0.9], [2.5, -0.5], [2.5, 0.5], [2.1, 0.9], [0.001, 0.95]], 44),
      sail: K.sheet((u, v) => { const s = Math.sin(u * Math.PI), y = -(v * 6 - 0.6); return [0.5 * Math.cos(u * Math.PI) * (v - 0.3), y, (u - 0.5) * (3.6 + 1.8 * Math.sin(v * Math.PI * 0.8)) * (0.9 + 0.1 * s)]; }, 12, 10, 0.12),
    };
  },
  draw(P, t) {
    const x = t.told.length ? t.eased(0) : 0, y = t.told.length ? t.eased(1) : 0, off = Math.min(6, Math.hypot(x, y)), way = Math.atan2(y, x), lean = Math.asin(off / MEETS);
    P.part('stand', 'walnut'); P.part('disc', 'beech'); P.part('cords', 'cord', 'white');
    for (let k = 0; k < 6; ++k) { const a = (STANDS[k] + 0.5) / 6 * T, s = t.told.length ? t.eased(2 + k) : 0; P.in({ y: HUNG, turn: a }, () => P.in({ x: RING, tip: s / MEETS }, () => P.part('tube', 'brass', null, { y: TOP - HUNG, size: [1, long(t, k), 1], how: [t.still ? 0 : Math.min(1, Math.abs(s) * 0.7)] }))); }
    P.in({ y: HUNG, turn: way }, () => { P.in({ tip: lean }, () => { P.part('line', 'cord', 'white', { size: [1, MEETS, 1] }); P.in({ turn: -way }, () => P.part('clapper', 'beech', null, { y: -MEETS })); });
      // (the sail hangs from the clapper, and its long cord does not lean as far)
      P.in({ x: Math.sin(lean) * MEETS, y: -Math.cos(lean) * MEETS, tip: lean * 0.3 }, () => { P.part('line', 'cord', 'white', { size: [1, SAIL - MEETS, 1] }); P.in({ turn: -way }, () => P.part('sail', 'paper', 'blue', { y: MEETS - SAIL })); }); });
    P.light(0, 68, 0, 18, 'sound', t.loud * 0.5);
  },
});
})();
