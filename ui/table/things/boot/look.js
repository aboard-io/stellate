// The boot as it is drawn: a post on a gear, a hip on the top of it, and beside the post a leg of steel with a boot that is much too good
// for it, on a board of its own to tap on. A snail draws the leg back against a spring (ui/table/works.js). When it taps, when it kicks and
// what it meets, the engine tells (Boot.h): its measures are that one's.
(function () {
'use strict';
const HIP = 52, ANKLE = 6.2, ASIDE = 7, SIZE = 2.3, FROM = 18.2, BACK = 0.5, FALLS = 0.35, W = window.S88Works, swingTo = out => Math.asin(Math.min(0.9, Math.max(0, (out - FROM) / (HIP - ANKLE))));
S88TableLook('boot', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const foot = (u, v) => { const a = v * K.TAU, x = -4.2 + u * 10.4, w = 2.1 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.12)) - 2.4 * Math.pow(Math.max(0, u - 0.8) * 4.6, 2) * 0.9, h = u < 0.42 ? 5.4 : 5.4 - 2.6 * Math.min(1, (u - 0.42) / 0.3) - 1.4 * Math.max(0, u - 0.72) * 3; const e = Math.sqrt(Math.min(1, u * 9, (1 - u) * 14)); return [x + (u < 0.5 ? 0.5 : -0.4) * (1 - e), 1 + Math.max(0, 0.5 + 0.5 * Math.sin(a)) * h, Math.cos(a) * Math.max(0.05, w) * e]; };
    const coil = K.tube(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * 8 * K.TAU; return [Math.cos(a) * 1.5, i / 96, Math.sin(a) * 1.5]; }), 0.13, 6);
    return {
      ...W.shapes(K), tower: K.tower(1.2, 50.6),
      hip: K.join([K.box(3, 3, 2.2, 0.4), K.at(0, HIP, 0)], [K.join([K.lathe([[0.001, -2.6], [0.6, -2.6], [0.6, 8.6], [0.001, 8.6]], 20), K.roll(Math.PI / 2)]), K.at(0, HIP, 0)], [K.box(1.4, 6.6, 0.8, 0.2), K.at(-2.1, HIP + 3, -0.6)], [K.box(2.4, 1, 0.8, 0.2), K.at(-1.2, HIP + 0.4, -0.6)], [K.join([K.lathe([[0.001, 0], [0.4, 0], [0.4, 2.8], [0.001, 2.8]], 14), K.roll(-Math.PI / 2)]), K.at(-2.1, HIP + 4.4, -0.4)],
        [K.box(9, 1, 0.9, 0.2), K.at(4.6, HIP - 9, 1)], [K.box(0.9, 0.9, 6.6, 0.2), K.at(9, HIP - 9, 4)], [K.box(1.4, 1.4, 2.4, 0.2), K.at(0, HIP - 9, 0.2)], [K.box(3, 1, 3, 0.2), K.at(1, 45.6, -1.6)]),
      board: K.join([K.box(28.4, 0.5, 11.6, 0.15), K.at(4.2, 5.94, ASIDE)], ...[[17, 12], [17, 2], [-9.4, 12]].map(([x, z]) => [K.lathe([[0.7, 0], [0.5, 5.8]], 12), K.at(x, 0, z)])),
      arm: K.join([K.lathe([[0.001, -1.1], [1.5, -1.1], [1.5, 1.1], [0.001, 1.1]], 24), K.roll(Math.PI / 2)], [K.box(1.2, 1.2, 1.6, 0.2), K.at(0, -14, 0)]), loop: K.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [-4.3 - 0.5 * Math.sin(a), 10.6 + 0.9 * Math.sin(a), Math.cos(a) * 0.5]; }), 0.16, 6),
      bone: K.lathe([[0.75, 0], [0.75, 0.4], [0.5, 0.8], [0.5, 28.4], [0.9, 28.8], [0.9, 29.8]], 20), coil,
      boot: K.join([K.sheet(foot, 26, 24, 0.12)], [K.lathe([[2.5, 0], [2.6, 0.4], [2.5, 6.2], [2.75, 6.4], [2.75, 7.1], [2.3, 7.1], [2.2, 0.4]], 28), K.at(-1.7, 4, 0)]),
      sole: K.join([K.box(10.2, 0.8, 4.4, 0.35), K.at(1, 0.7, 0)], [K.box(3.2, 1, 4, 0.2), K.at(-2.6, 0.5, 0)]), lace: K.join(...[0, 1, 2, 3].map(i => [K.box(0.3, 0.28, 2.6, 0.1), K.at(1 + i * -0.22 + 0.2, 5 + i * 1.3, 0)])),
      bow: K.join(...[-1, 1].map(s => [K.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * K.TAU; return [0.4 * Math.sin(a), 0.5 * Math.sin(a) - 0.3, s * (0.9 - 0.9 * Math.cos(a))]; }), 0.1, 6), K.at(0.9, 10, 0)])),
    };
  },
  more: W.more,
  draw(P, t) {
    const reach = Math.max(FROM, t.v('REACH'));
    P.part('tower', 'metal', 'steel'); P.part('hip', 'metal', 'steel'); P.part('board', 'wood', 'walnut');
    const gone = W.drive(P, t, [2.4, 45.6]); P.part('works', 'metal', 'brass', { x: 2.4, y: 45.6, z: -2.9 }); void gone;
    // the leg: the snail draws it back against its spring, and where the snail ends the spring has it. It goes as far as what it meets
    const up = t.stroke(FALLS), l = t.told[2] >= 0 ? t.keep.left ?? -1 : -1, whole = t.told[3] || 0, falls = Math.min(FALLS, (whole || 9) * 0.4), hit = t.still ? 0 : t.told[5] || 0, met = Math.min(reach, t.told[6] || reach);
    const out = swingTo(Math.max(FROM, met)), going = l >= 0 && l < falls ? 1 - l / falls : 0, kick = Math.max(hit > 0.55 ? 1 : hit / 0.55, 0); // (and it stays there for a moment)
    const swing = going > 0 ? -BACK * up + (going > 0.45 ? out * ((going - 0.45) / 0.55) ** 1.5 : 0) : kick > 0 ? out * kick : -BACK * up;
    const toe = t.at('TOE') > 0 && !t.still && going === 0 && kick <= 0 && up < 0.35 ? 0.16 * (1 - (t.told[7] || 0)) : 0, c = W.turned(up, l, falls, whole);
    P.in({ y: HIP }, () => { W.cam(P, 'boot', Math.max(0, up), c, -1.9, [9, 5.15]); if (t.v('WAITS') > 0) W.latch(P, [-6.2, 8.4], -2.75, W.freed(t, FALLS), t.secs); });
    P.in({ y: HIP, z: ASIDE, tip: swing }, () => {
      P.part('bone', 'metal', 'steel', { y: ANKLE - HIP + 16 }); P.part('arm', 'metal', 'steel');
      P.in({ y: ANKLE - HIP, tip: -swing * 0.92 }, () => P.in({ x: -4.4, tip: toe }, () => P.in({ x: 4.4 + 1.7 * SIZE }, () => { const o = { size: [SIZE, SIZE, 2] }; P.part('sole', 'rubber', [0.05, 0.04, 0.035], o); P.part('boot', 'lacquer', [0.045, 0.024, 0.017], o); P.part('lace', 'cord', 'cream', o); P.part('bow', 'cord', 'cream', o); P.part('loop', 'cord', 'blue', o); })));
    });
    // (the spring is stretched between the post and the leg while that is drawn back)
    const a = [Math.sin(swing) * 14, HIP - Math.cos(swing) * 14], b = [9, HIP - 9], long = Math.hypot(a[0] - b[0], a[1] - b[1]); P.in({ x: b[0], y: b[1], z: ASIDE, tip: Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.PI / 2 }, () => P.part('coil', 'steel', 'steel', { size: [0.6, long, 0.6] }));
    P.light(met, 12, ASIDE, 14, 'sound', hit * 0.4);
  },
});
})();
