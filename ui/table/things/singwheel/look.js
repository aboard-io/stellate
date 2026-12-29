// The singing wheel as it is drawn: a brass gear lying flat, on it a drum with leather round part of its rim, and beyond the rim
// two glasses, bars, strings or bowls that the leather reaches and the bare brass does not. Where the leather is, is where the
// engine has it (src/stellate88/table/Singwheel.h): the start of it is under the touch when the wheel is at nothing.
(function () {
'use strict';
const LOW = 6.4, HIGH = 11.2, REACH = 0.22;
S88TableLook('singwheel', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'self', selfWhy: 'Leather-rimmed brass wheel turns and bows its glasses, bars, strings, or bowls',
    wide: 6, range: [60, 67], front: [0, 0, 1], up: [0, 1, 0],
    items: [[60, 13, 9, -3.5, 6.5, 9, 6.5, 2, 0], [67, 13, 9, 3.5, 6.5, 9, 6.5, 2, 0]],
  }) : {}),
  ends: { out: [[13, 2, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const T = K.TAU, along = K.mul(K.at(0, 0, 0), K.tip(Math.PI / 2));
    return {
      foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.5, 4], [0.5, 11.6], [1.75, 11.8], [1.75, 12.2], [1.5, 12.5], [1.5, 13.3], [1.75, 13.6], [1.75, 14.1], [0.4, 14.3], [0.4, 14.7], [0.001, 14.8]], 32),
      // a goblet, blown thin: only its wall sings
      goblet: K.lathe([[0.001, 0], [2.5, 0.05], [2.5, 0.2], [0.5, 0.6], [0.32, 1.4], [0.32, 3.4], [0.8, 4.2], [2.2, 5.4], [2.95, 7.2], [3.05, 9.2], [2.85, 11.6], [2.6, 14.2], [2.53, 14.22], [2.78, 11.6], [2.97, 9.2], [2.86, 7.3], [2.1, 5.6], [0.001, 4.5]], 64),
      bowl: K.lathe([[0.001, 5.4], [1.4, 5.45], [2.8, 6.3], [3.35, 7.8], [3.45, 10.4], [3.4, 11.2], [3.18, 11.2], [3.2, 10.4], [3.1, 7.9], [2.6, 6.6], [1.3, 5.8], [0.001, 5.75]], 64),
      cushion: K.lathe([[0.001, 4], [1.6, 4], [2.3, 4.4], [2.2, 5.1], [1.4, 5.5], [0.001, 5.5]], 40), post: K.lathe([[2.4, 0], [2.4, 0.4], [2, 0.7], [0.6, 1], [0.4, 1.6], [0.4, 3.6], [1.2, 4]], 32),
      bar: K.box(8, 0.8, 2.9, 0.18), trough: K.join([K.box(6.4, 6.4, 7, 0.3), K.at(0, 3.3, 0)], [K.box(0.5, 1.6, 6.4, 0.16), K.at(-1.7, 7.2, 0)], [K.box(0.5, 1.6, 6.4, 0.16), K.at(1.7, 7.2, 0)]),
      box: K.join([K.box(5.2, 5.6, 16, 0.35), K.at(0, 2.9, 0)]), hole: K.lathe([[1.5, 0.01], [0.001, 0.012]], 40),
      horns: K.join(...[-7, 7].map(z => [K.box(4.6, 5.2, 0.7, 0.2), K.at(-1.5, 8, z)])),
      pins: K.join(...[-1, 1].flatMap(s => [7.7, 9.6].map(y => [K.lathe([[0.2, 0], [0.2, 1.1], [0.42, 1.2], [0.42, 1.7], [0.001, 1.8]], 12), K.mul(K.at(-3.3, y, s * 7.2), K.tip(s * Math.PI / 2))]))),
      string: K.join([K.lathe([[0.07, -7], [0.07, 7]], 8), along]), void_: K.lathe([[0.001, 0], [0.01, 0]], 3), T: K.lathe([[0.001, 0], [0.01, 0]], 3),
    };
  },
  more(K, name) {
    const [what, a, b] = name.split('_'), n = +a, r = n * 3.6 / K.TAU;
    if (what === 'gear') return K.gear(n, r, 4.4, 5.3);
    if (what === 'drum') return K.join([K.plate(() => r - 0.12, r - 0.55, LOW, HIGH, 96)], [K.plate(() => r - 0.3, 0, LOW + 0.2, LOW + 0.55, 96)], [K.lathe([[0.5, 5.2], [1.2, 5.4], [1.2, LOW + 0.3]], 24)]);
    if (what === 'hideA' || what === 'hideB') { // (its length in fiftieths of the rim, thin at both ends as it takes hold)
      const s = what === 'hideA' ? -1 : 1, whole = +b / 50, slope = Math.min(2.6 / n, whole * 0.42), full = whole > 0.99;
      const out = u => { const x = full ? 1 : Math.max(0, Math.min(1, Math.min(u, 1 - u) * whole / slope)); return r - 0.14 + (0.14 + REACH) * x * x * (3 - 2 * x); };
      return K.join([K.sheet((u, v) => { const q = s * u * whole * K.TAU, e = out(u) - 0.12 * Math.pow(Math.abs(2 * v - 1), 6); return [Math.cos(q) * e, LOW + 0.35 + (HIGH - LOW - 0.7) * v, Math.sin(q) * e]; }, Math.max(12, Math.round(120 * whole)), 8, 0.1)]);
    }
    return null;
  },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, r, sign, at, teeth } = t.rim, turned = sign * at * T / n, what = t.v('SINGS'), on = t.v('TOUCHES') > 0 ? 0 : 0.8, loud = t.still ? 0 : t.loud;
    const wide = Math.min(1, (r - 0.1) / 3.4); P.part('foot', 'walnut', null, { size: [wide, 1, wide] }); P.part('spindle', 'springSteel');
    P.part('gear_' + n, 'brass', null, { turn: teeth + turned }); P.part('drum_' + n, 'brass', null, { turn: turned });
    P.part((sign > 0 ? 'hideA_' : 'hideB_') + n + '_' + Math.max(3, Math.round(t.v('LEATHER') / 2)), 'damperFelt', 'blue', { turn: turned });
    const x = r + REACH + on, two = (wide_, f) => { const R = x + wide_, a = Math.asin((wide_ + 0.12) / R); for (const s of [-1, 1]) f(Math.cos(a) * R, Math.sin(a) * R * s); };
    if (what === 0) two(3.05, (X, z) => P.part('goblet', 'glass', [0.75, 0.86, 0.84], { x: X, z, how: [loud] }));
    else if (what === 3) two(3.45, (X, z) => { P.part('post', 'springSteel', null, { x: X, z }); P.part('cushion', 'damperFelt', 'red', { x: X, z }); P.part('bowl', 'bronze', 'copper', { x: X, z, how: [loud] }); });
    else if (what === 1) { P.part('trough', 'walnut', null, { x: x + 4.2 }); for (const z of [-1.62, 1.62]) P.part('bar', 'brass', null, { x: x + 4 + (Math.sqrt(r * r - Math.min(r * r, z * z)) - r) * 0.5, y: 8.4, z, how: [loud] }); }
    else {
      P.part('box', 'beech', null, { x: x + 4.9 }); P.part('horns', 'walnut', null, { x: x + 4.9 }); P.part('pins', 'springSteel', null, { x: x + 4.9 });
      for (const y of [7.7, 9.6]) P.part('string', 'string', 'steel', { x: x + 0.05, y, how: [loud * 0.5] });
    }
    P.light(x + 3.5, 11, 0, 13, 'sound', t.loud * 0.5);
  },
});
})();
