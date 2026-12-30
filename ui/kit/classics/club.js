// CLUB MACHINE's panel (ui/kit/classic-panel.js): a pale plastic box with slate bands, dark knobs with an orange line, a red
// display of the tempo, and sixteen wide keys. Studied from the drum machine of 1983 (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1200, H = 768, X0 = 40, COL = 80, CASE = '#ddd7ca', BAND = '#4b4c5c', KNOB = '#3b3835', ORANGE = '#ff8a3a', KEY = '#bdb9ab', INK = '#2f3036', PALE = '#f1ece0', Y = [119, 179, 239];
// [its title, its first column, how wide, and its knobs, three rows of them: [voice, knob, what is printed]]
/** @type {Array<[string, number, number, Array<Array<[string, string, string?] | null>>]>} */
const PARTS = [['TOTAL ACCENT', 0, 1, [[], [['ACCENT', 'LEVEL', 'ACCENT']], []]], ['BASS DRUM', 1, 2, [[['KICK', 'TUNE'], ['KICK', 'LEVEL']], [['KICK', 'SNAP', 'ATTACK'], ['KICK', 'DECAY']], [['KICK', 'TONE'], null]]],
  ['SNARE DRUM', 3, 2, [[['SNARE', 'TUNE'], ['SNARE', 'LEVEL']], [['SNARE', 'TONE'], ['SNARE', 'SNAP', 'SNAPPY']], [null, ['SNARE', 'DECAY']]]], ['LOW TOM', 5, 1, [[['LOW TOM', 'LEVEL']], [['LOW TOM', 'TUNE']], [['LOW TOM', 'DECAY']]]], ['MID TOM', 6, 1, [[['MID TOM', 'LEVEL']], [['MID TOM', 'TUNE']], [['MID TOM', 'DECAY']]]],
  ['HI TOM', 7, 1, [[['HIGH TOM', 'LEVEL']], [['HIGH TOM', 'TUNE']], [['HIGH TOM', 'DECAY']]]], ['RIM SHOT', 8, 1, [[['RIM', 'LEVEL']], [['RIM', 'TUNE']], [['RIM', 'DECAY']]]], ['HAND CLAP', 9, 1, [[['CLAP', 'LEVEL']], [['CLAP', 'TONE']], [['CLAP', 'DECAY']]]],
  ['HI HAT', 10, 2, [[['CLOSED HAT', 'LEVEL', 'CLOSED'], ['OPEN HAT', 'LEVEL', 'OPEN']], [['CLOSED HAT', 'DECAY'], ['OPEN HAT', 'DECAY']], [['CLOSED HAT', 'TUNE'], ['OPEN HAT', 'TUNE']]]], ['CYMBAL', 12, 2, [[['CRASH', 'LEVEL', 'CRASH'], ['RIDE', 'LEVEL', 'RIDE']], [['CRASH', 'TUNE'], ['RIDE', 'TUNE']], [['CRASH', 'DECAY'], ['RIDE', 'DECAY']]]]];
/** @type {Array<Record<string, unknown>>} */
const controls = [];
/** @param {number} c */
const mid = c => X0 + (c + 0.5) * COL;
/** @param {string} voice @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] */
const knob = (voice, k, x, y, label, more) => controls.push({ voice, k, x, y, r: 15, model: 'ribs', cap: KNOB, point: ORANGE, label, w: 76, ...more });
for (const [, c0, , rows] of PARTS) rows.forEach((row, r) => row.forEach((q, i) => { if (q) knob(q[0], q[1], mid(c0 + i), Y[r] ?? 0, q[2] || q[1], { type: 10, h: 60 }); }));
knob('TIME', 'TEMPO', 480, 25, 'TEMPO');
knob('TIME', 'SHUFFLE', 590, 25, 'SHUFFLE');
knob('TIME', 'FLAM', 700, 25, 'FLAM');
root.S88Classics.define('club', { face: 'din',
  w: W, h: H, ink: INK, laneInk: INK, controls,
  body: P => P.plate(0, 0, W, H, CASE, 'satin', 3, 'cl-body')
    + P.plate(26, 62, W - 52, 217, BAND, 'satin', 6, 'cl-inset'),
  print: P => P.word('CLUB MACHINE', W - 44, 40,
    { size: 22, anchor: 'end', wide: 1.25, slant: 0.22, pen: 2.4 })
    + `<g style="--pt-ink:${PALE}">${PARTS.map(([t, c, w]) =>
      (t === 'TOTAL ACCENT' ? t.split(' ') : [t]).map((line,i,lines) =>
        P.word(line, X0 + (c + w/2)*COL, lines.length===1 ? 85 : 78+i*15,
          { size: 11, track: .07, pen: 1.35, width: w*COL-12 })).join('')).join('')}</g>`
    + `<g style="--pt-ink:#9999a2">${PARTS.slice(1).map(([, c]) =>
      P.line(X0+c*COL, 70, X0+c*COL, 271)).join('')}</g>`,
  bands: [[26, 62, W-52, 217, PALE]],
  led: { x: 292, y: 7, w: 124, h: 48 },
  drums: { y: H-476, flam: true, order: [0, 1, 5, 8, 9, 6, 2, 3, 4, 7, 10],
    colours: [KEY, KEY, KEY, KEY] },
});
})(typeof window !== 'undefined' ? window : globalThis);
