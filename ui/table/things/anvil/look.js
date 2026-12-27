// The anvil as it is drawn: a tall post on a gear, a jib with a pulley at its end, a drum that winds the rope, and the anvil on the end
// of it, as large as it is heavy. How far up it is wound, and what is under it, the engine tells (Anvil.h).
(function () {
'use strict';
const JIB = 103;
S88TableLook('anvil', {
  ends: { out: [[2.4, 30, 0]], wheel: [0, 11, 0, 1.6] },
  shapes(K) {
    const horn = [[-1.6, 0.7], [-0.2, 0.62], [0.8, 0.44], [1.5, 0.2], [1.8, 0.04]];
    return {
      tower: K.tower(1.7, 104.6, 11), pole: K.lathe([[1.2, 0], [1.2, 1]], 20), jib: K.join([K.box(1, 1.6, 1.8, 0.3), K.at(0.5, 0, 0)]), stay: K.join([K.lathe([[0.4, 0], [0.4, 1]], 12), K.tip(-Math.PI / 2)]), tail: K.join([K.box(4.6, 1.6, 1.8, 0.3), K.at(-2.6, 0, 0)]),
      drum: K.join([K.lathe([[0.001, -2.2], [2.6, -2.2], [2.6, -1.9], [1.7, -1.9], [1.7, 1.9], [2.6, 1.9], [2.6, 2.2], [0.001, 2.2]], 32), K.roll(Math.PI / 2)], [K.box(0.4, 0.4, 5, 0.1), K.at(1.2, 0, 0)]), cheek: K.box(1.4, 6.4, 0.6, 0.2),
      pulley: K.join([K.lathe([[0.001, -0.6], [2, -0.6], [1.5, 0], [2, 0.6], [0.001, 0.6]], 32), K.roll(Math.PI / 2)], ...[0, 1, 2].map(i => [K.box(3.2, 0.3, 1.5, 0.1), K.tip(i * Math.PI / 3)])), rope: K.lathe([[0.16, 0], [0.16, 1]], 8),
      // (one long: from its foot, 0, to its face, 1)
      anvil: K.join([K.box(1.5, 0.22, 0.95, 0.05), K.at(0, 0.11, 0)], [K.box(1.1, 0.2, 0.7, 0.05), K.at(0, 0.3, 0)], [K.box(0.75, 0.3, 0.5, 0.05), K.at(0, 0.5, 0)], [K.box(1.7, 0.36, 0.66, 0.05), K.at(-0.1, 0.82, 0)], [K.join([K.lathe(horn.map(([y, r]) => [r * 0.42, y]), 20), K.tip(-Math.PI / 2)]), K.at(0.85, 0.84, 0)]),
      ring: K.join([K.lathe([[0.5, -0.1], [0.62, 0], [0.5, 0.1], [0.38, 0], [0.5, -0.1]], 20), K.tip(Math.PI / 2)]),
    };
  },
  more(K, name) { const [what, a] = name.split('_'), n = +a; return what === 'gear' ? K.gear(n, n * 3.6 / K.TAU, 4.4, 5.3) : null; },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, sign, at, teeth } = t.rim, roof = t.told[6] || 0, lift = Math.max(0, roof - 40), TOP = JIB + lift, reach = t.v('REACH'), high = t.v('HIGH'), big = 2.9 * Math.cbrt(t.v('WEIGHT')), q = t.keep;
    P.part('tower', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + sign * at * T / n }); P.part('tail', 'metal', 'steel', { y: TOP }); if (lift > 0) P.part('pole', 'metal', 'steel', { y: JIB, size: [1, lift + 1, 1] }); // (it stands as high as what it hits asks for)
    P.part('jib', 'metal', 'steel', { y: TOP, size: [reach, 1, 1] }); const long = Math.hypot(reach * 0.6, 14); P.part('stay', 'metal', 'steel', { y: TOP - 14, tip: Math.atan2(14, reach * 0.6), size: [long, 1, 1] });
    // it falls as things fall, and is there when the blow is
    const left = t.told[2], fall = Math.sqrt(2 * high / 981); t.stroke(fall); const l = q.left ?? -1, up = left >= 0 && l < fall && !t.still ? 1 - ((fall - l) / fall) ** 2 : t.eased(7), y = roof + high * Math.max(0, up), turns = y / 10.7 * T / 4;
    [-1, 1].forEach(s => P.part('cheek', 'metal', 'steel', { x: -5, y: 17.4, z: s * 2.7 })); P.part('drum', 'wood', 'walnut', { x: -5, y: 18.4, tip: turns });
    P.part('rope', 'cord', [0.42, 0.32, 0.18], { x: -5, y: 20, size: [1, TOP - 19, 1] }); P.part('pulley', 'wood', 'walnut', { x: -5, y: TOP + 0.4, tip: turns }); P.part('pulley', 'wood', 'walnut', { x: reach - 2, y: TOP, tip: -turns });
    P.part('rope', 'cord', [0.42, 0.32, 0.18], { x: reach, y: y + big + 0.8, size: [1, Math.max(0.1, TOP - y - big - 0.8), 1] });
    P.part('ring', 'metal', 'steel', { x: reach, y: y + big + 0.5 }); P.part('anvil', 'enamel', 'blue', { x: reach, y, turn: Math.PI / 2, size: big, how: [t.told[5] || 0] });
    P.light(reach, roof + 6, 0, 22, 'sound', (t.told[5] || 0) * 0.5);
  },
});
})();
