// The trapped ball as it is drawn: a small drum on the table, a table tennis ball on it, and over them a bat on a stand such
// as laboratories have, let down by a clamp. Sizes are the engine's (src/stellate88/table/Ball.h): the drum is 12 cm high.
// When the strokes come too fast to see, the ball is drawn as the eye has it: a pale column between the drum and the bat.
(function () {
'use strict';
const DRUM = 12, R = 2, BAT = 7.6;
const SKIN = [['calfskin', null], ['tin', 'steel'], ['wood', 'beech'], ['glass', 'white']];
S88TableLook('ball', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'drums', player: 'self', selfWhy: 'Trapped ball bounces on its drum under the bat',
    wide: 8, range: [60, 62], front: [0, 0, 1],
    heads: [[60, 0, 6, 0, 8, 0, 1, 0]],
  }) : {}),
  ends: { out: [[0, 2.2, 9.6]] },
  shapes(K) {
    const lug = K.join([K.box(0.9, 2.6, 0.7, 0.2), K.at(8.9, 8.4, 0)], [K.lathe([[0.2, 5.4], [0.2, 11.6]], 10), K.at(9, 0, 0)], [K.lathe([[0.42, 11.2], [0.42, 12], [0.001, 12.05]], 6), K.at(9, 0, 0)]);
    const round = K.lathe(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 24; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 36);
    return {
      shell: K.lathe([[7.6, 0.6], [8.3, 0.6], [8.3, 10.8], [7.6, 10.8]], 64),
      hoops: K.join([K.lathe([[8.2, 10.1], [8.75, 10.2], [8.75, 11.9], [8.5, 12.15], [8.1, 12.1], [8.05, 11.8]], 64)], [K.lathe([[7.8, 0], [8.7, 0.05], [8.7, 1.3], [8.2, 1.4]], 64)], ...Array.from({ length: 6 }, (_, i) => [lug, K.turn((i + 0.5) / 6 * K.TAU)])),
      head: K.lathe([[8.12, 11.7], [7.9, 11.96], [6, 12], [0.001, 12]], 64),
      // the stand: a rod behind the drum, its foot under the table's edge of the drum, and a boss that slides on it
      stand: K.join([K.lathe([[0.45, 0], [0.45, 58], [0.3, 58.3], [0.001, 58.35]], 20), K.at(-13, 0, 0)], [K.box(7, 1, 13, 0.4), K.at(-13, 0.5, 0)]),
      boss: K.join([K.box(2.2, 2.4, 2, 0.3), K.at(-13, 0, 0)], [K.lathe([[0.3, 0], [0.3, 2.6], [1.1, 2.6], [1.1, 3.3], [0.001, 3.35]], 18), K.mul(K.at(-13, 0, 0.8), K.roll(Math.PI / 2))]),
      blade: K.join([K.lathe([[0.001, -0.28], [BAT, -0.28], [BAT + 0.1, -0.1], [BAT + 0.1, 0.1], [BAT, 0.28], [0.001, 0.28]], 56)]),
      rubber: K.join([K.lathe([[0.001, -0.5], [BAT - 0.3, -0.5], [BAT - 0.12, -0.38], [BAT - 0.12, -0.28]], 56)]),
      handle: K.join([K.box(8, 1.5, 2.5, 0.6), K.at(-9.4, 0, 0)]),
      ball: round,
      ghost: K.lathe([[0.001, 0], [0.7, 0.04], [1, 0.12], [1, 0.88], [0.7, 0.96], [0.001, 1]], 32),
    };
  },
  draw(P, t) {
    const gone = t.told[3] < 0, often = t.told[1] || 0, bat = Math.max(0.05, t.told.length ? t.eased(2) : t.v('BAT')), lies = !(often > 0);
    const up = lies ? 0 : Math.max(0, t.eased(3)), skin = SKIN[t.v('SKIN')] || SKIN[0], shake = Math.min(1, t.eased(4) || 0);
    // the skin stands as far out as it swings; a knock runs the shine of the shell together
    P.part('shell', 'enamel', 'red', { how: [shake] }); P.part('hoops', 'brass', null, { how: [shake] }); P.part('head', skin[0], skin[1], { how: skin[0] === 'skin' ? [Math.min(1, t.loud * 0.5 + shake * 0.2), 8.1, 1] : [t.loud] });
    P.light(0, DRUM + 1.5, 0, 13, 'sound', t.loud * 0.4);
    P.part('stand', 'springSteel');
    const y = DRUM + 2 * R + bat + 0.5;
    P.in({ y }, () => {
      P.part('boss', 'dark', 'black'); P.part('handle', 'beech'); P.part('blade', 'beech'); P.part('rubber', 'rubber', 'red');
    });
    if (gone) return;
    const free = t.told[6] > 0; // (the engine has it: `body`)
    // where it is in its round: up, met by the bat or not, and down
    const p = lies ? 0 : t.goes(0, 1), met = up > bat * 0.97, h = met ? up * Math.min(1, 2 * Math.min(p, 1 - p) * 1.03) : up * 4 * p * (1 - p);
    const blur = Math.max(0, Math.min(1, (often - 9) / 10));
    if (!free && (blur < 0.97 || t.still)) P.part('ball', 'enamel', 'white', { y: DRUM + R + (t.still && blur > 0.5 ? up / 2 : h), size: R });
    if (blur > 0.02) {
      P.part('ghost', 'blur', [0.93, 0.9, 0.82], { y: DRUM, size: [R * 0.98, 2 * R + up, R * 0.98], glow: 0.62 * blur });
    }
  },
  body(P, b) { if (!b.form) P.part('ball', 'enamel', 'white', { size: b.r }); },
  loose(P, b) { P.part('ball', 'enamel', 'white', { size: b.r }); },
});
})();
