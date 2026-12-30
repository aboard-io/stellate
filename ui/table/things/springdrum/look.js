// The spring drum as it is drawn: a red shell lying on its cradle, a skin at one end, a long steel spring from the middle of the skin to a
// post, and a blue grip on the spring's end. How far it is pulled and how it shakes are the engine's (src/stellate88/table/Springdrum.h).
(function () {
'use strict';
const HIGH = 10, SKIN = -5.6, TURNS = 34;
S88TableLook('springdrum', {
  accessories: ['post', 'grip', 'cradle', 'hand', 'stand', 'arm'],
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'drums', player: 'builtin', selfWhy: 'Built-in belt-driven striker arm and spring grip',
    wide: 9, range: [45, 47], front: [1, 0, 0],
    heads: [[45, SKIN, HIGH, 0, 9, 1, 0, 0]],
  }) : {}),
  ends: { in: [[20, 2, 4]], out: [[-19, 2, 6]], wheel: [5, 11.6, 7.5, 1.6] },
  shapes(K) {
    const side = K.tip(-Math.PI / 2), T = K.TAU;
    return {
      shell: K.join([K.lathe([[8.6, 0], [9, 0], [9, 12.6], [8.6, 12.6]], 72), side]), hoop: K.join([K.lathe([[8.7, 0], [9.4, 0.1], [9.4, 1.2], [9, 1.5], [8.6, 1.4]], 72), side], [K.lathe([[8.7, 11.4], [9.4, 11.5], [9.4, 12.7], [9, 13], [8.6, 12.9]], 72), side]),
      skin: K.join([K.lathe([[8.8, -0.2], [8.6, 0], [0.001, 0]], 64), side]), button: K.join([K.lathe([[1.3, 0], [1.2, 0.3], [0.4, 0.4], [0.3, 1], [0.001, 1.1]], 24), side]),
      cradle: K.join([K.box(1.4, 3.4, 15, 0.3), K.at(-15.5, 1.7, 0)], [K.box(1.4, 3.4, 15, 0.3), K.at(-9, 1.7, 0)], [K.box(9, 1, 2, 0.2), K.at(-12.2, 0.6, 5)], [K.box(9, 1, 2, 0.2), K.at(-12.2, 0.6, -5)]),
      coil: K.tube(Array.from({ length: TURNS * 12 + 1 }, (_, i) => { const a = i / 12 * T; return [i / (TURNS * 12), Math.cos(a), Math.sin(a)]; }), 0.13, 6),
      post: K.join([K.box(4, 1.2, 8, 0.3), K.at(0, 0.6, 0)], [K.box(1.4, 11, 1.6, 0.2), K.at(0, 6, 0)]), grip: K.join([K.lathe([[0.001, 0], [1.5, 0.1], [1.75, 0.8], [1.5, 1.4], [1.75, 2.1], [1.4, 2.7], [0.001, 2.9]], 32), side]),
      hand: K.join([K.lathe([[1.15, -1.5], [1.75, -1.3], [1.9, 0], [1.75, 1.3], [1.15, 1.5]], 32), side]),
      stand: K.lathe([[2.2, 0], [2.2, 0.5], [0.7, 1], [0.5, 1.6], [0.5, 10], [1.75, 10.3], [1.75, 10.8], [1.5, 11], [1.5, 12.1], [1.75, 12.4], [1.75, 12.8], [0.001, 13]], 32), arm: K.join([K.box(5.6, 0.3, 0.7, 0.08), K.at(2.8, 9.4, 0)], [K.box(0.3, 1.4, 0.7, 0.08), K.at(5.5, 9.6, 0)]),
    };
  },
  draw(P, t) {
    const pull = t.v('PULL') / 100, X = 16.4 + pull * 4, from = SKIN + 1.1, long = X - from, shake = t.still ? 0 : Math.min(1, t.loud * 1.4 + t.eased(0) * 0.6), wag = 0.028 * shake * Math.sin(t.secs * 41);
    P.part('cradle', 'walnut'); P.in({ x: SKIN - 12.6, y: HIGH }, () => { P.part('shell', 'enamel', 'red', { how: [t.loud] }); P.part('hoop', 'brass'); });
    P.part('skin', 'calfskin', null, { x: SKIN, y: HIGH, how: [Math.min(1, t.loud), 8.6, 1] }); P.part('button', 'brass', null, { x: SKIN, y: HIGH });
    // two halves, bellying one against the other as it shakes
    P.in({ x: from, y: HIGH }, () => { P.part('coil', 'springSteel', null, { tip: wag, size: [long / 2, 0.95, 0.95], how: [shake] }); });
    P.in({ x: X, y: HIGH }, () => { P.part('coil', 'springSteel', null, { tip: Math.PI - wag, size: [long / 2, 0.95, 0.95], how: [shake] }); P.part('grip', 'enamel', 'blue'); });
    const grip = t.v('GRIP') / 100; P.part('hand', 'damperFelt', 'blue', { x: from + long * 0.72, y: HIGH, size: [1, 1.5 - 0.45 * grip, 1.5 - 0.45 * grip] });
    P.part('post', 'beech', null, { x: X + 2.4 });
    P.part('stand', 'brass', null, { x: 5, z: 7.5 }); P.part('arm', 'springSteel', null, { x: 5, z: 7.5, turn: -Math.PI / 2 + (t.told.length ? t.goes(2, 3) : 0) * Math.PI * 2 });
    P.light(SKIN + 3, HIGH, 0, 14, 'sound', t.loud * 0.5);
  },
});
})();
