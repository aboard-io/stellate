// The harp as it is drawn: a long flat box of spruce, and strings over it from a bridge to their pins. It faces along x, so a fan
// that looks at it blows across the strings, which run along z. Sizes are the engine's (src/stellate88/table/Harp.h): 55 cm from
// the bridge to the pins, 9 cm over the table, 11 cm from the first string to the last.
(function () {
'use strict';
const LONG = 55, OVER = 9, WIDE = 11, FROM = -LONG / 2, TAPE = FROM + LONG * 0.11, FAT = 2.5, TURN = 9.3;
const TUNED = [[0, 0, 0, 0, 0, 0, 0], [0, 7, 12, 19, 24, 31, 36], [0, 7, 12, 16, 19, 24, 28], [0, 2, 4, 5, 7, 9, 11]];
/** a closed way round two ends, w from middle to middle and r about each, in x and y */
const loop = (w, r, n = 14) => Array.from({ length: n * 2 + 1 }, (_, i) => { const k = i % (n * 2), right = k < n, a = -Math.PI / 2 + (right ? k : k - n) / (n - 1) * Math.PI; return right ? [w + Math.cos(a) * r, Math.sin(a) * r, 0] : [-w - Math.cos(a) * r, -Math.sin(a) * r, 0]; });
/** n bellies of a swinging string, each 1 long and 1 to either side */
const bellies = (K, n) => K.sheet((u, v) => { const z = u * n; return [(v - 0.5) * 2 * Math.abs(Math.sin(Math.PI * z)) * 0.999 + (v - 0.5) * 0.02, 0, z]; }, n * 14, 2, 0.02);
S88TableLook('harp', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'strings', player: 'harp', frets: 0, wide: 2.0, range: [48, 84], front: [0, 1, 0],
    strings: [48, 55, 60, 64, 67, 72, 76].map((n, i) => { const x = (i / 6 - 0.5) * WIDE; return [n, x, OVER, FROM, x, OVER, -FROM, x, OVER, 0]; }),
  }) : {}),
  ends: { in: [[-9.4, 2.6, 14]], out: [[9.4, 2.6, 14]], wheel: [TURN, 7.6, TAPE - 4.6, 1.6] },
  shapes(K) {
    const lie = K.tip(-Math.PI / 2), z = (x, y, d) => K.at(x, y, d), pins = Array.from({ length: 7 }, (_, i) => i);
    const over = K.mul(K.tip(-Math.PI / 2), K.at(0, 0, 0));
    return {
      box: K.join([K.box(17.2, 0.5, 63, 0.2), z(0, 6.6, 0)], [K.box(16.4, 4.8, 0.7, 0.15), z(0, 4, 30.6)], [K.box(16.4, 4.8, 0.7, 0.15), z(0, 4, -30.6)], [K.box(0.6, 4.8, 61.5, 0.15), z(8, 4, 0)], [K.box(0.6, 4.8, 61.5, 0.15), z(-8, 4, 0)], [K.box(17.2, 0.5, 63, 0.2), z(0, 1.4, 0)]),
      dark: K.join([K.box(14, 1.9, 1, 0.3), z(0, 7.75, FROM)], [K.box(14, 1.9, 1, 0.3), z(0, 7.75, -FROM)], [K.box(14.4, 0.9, 2.6, 0.3), z(0, 7.2, FROM - 2)], [K.box(14.4, 0.9, 3, 0.3), z(0, 7.2, -FROM + 2.1)],
        [K.lathe([[2.9, 0], [2.9, 0.06], [0.001, 0.06]], 48), z(0, 6.84, 7)], ...[-1, 1].flatMap(a => [-1, 1].map(b => [K.lathe([[1, 0], [1.2, 0.3], [1.2, 1], [1, 1.2], [0.001, 1.2]], 20), z(a * 6.6, 0, b * 27)]))),
      brass: K.join([K.lathe([[3.3, 0], [3.3, 0.12], [2.9, 0.16], [2.9, 0]], 48), z(0, 6.84, 7)], ...pins.map(i => [K.lathe([[0.26, 0], [0.26, 1.7], [0.34, 1.8], [0.34, 2.5], [0.2, 2.62], [0.001, 2.62]], 12), z((i / 6 - 0.5) * WIDE, 7.4, -FROM + 1.6 + (i % 2) * 1)]), ...pins.map(i => [K.lathe([[0.18, 0], [0.18, 0.9], [0.32, 1], [0.32, 1.2], [0.001, 1.25]], 10), z((i / 6 - 0.5) * WIDE, 7.5, FROM - 2)]),
        ...[-1, 1].map(a => [K.box(0.5, 6, 0.5, 0.1), z(a * 8.75, 8.6, TAPE - 1.3)]), ...[-1, 1].map(a => [K.lathe([[0.001, -1.4], [0.3, -1.4], [0.3, 1.5], [0.001, 1.5]], 12), K.mul(z(a * 8.75, 11.1, TAPE), K.mul(K.turn(Math.PI / 2), lie))]),
        [K.lathe([[0.4, -3.6], [0.4, -0.7], [1.6, -0.7], [1.3, -0.2], [1.3, 0.2], [1.6, 0.7], [0.001, 0.7]], 28), z(TURN, 7.6, TAPE - 4.6)]),
      string: K.tube(Array.from({ length: 5 }, (_, i) => [0, 0, FROM - 1.6 + i / 4 * (LONG + 3.6)]), 1, 7),
      ring: K.tube(loop(WIDE / 2 + 0.7, 0.62), 0.24, 8),
      bottle: K.join([K.lathe([[0.001, -7.4], [1.5, -7.5], [2.2, -7.4], [FAT, -7], [FAT, 2.2], [2.3, 3.4], [1.5, 5.3], [1.08, 6.8], [1, 9.1], [1.22, 9.2], [1.22, 10], [0.85, 10.1], [0.8, 9], [0.9, 6.8], [1.3, 5.2], [2.1, 3.2], [2.28, 2.1], [2.28, -6.7], [0.001, -6.6]], 44), over]),
      tape: K.sheet((u, v) => { const l = loop(8.4, 1.05, 14), f = u * 28, i = Math.min(27, Math.floor(f)), k = f - i, a = l[i], b = l[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (v - 0.5) * 1.3]; }, 84, 1, 0.05),
      one: bellies(K, 1), two: bellies(K, 2), four: bellies(K, 4),
    };
  },
  draw(P, t) {
    const n = t.v('COUNT'), thick = t.v('THICK'), up = Math.pow(2, -t.eased(0) / 12), far = FROM + LONG * up, ring = FROM + LONG * Math.max(0.02, Math.min(t.eased(1) || t.v('RING') / 100, up - 0.03)), press = t.v('PRESS') / 100, wind = t.eased(2), offs = TUNED[t.v('TUNED')] || TUNED[0];
    P.part('box', 'walnut', [0.17, 0.082, 0.036]); P.part('dark', 'dark', 'black'); P.part('brass', 'brass');
    for (let i = 0; i < n; ++i) {
      const x = (i / (n - 1) - 0.5) * WIDE, fat = 1.45 - 0.14 * i, far_ = Math.max(0, t.eased(5 + i)), loud = Math.min(1, far_ * 700), fine = 0.15 + thick * fat * 1.4, wide = Math.min(0.8, far_ * 100 + fine / 2), y = OVER + 0.02;
      P.part('string', 'steel', i < 3 ? 'copper' : 'steel', { x, y, size: [0.075 + thick * fat * 0.7, 0.075 + thick * fat * 0.7, 1] });
      if (loud < 0.004) continue; // (as wide as it swings: the engine says how far, in metres)
      // in the wind it swings in as many bellies as the overtone it sings; else in one, or in two with a heavy ring between
      const to = press > 0.5 ? far : -FROM, belly = (name, z, l) => P.part(name, 'string', i < 3 ? 'copper' : 'steel', { x, y, z, size: [wide, 1, l], glow: 0.5 * loud, how: [Math.min(1, fine / (2 * wide))] });
      let k = wind > 0.6 ? Math.round(wind * 1.45 / fat * Math.pow(2, -offs[i] / 12)) : 1;
      if (k <= 1 && t.v('WEIGHT') > 300) { belly('one', FROM, ring - FROM); belly('one', ring, to - ring); continue; }
      k = Math.max(1, Math.min(15, k)); const l = (to - FROM) / k; let z = FROM;
      for (const [name, m] of [['four', 4], ['two', 2], ['one', 1]]) while (k >= m) { belly(name, z, l); z += l * m; k -= m; }
    }
    const heavy = 0.55 + 0.42 * Math.pow(t.at('WEIGHT') / 100, 1.5) * 2;
    P.part('ring', 'brass', null, { y: OVER, z: ring, size: [1, 0.8 + heavy * 0.25, heavy] });
    P.part('bottle', 'glass', [0.42, 0.62, 0.50], { x: -1.2, y: OVER + FAT + 0.1 + (1 - Math.min(1, press * 4)) * 1.2, z: far, roll: (far - FROM) / FAT });
    P.part('tape', 'oxide', [0.17, 0.066, 0.026], { y: OVER + 2.1 + (t.v('TOUCH') > 0 ? -0.98 : 0.5), z: TAPE });
    P.light(0, OVER + 3, 0, 26, 'sound', t.loud * 0.3);
  },
});
})();
