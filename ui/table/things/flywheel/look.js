// The flywheel as it is drawn: a toothed wheel, on it a heavy iron one with a red rim, and a cord wound round the axle, whose blue
// toggle is what a hand has hold of. How far the cord is out is what the engine has (src/stellate88/table/Flywheel.h).
(function () {
'use strict';
const STEPS = 14, R = STEPS * 3.6 / (Math.PI * 2);
S88TableLook('flywheel', {
  ends: { wheel: [0, 18.2, 0, 1.6] },
  shapes(K) {
    const T = K.TAU;
    return {
      foot: K.lathe([[0.001, 0.05], [6.4, 0], [6.4, 0.9], [5.4, 1.6], [2.4, 2.3], [1.4, 3.2], [1.4, 4.4]], 56),
      great: K.gear(STEPS, R, 4.4, 5.4),
      rim: K.lathe([[6, 0], [7.5, 0], [7.65, 0.12], [7.65, 0.88], [7.5, 1], [6, 1], [5.9, 0.88], [5.9, 0.12], [6, 0]].reverse(), 72),
      spokes: K.join([K.lathe([[0.001, 0.1], [1.9, 0.1], [2, 0.3], [2, 0.9], [0.001, 0.95]], 32)], ...Array.from({ length: 6 }, (_, i) => [K.box(4.6, 0.34, 0.95, 0.12), K.mul(K.turn(i / 6 * T), K.at(4, 0.5, 0))])),
      axle: K.lathe([[0.6, 5], [0.6, 12.4], [2.3, 12.6], [2.3, 13], [1.2, 13.2], [1.2, 15.8], [2.3, 16], [2.3, 16.4], [0.6, 16.6], [0.6, 17], [1.75, 17.2], [1.75, 17.5], [1.5, 17.7], [1.5, 18.6], [1.75, 18.9], [1.75, 19.2], [0.4, 19.4], [0.4, 20.3], [0.001, 20.5]], 36),
      cord: K.lathe([[1.2, 0], [1.62, 0.16], [1.2, 0.32]], 28), line: K.lathe([[0.17, 0], [0.17, 1]], 10),
      toggle: K.lathe([[0.001, -2.3], [0.55, -2.2], [0.72, -1.4], [0.6, 0], [0.72, 1.4], [0.55, 2.2], [0.001, 2.3]], 24),
      frame: K.join([K.box(1.4, 12.6, 1.4, 0.2), K.at(-9.3, 8.2, 2.6)], [K.box(4, 1, 3, 0.2), K.at(-8.4, 1.2, 2.6)], [K.box(1.4, 1, 3.4, 0.2), K.at(-9.3, 14.5, 1.3)]), eye: K.lathe([[0.36, -0.7], [0.62, -0.7], [0.62, 0.7], [0.36, 0.7]], 20),
      block: K.box(2.2, 3.4, 3, 0.25),
    };
  },
  draw(P, t) {
    const { sign, at, teeth } = t.rim, a = teeth + sign * at * Math.PI * 2 / STEPS, thick = 1.6 + 1.05 * Math.log2(t.v('WEIGHT') * 2), out = t.v('HAND') / 24, wound = Math.round((1 - out) * 7);
    P.part('foot', 'wood', 'walnut'); P.part('great', 'metal', 'brass', { turn: a });
    P.part('rim', 'enamel', 'red', { y: 5.9, turn: a, size: [1, thick, 1] }); P.part('spokes', 'metal', 'steel', { y: 5.9, turn: a, size: [1, thick, 1] }); P.part('axle', 'metal', 'steel', { turn: a });
    for (let i = 0; i <= wound; ++i) P.part('cord', 'string', [0.55, 0.45, 0.3], { y: 13.2 + i * 0.32 });
    P.part('frame', 'wood', 'walnut'); P.part('eye', 'metal', 'brass', { x: -9.3, y: 14.5, z: 1.45, tip: Math.PI / 2 });
    const long = 1.6 + out * 13; P.in({ x: -10, y: 14.5, z: 1.45 }, () => { P.part('line', 'string', [0.55, 0.45, 0.3], { tip: Math.PI / 2, size: [1, long, 1] }); P.part('toggle', 'enamel', 'blue', { x: -long }); });
    P.part('line', 'string', [0.55, 0.45, 0.3], { x: -0.2, y: 14.5, z: 1.45, tip: Math.PI / 2, size: [1, 9.8, 1] });
    P.part('block', 'wood', 'beech', { x: (t.v('BRAKE') > 0 ? 8.85 : 9.7), y: 7.6 });
  },
});
})();
