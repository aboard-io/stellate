// The singing pipes as they are drawn: a gas burner with four flames, over it a brass screen that a belt turns, and over that four
// glass pipes, open at both ends and as long as their notes ask: a C of 131 swings a second is 1.3 m. In each, a quarter of the way up, is a gauze:
// it glows as much as the engine says that the flame reaches it (src/stellate88/table/Pipes.h).
(function () {
'use strict';
const T = Math.PI * 2, RING = 6, FAT = 2.3, FROM = 17.6, SCREEN = 16.4, SCALE = [0, 2, 4, 5, 7, 9, 11], FIVE = [0, 1, 2, 4, 5], CHORD = [0, 2, 4], FLAMES = ['ONE', 'TWO', 'THREE', 'FOUR'];
/** how long the k-th pipe is, cm: half a wave of its note, less what the air at its two ends adds */
const note = (t, k) => { if (t.told.length > 11 && t.told[4 + k] > 1) return Math.round(t.told[4 + k]); const how = t.v('TUNED'), d = t.v('DEGREE') - 1 + (how === 0 ? k : how === 1 ? FIVE[k % 5] + 7 * Math.floor(k / 5) : CHORD[k % 3] + 7 * Math.floor(k / 3)); return 12 * (t.v('OCTAVE') + 1) + SCALE[d % 7] + 12 * Math.floor(d / 7); };
const long = (t, k) => 34800 / (2 * 440 * Math.pow(2, (note(t, k) - 69) / 12)) - 1.2 * FAT;
/** the screen: a disc with windows at these places of a turn, each so wide */
const screen = (K, windows, wide) => { const m = [], n = 96; for (let i = 0; i < n; ++i) { const u = (i + 0.5) / n, cut = windows.some(w => Math.abs(((u - w) % 1 + 1.5) % 1 - 0.5) < wide); m.push(cut); }
  const ring = (r0, r1, on) => K.join(...Array.from({ length: n }, (_, i) => i).filter(on).map(i => [K.sheet((u, v) => { const a = (i + u) / n * T, r = r0 + (r1 - r0) * v; return [Math.cos(a) * r, SCREEN, Math.sin(a) * r]; }, 1, 1, 0.16)]));
  return K.join([ring(0.5, 3.2, () => true)], [ring(3.2, 8.8, i => !m[i])], [ring(8.8, 9.3, () => true)]); };
S88TableLook('pipes', {
  accessories: ['base', 'post', 'high', 'tap', 'spindle', 'one', 'two', 'shutter', 'burners', 'flame'],
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'self', selfWhy: 'Gas-heated convection pipes sound on their own',
    wide: 4.5, range: [60, 72], front: [0, 0, 1], up: [0, 0, 1],
    items: [0, 4, 7, 12].map((s, k) => [60 + s, (k - 1.5) * 6.2, 34, 0, 3.6, 36, 3.6, 2, 0]),
  }) : {}),
  ends: { out: [[12.8, 1.2, 0]], wheel: [0, 4, 0, 1.6] },
  shapes(K) {
    const up = [[FAT + 0.12, 0], [FAT, 0.008], [FAT, 0.992], [FAT + 0.12, 1]];
    return {
      base: K.join([K.lathe([[0.001, 0], [13, 0], [13.1, 0.3], [12.9, 1.2], [12.4, 1.6], [0.001, 1.7]], 80)]),
      post: K.join([K.box(1.4, 44, 2, 0.25), K.at(-11.4, 23, 0)], [K.box(3.6, 0.9, 1.6, 0.15), K.at(-9.8, 7.6, 0)], [K.plate(() => 9.1, 2, 7, 8.2, 64)],
        ...[24, 40].flatMap(y => [[K.plate(() => 3.2, 2.2, y, y + 0.9, 40)], [K.box(8, 0.8, 0.9, 0.12), K.at(-7.4, y + 0.45, 0)], ...[0, 1, 2, 3].map(k => [K.plate(() => FAT + 0.42, FAT + 0.04, y, y + 0.9, 40), K.at(Math.cos((k + 0.5) / 4 * T) * RING, 0, Math.sin((k + 0.5) / 4 * T) * RING)])])),
      // (long ones are held once more, higher up, by a rod that stands between them)
      high: K.join([K.lathe([[0.45, 40], [0.45, 76.4], [0.001, 76.6]], 16)], [K.plate(() => 3.2, 0, 75, 75.9, 40)], ...[0, 1, 2, 3].map(k => [K.plate(() => FAT + 0.42, FAT + 0.04, 75, 75.9, 40), K.at(Math.cos((k + 0.5) / 4 * T) * RING, 0, Math.sin((k + 0.5) / 4 * T) * RING)])),
      burners: K.join(...[0, 1, 2, 3].map(k => [K.lathe([[0.9, 8], [0.7, 8.6], [0.7, 10.6], [0.95, 10.8], [0.95, 11.5], [0.6, 11.5], [0.6, 11.2], [0.001, 11.2]], 24), K.at(Math.cos((k + 0.5) / 4 * T) * RING, 0, Math.sin((k + 0.5) / 4 * T) * RING)])),
      spindle: K.lathe([[0.4, 1.6], [0.4, 3], [1.75, 3.1], [1.75, 3.5], [1.5, 3.7], [1.5, 4.5], [1.75, 4.7], [1.75, 5.1], [0.4, 5.3], [0.4, 17], [0.9, 17.1], [0.001, 17.5]], 32),
      one: screen(K, [0], 0.13), two: screen(K, [0, 0.5], 0.1), shutter: screen(K, [0.25, 0.5, 0.75], 0.115),
      pipe: K.lathe([...up, ...up.slice().reverse().map(([r, y]) => [r - 0.14, y])], 40), gauze: K.lathe([[0.001, 0], [1.9, 0.02], [FAT - 0.2, 0.1], [FAT - 0.2, 0.3], [0.001, 0.28]], 32),
      flame: K.lathe([[0.001, 0], [0.42, 0.06], [0.62, 0.24], [0.5, 0.5], [0.22, 0.8], [0.001, 1]], 20),
      tap: K.join([K.lathe([[0.001, 0], [1.5, 0.05], [1.6, 0.4], [1.4, 1.1], [0.001, 1.2]], 32)], [K.box(2.4, 0.5, 0.5, 0.12), K.at(0, 1.4, 0)]),
    };
  },
  draw(P, t) {
    const told = t.told.length > 11, lean = told ? t.told[10] : 0, wet = told ? t.told[11] : 0, what = t.v('SCREEN');
    P.part('base', 'walnut'); P.part('post', 'brass'); P.part('burners', 'springSteel'); if (long(t, 3) > 61) P.part('high', 'brass'); P.part('tap', 'enamel', 'blue', { x: 10.3, y: 1.6, turn: -t.at('HEAT') / 100 * 4.4 });
    P.in({ turn: told ? t.goes(8, 9) * T : 0 }, () => { P.part('spindle', 'springSteel'); if (what) P.part(['', 'one', 'two', 'shutter'][what], 'metal', 'copper'); });
    for (let k = 0; k < 4; ++k) {
      const a = (k + 0.5) / 4 * T, x = Math.cos(a) * RING, z = Math.sin(a) * RING, l = long(t, k), hot = told ? t.eased(k) : 0, burns = t.v('KEYS') ? Math.max(0.12, hot) : t.at('HEAT') / 100 * t.at(FLAMES[k]) / 100, high = (0.6 + 3.6 * burns) * (1 - Math.min(1, wet * 1.4)) * (1 - 0.5 * lean);
      if (burns > 0.02 && high > 0.7) P.in({ x, y: 11.3, z, tip: t.still ? 0 : lean * 0.8 * Math.sin(t.secs * 11 + k) }, () => { P.part('flame', 'lamp', [0.50, 0.56, 0.86], { size: [1, high, 1], glow: 1.1 }); });
      const y = FROM + l * 0.25; P.part('gauze', hot > 0.03 ? 'lamp' : 'metal', hot > 0.03 ? 'sound' : 'steel', { x, y, z, glow: 0.05 + 1.2 * hot * Math.min(1, 0.25 + 1.5 * t.loud) });
      if (hot > 0.05) P.light(x, y, z, 11, 'sound', 0.5 * hot * Math.min(1, 0.25 + 1.5 * t.loud));
      P.part('pipe', 'glass', [0.78, 0.86, 0.84], { x, y: FROM, z, size: [1, l, 1], how: [t.still ? 0 : hot * t.loud] });
    }
  },
});
})();
