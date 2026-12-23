// THE SILKSCREEN: the lettering printed on a panel (docs/HIG.md, "Rendered parts"). Our own alphabet of single strokes, as an
// engraver's lettering guide has it, not the outline of any font. Every letter is a few lines and curves drawn with one
// round pen, so the ink is as thick in a small word as in a large one, and rank is told by size and spacing alone.
//
//   S88Type.draw(text, {x, y, size, wide, track, anchor, turn})   {d, w}: path data, and how long the line is
//     x, y the start of the baseline; size a capital's height; wide its width (1 as drawn); track the space between
//     letters, in capitals' heights; anchor 'start', 'middle', 'end'; turn degrees (-90 reads upward)
//   A letter it does not have is drawn without its accent, or as a dot.
//
// Each make of panel has an alphabet of its own (FACES), all drawn here in the same way:
//   guide    the engraver's guide: the Matrix Cabinet
//   lean     the same guide held at a slope, with a fine pen: the Hundred
//   geo      compass and rule: round O, pointed A and M, narrow E and S: the Cabinets, WALNUT
//   low      small letters, round and light: the West Cabinet
//   square   round-cornered squares, wide: the East Coast, BOOM MACHINE
//   din      narrow, straight-sided, a road sign's: most of Eurorack
//   slab     a typewriter's, with feet: QUINTET, and models
//   stencil  cut in a plate, bridges and all; for names only: FIELD CASE
//   S88Type.use(face, f)     what f() draws is in FACE;  S88Type.at(element, f): in the face of the panel it is on (data-face)
//   S88Type.pen(face)        the pen it is drawn with, px;  o.face and o.slant (0.2 leans) for one word
(function (root) {
'use strict';
// Each is [width, strokes] on a capital 10 high: 0 the top, 10 the baseline. Only M, L and C, so that a width can be scaled.
const O = 'M0,5C0,2 1.8,0 4.3,0C6.8,0 8.6,2 8.6,5C8.6,8 6.8,10 4.3,10C1.8,10 0,8 0,5';
const GLYPHS = {
  A: [8.2, 'M0,10L4.1,0L8.2,10M1.4,6.7L6.8,6.7'],
  B: [6.9, 'M0,0L4,0C5.7,0 6.5,1 6.5,2.4C6.5,3.8 5.7,4.8 4,4.8L0,4.8M4,4.8C6,4.8 6.9,5.9 6.9,7.4C6.9,8.9 6,10 4,10L0,10L0,0'],
  C: [7.8, 'M7.8,2.7C7.1,1 5.8,0 4.2,0C1.7,0 0,2 0,5C0,8 1.7,10 4.2,10C5.8,10 7.1,9 7.8,7.3'],
  D: [7.8, 'M0,0L3.4,0C6.2,0 7.8,1.9 7.8,5C7.8,8.1 6.2,10 3.4,10L0,10L0,0'],
  E: [6.2, 'M6.2,0L0,0L0,10L6.2,10M0,4.8L5.3,4.8'],
  F: [6, 'M6,0L0,0L0,10M0,4.9L5.1,4.9'],
  G: [8, 'M7.8,2.6C7.1,1 5.8,0 4.2,0C1.7,0 0,2 0,5C0,8 1.7,10 4.2,10C6.6,10 8,8.4 8,6.2L8,5.4L4.8,5.4'],
  H: [7.4, 'M0,0L0,10M7.4,0L7.4,10M0,4.8L7.4,4.8'],
  I: [1.2, 'M0.6,0L0.6,10'],
  J: [5, 'M5,0L5,7C5,9 4.1,10 2.5,10C0.9,10 0,9 0,7.2'],
  K: [6.9, 'M0,0L0,10M6.6,0L0,6.3M2.5,4L6.9,10'],
  L: [5.6, 'M0,0L0,10L5.6,10'],
  M: [8.8, 'M0,10L0,0L4.4,7.2L8.8,0L8.8,10'],
  N: [7.4, 'M0,10L0,0L7.4,10L7.4,0'],
  O: [8.6, O],
  P: [6.6, 'M0,10L0,0L3.9,0C5.7,0 6.6,1.1 6.6,2.7C6.6,4.3 5.7,5.4 3.9,5.4L0,5.4'],
  Q: [8.6, O + 'M5.4,7.2L8.4,10.4'],
  R: [6.9, 'M0,10L0,0L3.9,0C5.7,0 6.6,1.1 6.6,2.6C6.6,4.1 5.7,5.2 3.9,5.2L0,5.2M3.9,5.2L6.9,10'],
  S: [6.6, 'M6.3,2.4C5.9,0.8 4.8,0 3.3,0C1.5,0 0.4,1 0.4,2.5C0.4,4 1.5,4.5 3.4,5C5.5,5.5 6.6,6.1 6.6,7.5C6.6,9 5.3,10 3.4,10C1.6,10 0.4,9.1 0,7.4'],
  T: [7.2, 'M0,0L7.2,0M3.6,0L3.6,10'],
  U: [7.4, 'M0,0L0,6.4C0,8.8 1.3,10 3.7,10C6.1,10 7.4,8.8 7.4,6.4L7.4,0'],
  V: [7.8, 'M0,0L3.9,10L7.8,0'],
  W: [11, 'M0,0L2.7,10L5.5,1.6L8.3,10L11,0'],
  X: [7.2, 'M0,0L7.2,10M7.2,0L0,10'],
  Y: [7.4, 'M0,0L3.7,5L7.4,0M3.7,5L3.7,10'],
  Z: [6.8, 'M0,0L6.8,0L0,10L6.8,10'],
  0: [6.6, 'M0,5C0,1.8 1.2,0 3.3,0C5.4,0 6.6,1.8 6.6,5C6.6,8.2 5.4,10 3.3,10C1.2,10 0,8.2 0,5'],
  1: [3, 'M0.3,1.9L2.5,0L2.5,10'],
  2: [6.2, 'M0.2,2.7C0.4,1 1.5,0 3.1,0C4.9,0 6,1 6,2.7C6,4.2 5,5.2 3.6,6.4L0,10L6.2,10'],
  3: [6.2, 'M0.3,2.1C0.8,0.7 1.8,0 3.1,0C4.8,0 5.8,1 5.8,2.4C5.8,3.9 4.8,4.7 2.7,4.7M2.7,4.7C5,4.7 6.2,5.7 6.2,7.3C6.2,9 5,10 3.1,10C1.5,10 0.4,9.2 0,7.7'],
  4: [6.8, 'M5,10L5,0L0,7L6.8,7'],
  5: [6.2, 'M5.7,0L1,0L0.5,4.8C1.2,4 2.1,3.7 3.1,3.7C5,3.7 6.2,4.9 6.2,6.8C6.2,8.7 5,10 3,10C1.5,10 0.4,9.3 0,7.9'],
  6: [6.4, 'M5.6,1.6C5,0.5 4.2,0 3.3,0C1.2,0 0,2 0,5.4C0,8.4 1.2,10 3.3,10C5.2,10 6.4,8.7 6.4,6.8C6.4,4.9 5.2,3.8 3.4,3.8C1.7,3.8 0.4,4.8 0,6.3'],
  7: [6, 'M0,0L6,0L2,10'],
  8: [6.4, 'M3.2,4.7C1.4,4.7 0.4,3.8 0.4,2.4C0.4,1 1.4,0 3.2,0C5,0 6,1 6,2.4C6,3.8 5,4.7 3.2,4.7C1.2,4.7 0,5.7 0,7.3C0,8.9 1.2,10 3.2,10C5.2,10 6.4,8.9 6.4,7.3C6.4,5.7 5.2,4.7 3.2,4.7'],
  9: [6.4, 'M0.8,8.4C1.4,9.5 2.2,10 3.1,10C5.2,10 6.4,8 6.4,4.6C6.4,1.6 5.2,0 3.1,0C1.2,0 0,1.3 0,3.2C0,5.1 1.2,6.2 3,6.2C4.7,6.2 6,5.2 6.4,3.7'],
  '.': [0, 'M0,9.4L0,10'], ',': [1, 'M1,9.6L0,11.6'], ':': [0, 'M0,3.5L0,3.6M0,9.4L0,9.5'],
  '-': [4.2, 'M0,5.2L4.2,5.2'], '+': [6, 'M0,5.2L6,5.2M3,2.2L3,8.2'], '/': [4.4, 'M0,11L4.4,-1'],
  '×': [4.6, 'M0,3.2L4.6,7.8M4.6,3.2L0,7.8'], '&': [7.8, 'M7.8,10L2,3.6C0.9,2.3 1.5,0 3.4,0C5.3,0 5.8,2.6 4.2,3.8L1.8,5.4C-0.8,7.2 -0.2,10 2.8,10C5.4,10 7,8 7.2,5.6'],
  '·': [0, 'M0,5L0,5.1'], '%': [8.6, 'M0,2.2C0,0.8 0.7,0 1.8,0C2.9,0 3.6,0.8 3.6,2.2C3.6,3.6 2.9,4.4 1.8,4.4C0.7,4.4 0,3.6 0,2.2M7.6,0L1,10M5,7.8C5,6.4 5.7,5.6 6.8,5.6C7.9,5.6 8.6,6.4 8.6,7.8C8.6,9.2 7.9,10 6.8,10C5.7,10 5,9.2 5,7.8'],
  '#': [7, 'M2.6,0L1.4,10M5.8,0L4.6,10M0.4,3.3L7,3.3M0,6.7L6.6,6.7'], '(': [2, 'M2,-1C-0.7,2 -0.7,8 2,11'], ')': [2, 'M0,-1C2.7,2 2.7,8 0,11'],
};
// ---- compass and rule
const ROUND = 'M0,5C0,2.24 2.24,0 5,0C7.76,0 10,2.24 10,5C10,7.76 7.76,10 5,10C2.24,10 0,7.76 0,5', C_ = 'M8.8,1.8C7.9,0.7 6.6,0 5,0C2.24,0 0,2.24 0,5C0,7.76 2.24,10 5,10C6.6,10 7.9,9.3 8.8,8.2';
const GEO = {
  A: [8.6, 'M0,10L4.3,0L8.6,10M1.3,7L7.3,7'], B: [5.4, 'M0,4.6L2.6,4.6C4,4.6 4.8,3.6 4.8,2.3C4.8,1 4,0 2.6,0L0,0L0,10L2.8,10C4.4,10 5.4,8.8 5.4,7.3C5.4,5.8 4.4,4.6 2.8,4.6'],
  C: [8.8, C_], D: [7.8, 'M0,0L2.6,0C5.7,0 7.8,2 7.8,5C7.8,8 5.7,10 2.6,10L0,10L0,0'], E: [4.8, 'M4.8,0L0,0L0,10L4.8,10M0,4.7L4.5,4.7'], F: [4.6, 'M4.6,0L0,0L0,10M0,4.7L4.2,4.7'],
  G: [10, 'M8.8,1.8C7.9,0.7 6.6,0 5,0C2.24,0 0,2.24 0,5C0,7.76 2.24,10 5,10C7.8,10 9.8,8 9.9,5.3L5.4,5.3'], H: [7, 'M0,0L0,10M7,0L7,10M0,4.7L7,4.7'], I: [0.6, 'M0.3,0L0.3,10'], J: [3, 'M3,0L3,7.8C3,9.3 2.2,10 1.1,10C0.6,10 0.3,9.9 0,9.7'],
  K: [6.2, 'M0,0L0,10M5.6,0L0.2,5.4M1.7,4L6.2,10'], L: [4.4, 'M0,0L0,10L4.4,10'], M: [10.6, 'M0,10L1.8,0L5.3,8.4L8.8,0L10.6,10'], N: [7.8, 'M0,10L0,0L7.8,10L7.8,0'], O: [10, ROUND],
  P: [5.2, 'M0,10L0,0L2.4,0C4.2,0 5.2,1.2 5.2,2.8C5.2,4.4 4.2,5.6 2.4,5.6L0,5.6'], Q: [10, ROUND + 'M6,6.4L9.6,10.4'], R: [5.6, 'M0,10L0,0L2.4,0C4.2,0 5.2,1.2 5.2,2.7C5.2,4.2 4.2,5.4 2.4,5.4L0,5.4M2.2,5.4L5.6,10'],
  S: [5, 'M4.6,1.9C4.4,0.7 3.6,0 2.5,0C1.2,0 0.3,0.9 0.3,2.2C0.3,3.7 1.4,4.2 2.5,4.7C3.8,5.2 5,5.9 5,7.5C5,9 4,10 2.5,10C1.1,10 0.2,9.2 0,7.7'], T: [5.8, 'M0,0L5.8,0M2.9,0L2.9,10'],
  U: [6.6, 'M0,0L0,6.6C0,8.8 1.4,10 3.3,10C5.2,10 6.6,8.8 6.6,6.6L6.6,0'], V: [8, 'M0,0L4,10L8,0'], W: [12.4, 'M0,0L3.1,10L6.2,1L9.3,10L12.4,0'], X: [6.8, 'M0.4,0L6.8,10M6.4,0L0,10'], Y: [6.8, 'M0,0L3.4,5.2L6.8,0M3.4,5.2L3.4,10'], Z: [6.4, 'M0.3,0L6.4,0L0,10L6.4,10'],
  0: [6.8, 'M0,5C0,2 1.2,0 3.4,0C5.6,0 6.8,2 6.8,5C6.8,8 5.6,10 3.4,10C1.2,10 0,8 0,5'], 1: [1.8, 'M0,1.6L1.8,0L1.8,10'], 2: [5.4, 'M0.1,2.6C0.2,1 1.2,0 2.7,0C4.2,0 5.2,1 5.2,2.5C5.2,3.7 4.4,4.8 3.4,6L0,10L5.4,10'],
  3: [5.4, 'M0.4,2C0.7,0.7 1.5,0 2.6,0C4,0 4.9,0.9 4.9,2.3C4.9,3.8 3.9,4.6 2.2,4.6C4.2,4.6 5.4,5.6 5.4,7.3C5.4,9 4.2,10 2.6,10C1.2,10 0.2,9.2 0,7.7'], 4: [6.6, 'M5,10L5,0L0,7.4L6.6,7.4'],
  5: [5.4, 'M4.9,0L1.4,0L0.7,4.3C1.2,4 1.8,3.8 2.4,3.8C4.2,3.8 5.4,5 5.4,6.9C5.4,8.8 4.2,10 2.4,10C1.3,10 0.5,9.6 0,8.8'], 6: [6, 'M4.2,0L0.8,5.2C0.3,5.9 0,6.4 0,7.1C0,8.8 1.3,10 3,10C4.7,10 6,8.8 6,7.1C6,5.4 4.7,4.2 3,4.2C2.3,4.2 1.6,4.4 1.1,4.8'],
  7: [5.6, 'M0,0L5.6,0L1.6,10'], 8: [5.8, 'M2.9,4.5C1.5,4.5 0.6,3.6 0.6,2.3C0.6,0.9 1.5,0 2.9,0C4.3,0 5.2,0.9 5.2,2.3C5.2,3.6 4.3,4.5 2.9,4.5C1.2,4.5 0,5.6 0,7.2C0,8.9 1.2,10 2.9,10C4.6,10 5.8,8.9 5.8,7.2C5.8,5.6 4.6,4.5 2.9,4.5'],
  9: [6, 'M1.8,10L5.2,4.8C5.7,4.1 6,3.6 6,2.9C6,1.2 4.7,0 3,0C1.3,0 0,1.2 0,2.9C0,4.6 1.3,5.8 3,5.8C3.7,5.8 4.4,5.6 4.9,5.2'],
};
// ---- small letters: 0 is an ascender's top, 3.6 a small letter's, 13 a descender's foot
const o6 = (x = 0) => `M${x},6.8C${x},4.9 ${x + 1.4},3.6 ${x + 3.2},3.6C${x + 5},3.6 ${x + 6.4},4.9 ${x + 6.4},6.8C${x + 6.4},8.7 ${x + 5},10 ${x + 3.2},10C${x + 1.4},10 ${x},8.7 ${x},6.8`;
const LOW = { ...Object.fromEntries('0123456789'.split('').map(c => [c, GEO[c]])),
  A: [6.4, o6() + 'M6.4,3.7L6.4,10'], B: [6.4, 'M0,0L0,10' + o6()], C: [5.6, 'M5.6,4.7C5,4 4.2,3.6 3.2,3.6C1.4,3.6 0,4.9 0,6.8C0,8.7 1.4,10 3.2,10C4.2,10 5,9.6 5.6,8.9'], D: [6.4, o6() + 'M6.4,0L6.4,10'],
  E: [6.2, 'M0.1,6.7L6.2,6.7C6.1,4.8 4.9,3.6 3.2,3.6C1.4,3.6 0,4.9 0,6.8C0,8.7 1.4,10 3.2,10C4.4,10 5.3,9.5 5.9,8.6'], F: [3.4, 'M3.4,0.1C2,-0.2 1.2,0.6 1.2,2.1L1.2,10M0,3.7L3.2,3.7'], G: [6.4, o6() + 'M6.4,3.7L6.4,10C6.4,12 5.1,13 3.3,13C2.1,13 1.1,12.6 0.5,11.8'],
  H: [5.4, 'M0,0L0,10M0,6.4C0,4.7 1.2,3.6 2.8,3.6C4.4,3.6 5.4,4.6 5.4,6.4L5.4,10'], I: [0.6, 'M0.3,3.7L0.3,10M0.3,1L0.3,1.2'], J: [1.8, 'M1.5,3.7L1.5,11.4C1.5,12.5 0.9,13 0,12.9M1.5,1L1.5,1.2'], K: [4.8, 'M0,0L0,10M4.4,3.7L0,7.4M1.6,6.1L4.8,10'], L: [0.6, 'M0.3,0L0.3,10'],
  M: [9.2, 'M0,3.7L0,10M0,6.2C0,4.6 1,3.6 2.4,3.6C3.8,3.6 4.6,4.5 4.6,6.1L4.6,10M4.6,6.2C4.6,4.6 5.6,3.6 7,3.6C8.4,3.6 9.2,4.5 9.2,6.1L9.2,10'], N: [5.4, 'M0,3.7L0,10M0,6.4C0,4.7 1.2,3.6 2.8,3.6C4.4,3.6 5.4,4.6 5.4,6.4L5.4,10'], O: [6.4, o6()], P: [6.4, 'M0,3.7L0,13' + o6()],
  Q: [6.4, o6() + 'M6.4,3.7L6.4,13'], R: [3, 'M0,3.7L0,10M0,6.6C0,4.7 1.2,3.5 3,3.7'], S: [4.2, 'M3.9,4.7C3.6,4 2.9,3.6 2.1,3.6C1,3.6 0.2,4.2 0.2,5.1C0.2,6.1 1.1,6.4 2.1,6.7C3.3,7 4.2,7.4 4.2,8.4C4.2,9.4 3.3,10 2.1,10C1.1,10 0.3,9.6 0,8.8'], T: [3, 'M1.2,1.4L1.2,8.4C1.2,9.7 1.9,10.2 3,9.9M0,3.7L2.9,3.7'],
  U: [5.4, 'M0,3.7L0,7.2C0,9 1,10 2.6,10C4.2,10 5.4,8.9 5.4,7.2M5.4,3.7L5.4,10'], V: [5.4, 'M0,3.7L2.7,10L5.4,3.7'], W: [8.6, 'M0,3.7L2.1,10L4.3,4.2L6.5,10L8.6,3.7'], X: [5, 'M0.2,3.7L5,10M4.8,3.7L0,10'], Y: [5.4, 'M0,3.7L2.7,10M5.4,3.7L1.5,13'], Z: [4.8, 'M0.2,3.7L4.8,3.7L0,10L4.8,10'],
};
// ---- round-cornered squares, W wide: the four sides, and letters that leave some of them out
const box = (w, y0 = 0, y1 = 10, c = 2) => `M0,${y0 + c}C0,${y0 + 0.4} 0.4,${y0} ${c},${y0}L${w - c},${y0}C${w - 0.4},${y0} ${w},${y0 + 0.4} ${w},${y0 + c}L${w},${y1 - c}C${w},${y1 - 0.4} ${w - 0.4},${y1} ${w - c},${y1}L${c},${y1}C0.4,${y1} 0,${y1 - 0.4} 0,${y1 - c}L0,${y0 + c}`;
const SQUARE = {
  A: [7.8, 'M0,10L2.9,0L4.9,0L7.8,10M1.2,6.7L6.6,6.7'], B: [7.2, 'M0,0L5,0C6.4,0 6.8,0.4 6.8,1.6L6.8,3.2C6.8,4.4 6.4,4.8 5,4.8L0,4.8M5,4.8C6.8,4.8 7.2,5.2 7.2,6.6L7.2,8.2C7.2,9.6 6.8,10 5.2,10L0,10L0,0'],
  C: [7.4, 'M7.4,2.6L7.4,2C7.4,0.4 7,0 5.4,0L2,0C0.4,0 0,0.4 0,2L0,8C0,9.6 0.4,10 2,10L5.4,10C7,10 7.4,9.6 7.4,8L7.4,7.4'], D: [7.6, 'M0,0L5,0C7,0 7.6,0.6 7.6,2.6L7.6,7.4C7.6,9.4 7,10 5,10L0,10L0,0'], E: [6.4, 'M6.4,0L0,0L0,10L6.4,10M0,4.9L5.8,4.9'], F: [6.2, 'M6.2,0L0,0L0,10M0,5L5.6,5'],
  G: [7.6, 'M7.5,2.6L7.5,2C7.5,0.4 7.1,0 5.5,0L2,0C0.4,0 0,0.4 0,2L0,8C0,9.6 0.4,10 2,10L5.6,10C7.2,10 7.6,9.6 7.6,8L7.6,5.2L4.4,5.2'], H: [7.4, 'M0,0L0,10M7.4,0L7.4,10M0,4.9L7.4,4.9'], I: [0.6, 'M0.3,0L0.3,10'], J: [5.2, 'M5.2,0L5.2,8C5.2,9.6 4.8,10 3.2,10L2,10C0.4,10 0,9.6 0,8L0,7.2'],
  K: [6.8, 'M0,0L0,10M6.4,0L2.2,4.9L0,4.9M2.2,4.9L6.8,10'], L: [5.8, 'M0,0L0,10L5.8,10'], M: [9, 'M0,10L0,0L4.5,6.4L9,0L9,10'], N: [7.4, 'M0,10L0,0L7.4,10L7.4,0'], O: [7.8, box(7.8)], P: [6.8, 'M0,10L0,0L4.8,0C6.4,0 6.8,0.4 6.8,2L6.8,3.8C6.8,5.4 6.4,5.8 4.8,5.8L0,5.8'], Q: [7.8, box(7.8) + 'M5,7.4L7.9,11'],
  R: [7, 'M0,10L0,0L4.8,0C6.4,0 6.8,0.4 6.8,2L6.8,3.6C6.8,5.2 6.4,5.6 4.8,5.6L0,5.6M4.4,5.6L7,10'], S: [7, 'M6.7,2.4L6.7,1.9C6.7,0.4 6.3,0 4.8,0L2.1,0C0.6,0 0.2,0.4 0.2,1.9L0.2,3C0.2,4.5 0.6,4.9 2.1,4.9L5,4.9C6.6,4.9 7,5.3 7,6.9L7,8C7,9.6 6.6,10 5,10L2,10C0.4,10 0,9.6 0,8L0,7.5'],
  T: [7, 'M0,0L7,0M3.5,0L3.5,10'], U: [7.4, 'M0,0L0,8C0,9.6 0.4,10 2,10L5.4,10C7,10 7.4,9.6 7.4,8L7.4,0'], V: [7.8, 'M0,0L3.9,10L7.8,0'], W: [11.4, 'M0,0L2.6,10L5.7,1.4L8.8,10L11.4,0'], X: [7.2, 'M0,0L7.2,10M7.2,0L0,10'], Y: [7.4, 'M0,0L3.7,5.4L7.4,0M3.7,5.4L3.7,10'], Z: [6.8, 'M0,0L6.8,0L0,10L6.8,10'],
  0: [6.8, box(6.8)], 1: [2.2, 'M0,1.8L2.2,0L2.2,10'], 2: [6.4, 'M0,2.4L0,2C0,0.4 0.4,0 2,0L4.4,0C6,0 6.4,0.4 6.4,2L6.4,3.2C6.4,4.6 5.9,5 4.6,5.2L2,5.7C0.5,6 0,6.5 0,8L0,10L6.4,10'],
  3: [6.4, 'M0,2.2L0,2C0,0.4 0.4,0 2,0L4.2,0C5.8,0 6.2,0.4 6.2,2L6.2,2.9C6.2,4.4 5.8,4.8 4.4,4.8L2,4.8M4.4,4.8C6,4.8 6.4,5.2 6.4,6.8L6.4,8C6.4,9.6 6,10 4.4,10L2,10C0.4,10 0,9.6 0,8L0,7.7'], 4: [6.8, 'M5.2,10L5.2,0L0,7.4L6.8,7.4'],
  5: [6.4, 'M6,0L0.3,0L0.3,4.2L4.4,4.2C6,4.2 6.4,4.6 6.4,6.2L6.4,8C6.4,9.6 6,10 4.4,10L2,10C0.4,10 0,9.6 0,8'], 6: [6.6, 'M6.2,2.2L6.2,2C6.2,0.4 5.8,0 4.2,0L2,0C0.4,0 0,0.4 0,2L0,8C0,9.6 0.4,10 2,10L4.6,10C6.2,10 6.6,9.6 6.6,8L6.6,6.4C6.6,4.8 6.2,4.4 4.6,4.4L0,4.4'],
  7: [6.2, 'M0,0L6.2,0L2.4,10'], 8: [6.6, box(6.6) + 'M0.2,4.8L6.4,4.8'], 9: [6.6, 'M0.4,7.8L0.4,8C0.4,9.6 0.8,10 2.4,10L4.6,10C6.2,10 6.6,9.6 6.6,8L6.6,2C6.6,0.4 6.2,0 4.6,0L2,0C0.4,0 0,0.4 0,2L0,3.6C0,5.2 0.4,5.6 2,5.6L6.6,5.6'],
};
// ---- a road sign's: half circles joined by straight sides
const DIN = {
  A: [5.8, 'M0,10L2.9,0L5.8,10M0.9,7L4.9,7'], B: [5, 'M0,0L2.6,0C4,0 4.7,0.9 4.7,2.4C4.7,3.9 4,4.7 2.6,4.7L0,4.7M2.6,4.7C4.2,4.7 5,5.7 5,7.3C5,9 4.2,10 2.6,10L0,10L0,0'], C: [4.8, 'M4.8,2.8C4.8,1 4,0 2.4,0C0.8,0 0,1 0,2.8L0,7.2C0,9 0.8,10 2.4,10C4,10 4.8,9 4.8,7.2'], D: [5, 'M0,0L2.2,0C4,0 5,1 5,3L5,7C5,9 4,10 2.2,10L0,10L0,0'],
  E: [4.2, 'M4.2,0L0,0L0,10L4.2,10M0,4.8L3.7,4.8'], F: [4, 'M4,0L0,0L0,10M0,4.9L3.5,4.9'], G: [5, 'M4.9,2.8C4.9,1 4.1,0 2.5,0C0.8,0 0,1 0,2.8L0,7.2C0,9 0.8,10 2.5,10C4.2,10 5,9 5,7.2L5,5.2L2.8,5.2'], H: [5, 'M0,0L0,10M5,0L5,10M0,4.8L5,4.8'], I: [0.6, 'M0.3,0L0.3,10'], J: [3.6, 'M3.6,0L3.6,7.6C3.6,9.2 3,10 1.8,10C0.7,10 0,9.2 0,7.8'],
  K: [5, 'M0,0L0,10M4.7,0L0,6.2M1.7,4L5,10'], L: [4, 'M0,0L0,10L4,10'], M: [6.6, 'M0,10L0,0L3.3,6L6.6,0L6.6,10'], N: [5.2, 'M0,10L0,0L5.2,10L5.2,0'], O: [5, 'M0,2.8C0,1 0.8,0 2.5,0C4.2,0 5,1 5,2.8L5,7.2C5,9 4.2,10 2.5,10C0.8,10 0,9 0,7.2L0,2.8'], P: [4.8, 'M0,10L0,0L2.4,0C4,0 4.8,1 4.8,2.8C4.8,4.6 4,5.6 2.4,5.6L0,5.6'],
  Q: [5, 'M0,2.8C0,1 0.8,0 2.5,0C4.2,0 5,1 5,2.8L5,7.2C5,9 4.2,10 2.5,10C0.8,10 0,9 0,7.2L0,2.8M3,7.4L5.2,10.6'], R: [5, 'M0,10L0,0L2.4,0C4,0 4.8,1 4.8,2.7C4.8,4.4 4,5.4 2.4,5.4L0,5.4M2.6,5.4L5,10'], S: [4.8, 'M4.6,2.5C4.5,0.9 3.8,0 2.4,0C1,0 0.2,0.9 0.2,2.4C0.2,3.8 0.9,4.3 2.4,4.8C4,5.3 4.8,6 4.8,7.5C4.8,9.1 3.9,10 2.4,10C0.9,10 0.1,9.1 0,7.4'],
  T: [4.8, 'M0,0L4.8,0M2.4,0L2.4,10'], U: [5, 'M0,0L0,7.2C0,9 0.8,10 2.5,10C4.2,10 5,9 5,7.2L5,0'], V: [5.4, 'M0,0L2.7,10L5.4,0'], W: [8, 'M0,0L1.9,10L4,1.4L6.1,10L8,0'], X: [5.2, 'M0,0L5.2,10M5.2,0L0,10'], Y: [5.2, 'M0,0L2.6,5.2L5.2,0M2.6,5.2L2.6,10'], Z: [4.8, 'M0,0L4.8,0L0,10L4.8,10'],
  0: [4.8, 'M0,2.8C0,1 0.8,0 2.4,0C4,0 4.8,1 4.8,2.8L4.8,7.2C4.8,9 4,10 2.4,10C0.8,10 0,9 0,7.2L0,2.8'], 1: [2, 'M0,1.8L2,0L2,10'], 2: [4.6, 'M0,2.6C0.1,1 0.9,0 2.3,0C3.8,0 4.5,1 4.5,2.6C4.5,3.9 3.9,4.9 3,6.1L0,10L4.6,10'], 3: [4.6, 'M0.2,2.2C0.4,0.8 1.1,0 2.3,0C3.6,0 4.4,0.9 4.4,2.4C4.4,3.9 3.6,4.7 2,4.7C3.8,4.7 4.6,5.7 4.6,7.4C4.6,9.1 3.7,10 2.3,10C1,10 0.1,9.2 0,7.7'],
  4: [5, 'M3.8,10L3.8,5M3,0L0,7.6L5,7.6'], 5: [4.6, 'M4.2,0L0.5,0L0.3,4.7C0.8,4 1.5,3.7 2.3,3.7C3.8,3.7 4.6,4.8 4.6,6.8C4.6,8.9 3.8,10 2.3,10C1,10 0.1,9.2 0,7.8'], 6: [4.8, 'M3.6,0L0.5,5.4C0.2,6 0,6.6 0,7.2C0,9 0.9,10 2.4,10C3.9,10 4.8,9 4.8,7.2C4.8,5.5 3.9,4.5 2.6,4.5C1.8,4.5 1.2,4.8 0.7,5.3'],
  7: [4.6, 'M0,0L4.6,0L1.6,10'], 8: [4.8, 'M2.4,4.7C1,4.7 0.3,3.8 0.3,2.4C0.3,0.9 1,0 2.4,0C3.8,0 4.5,0.9 4.5,2.4C4.5,3.8 3.8,4.7 2.4,4.7C0.8,4.7 0,5.7 0,7.3C0,9 0.8,10 2.4,10C4,10 4.8,9 4.8,7.3C4.8,5.7 4,4.7 2.4,4.7'], 9: [4.8, 'M1.2,10L4.3,4.6C4.6,4 4.8,3.4 4.8,2.8C4.8,1 3.9,0 2.4,0C0.9,0 0,1 0,2.8C0,4.5 0.9,5.5 2.2,5.5C3,5.5 3.6,5.2 4.1,4.7'],
};
// ---- a typewriter's: the guide's letters with feet. t and b: a foot at the top or the bottom, across X; |: a tick down from a bar's end
const FEET = { A: 'b0 b8.2', B: 't-.6 b-.6', C: '|7.8', D: 't-.6 b-.6', E: 't-.6 b-.6 |6.2 !6.2', F: 't-.6 b0 |6', G: '|7.8', H: 't0 b0 t7.4 b7.4', I: 't.6 b.6', J: 't5', K: 't0 b0 t6.6 b6.9', L: 't0 b-.6 !5.6', M: 't-.6 b0 t9.4 b8.8', N: 't-.6 b0 t7.4', P: 't-.6 b0', R: 't-.6 b0 b7.1', T: '|0 |7.2 b3.6', U: 't0 t7.4', V: 't0 t7.8', W: 't0 t11', X: 't0 b0 t7.2 b7.2', Y: 't0 t7.4 b3.7', Z: '|0 !6.8', 1: 'b2.5', 4: 'b5', 7: '|0', S: '|6.3', 2: '!6.2' };
const aside = (d, by) => d.replace(/([MLC ])(-?[\d.]+),/g, (_, k, x) => k + Math.round((+x + by) * 100) / 100 + ',');
const SLAB = Object.fromEntries(Object.entries(GLYPHS).map(([c, [w, d]]) => [c, [w + (FEET[c] ? 2 : 0), aside(d + (FEET[c] || '').split(' ').filter(Boolean).map(q => { const x = +q.slice(1); return q[0] === '|' ? `M${x},0L${x},2` : q[0] === '!' ? `M${x},10L${x},8` : `M${x - 1.3},${q[0] === 't' ? 0 : 10}L${x + 1.3},${q[0] === 't' ? 0 : 10}`; }).join(''), FEET[c] ? 1 : 0)]]));
// ---- cut in a plate: each letter with a bridge across it, where X is between the two; its curves are walked and what is in the bridge left out
const BRIDGE = { A: [1, 1.9], B: [1, 2], C: [2, 3], D: [1.2, 2.2], E: [1, 2], F: [1, 2], G: [2, 3], H: [1.4, 2.4], K: [], L: [1, 2], M: [], N: [], O: [2, 3], P: [1, 2], Q: [2, 3], R: [1, 2], S: [2, 2.9], T: [1, 1.7], U: [2, 3], 0: [1.9, 2.9], 2: [1.9, 2.8], 3: [1.9, 2.8], 4: [1.6, 2.6], 5: [1.9, 2.8], 6: [1.9, 2.9], 8: [1.9, 2.9], 9: [1.9, 2.9] };
function cut(d, lo, hi) {
  let out = '', on = false, x = 0, y = 0; const to = (px, py) => { const gap = px > lo && px < hi; if (gap) on = false; else { out += (on ? 'L' : 'M') + (Math.round(px * 100) / 100) + ',' + (Math.round(py * 100) / 100); on = true; } };
  for (const [, k, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) { const n = rest.trim().split(/[ ,]+/).map(Number);
    if (k === 'M') { on = false; to(n[0], n[1]); } else for (let i = 1; i <= 24; ++i) { const t = i / 24, u = 1 - t; if (k === 'L') to(x + (n[0] - x) * t, y + (n[1] - y) * t); else to(u * u * u * x + 3 * u * u * t * n[0] + 3 * u * t * t * n[2] + t * t * t * n[4], u * u * u * y + 3 * u * u * t * n[1] + 3 * u * t * t * n[3] + t * t * t * n[5]); }
    [x, y] = n.slice(-2); }
  return out;
}
const STENCIL = Object.fromEntries(Object.entries(DIN).map(([c, [w, d]]) => [c, [w, BRIDGE[c] && BRIDGE[c].length ? cut(d, BRIDGE[c][0] - 0.15, BRIDGE[c][1] + 0.15) : d]]));
// (k: how large it is drawn for the size asked for; pen and name, px: its small print's and its names')
const FACES = { guide: { of: GLYPHS, pen: 0.72, name: 0.95 }, lean: { of: GLYPHS, slant: 0.2, pen: 0.74, name: 0.9 }, geo: { of: GEO, pen: 0.8, name: 1.05 }, low: { of: LOW, k: 1.24, pen: 0.8, name: 1.05 }, square: { of: SQUARE, k: 0.96, pen: 0.82, name: 1.25 }, din: { of: DIN, k: 1.1, pen: 0.9, name: 1.5 }, slab: { of: SLAB, k: 0.98, pen: 0.78, name: 1 }, stencil: { of: STENCIL, k: 1.2, pen: 1.3, name: 1.6 } };
let face = 'guide';
const use = (name, f) => { const was = face; face = FACES[name] ? name : 'guide'; try { return f(); } finally { face = was; } }, at = (el, f) => { const p = el && el.closest && el.closest('[data-face]'); return use(p ? p.dataset.face : 'guide', f); };
const pen = name => (FACES[name] || FACES.guide).pen;
const SPACE = 5.2, ALIAS = { '−': '-', x: '×' };
// ---- spacing, by eye: two letters stand so that the white between them is the same as between any other two. Each letter's
// sides are looked at in bands down its height; a hollow (the side of an L, a T's stem) counts only as far as HOLLOW
const BANDS = 14, HOLLOW = 2.6, sides = new Map(), beside = new Map();
function sidesOf(d) {
  const have = sides.get(d); if (have) return have; const l = Array(BANDS).fill(99), rt = Array(BANDS).fill(-99); let x = 0, y = 0;
  const dot = (px, py) => { const b = clamp(Math.round(py), 0, BANDS - 1); l[b] = Math.min(l[b], px); rt[b] = Math.max(rt[b], px); };
  for (const [, k, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) { const n = rest.trim().split(/[ ,]+/).map(Number);
    if (k === 'M') dot(n[0], n[1]); else for (let i = 0; i <= 40; ++i) { const t = i / 40, u = 1 - t; if (k === 'L') dot(x + (n[0] - x) * t, y + (n[1] - y) * t); else dot(u * u * u * x + 3 * u * u * t * n[0] + 3 * u * t * t * n[2] + t * t * t * n[4], u * u * u * y + 3 * u * u * t * n[1] + 3 * u * t * t * n[3] + t * t * t * n[5]); }
    [x, y] = n.slice(-2); }
  const made = { l, r: rt, x0: Math.min(...l), x1: Math.max(...rt), slight: rt.filter(v => v > -99).length < 4 }; sides.set(d, made); return made;
}
/** how far B's own 0 is from A's for no white between them on the whole, and the least that keeps any two bands of them from touching */
function pair(a, b) {
  const key = a + '|' + b, have = beside.get(key); if (have) return have; const A = sidesOf(a), B = sidesOf(b), deep = A.slight || B.slight ? 0.9 : HOLLOW; let sum = 0, n = 0, near = -99;
  for (let i = 0; i < BANDS; ++i) { const ra = Math.max(A.r[i], A.x1 - deep), lb = Math.min(B.l[i], B.x0 + deep); if (i <= 10) { sum += Math.max(ra - lb, A.x1 - B.x0 - deep); ++n; }
    for (let q = Math.max(0, i - 1); q <= Math.min(BANDS - 1, i + 1); ++q) if (A.r[i] > -99 && B.l[q] < 99) near = Math.max(near, A.r[i] - B.l[q]); }
  const made = [sum / n, near]; beside.set(key, made); return made;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** the pen a word SIZE high is drawn with: finer in small print, so that its letters stay open */
const penOf = (F, size) => clamp(F.pen * size / 5.2, 0.55, 3.4);
const known = c => (GLYPHS[c] || c === ' ' ? c : ALIAS[c] || (GLYPHS[c.toUpperCase()] ? c.toUpperCase() : '·'));
const f = v => String(Math.round(v * 1000) / 1000);
const kept = new Map(); // (the same words are drawn at every redraw)
function draw(text, o = {}) {
  const key = text + '|' + [o.face || face, o.slant, o.x, o.y, o.size, o.wide, o.track, o.anchor, o.turn, o.pen, o.tab].join(), have = kept.get(key); if (have) return have;
  const made = strokes(text, o); if (kept.size > 6000) kept.clear(); kept.set(key, made); return made;
}
function strokes(text, o) {
  const F = FACES[o.face || face] || FACES.guide, set = F.of, size = o.size || 6, lean = o.slant || F.slant || 0, r = (o.turn || 0) * Math.PI / 180, flat = !r, k = size / 10 * (F.k || 1), wx = k * (o.wide || 1);
  // (a capital is a whole number of pixels high and stands on one, so its bars are sharp)
  const ky = flat ? Math.max(4, Math.round(k * 10)) / 10 : k, nib = +o.pen || penOf(F, size), gap = Math.max((o.track == null ? 0.26 : o.track) * size, nib + 0.1 * size) - 0.05 * size, s = [...String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')].map(known);
  let at = 0, last = null, end = 0; const put = [];
  // (TAB: every digit in a room of one width, so that a number that changes does not shift what is beside it)
  if (o.tab) { const room = q => (q.x1 - q.x0) * wx, digit = room(sidesOf((set['0'] || GLYPHS['0'])[1])); let x = 0; for (const c of s) { if (c === ' ') { x += SPACE * wx; continue; } const d = (set[c] || GLYPHS[c])[1], q = sidesOf(d), own = room(q), cell = /\d/.test(c) ? Math.max(digit, own) : own; put.push([x + (cell - own) / 2 - q.x0 * wx, d]); x += cell + gap; end = x - gap; } }
  else for (const c of s) {
    if (c === ' ') { at = end + SPACE * wx + gap; last = null; continue; }
    const d = (set[c] || GLYPHS[c])[1], q = sidesOf(d); if (last) { const [mean, near] = pair(last, d); at += Math.max(mean * wx + gap, near * wx + nib + 0.09 * size); } else at -= q.x0 * wx;
    put.push([at, d]); end = at + q.x1 * wx; last = d;
  }
  const w = Math.max(0, end), from = o.anchor === 'middle' ? -w / 2 : o.anchor === 'end' ? -w : 0, c = Math.cos(r), n = Math.sin(r), X = o.x || 0, Y = flat ? Math.round((o.y || 0) - 0.5) + 0.5 : o.y || 0;
  const d = put.map(([x0, d0]) => d0.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => { const x = from + x0 + a * wx + (10 - b) * ky * lean, y = (b - 10) * ky; return f(X + x * c - y * n) + ',' + f(Y + x * n + y * c); })).join('');
  return { d, w };
}
const nib = (size, name) => f(penOf(FACES[name || face] || FACES.guide, size)); // (px)
root.S88Type = { draw, use, at, pen, nib, now: () => face, FACES, GLYPHS };
})(typeof window !== 'undefined' ? window : globalThis);
