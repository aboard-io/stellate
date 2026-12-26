// The pendulum as it is drawn: a brass bob on a steel rod between two posts, with a small weight above its pivot that is slid up to make
// it slow, as a metronome's is, and on either side what it strikes, as far out as it swings. Where it is, is the engine's
// (src/stellate88/table/Pendulum.h).
(function () {
'use strict';
const T = Math.PI * 2, PIVOT = 31, LONG = 21, BOB = 2.5;
const DRUM = 'drum', LIKE = [[DRUM, 'enamel', 'red', 4.6], [DRUM, 'enamel', 'teal', 3.9], ['block', 'wood', 'beech'], ['plate', 'metal', 'brass'], ['plate', 'metal', 'copper'], [DRUM, 'enamel', 'green', 3.6], ['block', 'wood', 'walnut'], ['tin', 'metal', 'steel'], ['bell', 'metal', 'brass'], ['bar', 'metal', 'copper'], ['tin', 'wood', 'beech'], ['plate', 'wood', 'beech'], ['block', 'wood', 'walnut'], null];
S88TableLook('pendulum', {
  ends: { out: [[18, 1.2, 4]] },
  shapes(K) {
    const side = K.tip(-Math.PI / 2);
    return {
      base: K.join([K.box(38, 1.6, 12, 0.4), K.at(0, 0.8, 0)]), rail: K.join([K.box(34, 0.5, 1, 0.1), K.at(0, 1.85, 0)]),
      posts: K.join([K.box(3.4, 32, 1.4, 0.3), K.at(0, 17.4, -4.6)], [K.box(5, 1.2, 3, 0.3), K.at(0, 2.2, -4.6)], [K.lathe([[0.9, 0], [0.9, 5.6]], 20), K.mul(K.at(0, PIVOT, -5), K.roll(Math.PI / 2))]),
      rod: K.join([K.lathe([[0.26, -LONG], [0.26, 11], [0.001, 11.1]], 14)], [K.lathe([[0.001, -0.8], [1, -0.7], [1, 0.7], [0.001, 0.8]], 24), K.roll(Math.PI / 2)]),
      bob: K.join([K.lathe([[0.001, -1], [1.9, -0.9], [BOB, -0.3], [BOB, 0.3], [1.9, 0.9], [0.001, 1]], 48), K.roll(Math.PI / 2)]), weight: K.lathe([[0.3, -0.9], [1.1, -0.8], [1.25, 0], [1.1, 0.8], [0.3, 0.9]], 28),
      drum: K.join([K.lathe([[0.9, 0], [1, 0.05], [1, 0.9], [0.9, 0.95]], 48), side]), head: K.join([K.lathe([[0.95, 0.94], [0.001, 0.96]], 48), side], [K.lathe([[0.95, 0.04], [0.001, 0.02]], 48), side]),
      block: K.join([K.box(3, 4.6, 6, 0.5), K.at(1.5, 0, 0)], [K.box(1.6, 0.5, 6.1, 0.1), K.at(1.4, -0.7, 0)]), plate: K.join([K.lathe([[0.001, 0.1], [4.2, 0.35], [4.4, 0.5], [4.2, 0.6], [1.2, 0.5], [0.8, 1], [0.001, 1.05]].reverse(), 56), side]),
      tin: K.join([K.lathe([[0.001, 0], [2.8, 0], [2.9, 0.2], [2.7, 0.4], [2.7, 3.6], [2.9, 3.8], [2.8, 4], [0.001, 4]].reverse(), 48), side]), bell: K.join([K.lathe([[3.4, 0], [3.2, 0.5], [2.5, 2], [2.1, 3.6], [1.2, 4.4], [0.001, 4.5]], 48), side]), bar: K.join([K.box(1, 9, 3, 0.2), K.at(0.5, 0, 0)]),
      stand: K.join([K.lathe([[0.34, 0], [0.34, 1]], 14)]), shoe: K.box(2.6, 1, 4, 0.25),
    };
  },
  draw(P, t) {
    const wide = Math.max(0.03, t.told.length > 2 ? t.eased(2) : t.v('SWING') / 100), most = (0.08 + 0.34 * wide), phase = t.told.length ? t.goes(0, 1) : 0, a = most * Math.cos(phase * T), steps = [0, 1, 2, 3, 4, 6, 8, 12, 16][t.v('KEEPS')], secs = steps ? 1 / Math.max(0.05, t.told[1] || 0.5) : t.v('LENGTH');
    P.part('base', 'wood', 'walnut'); P.part('rail', 'metal', 'steel'); P.part('posts', 'wood', 'walnut');
    P.in({ y: PIVOT, tip: a }, () => { P.part('rod', 'metal', 'steel'); P.part('bob', 'metal', 'brass', { y: -LONG }); P.part('weight', 'enamel', 'blue', { y: 3 + 7 * Math.max(0, Math.min(1, Math.log2(Math.max(0.4, secs) / 0.4) / 3.4)) }); });
    const reach = Math.sin(most) * LONG + BOB * 0.98, y = PIVOT - Math.cos(most) * LONG;
    for (const [s, id, told] of [[1, 'STRIKES', 3], [-1, 'OTHER', 4]]) {
      const o = LIKE[t.v(id)], hit = t.still ? 0 : t.eased(told); if (!o) continue; const [what, m, c, size] = o;
      P.in({ turn: s < 0 ? Math.PI : 0 }, () => P.in({ x: reach + 0.12 * hit * Math.sin(t.secs * 60), y }, () => {
        P.part(what, m, c, { size: size ? [5, size, size] : 1, how: [hit] }); if (what === DRUM) P.part('head', 'skin', 'paper', { size: [5, size, size], how: [hit, size, 1] });
        const at = what === 'plate' ? 0.6 : what === 'bar' ? 0.5 : 2.2, low = size || (what === 'block' ? 2.3 : what === 'bar' ? 4.5 : 2.8); P.part('stand', 'metal', 'steel', { x: at, y: 2.4 - y, size: [1, y - low - 2.3, 1] }); P.part('shoe', 'metal', 'brass', { x: at, y: 2.2 - y });
      }));
      P.light(s * (reach + 2), y, 0, 9, 'sound', hit * 0.4);
    }
  },
});
})();
