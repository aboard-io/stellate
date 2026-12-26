// The wind chimes as they are drawn: six brass tubes on cords round a wooden clapper, and under it a sail that takes the wind. The
// clapper, the sail and the tubes are where the engine has them (src/stellate88/table/Chimes.h: the ring, the clapper and the
// lengths are the same numbers there).
(function () {
'use strict';
const T = Math.PI * 2, HUNG = 62, TOP = 60.5, MEETS = 21 + HUNG - TOP, SAIL = 54.6, STANDS = [2, 0, 4, 5, 1, 3], RING = 6.4;
const SCALE = [0, 2, 4, 5, 7, 9, 11], FIVE = [0, 1, 2, 4, 5], CHORD = [0, 2, 4];
/** how long the k-th tube is: a longer one for a lower note */
const long = (t, k) => { const how = t.v('TUNED'), d = t.v('DEGREE') - 1 + (how === 0 ? k : how === 1 ? FIVE[k % 5] + 7 * Math.floor(k / 5) : CHORD[k % 3] + 7 * Math.floor(k / 3)); return 38 * Math.pow(2, 0.2 * (6 - (12 * (t.v('OCTAVE') + 1) + SCALE[d % 7] + 12 * Math.floor(d / 7)) / 12)); };
S88TableLook('chimes', {
  ends: { out: [[13, 1, 0]] },
  shapes(K) {
    return {
      stand: K.join([K.lathe([[0.001, 0], [13.2, 0], [13.3, 0.3], [13.1, 1.3], [12.7, 1.6], [0.001, 1.6]], 72)], [K.box(1.7, 64, 1.7, 0.3), K.at(-12.2, 33.4, 0)], [K.box(16.2, 1.7, 1.7, 0.3), K.at(-4.8, 65.2, 0)], [K.box(5, 1, 1.1, 0.2), K.mul(K.at(-10.4, 62.6, 0), K.tip(0.8))]),
      disc: K.join([K.lathe([[0.001, 61.8], [7.6, 61.8], [7.9, 62.1], [7.6, 62.7], [0.001, 62.9]], 64)], [K.lathe([[0.12, 62.8], [0.12, 64.5]], 8)]),
      cords: K.join(...STANDS.map(k => { const a = (k + 0.5) / 6 * T; return [K.lathe([[0.09, 56.5], [0.09, 62]], 6), K.at(Math.cos(a) * RING, 0, Math.sin(a) * RING)]; })),
      tube: K.lathe([[0.86, -1], [1.1, -1], [1.1, 0], [0.86, 0], [0.86, -1]], 32),
      line: K.lathe([[0.08, -SAIL], [0.08, 0]], 8), clapper: K.lathe([[0.001, -0.95], [2.1, -0.9], [2.5, -0.5], [2.5, 0.5], [2.1, 0.9], [0.001, 0.95]], 44),
      sail: K.sheet((u, v) => { const s = Math.sin(u * Math.PI), y = -(v * 6 - 0.6); return [0.5 * Math.cos(u * Math.PI) * (v - 0.3), y, (u - 0.5) * (3.6 + 1.8 * Math.sin(v * Math.PI * 0.8)) * (0.9 + 0.1 * s)]; }, 12, 10, 0.12),
    };
  },
  draw(P, t) {
    const x = t.told.length ? t.eased(0) : 0, y = t.told.length ? t.eased(1) : 0, off = Math.min(6, Math.hypot(x, y)), way = Math.atan2(y, x), lean = Math.asin(off / MEETS);
    P.part('stand', 'wood', 'walnut'); P.part('disc', 'wood', 'beech'); P.part('cords', 'cord', 'white');
    for (let k = 0; k < 6; ++k) { const a = (STANDS[k] + 0.5) / 6 * T, s = t.told.length ? t.eased(2 + k) : 0; P.in({ y: HUNG, turn: a }, () => P.in({ x: RING, tip: s / MEETS }, () => P.part('tube', 'metal', 'brass', { y: TOP - HUNG, size: [1, long(t, k), 1], how: [t.still ? 0 : Math.min(1, Math.abs(s) * 0.7)] }))); }
    P.in({ y: HUNG, turn: way }, () => P.in({ tip: lean }, () => { P.part('line', 'cord', 'white'); P.in({ turn: -way }, () => { P.part('clapper', 'wood', 'beech', { y: -MEETS }); P.part('sail', 'paper', 'blue', { y: -SAIL }); }); }));
    P.light(0, 42, 0, 16, 'sound', t.loud * 0.5);
  },
});
})();
