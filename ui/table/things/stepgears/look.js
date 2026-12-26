// The step gears as they are drawn: a round frame on six pillars, a small gear low on each for others to stand at, and above them
// the train itself: on the middle arbor a stack of six wheels, each in the teeth of one on the six around it. The sizes are the
// ones that give those speeds: nine centimetres are shared out between each two as the ratio asks.
(function () {
'use strict';
const APART = 9, STEPS = 6, R = STEPS * 3.6 / (Math.PI * 2), RATIO = [1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 8], LOW = 18.4, UP = 1.5, MIDDLE = 1 / 2; // (the middle arbor goes at half the first one's speed)
/** teeth so that all of them are as close: a pinion's and its wheel's, in quarters of a step, as whole as can be */
const pair = k => { const f = k / MIDDLE, wheel = Math.round(63 / (1 + f)); return [63 - wheel, wheel]; };
S88TableLook('stepgears', {
  ends: {},
  shapes(K) {
    const T = K.TAU, six = (s, r = APART) => K.join(...RATIO.map((_, i) => [s, K.mul(K.turn(-i / 6 * T), K.at(r, 0, 0))]));
    const toothed = (n, r, y) => { const deep = 0.24, tooth = a => { const f = ((a / T * n) % 1 + 1) % 1, d = Math.min(f, 1 - f); return r + deep * (d < 0.16 ? 1 : d > 0.36 ? -1 : 1 - (d - 0.16) / 0.1); };
      return r > 3.2 ? K.join([K.plate(tooth, r - 0.9, y, y + 0.7, n * 8)], [K.lathe([[0.3, y], [1, y], [1, y + 0.75], [0.3, y + 0.75]], 28)], ...[0, 1, 2, 3].map(i => [K.box(r - 1.4, 0.5, 0.5, 0.06), K.mul(K.turn((i + 0.5) / 4 * T), K.at((r - 1.4) / 2 + 0.8, y + 0.35, 0))])) : K.plate(tooth, 0, y, y + 0.7, n * 8); };
    const out = { };
    RATIO.forEach((k, i) => { const [a, b] = pair(k), r = APART * b / (a + b); out['wheel' + i] = toothed(b, r, LOW + i * UP); });
    return {
      base: K.join([K.lathe([[0.001, 0.02], [9, 0], [9.2, 0.3], [9.2, 1], [8.8, 1.5], [0.001, 1.5]], 72)]),
      frame: K.join([K.plate(a => 10 + 1.6 * Math.pow(Math.abs(Math.cos(a * 3)), 3), 6.6, 16.4, 17, 192)], [K.plate(a => 10 + 1.6 * Math.pow(Math.abs(Math.cos(a * 3)), 3), 7.4, 27.6, 28.1, 192)], ...[0, 1, 2].map(i => [K.box(15, 0.5, 0.9, 0.1), K.mul(K.turn(i / 3 * T + T / 12), K.at(0, 27.85, 0))]), [K.join(...[0, 1, 2, 3, 4, 5].map(i => [K.lathe([[0.42, 16.9], [0.3, 17.4], [0.26, 22], [0.3, 27.2], [0.42, 27.7], [0.42, 28.3], [0.001, 28.6]], 14), K.mul(K.turn((i + 0.5) / 6 * T), K.at(9.5, 0, 0))]))]),
      pillars: K.join(...[0, 1, 2, 3, 4, 5].map(i => [K.lathe([[0.55, 1.4], [0.7, 1.8], [0.34, 2.6], [0.34, 15.4], [0.6, 16], [0.6, 16.5]], 16), K.mul(K.turn((i + 0.5) / 6 * T), K.at(7.2, 0, 0))])),
      arbors: K.join([six(K.lathe([[0.32, 1.4], [0.32, 28.4], [0.55, 28.5], [0.001, 28.7]], 14))], [K.lathe([[0.36, 1.4], [0.36, 28.4], [0.7, 28.5], [0.001, 28.8]], 14)]),
      low: K.join([K.gear(STEPS, R, 4.4, 5.6)], [K.lathe([[0.3, 3.9], [1.1, 3.9], [1.1, 6.3], [0.3, 6.5]], 24)]),
      // how much slower it is, told by the holes in its boss: one, two, three, four, five, eight
      collar: K.lathe([[0.3, 6.4], [1.5, 6.4], [1.5, 6.9], [0.3, 6.95]], 28), spot: K.lathe([[0.19, 0.01], [0.001, 0.012]], 10),
      stack: K.join(...RATIO.map((k, i) => { const [a, b] = pair(k); return [toothed(a, APART * a / (a + b), LOW + i * UP)]; })),
      ...out,
    };
  },
  draw(P, t) {
    const T = Math.PI * 2, { at, sign, arbors } = t.rim, turned = k => sign * at * k * T / STEPS;
    P.part('base', 'wood', 'walnut'); P.part('frame', 'metal', 'brass'); P.part('pillars', 'metal', 'brass'); P.part('arbors', 'metal', 'steel');
    P.part('stack', 'metal', 'steel', { turn: -turned(MIDDLE) });
    arbors.forEach((q, i) => {
      const a = turned(q.k), say = Math.round(1 / q.k);
      P.part('low', 'metal', 'brass', { x: q.x, z: q.y, turn: q.teeth + a });
      P.in({ x: q.x, z: q.y, turn: a }, () => { P.part('collar', 'metal', 'steel'); for (let n = 0; n < say; ++n) P.part('spot', 'flat', [0.02, 0.02, 0.02], { x: Math.cos(n / say * T) * (say > 1 ? 1.12 : 0.9), z: Math.sin(n / say * T) * (say > 1 ? 1.12 : 0.9), y: 6.95 }); });
      const [m, n] = pair(q.k), way = Math.atan2(q.y, q.x); // (a tooth of the wheel in a gap of the pinion's)
      P.part('wheel' + i, 'metal', 'brass', { x: q.x, z: q.y, turn: way + Math.PI - (0.5 - ((way + turned(MIDDLE)) * m / T)) * T / n });
    });
  },
});
})();
