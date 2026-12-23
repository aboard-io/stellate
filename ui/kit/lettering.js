// THE SILKSCREEN: the lettering printed on a panel (docs/HIG.md, "Rendered parts"). Our own alphabet of single strokes, as an
// engraver's lettering guide has it, not the outline of any font. Every letter is a few lines and curves drawn with one
// round pen, so the ink is as thick in a small word as in a large one, and rank is told by size and spacing alone.
//
//   S88Type.draw(text, {x, y, size, wide, track, anchor, turn})   {d, w}: path data, and how long the line is
//     x, y the start of the baseline; size a capital's height; wide its width (1 as drawn); track the space between
//     letters, in capitals' heights; anchor 'start', 'middle', 'end'; turn degrees (-90 reads upward)
//   A letter it does not have is drawn without its accent, or as a dot.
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
const SPACE = 5, ALIAS = { '−': '-', x: '×' };
// pairs whose sides lean away from each other stand a little closer
const LEAN = { AV: -1.4, VA: -1.4, AT: -1.3, TA: -1.3, LV: -1.2, LT: -1.2, AY: -1.4, AW: -1, WA: -1, LY: -1.2, FA: -1, PA: -1, KO: -0.5, RT: -0.4, 'P.': -1.2, '7.': -1 };
const known = c => (GLYPHS[c] || c === ' ' ? c : ALIAS[c] || (GLYPHS[c.toUpperCase()] ? c.toUpperCase() : '·'));
const f = v => String(Math.round(v * 1000) / 1000);
const kept = new Map(); // (the same words are drawn at every redraw)
function draw(text, o = {}) {
  const key = text + '|' + [o.x, o.y, o.size, o.wide, o.track, o.anchor, o.turn].join(), have = kept.get(key); if (have) return have;
  const made = strokes(text, o); if (kept.size > 6000) kept.clear(); kept.set(key, made); return made;
}
function strokes(text, o) {
  const k = (o.size || 6) / 10, wx = k * (o.wide || 1), gap = (o.track == null ? 0.26 : o.track) * 10 * k, s = [...String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')].map(known);
  let at = 0, last = ''; const put = [];
  for (const c of s) {
    if (c === ' ') { at += SPACE * wx + gap * 0.5; last = ''; continue; }
    const g = GLYPHS[c]; if (last) at += (LEAN[last + c] || 0) * wx; put.push([at, g[1]]); at += g[0] * wx + gap; last = c;
  }
  const w = Math.max(0, at - gap), from = o.anchor === 'middle' ? -w / 2 : o.anchor === 'end' ? -w : 0, r = (o.turn || 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), X = o.x || 0, Y = o.y || 0;
  const d = put.map(([x0, d0]) => d0.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => { const x = from + x0 + a * wx, y = (b - 10) * k; return f(X + x * c - y * n) + ',' + f(Y + x * n + y * c); })).join('');
  return { d, w };
}
root.S88Type = { draw, GLYPHS };
})(typeof window !== 'undefined' ? window : globalThis);
