// A lens as it is drawn: a disc of glass in a brass ring, in a fork on an iron foot. The glass is drawn by ui/room/optics-gl.js.
(function () {
'use strict';
const O = window.S88RoomOptics, TAU = Math.PI * 2, RAD = Math.PI / 180;
S88TableLook('lens', {
  front: true, ends: {},
  shapes: K => ({
    foot: K.lathe([[0.001, 0.01], [6.6, 0], [6.6, 0.5], [6.1, 0.9], [1.5, 1.3], [0.9, 2.1], [0.75, 3], [0.001, 3]], 56), pole: K.lathe([[0.5, 0], [0.5, 1]], 20), collar: K.lathe([[0.5, -1.2], [1.05, -1], [1.05, 1], [0.5, 1.2]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12), post: K.lathe([[0.34, 0], [0.34, 1]], 16),
    ring: K.join([K.lathe([[1, -0.045], [1.05, -0.045], [1.06, 0], [1.05, 0.045], [1, 0.045]], 80), K.roll(Math.PI / 2)]), fork: K.tube(Array.from({ length: 25 }, (_, i) => { const a = Math.PI + Math.PI * i / 24; return [Math.cos(a), Math.sin(a), 0]; }), 0.022, 10),
  }),
  draw(P, t) {
    const v = O.dials(t), r = v('SIZE'), lean = v('LEAN') * RAD, high = Math.max(v('HIGH'), r * 1.12 + 5), f = v('FOCAL');
    P.part('foot', 'iron'); P.part('pole', 'springSteel', null, { size: [1, high - r * 1.12, 1] }); P.part('collar', 'brass', null, { y: high - r * 1.13 - 0.6 });
    P.in({ y: high, turn: -Math.PI / 2 }, () => { P.part('fork', 'springSteel', null, { size: r * 1.12 }); for (const s of [-1, 1]) P.part('knob', 'enamel', 'blue', { x: s * (r * 1.12 + 0.8), tip: Math.PI / 2, size: 0.8 });
      P.in({ roll: -lean }, () => { P.part('ring', 'brass', null, { size: [r, r, r * 0.9 + 4] }); O.put(P, { is: 'lens', shape: 'lens', size: [r * 1.005, r * 1.005, r * Math.min(1.4, 60 / f)], radius: r, focal: f }); }); });
  },
});
})();
