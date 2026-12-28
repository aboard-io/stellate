// The slide's arm as it is drawn: a tall post on a gear, a boom over the glass, and at its end a pinion with a rack that hangs down to the brace of
// the slide. On the post is a bellows that a crank pumps, and a hose goes from it to the lips. Where the slide is the engine tells (Slide.h).
(function () {
'use strict';
const HIGH = 180, RACK = 84, PINION = 3.2, LUNG = 118, W = window.S88Works, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
S88TableLook('slide', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const teeth = Math.floor(RACK / 1.26), pleat = K.sheet((u, v) => { const a = v * K.TAU, q = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(q), Math.abs(s)), r = 5.2 * (1 + 0.16 * (0.5 + 0.5 * Math.cos(u * 5 * K.TAU))); return [q / m * r, u, s / m * r]; }, 80, 64, 0);
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.3, HIGH - 2), pleat,
      rack: K.join([K.box(0.9, RACK, 1.1, 0.12), K.at(0, RACK / 2, 0)], ...Array.from({ length: teeth }, (_, i) => [K.box(0.55, 0.62, 1.1, 0.1), K.at(0.65, 0.8 + i * 1.26, 0)])),
      boom: K.box(1, 2, 1.8, 0.3), pinion: K.join([K.gear(16, PINION, -0.8, 0.8, 6), K.roll(Math.PI / 2)]), yoke: K.join(...[-1, 1].map(s => [K.box(5.4, 5, 0.6, 0.25), K.at(0, 0, s * 1.6)])),
      clip: K.join([K.box(5.4, 1.2, 1.2, 0.3), K.at(0, 0, 0)], ...[-1, 1].map(s => [K.box(1, 1.4, 4, 0.3), K.at(s * 2.2, 0, -1.8)])), plate: K.box(11.6, 0.9, 11.6, 0.2), shelf: K.box(6, 1, 5, 0.2),
    };
  },
  more: W.more,
  draw(P, t) {
    const at = W.place(t, 0) || [30.5, 124, -5], lips = W.place(t, 6) || [26, 160, -8], gone = W.drive(P, t, [2.4, 108]), x = at[0], z = at[2] + 4.6 + t.eased(11), y = at[1], sound = t.told[3] ?? 9;
    P.part('tower', 'springSteel'); P.part('works', 'brass', null, { x: 2.4, y: 108, z: -2.7 });
    // the boom, and a shaft along it from the works to the pinion
    P.in({ y: HIGH, turn: -Math.atan2(z, x) }, () => { const l = Math.hypot(x, z); P.part('boom', 'springSteel', null, { x: l / 2 - 2, size: [l + 5, 1, 1] }); P.part('boom', 'springSteel', null, { x: l * 0.32, y: -l * 0.3, tip: 0.76, size: [l * 0.86, 0.5, 0.5] }); });
    W.beam(P, 'pole', 'springSteel', null, [2.4, 110, -4.4], [2.4, HIGH + 3, -4.4], 0.8); W.beam(P, 'pole', 'brass', null, [2.4, HIGH + 3, -4.4], [x + PINION + 0.6, HIGH + 3, z - 2.4], 0.8);
    // the pinion turns by as much as the rack goes. Loose, the rack has room beside it
    const slack = t.v('LOOSE') / 100 * 0.12 + 0.2 * (t.told[7] || 0); P.in({ x: x + PINION + 0.9, y: HIGH, z }, () => { P.part('pinion', 'brass', null, { tip: -y / PINION }); P.part('yoke', 'iron'); });
    P.in({ x, y, z, tip: slack * 0.02 * Math.sin(t.secs * 31) * (t.still ? 0 : 1) }, () => { P.part('rack', 'springSteel', null, { y: 0.2 }); P.part('clip', 'brass', null, { z: -1 }); P.part('ball', 'enamel', 'blue', { y: 2.6, z: 1.2, size: [1.3, 1.3, 1.3] }); });
    // the bellows, on its shelf, and the crank that lifts it
    const air = t.still || !t.told.length ? 0.8 : t.eased(9), pumped = air * 11 + 3, side = 8.2; for (const h of [0]) { void h; P.part('shelf', 'springSteel', null, { x: 0, y: LUNG - 1, z: 3.4 }); }
    P.part('plate', 'beech', null, { y: LUNG, z: side + 1 }); P.part('pleat', 'calfskin', [0.32, 0.09, 0.06], { y: LUNG + 0.4, z: side + 1, size: [1, pumped, 1] }); P.part('plate', 'beech', null, { y: LUNG + 0.8 + pumped, z: side + 1 });
    P.part('block', 'iron', null, { y: LUNG + 2.4 + pumped, z: side + 1, size: [4 + 3 * t.v('BREATH') / 100, 2.4, 4 + 3 * t.v('BREATH') / 100] }); P.part('ball', 'enamel', 'blue', { y: LUNG + 4.6 + pumped, z: side + 1, size: [1.2, 1.2, 1.2] });
    W.beam(P, 'pole', 'springSteel', null, [2.4 + Math.cos(gone * 0.4) * 2, 108 + Math.sin(gone * 0.4) * 2, -0.6], [0, LUNG + 1 + pumped, side - 5], 0.6);
    // the hose
    const mouth = [lips[0], lips[1] + 12, lips[2]], top = HIGH - 3.4; for (const [a, b] of [[[-4, LUNG + 2, side + 1], [-4, top, side - 2]], [[-4, top, side - 2], [mouth[0] - 1, top, mouth[2] - 1]], [[mouth[0] - 1, top, mouth[2] - 1], mouth]]) { W.beam(P, 'pole', 'rubber', [0.05, 0.045, 0.04], a, b, 1.9); W.ball(P, 'rubber', [0.05, 0.045, 0.04], b, 0.95); }
    if (sound < 0.5) P.light(x, y, z, 12, 'sound', 0.35 * (1 - sound / 0.5));
  },
  grips(t) {
    const at = W.place(t, 0) || [30.5, 124, -5], air = t.still || !t.told.length ? 0.8 : t.eased(9);
    return [{ dial: 'QUICK', at: [at[0], at[1] + 2.6, at[2] + 5.8], by: [0, 20, 0], r: 24 }, { dial: 'BREATH', at: [0, LUNG + 7.6 + air * 11, 9.2], by: [0, 12, 0], r: 24 }];
  },
});
})();
