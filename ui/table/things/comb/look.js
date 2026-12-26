// The music box as it is drawn: a brass gear lying flat, on it a steel disc with a hole for every step under every tooth, blued
// pins in it, and over the disc a comb held from beyond the rim on a box of spruce. Its teeth end in one line from the rim to the
// middle, the longest at the rim, and a pin passes under that line when its note is heard (src/stellate88/table/Comb.h).
(function () {
'use strict';
const TOP = 6, TIPS = 6.75, GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];
const last = r => r - 1, first = 2.35, radius = (r, high) => last(r) - (last(r) - first) * Math.max(0, Math.min(1, high / 100)); // cm from the middle
const toothOf = (n, high) => Math.max(0, Math.min(n - 1, Math.floor(high / 100 * n - 0.005))), middle = (n, k) => (k + 0.5) / n * 100;
S88TableLook('comb', {
  ring: r => [last(r), TOP], gears: GEARS, radius,
  ends: { out: [[12, 2.2, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.5, 4], [0.5, 6], [1.3, 6.1], [1.3, 6.5], [0.7, 6.8], [0.7, 12], [1.75, 12.2], [1.5, 12.5], [1.5, 13.3], [1.75, 13.6], [1.75, 14.1], [0.4, 14.3], [0.001, 14.6]], 32),
      pin: K.lathe([[0.26, 0], [0.26, 0.4], [0.16, 0.66], [0.001, 0.72]], 12),
      box: K.join([K.box(8.2, 7, 16.4, 0.4), K.at(0, 3.55, 0)], [K.box(8.5, 0.5, 16.8, 0.2), K.at(0, 7.25, 0)]),
      hole: K.lathe([[1.9, 0.01], [0.001, 0.012]], 48), ring: K.lathe([[1.9, 0], [2.3, 0.02], [2.3, 0.1], [2.1, 0.16], [1.9, 0.08]], 48),
      hand: K.join([K.box(3.2, 0.9, 11.4, 0.25), K.at(0, 7.95, 0)], ...[-4, 0, 4].map(z => [K.lathe([[0.75, 0], [0.75, 0.3], [0.5, 0.5], [0.001, 0.52]], 20), K.at(0.3, 12.2, z)])),
      stand: K.box(3, 4.2, 11, 0.3),
      tooth: K.box(1, 0.16, 1, 0.03), tip: K.box(0.34, 0.5, 0.34, 0.08),
    };
  },
  more(K, name) {
    const [what, a, b] = name.split('_'), n = +a, r = n * 3.6 / K.TAU, k = +b;
    if (what === 'gear') return K.gear(n, r, 4.4, 5.3);
    if (what === 'disc') return K.plate(() => r - 0.45, 0, 5.32, TOP, 96);
    if (what === 'holes') return K.join(...Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => [K.lathe([[0.17, 0.012], [0.001, 0.012]], 8), K.mul(K.turn(i / n * K.TAU), K.at(radius(r, middle(k, j)), TOP, 0))])).flat());
    if (what === 'beats') return K.join(...Array.from({ length: Math.ceil(n / 4) }, (_, i) => [K.box(last(r) - first + 0.9, 0.02, 0.09, 0.004), K.mul(K.turn((i * 4 - 0.5) / n * K.TAU), K.at((last(r) + first) / 2, TOP, 0))]));
    return null;
  },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, r, arm, sign, at, teeth } = t.rim, turned = sign * at * T / n, plate = turned * GEARS[t.v('GEAR')], many = t.v('TEETH'), up = t.v('HAMMER') > 0 ? 0 : 1.3, x = arm + 4.8;
    const wide = Math.min(1, (r - 0.1) / 3.4); P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel');
    P.part('gear_' + n, 'metal', 'brass', { turn: teeth + turned }); P.part('disc_' + n, 'metal', 'steel', { turn: plate });
    P.part('holes_' + n + '_' + many, 'flat', [0.035, 0.03, 0.03], { turn: plate, glow: 1 }); P.part('beats_' + n, 'metal', 'brass', { turn: plate + (sign > 0 ? 0 : T / n) });
    for (const [step, high] of t.pins) if (step < n) { const a = plate - sign * step * T / n, R = radius(r, middle(many, toothOf(many, high))); P.part('pin', 'metal', 'blue', { x: Math.cos(a) * R, y: TOP, z: Math.sin(a) * R }); }
    P.part('box', 'wood', 'beech', { x }); P.part('hole', 'flat', [0.02, 0.014, 0.01], { x: x + 1.5, y: 7.5, z: 4.6 * 0 }); P.part('ring', 'wood', 'walnut', { x: x + 1.5, y: 7.5 });
    // the comb lies beside the line of its tips, on the side that the pins come from, and is bent down to it a little
    const back = sign > 0 ? 1 : -1, far = last(r) - first, mid = (last(r) + first) / 2, B = 4.4, step = far / many, told = t.told[2], ring = t.still ? 0 : t.eased(3);
    P.in({ y: up }, () => {
      for (let k = 0; k < many; ++k) {
        const X = radius(r, middle(many, k)), long = B - 1.9 * k / Math.max(1, many - 1), sing = k === told ? ring : 0;
        P.part('tooth', 'metal', 'steel', { x: X, y: TIPS + 0.3 + sing * 0.05 * Math.sin(t.secs * 90), z: back * (long / 2 - 0.1), size: [step * 0.78, 1, long], how: [sing] });
        P.part('tip', 'metal', 'brass', { x: X, y: TIPS + 0.18, z: back * 0.05, size: Math.min(1, step / 0.4) });
        P.part('tooth', 'metal', 'steel', { x: X, y: TIPS + 0.42, z: back * (long + (B + 1.2 - long) / 2), size: [step * 1.001, 2.4, B + 1.2 - long] });
      }
      // what holds it: a brass bar out over the rim to the box
      const out = x - 2.2; P.part('tooth', 'metal', 'brass', { x: (first + out) / 2 - 0.1, y: TIPS + 1, z: back * (B + 0.6), size: [out - first + 0.6, 5, 1.5] });
    });
    P.part('stand', 'wood', 'walnut', { x: x - 2.4, y: 9.4 - 2, z: back * (B + 0.6), size: [0.75, 0.24, 0.24] });
    P.light(x, 10, 0, 12, 'sound', t.loud * 0.45); P.light(mid, 8, 0, 7, 'sound', ring * 0.2);
  },
});
})();
