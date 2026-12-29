// LOOKING GLASS's panel (ui/kit/drum-bench.js): what the drum in hand is made of, from low to high, in columns of light that stand on a
// black floor (ui/kit/display-boards.js), with a sheet of half-silvered glass at half the clock it is read at. What the recording has is on the left. On the right is its reflection, which no filter takes away, and which is the
// brightness people like it for. Pull the mirror and the clock follows: down, and the drum is lower, and the reflection comes in where it is heard.
// After the digital machine of 1982 (docs/CLONES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
// each of the machine's own sounds as the engine makes it at its first clock: 40 bands of 350 Hz, a digit of base 36 for 1.7 dB each, 0 for 60 under the loudest
/** @type {Record<number, string>} */
const HAS = { 46: 'zhghghdeeeba6633140101000000000000000000', 47: 'zukkmomooppppqqqqsspoopommnnmnmklllkkjlj', 48: 'qtxzvwwxxvuuuustsrsqpqnoqnmmljkhihigffed', 49: 'giklntqutzpztvzvvsxutysssytrtwwuttttttrr', 50: '9djjjrlrmzlyqszpsmqosyqpowqnosrppoorornm', 51: 'ziecefda67540000000000000000000000000000', 52: 'hwmlzvonhjrytokgillic8efeadada8886333444', 53: 'mzvjpedpjeecjfffeccbcedbadaccba9999aaba9', 54: 'zupjfhhegeed9797520000000000000000000000', 55: 'chkloorrtuwwwwuwyywyyzyxwwvvttusrrrrqpqo', 56: '9bbeeeihhjkkmprxlxpozokhbjsuynjigd7pohae', 57: 'bnoslotrrttvwwwyzzxzyzyzzyyyxyxyxvxwwxww', 58: '9onuwtlwqmoptvqrttstuutuwzttututsttrstst' };
const TOP = 28000;
/** @param {DrumBenchContext} c @returns {DrumMachineVoiceTuple} */
const voice = c => root.S88DrumMachines.defs.glass.voices[Math.max(0, c.voice)];
/** @param {DrumBenchContext} c */
const clock = c => 28000 * 2 ** ((c.knob(voice(c)[0], 'TUNE') - 5) / 5);
/** @param {{ w: number }} c @param {number} hz */
const X = (c, hz) => 14 + hz / TOP * (c.w - 36);
/** @param {number} h */
const foot = h => h - 60;
const REST = Array.from({ length: 40 }, (_, i) => Math.max(...Object.values(HAS).map(h => parseInt(h[i] ?? '0', 36))));
/** @param {DrumBenchContext} c */
const STEPS = c => 8 - c.knob(voice(c)[0], 'BITS') * .45;
root.S88DrumBench.make('glass', { face: 'square', wide: 1, case: '#24262b', finish: 'satin', ink: '#e8ecef', level: '#4fc3c9', knob: '#d4d8dc', point: '#24262b', on: '#6fe3e6', keys: '#d4d8dc', colours: ['#d4d8dc', '#b3bfc6', '#d4d8dc', '#b3bfc6'],
  made: true,
  picture: { h: 360, small: 230,
    print: (P, w, h) => `<g style="--pt-ink:rgba(214,226,230,.9)">${[5, 10, 15, 20, 25].map(k => P.word(k === 25 && w > 400 ? k + ' KHZ' : String(k), X({ w }, k * 1000), h - 6, { size: 9.2, track: .1 })).join('')}</g>`,
    light: { kind: 'bars', house: 'window', o: (_w, h) => ({ base: foot(h), pitch: 5 }),
      put(c, pen) {
        const { w, h } = c, base = foot(h), fc = clock(c), V = voice(c), has = HAS[V[2]] ?? '', band = 350 * fc / 28000, age = c.hit(Math.max(0, c.voice)) / 1000, up = c.still ? .3 : Math.exp(-age * 3), high = base - 26, wide = X(c, band) - X(c, 0), by = Math.max(1, Math.ceil(4 / wide)), xm = X(c, fc / 2);
        // the bands, and beyond the glass the same turned about, as low as a held step leaves them: sin(x)/x of the clock. Where they are too fine for a segment, the loudest of a few
        for (let turn = 0; turn < 4; ++turn) for (let i = 0; i < 40; i += by) {
          let a = 0, z = 0; const n = Math.min(by, 40 - i), at = turn === 0 ? i * band : turn === 1 ? fc - (i + n) * band : turn === 2 ? fc + i * band : 2 * fc - (i + n) * band; if (at + n * band > TOP) continue;
          for (let j = i; j < i + n; ++j) { const hz = turn === 0 ? j * band : turn === 1 ? fc - (j + 1) * band : turn === 2 ? fc + j * band : 2 * fc - (j + 1) * band, q = Math.PI * (hz + band / 2) / fc; const less = turn ? 20 * Math.log10(Math.max(.02, Math.abs(Math.sin(q) / q))) : 0; a = Math.max(a, 1 + ((parseInt(has[j] ?? '0', 36) - 35) * 60 / 35 + less) / 60); z = Math.max(z, 1 + (((REST[j] ?? 0) - 35) * 60 / 35 + less) / 60); }
          const tall = Math.round(a * high / 5) * 5, all = Math.round(z * high / 5) * 5, x = X(c, at), over = Math.abs(x + n * wide / 2 - xm) < 5; if (all > tall && !over) pen.bar(x + .6, Math.max(1.5, n * wide - 1.2), all, .1, turn ? [.24, .86, .84] : [1, .90, .74]); /* (dim behind it: the loudest of all the drums there) */ if (tall > 0 && !over) pen.bar(x + .6, Math.max(1.5, n * wide - 1.2), tall, (turn ? .30 : .36) + (turn ? .5 : .6) * up, turn ? [.24, .86, .84] : [1, .90, .74]);
        }
        // (how fine its steps are: under this line there is only their noise)
        const floor = base - Math.max(0, 1 - STEPS(c) * 6.02 / 60) * high; if (floor < base - 2) for (let x = 14; x < w - 18; x += 9) if (Math.abs(x + 2 - xm) > 6) pen.mark(x, floor - .7, 4, 1.4, .8, [1, .5, .12]);
        pen.pane(xm, 6, base + 8);
      },
      over(g, c) { const xm = X(c, clock(c) / 2), t = (clock(c) / 2000).toFixed(1) + ' KHZ', right = xm + 84 < c.w; root.S88DrumBench.letters(g, 'square', t, xm + (right ? 42 : -42), 13, '#e9f6f8'); } },
    // (the glass, all the way up; what is seen of its handle stands before its foot)
    hands: c => [{ id: 'mirror', x: X(c, clock(c) / 2), y: foot(c.h) + 25, way: 'across', held: true }], near: (h, x) => Math.abs(x - h.x) < 22,
    grab(c) {
      if (c.voice < 0) c.pick(0); const v = voice(c)[0], id = 'mirror ' + c.grip;
      return { move(u) { const hz = Math.max(7000, Math.min(TOP, (u - 14) / (c.w - 36) * TOP)); c.set([[v, 'TUNE', 5 + 5 * Math.log2(2 * hz / 28000)]], 'MIRROR', id); }, up() { if (!c.playing) c.pick(c.voice); } };
    },
    tap(c) { c.pick(Math.max(0, c.voice)); } } });
})(typeof window !== 'undefined' ? window : globalThis);
