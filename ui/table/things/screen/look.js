// A television as it is drawn: a dark box on a foot, and on its face the film of a camera (ui/room/optics-gl.js).
(function () {
'use strict';
const O = window.S88RoomOptics, TAU = Math.PI * 2, RAD = Math.PI / 180;
/** a frame of thin steel, w by h, and the fork that holds it at its middle: its knobs are what a hand turns it by */
const framed = (P, w, h, high, lean, thick) => {
  P.part('foot', 'iron'); P.part('pole', 'springSteel', null, { size: [1, Math.max(1, high - h / 2 * Math.abs(Math.cos(lean)) - 3.2), 1] });
  const low = Math.max(3, high - h / 2 - 3.4); P.part('collar', 'brass', null, { y: Math.min(low, high - 4) });
  P.in({ y: high, turn: -Math.PI / 2 }, () => {
    const y0 = -h / 2 - 3.4, arm = w / 2 + 1.5; if (high + y0 < 3) y0 < 0; P.part('bar', 'springSteel', null, { y: y0, size: [arm * 2 + 0.8, 0.7, 1.1] });
    for (const s of [-1, 1]) { P.part('bar', 'springSteel', null, { x: s * arm, y: y0 / 2, size: [0.7, -y0 + 0.7, 1.1] }); P.part('knob', 'enamel', 'blue', { x: s * (arm + 1.4), tip: Math.PI / 2, size: 0.85 }); }
    P.in({ roll: -lean }, () => { for (const s of [-1, 1]) { P.part('bar', 'iron', null, { x: s * (w / 2 + 0.2), size: [0.7, h + 1.1, thick] }); P.part('bar', 'iron', null, { y: s * (h / 2 + 0.2), size: [w + 1.1, 0.7, thick] }); } });
  });
};
S88TableLook('screen', {
  front: true, ends: {},
  shapes: K => ({
    foot: K.lathe([[0.001, 0.01], [6.6, 0], [6.6, 0.5], [6.1, 0.9], [1.5, 1.3], [0.9, 2.1], [0.75, 3], [0.001, 3]], 56), pole: K.lathe([[0.5, 0], [0.5, 1]], 20), collar: K.lathe([[0.5, -1.2], [1.05, -1], [1.05, 1], [0.5, 1.2]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12), post: K.lathe([[0.34, 0], [0.34, 1]], 16),
  }),
  draw(P, t) {
    const v = O.dials(t), w = v('SIZE'), h = w * 9 / 16, lean = v('LEAN') * RAD, high = Math.max(v('HIGH'), 6 + h / 2);
    P.part('foot', 'iron', null, { size: [1.5, 1, 1.5] }); P.part('pole', 'springSteel', null, { size: [1.6, high - h / 2, 1.6] });
    P.in({ y: high, turn: -Math.PI / 2 }, () => P.in({ roll: -lean }, () => { P.part('bar', 'enamel', 'black', { z: -1.6, size: [w + 2.4, h + 2.4, 3] }); P.part('knob', 'enamel', 'blue', { x: w / 2 - 1.2, y: -h / 2 - 1.6, size: 0.7 }); O.put(P, { is: 'screen', shape: 'slab', size: [w, h, 0.4], box: [w, h], film: O.shown(t), px: 640 }); }));
  },
});
})();
