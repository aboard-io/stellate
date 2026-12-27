// The axe as it is drawn: a post on a gear, a toothed rail along its top with a carriage on it, and the axe, which turns about the
// carriage. How far along the rail it stands, how long until it falls and how high what it falls on is, the engine tells (Axe.h).
(function () {
'use strict';
const HINGE = 47.5, HEAD = 5.5;
S88TableLook('axe', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const edge = [[-6.2, 0], [-3, -0.5], [0, -0.65], [3, -0.5], [6.2, 0], [3.2, 4.2], [2.6, 7.6], [-2.6, 7.6], [-3.2, 4.2]]; // (the blade from its side)
    const side = z => { const m = { v: [], i: [] }, thin = y => z * (0.06 + 0.16 * Math.max(0, y)); m.v.push(0, 4, thin(4), 0, 0, Math.sign(z), 0, 0); edge.forEach(([x, y]) => m.v.push(x, y, thin(y), 0, 0, Math.sign(z), x / 10, y / 10)); edge.forEach((_, i) => { const a = i + 1, b = (i + 1) % edge.length + 1; m.i.push(0, a, b); }); return m; };
    return {
      tower: K.tower(1.5, 45.4), pole: K.lathe([[1, 0], [1, 1]], 20), rail: K.join([K.box(26.6, 1.5, 3.4, 0.3), K.at(0, 45.9, 0)], ...Array.from({ length: 24 }, (_, i) => [K.box(0.5, 0.5, 0.5, 0.05), K.at((i - 11.5) * 1.05, 46.7, 1.7)])),
      carriage: K.join([K.box(3, 1.2, 3.4, 0.3), K.at(0, 47, 0)], ...[-1, 1].map(s => [K.box(2, 3, 0.6, 0.2), K.at(0, 47.8, s * 1.4)])),
      eye: K.join([K.lathe([[0.001, -1.9], [0.7, -1.9], [0.7, 1.9], [0.001, 1.9]], 20), K.roll(Math.PI / 2)]),
      haft: K.join([K.box(1, 1.5, 0.95, 0.35), K.at(0.5, 0, 0)]), butt: K.join([K.box(5, 1.7, 1.2, 0.4), K.at(-2.5, 0, 0)]), weight: K.join([K.lathe([[0.001, -1.4], [2, -1.4], [2.2, 0], [2, 1.4], [0.001, 1.4]], 28), K.roll(Math.PI / 2)]),
      blade: K.join([side(1)], [side(-1)], [K.box(5.2, 2.6, 1.9, 0.3), K.at(0, 6.4, 0)]),
    };
  },
  more(K, name) { const [what, a] = name.split('_'), n = +a; return what === 'gear' ? K.gear(n, n * 3.6 / K.TAU, 4.4, 5.3) : null; },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, sign, at, teeth } = t.rim, roof = Math.min(40, t.told[6] || 0), reach = t.v('REACH'), lift = Math.max(0, (t.told[6] || 0) - 40);
    if (lift > 0) P.part('pole', 'metal', 'steel', { y: 45, size: [1, lift + 1, 1] }); P.part('rail', 'metal', 'brass', { y: lift }); // (it stands as high as what it hits asks for)
    P.part('tower', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + sign * at * T / n });
    const drop = HINGE - roof - HEAD, long = Math.hypot(reach, drop), low = Math.atan2(-drop, reach), up = t.stroke(0.36), tip = low + 1.95 * up;
    P.in({ x: t.eased(7), y: lift }, () => {
      P.part('carriage', 'metal', 'steel');
      P.in({ y: HINGE, tip }, () => {
        P.part('eye', 'metal', 'brass'); P.part('butt', 'metal', 'steel'); P.part('weight', 'metal', 'steel', { x: -5.4 }); P.part('haft', 'enamel', 'blue', { size: [long, 1, 1] });
        P.in({ x: long, tip: -low }, () => P.part('blade', 'steel', 'steel', { y: -HEAD, how: [t.told[5] || 0] }));
      });
    });
    P.light(reach + t.eased(7), roof + lift + 5, 0, 14, 'sound', (t.told[5] || 0) * 0.4);
  },
});
})();
