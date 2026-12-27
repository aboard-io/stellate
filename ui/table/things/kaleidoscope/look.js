// The kaleidoscope as it is drawn: a brass tube on a fork, turned about its length by the gear in its foot. On the disc at its eye end stands what it shows (ui/room/optics-gl.js).
(function () {
'use strict';
const O = window.S88RoomOptics, TAU = Math.PI * 2, RAD = Math.PI / 180;
S88TableLook('kaleidoscope', {
  ends: { wheel: [0, 11, 0, 1.6] },
  shapes: K => ({
    foot: K.lathe([[0.001, 0.05], [6, 0], [6, 0.8], [5.2, 1.5], [2, 2.2], [1.1, 3], [1.1, 4.4]], 56), great: K.gear(10, 36 / K.TAU, 4.4, 5.4), wheel: K.lathe([[1.6, 9.6], [1.75, 9.9], [1.5, 10.2], [1.5, 11.8], [1.75, 12.1], [1.6, 12.4], [0.6, 12.5]], 32), pole: K.lathe([[0.6, 0], [0.6, 1]], 20), collar: K.lathe([[0.6, -1.4], [1.2, -1.1], [1.2, 1.1], [0.6, 1.4]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12),
    tube: K.join([K.lathe([[3.4, -13], [3.9, -13], [3.9, -12], [3.55, -11.7], [3.55, 9.4], [3.9, 9.7], [3.9, 13], [3.5, 13], [3.5, 12.4], [0.001, 12.4]], 64), K.tip(-Math.PI / 2)]), band: K.join([K.lathe([[3.55, -1], [3.85, -0.8], [3.85, 0.8], [3.55, 1]], 64), K.tip(-Math.PI / 2)]), nub: K.lathe([[0.001, 0], [0.42, 0], [0.42, 0.5], [0.001, 0.62]], 16), bell: K.join([K.lathe([[3.5, 0], [9.2, 5.2], [9.6, 5.4], [9.6, 6], [9.1, 5.9], [3.3, 0.4]], 72), K.tip(Math.PI / 2)]),
  }),
  draw(P, t) {
    const v = O.dials(t), q = O.looks(t), high = v('HIGH'), [turns] = O.goes(t), a = (v('TURN') + turns / v('GEARED')) * TAU;
    P.part('foot', 'walnut'); P.part('great', 'brass', null, { turn: t.rim.teeth + turns * TAU }); P.part('wheel', 'brass', null, { turn: turns * TAU }); P.part('pole', 'springSteel', null, { y: 4, size: [1, Math.max(1, high - 9), 1] }); P.part('collar', 'brass', null, { y: high - 6 });
    const eye = q ? q.eye : [0, high, 0], to = q ? q.to : [60, high * 0.7, 0], d = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]];
    P.in({ y: high, turn: Math.atan2(d[2], d[0]) }, () => P.in({ tip: Math.atan2(d[1], Math.hypot(d[0], d[2])) }, () => {
      P.part('bar', 'springSteel', null, { y: -4.6, size: [3, 1, 3] });
      P.in({ roll: a }, () => { P.part('tube', 'brass'); P.part('band', 'enamel', 'blue', { x: 10.6 }); P.part('band', 'enamel', 'blue', { x: -3 }); for (let i = 0; i < 6; ++i) P.in({ roll: i / 6 * TAU }, () => P.part('nub', 'springSteel', null, { x: -3, y: 3.8 })); });
      P.part('bell', 'brass', null, { x: -12.6 }); O.put(P, { is: 'screen', shape: 'disc', round: true, x: -18.3, tip: Math.PI / 2, size: [9.1, 0.3, 9.1], radius: 9.1, film: t.slot, px: 512, square: true });
    }));
  },
});
})();
