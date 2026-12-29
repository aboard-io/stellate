// BOOM MACHINE's panel (ui/kit/classic-panel.js): a wide charcoal box, a column of knobs a voice, and its sixteen steps in
// four colours. Studied from the drum machine of 1980 (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1200, H = 748, X0 = 30, COL = 60, LEVEL = '#e2572b', TONE = '#e9e4d6', CASE = '#383a3f', INK = '#f0eadb', ORANGE = '#ff8a3c';
// the columns, as the machine has them: [voice, its name in one or two lines, how wide, its knobs under LEVEL]
/** @type {Array<[number, string, number, string[][]?]>} */
const COLS = [[0, 'BASS DRUM', 2, [['TONE', 'DECAY'], ['TUNE', 'SNAP']]], [1, 'SNARE DRUM', 2, [['TONE', 'SNAP'], ['TUNE', 'DECAY']]], [5, 'LOW TOM', 1], [8, 'MID TOM', 1], [9, 'HI TOM', 1], [10, 'LOW CONGA', 1], [11, 'MID CONGA', 1], [12, 'HI CONGA', 1],
  [6, 'RIM SHOT', 1], [13, 'CLAVES', 1], [2, 'HAND CLAP', 1], [14, 'MARACAS', 1], [7, 'COW BELL', 1], [15, 'CYMBAL', 1], [4, 'OPEN HAT', 1], [3, 'CLOSED HAT', 1]];
/** @type {DrumMachineDef} */
const def = root.S88DrumMachines.defs.boom;
/** @type {Array<Record<string, unknown>>} */
const controls = [];
/** @type {Array<[number, number, string, number]>} */
const at = [];
let x = X0 + COL;
/** @param {string} v @param {string} k @param {number} cx @param {number} y @param {Record<string, unknown>} [more] */
const knob = (v, k, cx, y, more) => controls.push({ k: k, voice: v, x: cx, y, r: 12, model: 'ribs', cap: TONE, label: k, w: 58, ...more });
for (const [k, name, wide, own] of COLS) {
  const voice = def.voices[k];
  if (!voice) throw new Error('Boom panel needs drum voice ' + k);
  const w = wide * COL, mid = x + w / 2, list = voice[3].split(' '); at.push([x, w, name, mid]); knob(voice[0], 'LEVEL', mid, 108, { r: 13, cap: LEVEL });
  (own || list.map(q => [q])).forEach((line, r) => line.forEach((q, i) => knob(voice[0], q, x + (i + 0.5) * COL, 165 + r * 57, q === 'SNAP' ? { label: 'SNAPPY' } : {})));
  x += w;
}
controls.push({ k: 'LEVEL', voice: 'ACCENT', x: X0 + COL / 2, y: 108, r: 13, model: 'ribs', cap: LEVEL, label: 'LEVEL', w: 58 });
root.S88Classics.define('boom', { face: 'square',
  w: W, h: H, ink: INK, controls,
  body: P => P.plate(0, 0, W, H, CASE, 'satin', 2, 'cl-body') + P.plate(20, 48, W - 40, 210, '#26282c', 'satin', 7, 'cl-inset'),
  print: P => P.word('BOOM MACHINE', 30, 34, { size: 14, track: 0.34, anchor: 'start', wide: 1.12, pen: 2.2 }) + `<g style="--pt-ink:${ORANGE}">${P.word('SIXTEEN VOICES', W - 30, 32, { size: 5, anchor: 'end' })}</g>`
    + at.concat([[X0, COL, 'ACCENT', X0+COL/2]]).map(([x, w, name, mid]) => {
      const lines = w > COL ? [name] : name.split(' ');
      return P.line(x, 55, x, 250) + lines.map((t, i) =>
        P.word(t, mid, 81-(lines.length-1-i)*14, { size: 13, width: w-6,
          track: .04, wide: Math.min(1, (w-6)/(t.length*10)), pen: 1.6 })).join('');
    }).join(''),
  drums: { y: H-476, order: COLS.map(c => c[0]),
    colours: ['#df644b', '#ef9044', '#e9c53c', '#ebe7dc'] },
});
})(typeof window !== 'undefined' ? window : globalThis);
