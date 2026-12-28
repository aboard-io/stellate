// The bow's crank as it is drawn: a rocker that stands before the bow and has it by the frog, and behind that a wheel that turns to and fro and
// pushes the rocker along. Where the bow is the engine tells (Bow.h).
(function () {
'use strict';
const FOOT = 13, HUB = 30, WHEEL = 6.6, W = window.S88Works;
S88TableLook('bow', {
  ends: { out: [[2.2, 20, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.2, 33), frame: K.join([K.box(5, 1, 13, 0.25), K.at(0, 1.6, -7)], [K.box(4.4, 12.4, 1.2, 0.3), K.at(0, 7.4, -11.4)], [K.box(4.4, 12.4, 1.2, 0.3), K.at(0, 7.4, -14)], [K.box(2.4, 2.2, 4.4, 0.3), K.at(0, 33, -1.6)]),
      wheel: K.join([K.gear(30, WHEEL + 0.4, -0.35, 0.35, 8), K.roll(Math.PI / 2)]), slot: K.join([K.box(0.7, 1, 1, 0.1), K.at(-0.95, 0.5, 0)], [K.box(0.7, 1, 1, 0.1), K.at(0.95, 0.5, 0)]), cap: K.box(2.6, 1.4, 1.1, 0.25), cuff: K.join([K.lathe([[1.7, -1.3], [2.1, -1.3], [2.1, 1.3], [1.7, 1.3]], 28), K.tip(Math.PI / 2)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const at = W.place(t, 0) || [3, 54, -21], x = at[0] + (t.told.length && !t.still ? t.eased(8) : 0), h = at[1], l = Math.hypot(x, h - FOOT), a = Math.atan2(x, h - FOOT), z = -12.7 + 2*t.eased(11), ago = t.told[3] ?? 9;
    P.part('tower', 'springSteel'); P.part('frame', 'iron'); W.drive(P, t, [2.4, HUB]);
    // the wheel, its pin, the rod, and the rocker with a slot for the bow's pin: that goes straight, and the rocker in an arc
    const reach = 15, r = [Math.sin(a) * reach, FOOT + Math.cos(a) * reach], turn = Math.max(-1.4, Math.min(1.4, a * 1.9)), pin = [2.4 + Math.sin(turn) * WHEEL * 0.8, HUB - Math.cos(turn) * WHEEL * 0.8];
    P.part('wheel', 'brass', null, { x: 2.4, y: HUB, z: -6.2, tip: turn }); P.part('axle', 'springSteel', null, { x: 2.4, y: HUB, z: -7, size: [1.4, 1.4, 4] }); P.part('pin', 'springSteel', null, { x: pin[0], y: pin[1], z: -7.4 });
    W.beam(P, 'pole', 'springSteel', null, [pin[0], pin[1], -8.4], [r[0], r[1], z + 1.4], 1.1); W.ball(P, 'brass', null, [r[0], r[1], z + 1.2], 1);
    P.in({ y: FOOT, z, tip: -a }, () => { P.part('pin', 'brass', null, { size: [1.6, 1.6, 2.4] }); P.part('slot', 'aluminium', null, { size: [1, l + 3, 1.2] }); P.part('cap', 'aluminium', null, { y: l + 3.2 }); });
    W.beam(P, 'pole', 'springSteel', null, [x, h, z + 1.2], [x, h, at[2] + 2], 1.2); P.part('cuff', 'rubber', null, { x, y: h, z: at[2] });
    P.part('ball', 'enamel', 'blue', { x, y: h, z: z + 1.8, size: [1.35, 1.35, 1.35] }); P.part('nut', 'enamel', 'blue', { x: 0, y: FOOT, z: z + 3.2, roll: Math.PI / 2, turn: t.v('PRESS') * 0.05, size: [0.9, 0.9, 0.9] });
    if (ago < 0.5) P.light(x, h, at[2], 10, 'sound', 0.3 * (1 - ago / 0.5));
  },
  grips(t) {
    const at = W.place(t, 0) || [-3, 54, -21], x = at[0] + (t.told.length && !t.still ? t.eased(8) : 0);
    return [{ dial: 'SPEED', at: [x, at[1], -11], by: [14, 0, 0], r: 24 }, { dial: 'PRESS', at: [0, FOOT, -9.5], by: [0, 10, 0], r: 22 }];
  },
});
})();
