// The film camera as it is drawn: a small camera of black enamel with two spools, on an arm that a gear in its foot takes round. Where it stands and looks is ui/room/camera.js, which films from the very same place.
(function () {
'use strict';
const TAU = Math.PI * 2;
S88TableLook('camera', {
  ends: { wheel: [0, 11, 0, 1.6] },
  shapes: K => ({
    foot: K.lathe([[0.001, 0.05], [6, 0], [6, 0.8], [5.2, 1.5], [2, 2.2], [1.1, 3], [1.1, 4.4]], 56), great: K.gear(10, 36 / K.TAU, 4.4, 5.4), wheel: K.lathe([[1.6, 9.6], [1.75, 9.9], [1.5, 10.2], [1.5, 11.8], [1.75, 12.1], [1.6, 12.4], [0.6, 12.5]], 32), pole: K.lathe([[0.6, 0], [0.6, 1]], 20), collar: K.lathe([[0.6, -1.4], [1.2, -1.1], [1.2, 1.1], [0.6, 1.4]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12),
    body: K.box(9, 6.4, 4.6, 0.7), seam: K.box(9.1, 0.18, 4.7, 0.05), barrel: K.join([K.lathe([[0.001, 0], [1.9, 0], [1.9, 1.2], [1.65, 1.4], [1.65, 3.2], [2.05, 3.5], [2.05, 4.6], [1.8, 4.7], [1.8, 4.3], [0.001, 4.2]], 40), K.mul(K.at(4.4, 0, 0), K.tip(-Math.PI / 2))]), hood: K.join([K.lathe([[2.0, 0], [2.9, 2.6], [2.8, 2.6], [1.9, 0]], 40), K.mul(K.at(8.8, 0, 0), K.tip(-Math.PI / 2))]),
    glass: K.join([K.lathe([[1.75, 0], [1.2, 0.35], [0.001, 0.5]], 32), K.mul(K.at(8.55, 0, 0), K.tip(-Math.PI / 2))]), spool: K.join([K.lathe([[0.001, -0.7], [3, -0.7], [3.1, -0.5], [2.4, -0.4], [2.4, 0.4], [3.1, 0.5], [3, 0.7], [0.001, 0.7]], 48), K.roll(Math.PI / 2)]), finder: K.box(3.4, 1.2, 1.2, 0.3), pivot: K.lathe([[0.9, -2.6], [1.3, -2.4], [1.3, 2.4], [0.9, 2.6]], 28),
  }),
  draw(P, t) {
    const h0 = t.v('HIGH') || 60;
    const q = typeof S88RoomCamera !== 'undefined' ? S88RoomCamera.stands(t) : { eye: [0, h0, 0], to: [60, h0 * 0.7, 0], high: h0, boom: 0 };
    if (!q) return; // (its own foot and arm are never in its film)
    const { eye, to, high, boom } = q, turns = t.rim.sign * t.rim.at / t.rim.steps, secs = t.secs;
    P.part('foot', 'walnut'); P.part('great', 'brass', null, { turn: t.rim.teeth + turns * TAU }); P.part('wheel', 'brass', null, { turn: turns * TAU }); const top = high - 5; P.part('pole', 'springSteel', null, { y: 4, size: [1.1, Math.max(1, top - 4), 1.1] }); P.part('collar', 'enamel', 'blue', { y: Math.max(14, top * 0.55) });
    if (boom > 4) { const a = Math.atan2(eye[2], eye[0]); P.in({ y: top, turn: a }, () => { P.part('bar', 'springSteel', null, { x: boom / 2 - 5, size: [boom + 12, 1.3, 1.1] }); P.part('knob', 'iron', null, { x: -12.5, tip: Math.PI / 2, size: [2.4, 2.4, 2.4] }); }); }
    const d = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]], yaw = Math.atan2(d[2], d[0]), up = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    P.in({ x: eye[0], y: top, z: eye[2] }, () => P.part('pivot', 'brass', null, { y: 1 }));
    P.in({ x: eye[0], y: high, z: eye[2], turn: yaw }, () => P.in({ tip: up }, () => P.in({ x: -9 }, () => {
      P.part('body', 'enamel', 'black'); P.part('seam', 'brass', null, { y: 1.6 }); P.part('barrel', 'springSteel'); P.part('hood', 'enamel', 'black'); P.part('glass', 'enamel', [0.05, 0.06, 0.10]); P.part('finder', 'enamel', 'black', { x: -1, y: 0.2, z: 3 });
      for (const [x, k] of [[-2.9, 1], [3.1, 1]]) P.part('spool', 'springSteel', null, { x, y: 5.9, tip: -secs * k * (t.still ? 0 : 1.2) });
    })));
  },
});
})();
