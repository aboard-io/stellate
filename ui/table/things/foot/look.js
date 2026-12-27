// The foot as it is drawn: a post on a gear, a crank at the top of it, a leg of two bars, and a wooden shoe on a board. A chain goes from
// the end of the board round half a sprocket, on whose axle the beater sits, and a spring beside it takes that back. When it treads and what it meets the
// engine tells (Foot.h): its measures are that one's.
(function () {
'use strict';
const AXLE = 31, UP = 11, LONG = 17.6, BACK = 0.85, HIP = [4.5, 45, 0], HEEL = 11.5, BOARD = 18, FALLS = 0.09, SIDE = 4.5, W = window.S88Works, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
S88TableLook('foot', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const last = (u, v) => { const a = v * K.TAU, x = -3.6 + u * 10.6, r = n => Math.sqrt(1 - (1 - Math.min(1, Math.max(0, n))) ** 2), e = r(u * 4.5) * r((1 - u) * 3), wide = (2.2 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * e, high = (u < 0.35 ? 3.1 : 3.1 - 1.7 * Math.min(1, (u - 0.35) / 0.4)); return [x, high * (1 + e * Math.sin(a)), wide * Math.cos(a)]; };
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.2, 44), last: K.sheet(last, 30, 24, 0),
      hip: K.join([K.box(8, 2.4, 1.2, 0.3), K.at(3, 45, -2.6)], [K.box(1.4, 6, 1, 0.2), K.at(0, 43, -1.4)]),
      base: K.join([K.box(24, 0.6, 8, 0.15), K.at(21, 0.4, 0)], [K.box(1.8, 1.6, 7, 0.3), K.at(HEEL - 0.6, 1.4, 0)], ...[-1, 1].flatMap(s => [[K.box(1.6, 12.6, 1, 0.25), K.at(AXLE, 6.6, s * 5.7)], [K.box(1.6, 0.8, 4, 0.2), K.at(AXLE, 0.7, s * 4)], [K.box(9, 0.7, 0.7, 0.15), K.mul(K.at(AXLE - 3.6, 4.2, s * 5.7), K.tip(0.9))]])),
      board: K.join([K.box(BOARD, 0.7, 6.2, 0.2), K.at(BOARD / 2, 0.35, 0)], ...[0, 1, 2, 3, 4, 5].map(i => [K.box(0.35, 0.22, 5.2, 0.08), K.at(5 + i * 2.1, 0.78, 0)])),
      shaft: K.lathe([[0.001, 0], [0.32, 0], [0.32, LONG + 1], [0.001, LONG + 1.1]], 14), hub: K.join([K.lathe([[0.001, -1.1], [1.2, -1.1], [1.2, 1.1], [0.001, 1.1]], 24), K.roll(Math.PI / 2)]),
      felt: K.join([K.lathe([[0.001, -2.4], [1.7, -2.4], [2.4, -1.6], [2.5, 1.6], [1.8, 2.4], [0.001, 2.4]], 30), K.tip(Math.PI / 2)]), axis: K.join([K.lathe([[0.001, -6.4], [0.42, -6.4], [0.42, 6.4], [0.001, 6.4]], 14), K.roll(Math.PI / 2)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const [l, ago] = W.due(t), much = t.told[4] || 0, met = t.told[8] ?? 4, hits = Math.asin(clamp(met / LONG, -0.9, 0.9)), back = 0.05 + 0.15 * (1 - t.v('SPRING') / 100), stays = !t.still && t.told[9] > 0.5;
    const falls = l >= 0 && l < FALLS ? (1 - l / FALLS) ** 1.7 : 0, comes = ago < 1 ? Math.max(0, 1 - ago / (back * 1.4)) ** 0.8 : 0, u = stays ? 1 : Math.max(falls, comes), a = -BACK + (BACK + hits) * u, press = u;
    P.part('tower', 'springSteel'); P.part('hip', 'springSteel'); P.part('base', 'iron'); W.drive(P, t, [2.4, 38], 0);
    // the crank, which has the leg by its thigh
    const turn = press * Math.PI, pin = [HIP[0] + Math.sin(turn) * 1.6, HIP[1] - 1.6 * Math.cos(turn) * -1, 0]; P.part('disc', 'brass', null, { x: HIP[0], y: HIP[1], z: -1, size: [3.4, 3.4, 1] }); P.part('pin', 'springSteel', null, { x: pin[0], y: pin[1] });
    W.chain(P, [2.4, 38], [HIP[0], HIP[1]], -3.9, turn);
    const tilt = 0.4 - 0.27 * press, on = d => [HEEL + d * Math.cos(tilt), 2.2 + d * Math.sin(tilt)], s = on(8.6), ankle = [s[0] - 0.6, s[1] + 4.2, 0], knee = W.limb(P, pin, ankle, 44, [1, 0.25, 0], 1.5);
    W.ball(P, 'brass', null, ankle, 0.9); void knee;
    P.in({ x: s[0], y: s[1] + 0.7, tip: tilt }, () => P.part('last', 'beech', null, {}));
    P.in({ x: HEEL, y: 2.2, tip: tilt }, () => P.part('board', 'aluminium'));
    // the chain from the board's end up to the sprocket, and the beater
    const e = on(BOARD - 0.6), c = [AXLE - 1.2, UP + 0.2]; { const d = [c[0] - e[0], c[1] - e[1]], n = Math.max(2, Math.round(Math.hypot(...d) / 0.9)); P.part('strand_' + n, 'metal', [0.3, 0.29, 0.28], { x: e[0], y: e[1], tip: Math.atan2(d[1], d[0]), size: [Math.hypot(...d) / (n * 0.9), 1, 1] }); }
    P.part('axis', 'springSteel', null, { x: AXLE, y: UP, tip: -a });
    P.in({ x: AXLE, y: UP, tip: -a }, () => { P.part('sprocket', 'springSteel'); P.part('hub', 'brass', null, {}); P.part('shaft', 'springSteel'); P.part('felt', t.at('HEAD') > 50 ? 'beech' : 'felt', t.at('HEAD') > 50 ? null : [0.78, 0.76, 0.70], { y: LONG }); P.part('ball', 'enamel', 'blue', { y: LONG - 5.6, size: [0.85, 0.85, 0.85] }); });
    // its spring, from a lever on the axle down to a nut that sets how tight it is
    const arm = [AXLE + Math.sin(a + 2.4) * -3, UP + Math.cos(a + 2.4) * -3 * -1, SIDE], nut = [AXLE + 1.4, 1.6 + 2.6 * (1 - t.v('SPRING') / 100), SIDE], long = Math.hypot(arm[0] - nut[0], arm[1] - nut[1]);
    W.beam(P, 'pole', 'springSteel', null, [AXLE, UP, SIDE], arm, 0.8); W.beam(P, 'coil', 'springSteel', null, nut, arm, 0.75); void long; P.part('nut', 'enamel', 'blue', { x: nut[0], y: nut[1], z: SIDE, roll: Math.PI / 2, turn: t.v('SPRING') * 0.12, size: [0.9, 0.9, 0.6] });
    P.part('ball', 'enamel', 'blue', { x: HEEL - 0.6, y: 3, z: 3.4, size: [0.9, 0.9, 0.9] }); // (the latch that keeps the board down)
    if (ago < 0.4) P.light(AXLE + met, UP + LONG, 0, 14, 'sound', 0.5 * much * (1 - ago / 0.4));
  },
  grips(t) {
    const a = -BACK; void t;
    return [{ dial: 'FORCE', at: [HEEL + 12, 12, 0], by: [0, 14, 0], r: 24 }, { dial: 'HEAD', at: [AXLE + Math.sin(a) * (LONG - 5.6), UP + Math.cos(a) * (LONG - 5.6), 0], tap: true, by: [0, 10, 0], r: 24 }, { dial: 'SPRING', at: [AXLE + 1.4, 3, SIDE], by: [0, 10, 0], r: 22 }, { dial: 'BURY', at: [HEEL - 0.6, 3, 3.4], by: [0, 10, 0], r: 22 }];
  },
});
})();
