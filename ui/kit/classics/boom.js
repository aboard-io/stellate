// BOOM MACHINE's panel (ui/kit/classic-panel.js): a wide charcoal box, a column of knobs a voice, and its sixteen steps in
// four colours. Studied from the drum machine of 1980 (docs/CLASSICS.md).
(function (root) {
'use strict';
const W = 1200, H = 566, X0 = 30, COL = 60, LEVEL = '#e2572b', TONE = '#e9e4d6', CASE = '#383a3f', INK = '#f0eadb', ORANGE = '#ff8a3c';
// the columns, as the machine has them: [voice, its name in one or two lines, how wide, its knobs under LEVEL]
const COLS = [[0, 'BASS DRUM', 2, [['TONE', 'DECAY'], ['TUNE', 'SNAP']]], [1, 'SNARE DRUM', 2, [['TONE', 'SNAP'], ['TUNE', 'DECAY']]], [5, 'LOW TOM', 1], [8, 'MID TOM', 1], [9, 'HI TOM', 1], [10, 'LOW CONGA', 1], [11, 'MID CONGA', 1], [12, 'HI CONGA', 1],
  [6, 'RIM SHOT', 1], [13, 'CLAVES', 1], [2, 'HAND CLAP', 1], [14, 'MARACAS', 1], [7, 'COW BELL', 1], [15, 'CYMBAL', 1], [4, 'OPEN HAT', 1], [3, 'CLOSED HAT', 1]];
const def = root.S88DrumMachines.defs.boom, controls = [], voices = [], at = []; let x = X0 + COL;
const knob = (v, k, cx, y, more) => controls.push({ k: k, voice: v, x: cx, y, r: 12, model: 'ribs', cap: TONE, label: k, w: 58, ...more });
for (const [k, name, wide, own] of COLS) {
  const w = wide * COL, mid = x + w / 2, list = def.voices[k][3].split(' '); at.push([x, w, name, mid]); knob(def.voices[k][0], 'LEVEL', mid, 98, { r: 13, cap: LEVEL });
  (own || list.map(q => [q])).forEach((line, r) => line.forEach((q, i) => knob(def.voices[k][0], q, x + (i + 0.5) * COL, 156 + r * 58, q === 'SNAP' ? { label: 'SNAPPY' } : {})));
  voices.push({ k, name: def.voices[k][0], x: mid, y: 264, cap: '#d8d3c6' }); x += w;
}
controls.push({ k: 'LEVEL', voice: 'ACCENT', x: X0 + COL / 2, y: 98, r: 13, model: 'ribs', cap: LEVEL, label: 'LEVEL', w: 58 }); voices.push({ k: -1, name: 'ACCENT', x: X0 + COL / 2, y: 264, cap: LEVEL });
root.S88Classics.define('boom', { face: 'square',
  w: W, h: H, ink: INK, controls, voices,
  body: P => P.plate(0, 0, W, H, CASE, 'satin', 2, 'cl-body') + P.plate(20, 48, W - 40, 236, '#26282c', 'satin', 7, 'cl-inset'),
  print: P => P.word('BOOM MACHINE', 30, 34, { size: 14, track: 0.34, anchor: 'start', wide: 1.12, pen: 2.2 }) + `<g style="--pt-ink:${ORANGE}">${P.word('SIXTEEN VOICES', W - 30, 32, { size: 5, anchor: 'end' })}</g>`
    + at.map(([a, w, name, mid]) => { const n = name.split(' '), wide = w > COL; return P.line(a, 56, a, 276) + (wide || n.length < 2 ? P.word(name, mid, wide ? 68 : 71, { size: 5 }) : P.word(n[0], mid, 65, { size: 5 }) + P.word(n[1], mid, 74, { size: 5 })); }).join('') + P.word('ACCENT', X0 + COL / 2, 71, { size: 5 }),
  drums: { x: 20, y: 290, left: 238, col: 57, row: 9, order: COLS.map(c => c[0]), colours: ['#cf3a2a', '#e8802c', '#e9c53c', '#ebe7dc'], ink: { on: '#ff7a3a', accent: '#ffd23f', off: '#4a4d54' }, caps: { on: '#ff8a3c', off: '#8d8f94' } },
});
})(typeof window !== 'undefined' ? window : globalThis);
