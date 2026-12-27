// The tuning machine as it is drawn: a post on a gear, a rail, and a carriage that reaches out over the pins with a wrench at the end of a
// spindle and a plectrum beside it. Where on the rail it is and how far round its wrench stands, the engine tells (Tuner.h).
(function () {
'use strict';
const HIGH = 39;
S88TableLook('tuner', {
  ends: { out: [[2.2, 22, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      tower: K.tower(1.2, 37), pole: K.lathe([[0.8, 0], [0.8, 1]], 20), rail: K.join([K.box(2.8, 1.4, 29.6, 0.3), K.at(0, 37.7, 0)]), lens: K.join([K.lathe([[1.5, -0.14], [1.75, 0], [1.5, 0.14], [1.35, 0], [1.5, -0.14]], 32), K.tip(Math.PI / 2)]), glass: K.join([K.lathe([[0.001, 0], [1.4, 0]], 32), K.tip(Math.PI / 2)]),
      carriage: K.box(3.2, 1.6, 3, 0.35), beam: K.join([K.box(1, 0.9, 1.1, 0.2), K.at(0.5, 0, 0)]), chuck: K.lathe([[0.001, -1.3], [0.9, -1.3], [1.1, -0.8], [1.1, 1], [0.6, 1.5], [0.001, 1.5]], 24),
      spindle: K.lathe([[0.28, 0], [0.28, 1]], 12), socket: K.lathe([[0.3, 0], [0.62, 0], [0.62, 1.6], [0.3, 2]], 6), tee: K.join([K.lathe([[0.32, -3.4], [0.32, 3.4]], 12), K.tip(Math.PI / 2)], ...[-1, 1].map(s => [K.lathe([[0.001, -0.6], [0.6, -0.6], [0.6, 0.6], [0.001, 0.6]], 16), K.mul(K.at(s * 3.6, 0, 0), K.tip(Math.PI / 2))])),
      feather: K.join([K.box(0.12, 5, 0.7, 0.04), K.at(0, 2.5, 0)]),
    };
  },
  more(K, name) { const [what, a] = name.split('_'), n = +a; return what === 'gear' ? K.gear(n, n * 3.6 / K.TAU, 4.4, 5.3) : null; },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, sign, at, teeth } = t.rim, roof = Math.min(33, t.told[6] || 0), reach = t.v('REACH'), q = t.keep, lift = Math.max(0, (t.told[6] || 0) - 33);
    if (lift > 0) P.part('pole', 'metal', 'steel', { y: 36.5, size: [1, lift + 1, 1] }); P.part('rail', 'wood', 'walnut', { y: lift }); // (it stands as high as what it hits asks for)
    P.part('tower', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + sign * at * T / n });
    const up = t.stroke(0.16) * 1.6, to = t.told[8] || 0; q.turned ??= to; let d = to - q.turned; d -= Math.round(d); q.turned += d * Math.min(1, t.dt * 12);
    P.in({ y: lift, z: t.eased(7) }, () => {
      P.part('carriage', 'metal', 'brass', { y: HIGH + 0.2 }); P.part('beam', 'metal', 'steel', { y: HIGH, size: [reach, 1, 1] });
      P.in({ x: 1, y: HIGH + 2.6 }, () => { P.part('lens', 'metal', 'brass'); P.part('glass', 'steel', 'steel'); }); // (an eyeglass, though it has no eye either)
      P.in({ x: reach, y: roof + 0.4 + up, turn: q.turned * T }, () => { P.part('socket', 'steel', 'steel'); P.part('spindle', 'metal', 'steel', { y: 1.8, size: [1, HIGH - roof + 3 - 1.8, 1] }); P.part('tee', 'enamel', 'blue', { y: HIGH - roof + 3 }); });
      P.part('chuck', 'metal', 'brass', { x: reach, y: HIGH }); P.part('feather', 'enamel', [0.7, 0.66, 0.55], { x: reach + 2, y: roof + 0.2 + up * 0.7, tip: -0.25 * (t.told[5] || 0) });
    });
  },
});
})();
