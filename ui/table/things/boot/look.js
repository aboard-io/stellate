// The boot as it is drawn: a post on a gear, a hip with a spring at it, a leg of brass and a boot that is much too good for it. When it
// taps, when it kicks and how far, the engine tells (Boot.h).
(function () {
'use strict';
const HIP = [14.5, 38], LEG = 30.6;
S88TableLook('boot', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const foot = (u, v) => { const a = v * K.TAU, x = -4.2 + u * 10.4, w = 2.1 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.12)) - 2.4 * Math.pow(Math.max(0, u - 0.8) * 4.6, 2) * 0.9, h = u < 0.42 ? 5.4 : 5.4 - 2.6 * Math.min(1, (u - 0.42) / 0.3) - 1.4 * Math.max(0, u - 0.72) * 3; return [x, 1 + Math.max(0, 0.5 + 0.5 * Math.sin(a)) * h, Math.cos(a) * Math.max(0.05, w)]; };
    const coil = K.tube(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * 8 * K.TAU; return [Math.cos(a) * 1.5, i / 96, Math.sin(a) * 1.5]; }), 0.13, 6);
    return {
      tower: K.tower(1.2, 36), hip: K.join([K.box(15.4, 2.2, 2.6, 0.5), K.at(7, 39.2, 0)], [K.lathe([[0.001, -1.9], [1.7, -1.9], [1.9, 0], [1.7, 1.9], [0.001, 1.9]], 28), K.mul(K.at(HIP[0], 39.6, 0), K.roll(Math.PI / 2))]),
      bone: K.lathe([[0.75, 0], [0.75, 0.4], [0.5, 0.8], [0.5, 20.6], [0.9, 21], [0.9, 22]], 20), coil,
      boot: K.join([K.sheet(foot, 26, 24, 0.12)], [K.lathe([[2.5, 0], [2.6, 0.4], [2.5, 6.2], [2.75, 6.4], [2.75, 7.1], [2.3, 7.1], [2.2, 0.4]], 28), K.at(-1.7, 4, 0)]),
      sole: K.join([K.box(10.2, 0.8, 4.4, 0.35), K.at(1, 0.7, 0)], [K.box(3.2, 1, 4, 0.2), K.at(-2.6, 0.5, 0)]), lace: K.join(...[0, 1, 2, 3].map(i => [K.box(0.3, 0.28, 2.6, 0.1), K.at(1 + i * -0.22 + 0.2, 5 + i * 1.3, 0)])),
      bow: K.join(...[-1, 1].map(s => [K.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * K.TAU; return [0.4 * Math.sin(a), 0.5 * Math.sin(a) - 0.3, s * (0.9 - 0.9 * Math.cos(a))]; }), 0.1, 6), K.at(0.9, 10, 0)])),
    };
  },
  more(K, name) { const [what, a] = name.split('_'), n = +a; return what === 'gear' ? K.gear(n, n * 3.6 / K.TAU, 4.4, 5.3) : null; },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, sign, at, teeth } = t.rim, reach = t.v('REACH');
    P.part('tower', 'metal', 'steel'); P.part('hip', 'metal', 'brass'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + sign * at * T / n });
    // the leg: drawn back just before it kicks, and out as far as it reaches when it does
    const s = t.stroke(0.13), hit = t.still ? 0 : t.told[5] || 0, l = t.keep.left ?? 9, whole = t.told[3] || 0, back = t.told[2] >= 0 && l < 0.6 && whole > 0.9 ? Math.min(1, (0.6 - l) / 0.4) * s : 0;
    const out = Math.asin(Math.max(0, Math.min(0.9, (reach - 20.7) / 33))), kick = Math.max(hit, t.told[2] >= 0 && l < 0.13 ? 1 - s : 0), swing = out * kick - 0.55 * back;
    const toe = t.at('TOE') > 0 && !t.still && kick < 0.2 && back < 0.1 ? 0.2 * (1 - (t.told[7] || 0)) : 0;
    P.in({ x: HIP[0], y: HIP[1], tip: swing }, () => {
      P.part('bone', 'metal', 'steel', { y: -LEG + 7.4 }); P.part('coil', 'steel', 'steel', { y: -18, size: [1, 17, 1] });
      P.in({ y: -HIP[1], tip: swing * 0.4 }, () => P.in({ x: -2.6, y: 0, tip: toe }, () => P.in({ x: 2.6 }, () => { P.part('sole', 'rubber', [0.05, 0.04, 0.035]); P.part('boot', 'enamel', 'blue'); P.part('lace', 'cord', 'cream'); P.part('bow', 'cord', 'cream'); })));
    });
    P.light(reach, 7, 0, 12, 'sound', hit * 0.4);
  },
});
})();
