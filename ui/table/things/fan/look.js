// The fan as it is drawn: a desk fan with a heavy foot. It faces along x. Sizes are the engine's (src/stellate88/table/Fan.h):
// the axle 27 cm over the table, blades of 13.
(function () {
'use strict';
const HUB = 27, REACH = 13;
/** one blade: broad, its corners round, turned out of the plane more by the axle than at its end */
const blade = (u, v) => {
  const r = 2.4 + u * (REACH - 2.6), wide = 0.98 * Math.sqrt(Math.max(0.02, 1 - Math.pow((u - 0.56) / 0.62, 2))) * (1 - 0.2 * u);
  const a = (v - 0.5) * wide * 1.5 + u * 0.42, deep = (v - 0.5) * (3.6 - 1.5 * u);
  return [deep, Math.cos(a) * r, Math.sin(a) * r];
};
/** the wires in front of it or behind: rings, and rays that bulge */
const cage = (K, out, rays, rings) => {
  const x = r => out * (1 - Math.pow(r / 15.2, 2.4)), list = [];
  for (const r of rings) list.push([K.tube(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * K.TAU; return [x(r), Math.cos(a) * r, Math.sin(a) * r]; }), r > 14 ? 0.28 : 0.13, r > 14 ? 6 : 4)]);
  for (let k = 0; k < rays; ++k) { const a = k / rays * K.TAU; list.push([K.tube(Array.from({ length: 9 }, (_, i) => { const r = 2.6 + i / 8 * 12.4, b = a + r * 0.018; return [x(r), Math.cos(b) * r, Math.sin(b) * r]; }), 0.1, 3)]); }
  return K.join(...list);
};
S88TableLook('fan', {
  ends: { in: [[-10.4, 1.6, 0]], out: [[10.4, 1.6, 0]], wheel: [0, HUB, 0, 1.6] },
  shapes(K) {
    const on = K.tip(-Math.PI / 2), disc = K.lathe([[2.4, 0], [REACH, 0]], 72), many = n => K.join(...Array.from({ length: n }, (_, i) => [K.sheet(blade, 14, 9, 0.14), K.roll(i / n * K.TAU)]));
    return {
      foot: K.lathe([[9.6, 0], [10.4, 0.5], [10.4, 1.6], [9.7, 2.4], [6.4, 3.9], [3.2, 5.6], [2.1, 8], [1.7, 13], [1.7, 19.4], [2.3, 20.4], [2.3, 22]], 64),
      feet: K.lathe([[10.1, 0.02], [10.7, 0.1], [10.7, 0.55], [10.2, 0.6]], 64),
      motor: K.join([K.lathe([[0.001, -8.6], [2.4, -8.6], [4.2, -7.6], [5, -5.4], [5.1, -1.2], [4.6, 1], [3, 2], [0.001, 2]], 44), on], [K.box(3.4, 3.6, 3.4, 0.5), K.at(0, -5, 0)]),
      ribs: K.join(...[-6, -5, -4, -3].map(x => [K.lathe([[4.96, 0], [5.24, 0.1], [5.24, 0.36], [4.96, 0.46]], 44), K.mul(K.at(x, 0, 0), on)])),
      hub: K.join([K.lathe([[2.5, -1.4], [2.5, 0.3], [2.1, 1.3], [1.1, 2.1], [0.001, 2.3]], 36), on]),
      three: many(3), four: many(4), five: many(5), blur: K.join([disc, on]),
      cage: K.join([cage(K, 3.8, 28, [5, 9.6, 15.2]), K.at(1.2, 0, 0)], [cage(K, -2.6, 14, [6.4, 15.2]), K.at(0.4, 0, 0)], [K.lathe([[2.7, 0], [2.7, 0.3], [0.001, 0.42]], 36), K.mul(K.at(5, 0, 0), on)]),
      knob: K.lathe([[1.15, 0], [1.05, 0.9], [0.001, 0.98]], 28), mark: K.box(1.5, 0.12, 0.2, 0.03), screw: K.lathe([[0.9, 0], [0.9, 0.5], [0.6, 0.7], [0.001, 0.7]], 20),
    };
  },
  draw(P, t) {
    const rev = t.eased(1), shake = t.still ? 0 : t.eased(3), a = t.goes(0, 1) * Math.PI * 2, smear = [Math.min(1, shake)];
    P.part('foot', 'enamel', 'teal'); P.part('feet', 'rubber', 'black');
    P.part('knob', 'metal', 'brass', { x: 7.4, y: 3.1, tip: -0.58, turn: 0 }); P.part('mark', 'enamel', 'cream', { x: 7.95, y: 3.9, tip: -0.58, turn: 2.3 - t.at('SPEED') / 100 * 4.6 });
    P.in({ y: HUB, turn: t.eased(2) }, () => {
      P.part('motor', 'enamel', 'teal', { how: smear }); P.part('ribs', 'metal', 'brass');
      P.in({ x: 4.4 }, () => {
        const fast = Math.max(0, Math.min(1, (rev - 3) / 7)), blades = ['three', 'four', 'five'][t.v('BLADES') - 3] || 'three';
        P.in({ roll: a }, () => { P.part(blades, 'metal', 'brass'); P.part('hub', 'metal', 'steel'); });
        if (fast > 0.02) P.part('blur', 'blur', [0.62, 0.45, 0.2], { x: 0.2, roll: a * 0.2, glow: 0.46 * fast });
        P.part('cage', 'steel', 'white', { how: smear }); // (it shakes too fast to be followed: its shine runs together)
        P.light(1.5, 0, 0, 15, 'sound', t.loud * 0.38);
      });
    });
  },
});
})();
