// CLUB MACHINE's panel (ui/kit/classic-panel.js): a pale plastic box with slate bands, dark knobs with an orange line, a red
// display of the tempo, and sixteen wide keys. Studied from the drum machine of 1983 (docs/CLASSICS.md).
(function (root) {
'use strict';
const W = 1200, H = 640, X0 = 40, COL = 80, CASE = '#ddd7ca', BAND = '#4b4c5c', KNOB = '#3b3835', ORANGE = '#ff8a3a', KEY = '#bdb9ab', INK = '#2f3036', PALE = '#f1ece0', Y = [104, 164, 224];
// [its title, its first column, how wide, and its knobs, three rows of them: [voice, knob, what is printed]]
const PARTS = [['TOTAL ACCENT', 0, 1, [[], [['ACCENT', 'LEVEL', 'ACCENT']], []]], ['BASS DRUM', 1, 2, [[['KICK', 'TUNE'], ['KICK', 'LEVEL']], [['KICK', 'SNAP', 'ATTACK'], ['KICK', 'DECAY']], [['KICK', 'TONE'], null]]],
  ['SNARE DRUM', 3, 2, [[['SNARE', 'TUNE'], ['SNARE', 'LEVEL']], [['SNARE', 'TONE'], ['SNARE', 'SNAP', 'SNAPPY']], [null, ['SNARE', 'DECAY']]]], ['LOW TOM', 5, 1, [[['LOW TOM', 'LEVEL']], [['LOW TOM', 'TUNE']], [['LOW TOM', 'DECAY']]]], ['MID TOM', 6, 1, [[['MID TOM', 'LEVEL']], [['MID TOM', 'TUNE']], [['MID TOM', 'DECAY']]]],
  ['HI TOM', 7, 1, [[['HIGH TOM', 'LEVEL']], [['HIGH TOM', 'TUNE']], [['HIGH TOM', 'DECAY']]]], ['RIM SHOT', 8, 1, [[['RIM', 'LEVEL']], [['RIM', 'TUNE']], [['RIM', 'DECAY']]]], ['HAND CLAP', 9, 1, [[['CLAP', 'LEVEL']], [['CLAP', 'TONE']], [['CLAP', 'DECAY']]]],
  ['HI HAT', 10, 2, [[['CLOSED HAT', 'LEVEL', 'CLOSED'], ['OPEN HAT', 'LEVEL', 'OPEN']], [['CLOSED HAT', 'DECAY'], ['OPEN HAT', 'DECAY']], [['CLOSED HAT', 'TUNE'], ['OPEN HAT', 'TUNE']]]], ['CYMBAL', 12, 2, [[['CRASH', 'LEVEL', 'CRASH'], ['RIDE', 'LEVEL', 'RIDE']], [['CRASH', 'TUNE'], ['RIDE', 'TUNE']], [['CRASH', 'DECAY'], ['RIDE', 'DECAY']]]]];
const def = root.S88DrumMachines.defs.club, controls = [], voices = [], mid = c => X0 + (c + 0.5) * COL, knob = (voice, k, x, y, label, more) => controls.push({ voice, k, x, y, r: 15, model: 'ribs', cap: KNOB, point: ORANGE, label, w: 76, ...more });
for (const [, c0, , rows] of PARTS) rows.forEach((row, r) => row.forEach((q, i) => { if (q) knob(q[0], q[1], mid(c0 + i), Y[r], q[2] || q[1]); }));
const button = (name, c) => { const k = def.voices.findIndex(v => v[0] === name); voices.push({ k, name, x: mid(c), y: 274, cap: '#d8d3c6' }); };
[['KICK', 1.5], ['SNARE', 3.5], ['LOW TOM', 5], ['MID TOM', 6], ['HIGH TOM', 7], ['RIM', 8], ['CLAP', 9], ['CLOSED HAT', 10], ['OPEN HAT', 11], ['CRASH', 12], ['RIDE', 13]].forEach(([n, c]) => button(n, c)); voices.push({ k: -1, name: 'ACCENT', x: mid(0), y: 274, cap: ORANGE });
knob('TIME', 'TEMPO', 592, 338, 'TEMPO', { r: 18, w: 90 }); knob('TIME', 'SHUFFLE', 700, 338, 'SHUFFLE', { r: 18, w: 90 }); knob('TIME', 'FLAM', 790, 338, 'FLAM', { r: 18, w: 90 });
root.S88Classics.define('club', { face: 'din',
  w: W, h: H, ink: INK, laneInk: INK, controls, voices,
  body: P => P.plate(0, 0, W, H, CASE, 'satin', 3, 'cl-body') + P.plate(26, 46, W - 52, 246, BAND, 'satin', 6, 'cl-inset'),
  print: P => P.word('CLUB MACHINE', W - 44, 344, { size: 16, track: 0.32, anchor: 'end', wide: 1.3, slant: 0.22, pen: 2.4 }) + `<g style="--pt-ink:${ORANGE}">${PARTS.map(([t, c, w]) => P.word(t, X0 + (c + w / 2) * COL, 66, { size: 5.6 })).join('')}</g><g style="--pt-ink:rgba(241, 236, 224, 0.4)">${PARTS.slice(1).map(([, c]) => P.line(X0 + c * COL, 56, X0 + c * COL, 284)).join('')}</g>`,
  bands: [[26, 46, W - 52, 246, PALE]], run: [{ x: 238, y: 316, what: 'start', cap: '#ece3cd', label: 'START' }, { x: 308, y: 316, what: 'stop', cap: '#ece3cd', label: 'STOP' }], led: { x: 398, y: 312, w: 124, h: 48 },
  drums: { x: 20, y: 372, left: 238, col: 57, row: 11, tile: true, flam: true, order: [0, 1, 5, 8, 9, 6, 2, 3, 4, 7, 10], colours: [KEY, KEY, KEY, KEY], ink: { on: '#ff7a3a', accent: '#ffd23f', off: '#4a4d54' }, caps: { on: ORANGE, off: '#8f8c82' } },
});
})(typeof window !== 'undefined' ? window : globalThis);
