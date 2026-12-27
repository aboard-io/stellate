// A prism as it is drawn: a bar of flint glass between two brass caps on an iron foot. The glass, and the colours it lays on the floor, are drawn by ui/room/optics-gl.js.
(function () {
'use strict';
const O = window.S88RoomOptics, TAU = Math.PI * 2, RAD = Math.PI / 180;
S88TableLook('prism', {
  front: true, ends: {},
  shapes: K => ({
    foot: K.lathe([[0.001, 0.01], [6.6, 0], [6.6, 0.5], [6.1, 0.9], [1.5, 1.3], [0.9, 2.1], [0.75, 3], [0.001, 3]], 56), pole: K.lathe([[0.5, 0], [0.5, 1]], 20), collar: K.lathe([[0.5, -1.2], [1.05, -1], [1.05, 1], [0.5, 1.2]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12), post: K.lathe([[0.34, 0], [0.34, 1]], 16),
    cap: K.join([K.lathe([[0.001, -0.5], [1.08, -0.5], [1.14, -0.3], [1.14, 0.3], [1.08, 0.5], [0.001, 0.5]], 48), K.tip(Math.PI / 2)]),
  }),
  draw(P, t) {
    const v = O.dials(t), long = v('LONG'), high = v('HIGH'), a = 3.4, roll = O.prismRoll(P.M, v('SIDE') > 0.5 ? -1 : 1) + v('TIP') * RAD;
    P.part('foot', 'iron'); P.part('pole', 'springSteel', null, { size: [1, high - 6, 1] }); P.part('collar', 'brass', null, { y: high - 6.4 });
    P.in({ y: high, turn: -Math.PI / 2 }, () => { P.part('bar', 'springSteel', null, { y: -6, size: [long + 4, 0.8, 1.2] }); for (const s of [-1, 1]) { P.part('bar', 'springSteel', null, { x: s * (long / 2 + 1.7), y: -3, size: [0.7, 6.8, 1.2] }); P.part('cap', 'brass', null, { x: s * (long / 2 + 0.45), size: [0.9, a, a], roll: -roll }); P.part('knob', 'enamel', 'blue', { x: s * (long / 2 + 3.4), tip: Math.PI / 2, size: 0.85 }); }
      O.put(P, { is: 'prism', shape: 'prism', roll: -roll, roll0: roll, size: [long, a, a], near: a / 2, long, slit: v('SLIT'), spread: v('SPREAD'), light: 9, through: [0.97, 0.99, 0.985] }); });
  },
});
})();
