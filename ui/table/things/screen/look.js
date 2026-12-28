// A television as it is drawn: a walnut case on a foot, and behind its glass the picture that ui/videotape.js has for it.
(function () {
'use strict';
const RAD = Math.PI / 180;
/** the face of a tube, 1 by 1, a little rounder in the middle. Its uv is the picture's */
const face = K => K.sheet((u, v) => [u - 0.5, v - 0.5, 0.9 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)], 18, 12, 0.02);
S88TableLook('screen', {
  front: true, ends: {},
  shapes: K => ({
    foot: K.lathe([[0.001, 0.02], [9, 0], [9, 0.5], [8.4, 1], [2.6, 1.6], [1.6, 2.6], [0.001, 2.6]], 56), pole: K.lathe([[1.1, 0], [1.1, 1]], 24), case: K.box(1, 1, 1, 0.03), bezel: K.box(1, 1, 1, 0.05), lamp: K.lathe([[0.001, 0.5], [0.4, 0.3], [0.5, 0], [0.001, 0]], 20),
  }),
  face,
  draw(P, t) {
    const w = t.v('SIZE'), h = w * 9 / 16, high = Math.max(t.v('RISE'), h / 2 + 5), deep = Math.min(19, w * 0.42), s = Math.max(0.75, Math.min(2, w / 44)), film = window.S88VideoTape?.picture(t);
    P.part('foot', 'iron', null, { size: [s, 1, s] }); P.part('pole', 'springSteel', null, { y: 1.5, size: [s, high - 1.5, s] });
    P.in({ y: high, roll: -t.v('LEAN') * RAD }, () => {
      P.part('case', 'walnut', null, { size: [w + 4, h + 4, deep] }); P.part('bezel', 'enamel', 'black', { z: deep / 2 - 0.1, size: [w + 2.2, h + 2.2, 1] });
      P.picture('face', film, { z: deep / 2 + 0.45, size: [w, h, 1] });
      P.part('lamp', 'lamp', 'sound', { x: w / 2 + 1.55, y: -h / 2 - 1.4, z: deep / 2, tip: 0, roll: Math.PI / 2, glow: film?.on ? 1 : 0.05, size: Math.min(1.2, s) });
    });
  },
});
})();
