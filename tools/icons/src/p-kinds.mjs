// The synthesis kinds past DRUM (spec 57), each the thing that makes its sound, at 32 (the operator cards), 24 (the
// INIT grid, LO-RES), 16 and 12, each size drawn for itself in the style of the operators (d-operators.mjs):
// PHYS a row of organ pipes on their wind chest (a body that is blown, bowed or struck), ADD the drawbars of an
// organ pulled out (partials added up), SPECTRA a prism parting a beam into its colours (a sound held as its
// spectrum), VECTOR a joystick (four sources mixed by where it leans), SPLICE a scope whose wave starts ragged and
// settles into a sine (a sampled attack on a synthesised sustain), SHAPER a scope showing an S-shaped transfer
// curve (a sine through a curve), FORMANT a pair of open lips (the mouth that shapes a vowel), CHAOS a double
// pendulum (two arms that never swing the same way twice), WIND a saxophone (a reed and a cone, blown), BRASS a
// trumpet (a mouthpiece, three valves, a bell), BUILT three parts, each resting on the next (a hammer on a string
// on a body: an instrument put together from parts), GUITAR a guitar standing up (its head, its neck, the two bouts of
// its body round the sound hole).
import { sin } from '../pen.mjs';

// a wave, one pixel wide, a column per x from x0, joined up (as d-operators.mjs)
const wave = (P, x0, ys, ch) => { let py = null; ys.forEach((y, i) => { const x = x0 + i; if (py == null || Math.abs(y - py) <= 1) P.px(x, y, ch); else { const a = y > py ? py + 1 : y, b = y > py ? y : py - 1; P.rect(x, a, 1, b - a + 1, ch); } py = y; }); return P; };
const wave2 = (P, x0, ys, ch) => { wave(P, x0, ys, ch); return wave(P, x0, ys.map(y => y + 1), ch); };
const samp = (fn, w, yc, amp) => Array.from({ length: w }, (_, i) => Math.round(yc - fn((i + 0.5) / w) * amp));

// the waves on the scopes: SPLICE ragged for its first third, then a sine; SHAPER the S of a soft clipper
const RAG = [0.9, -1, 0.7, -0.6];
const splice = p => p < 0.36 ? RAG[Math.min(RAG.length - 1, Math.floor(p / 0.36 * RAG.length))] : 0.8 * Math.sin((p - 0.36) / 0.64 * 2 * Math.PI * 1.5);
const shape = p => Math.tanh(3.5 * (2 * p - 1)) / Math.tanh(3.5);

// ---------------------------------------------------------------- the scopes (SPLICE, SHAPER), as the operators draw them
const scope12 = (ys, wch, mat, axes) => P => {
  P.rect(0, 1, 12, 11, '#').rect(1, 2, 10, 6, 'K').rect(1, 9, 10, 2, mat).px(9, 9, 'E');
  if (axes) P.rect(1, 5, 10, 1, 'T').rect(5, 2, 1, 6, 'T');
  return wave(P, 1, ys, wch);
};
const scope16 = (ys, wch, mat, axes) => P => {
  P.rect(1, 1, 14, 14, '#').rect(2, 2, 12, 8, 'K').rect(2, 11, 12, 3, mat);
  if (axes) P.rect(2, 6, 12, 1, 'T').rect(8, 2, 1, 8, 'T');
  wave(P, 2, ys, wch);
  return P.px(12, 12, 'E');
};
const scope24 = (fn, wch, mat, axes) => P => {
  P.rect(2, 3, 20, 13, 'K').rect(2, 17, 20, 3, mat).outline().rect(2, 16, 20, 1, '#').rect(1, 20, 22, 1, '#');
  if (axes) P.rect(2, 9, 20, 1, 'T').rect(12, 3, 1, 13, 'T');
  else for (let y = 5; y < 16; y += 4) for (let x = 4; x < 22; x += 4) P.px(x, y, 'T');
  if (fn) wave(P, 3, samp(fn, 18, 9, 3.5), wch);
  return P.rect(4, 17, 2, 2, '#').rect(8, 17, 2, 2, '#').rect(18, 18, 2, 1, 'E');
};
const scope32 = (fn, wch, mat, axes) => P => {
  P.rect(3, 4, 26, 20, mat).rect(6, 25, 4, 3, 'd').rect(22, 25, 4, 3, 'd').outline();
  P.rect(5, 6, 16, 16, '#').rect(6, 7, 14, 14, 'K');
  if (axes) P.rect(6, 14, 14, 1, 'T').rect(13, 7, 1, 14, 'T');
  else for (let y = 9; y < 21; y += 4) for (let x = 8; x < 20; x += 4) P.px(x, y, 'T');
  if (fn) wave2(P, 6, samp(fn, 14, 13, 4.5), wch);
  P.disc(25, 10, 2.5, 'd').disc(25, 17, 2.5, 'd').keyline('d');
  return P.rect(23, 21, 4, 1, 'G').px(24, 9, 'W').px(24, 16, 'W');
};

// ---------------------------------------------------------------- PHYS: organ pipes on their chest
const pipes = (P, x0, xs, tops, bot, mouthAt, mw, chest) => {
  xs.forEach((x, i) => P.rect(x, tops[i], (xs[i + 1] ?? x0) - x, bot - tops[i], 'm'));
  P.rect(...chest, 'n').outline();
  xs.slice(1).forEach((x, i) => P.rect(x, Math.max(tops[i], tops[i + 1]), 1, bot - Math.max(tops[i], tops[i + 1]), '#'));
  P.rect(chest[0], bot, chest[2], 1, '#');
  xs.forEach((x, i) => P.rect(x + (i ? 1 : 0) + mw[0], mouthAt[i], mw[1], mw[2], 'K'));
  return P;
};
const PHYS = {
  12: P => pipes(P, 11, [1, 4, 7], [3, 1, 2], 8, [5, 5, 5], [0, 0, 1], [1, 9, 10, 2]).rect(1, 5, 3, 1, 'K').rect(5, 4, 2, 1, 'K').rect(8, 5, 3, 1, 'K'),
  16: P => pipes(P, 14, [2, 5, 10], [5, 2, 4], 11, [8, 7, 8], [0, 3, 1], [2, 12, 12, 2]),
  24: P => pipes(P, 21, [3, 9, 15], [9, 3, 6], 16, [12, 11, 12], [1, 3, 2], [2, 17, 20, 4]),
  32: P => pipes(P, 28, [4, 10, 16, 22], [12, 6, 3, 9], 22, [17, 15, 15, 16], [1, 3, 2], [3, 23, 26, 5]),
};

// ---------------------------------------------------------------- ADD: the partials as bars on a scope, each lower than the last
const bars = (P, xs, w, bot, hs) => { xs.forEach((x, i) => P.rect(x, bot - hs[i] + 1, w, hs[i], 'A')); return P; };
const ADD = {
  12: P => bars(scope12([], 'A', 'c')(P), [2, 4, 6, 8], 1, 7, [5, 3, 2, 1]),
  16: P => bars(scope16([], 'A', 'c')(P), [3, 5, 7, 9, 11], 1, 9, [7, 4, 3, 2, 1]),
  24: P => bars(scope24(null, 'A', 'c')(P), [4, 7, 10, 13, 16, 19], 2, 15, [12, 6, 4, 3, 2, 2]),
  32: P => bars(scope32(null, 'A', 'c')(P), [7, 10, 13, 16], 2, 20, [13, 7, 5, 3]),
};

// ---------------------------------------------------------------- SPECTRA: a prism, the beam in white, out in its colours
const RAINBOW = ['E', 'O', 'J', 'L', 'U', 'V'];
const bm = rows => P => { if (rows.length !== P.h || rows.some(r => r.length !== P.w)) throw new Error('bitmap not ' + P.w + 'x' + P.h); return P.bits(0, 0, rows); };
// the glass (apex at ax, ay, h high, its sides at 1:2), then the colours, one row each from the right face to x1
const prism = (P, ax, ay, h, y0, x1, ray) => {
  P.poly([[ax, ay], [ax + h / 2, ay + h], [ax - h / 2, ay + h]], 'c').outline();
  RAINBOW.forEach((ch, i) => { const y = y0 + i, x = Math.floor(ax + (y + 0.5 - ay) / 2) + 1; P.rect(x, y, x1 - x + 1, 1, ch); });
  return P.line(...ray, 'W');
};
const SPECTRA = {
  12: bm([
    '............',
    '....##......',
    '...#cc#.....',
    '...#cc#.....',
    '..#cccc#....',
    '..#cccc#EEE.',
    '.#cccccc#JJ.',
    '.#cccccc#UU.',
    '#cccccccc#..',
    '#cccccccc#..',
    '.########...',
    '............']),
  16: bm([
    '................',
    '................',
    '......##........',
    '.....#cc#.......',
    '.....#cc#.......',
    '....#cccc#......',
    '....#cccc#......',
    '...#cccccc#EEEE.',
    '...#cccccc#OOOO.',
    '..#cccccccc#JJJ.',
    '..#cccccccc#LLL.',
    '.#cccccccccc#UU.',
    '.#cccccccccc#VV.',
    '..##########....',
    '................',
    '................']),
  24: P => prism(P, 11, 3, 16, 9, 22, [1, 16, 4, 14]),
  32: P => prism(P, 14, 4, 22, 12, 29, [2, 21, 6, 19]),
};

// ---------------------------------------------------------------- VECTOR: a joystick
const VECTOR = {
  12: P => P.rect(1, 8, 10, 3, 'd').rect(5, 4, 2, 4, 'm').disc(6, 3, 2, 'r').outline().px(2, 9, 'E'),
  16: P => P.rect(2, 10, 12, 4, 'd').rect(7, 5, 2, 5, 'm').disc(8, 4, 2.5, 'r').outline().rect(3, 11, 2, 1, 'E'),
  24: P => P.rect(3, 15, 18, 6, 'd').rect(11, 7, 2, 8, 'm').disc(12, 6, 3.5, 'r').outline().rect(5, 17, 3, 2, 'E'),
  32: P => P.rect(4, 20, 24, 8, 'd').rect(15, 9, 2, 11, 'm').disc(16, 8, 4.5, 'r').outline().rect(7, 23, 4, 2, 'E').px(14, 6, 'W'),
};

// ---------------------------------------------------------------- FORMANT: open lips
const lips = (P, c, rx, ry, irx, iry, teeth) => {
  P.ell(c, c, rx, ry, 'r').outline().ell(c, c, irx, iry, 'K');
  if (teeth) P.rect(c - teeth[0], c - iry + 1, teeth[0] * 2, teeth[1], 'W');
  return P.px(c, c - ry, '#');
};
const FORMANT = {
  12: P => lips(P, 6, 5.5, 3.5, 3.5, 1.5, null),
  16: P => lips(P, 8, 6.5, 4.5, 4, 2, [3, 1]),
  24: P => lips(P, 12, 10, 6.5, 6.5, 3, [5, 1]),
  32: P => lips(P, 16, 13, 8.5, 9, 4, [7, 2]),
};

// ---------------------------------------------------------------- CHAOS: a double pendulum hung from its bar
const pend = (P, bar, piv, b1, r1, b2, r2) => {
  P.rect(...bar, 'd').line(...piv, ...b1, 'm', 2).line(...b1, ...b2, 'm', 2).disc(...b1, r1, 'y').disc(...b2, r2, 'r');
  return P.outline();
};
const CHAOS = {
  12: bm([
    '..########..',
    '.#dddddddd#.',
    '.#dddddddd#.',
    '..########..',
    '.....#......',
    '.##.#.......',
    '#yy#........',
    '#yy#........',
    '.##.#.####..',
    '.....#rrrr#.',
    '.....#rrrr#.',
    '......####..']),
  16: bm([
    '................',
    '..############..',
    '.#dddddddddddd#.',
    '.#dddddddddddd#.',
    '..############..',
    '.......#........',
    '......#.........',
    '..####..........',
    '.#yyy#..........',
    '.#yyy##.####....',
    '.#yyy#.#rrrr#...',
    '..###..#rrrr#...',
    '.......#rrrr#...',
    '.......#rrrr#...',
    '........####....',
    '................']),
  24: P => pend(P, [4, 3, 16, 2], [12, 5], [6, 11], 3, [13, 18], 3.5),
  32: P => pend(P, [6, 4, 20, 3], [17, 7], [10, 14], 4.5, [20, 24], 5),
};

// ---------------------------------------------------------------- FM6 and FM4: operators as boxes, stacked
// modulators (blue) over the carriers (yellow) they feed, each stack joined by a black link: FM6 three stacks of two
// (six operators), FM4 two of two (four), wider boxes
// spec: per size, the boxes' x (each w wide), the modulators' row (y, h), the carriers' row (y, h), the links' width
const opsIcon = (xs, w, my, mh, cy, ch, lw) => P => {
  for (const x of xs) P.rect(x, my, w, mh, 'b').rect(x, cy, w, ch, 'y');
  P.outline();
  for (const x of xs) P.rect(x + Math.floor((w - lw) / 2), my + mh, lw, cy - my - mh, '#');
  return P;
};
const FM6 = {
  12: opsIcon([2, 5, 8], 2, 2, 2, 7, 3, 1),
  16: opsIcon([2, 6, 10], 3, 3, 3, 9, 4, 1),
  24: opsIcon([3, 9, 15], 5, 4, 5, 13, 7, 1),
  32: opsIcon([4, 13, 22], 6, 5, 7, 17, 10, 1),
};
const FM4 = {
  12: opsIcon([2, 6], 3, 2, 2, 7, 3, 1),
  16: opsIcon([2, 8], 5, 3, 3, 9, 4, 1),
  24: opsIcon([3, 13], 7, 4, 5, 13, 7, 1),
  32: opsIcon([4, 18], 10, 5, 7, 17, 10, 1),
};

// ---------------------------------------------------------------- PIANO: a felt hammer rising to the strings
// the strings (yellow) across the top, the hammer's felt head (red) under them on its wooden shank
// spec: per size, the strings (x, y, w, h), the head (x, y, w, h), the shank (x, y, w, h)
const hammerIcon = (st, hd, sh) => P => P.rect(...sh, 'o').rect(...hd, 'r').rect(...st, 'y').outline();
const PIANO = {
  12: hammerIcon([1, 2, 10, 2], [4, 5, 4, 3], [5, 8, 2, 3]),
  16: hammerIcon([2, 2, 12, 2], [5, 5, 6, 4], [7, 9, 2, 5]),
  24: hammerIcon([2, 3, 20, 3], [8, 7, 8, 6], [11, 13, 2, 8]),
  32: hammerIcon([3, 4, 26, 4], [10, 9, 12, 9], [14, 18, 4, 11]),
};

// ---------------------------------------------------------------- WIND: a saxophone, its body, its bow and its bell
// a brass tube (yellow) down from the mouthpiece (black), round the bow and up into the bell, its dark mouth on top;
// spec: per size, the body's x and width, the tube's top and the bow's bottom, the bell's column x, the bell's mouth
// (x, width, height), the mouthpiece's height
const sax = (bx, w, top, bot, cx, mx, mw, mh, mp) => P => {
  P.rect(bx, top, w, bot - top, 'y').rect(bx, bot - w, cx + w - bx, w, 'y').rect(cx, top + mh + 1, w, bot - top - mh - 1, 'y');
  P.rect(mx, top + 1, mw, mh, 'y');
  P.rect(bx, top - mp, w, mp, 'K');
  P.outline();
  P.rect(mw > w + 2 ? mx + 1 : mx, top + 1, mw > w + 2 ? mw - 2 : mw, 1, 'K');
  return P;
};
const WIND = {
  12: sax(3, 2, 3, 10, 7, 6, 4, 1, 1),
  16: sax(4, 3, 4, 13, 9, 8, 5, 2, 2),
  24: sax(5, 4, 6, 21, 14, 12, 8, 3, 3),
  32: sax(7, 5, 8, 28, 18, 16, 9, 4, 4),
};

// ---------------------------------------------------------------- BRASS: a trumpet, side on
// the mouthpiece (black) on the left, the leadpipe (yellow) to the right, three valve casings standing on it, and the
// bell opening in steps to the right edge; spec: per size, the tube's row and thickness, the valves' x, width, height
// and pitch, the bell's first column and its steps (columns a step, a pixel taller each side a step)
const trumpet = (x0, ty, th, vx, vw, vh, vp, bx, sw, steps, mp) => P => {
  P.rect(x0 + mp, ty, bx - x0 - mp, th, 'y');
  for (let i = 0; i < 3; ++i) P.rect(vx + i * vp, ty - vh, vw, vh, 'y');
  for (let k = 0; k < steps; ++k) P.rect(bx + k * sw, ty - k - 1, sw, th + 2 * k + 2, 'y');
  P.rect(x0, ty, mp, th, 'K');
  P.outline();
  return P;
};
const BRASS = {
  12: trumpet(1, 5, 2, 3, 1, 2, 2, 8, 1, 2, 1),
  16: trumpet(2, 7, 2, 4, 2, 3, 3, 11, 1, 3, 1),
  24: trumpet(2, 12, 3, 5, 2, 5, 5, 18, 2, 2, 2),
  32: trumpet(3, 16, 4, 7, 3, 7, 6, 23, 2, 3, 3),
};

// ---------------------------------------------------------------- BUILT: three parts joined
// a hammer (yellow) resting on a string (a cyan line across) resting on a body (orange), each on the next: spec per
// size, the hammer's x, y and side, the string's x, width and thickness, the body's x, width and height
const parts = (hx, hy, hs, sx, sw, st, bx, bw, bh) => P => {
  const sy = hy + hs + 1, by = sy + st + 1;
  P.rect(hx, hy, hs, hs, 'y');
  P.rect(sx, sy, sw, st, 'A');
  P.rect(bx, by, bw, bh, 'O');
  P.outline();
  return P;
};
const BUILT = {
  12: parts(2, 1, 3, 1, 10, 1, 6, 5, 3),
  16: parts(2, 2, 4, 2, 12, 1, 8, 6, 4),
  24: parts(3, 3, 6, 2, 20, 2, 12, 9, 8),
  32: parts(4, 4, 8, 3, 26, 2, 16, 12, 12),
};

// ---------------------------------------------------------------- GUITAR: a guitar, standing up
// the head and the neck (brown wood) over the body (pale spruce), its lower bout wider than its upper, the sound hole
// (black) under the waist; spec per size: the middle column, the lower bout (centre row, radii), the upper bout (centre
// row, radii), the neck's width, the head's top row, height and width, the hole's row and radius. 12 by hand
const guitar = (cx, lo, lrx, lry, up, urx, ury, nw, top, hh, hw, hy, hr) => P => {
  P.ell(cx, lo, lrx, lry, 's').ell(cx, up, urx, ury, 's');
  P.rect(cx - nw / 2, top + hh, nw, Math.ceil(up - ury) - top - hh + 1, 'n');
  P.rect(cx - hw / 2, top, hw, hh, 'n');
  P.outline();
  P.disc(cx, hy, hr, 'K');
  return P;
};
const GUITAR = {
  12: P => P.bits(0, 0, ['....####....', '....#nn#....', '....#nn#....', '....#nn#....', '...#snns#...', '..#ssnnss#..', '..#ssssss#..', '...#sKKs#...', '..#ssKKss#..', '.#ssssssss#.', '.#ssssssss#.', '..########..']),
  16: guitar(8, 11.5, 4, 3, 8, 3, 2, 2, 2, 2, 4, 10, 1),
  24: guitar(12, 17, 6, 5, 11, 4.5, 3.5, 2, 2, 3, 4, 15, 1.5),
  32: guitar(16, 22.5, 8, 6.5, 14.5, 6, 4.5, 2, 3, 4, 6, 20, 2),
};

// ---------------------------------------------------------------- STRUCK: tuned bars under a mallet
// four bars, long to short, on their two cords, a mallet (its head the pale felt) coming down across them
const struck = (n, w, gap, x0, bottom, len, less, mx, my, mr) => P => {
  for (let i = 0; i < n; ++i) P.rect(x0 + i * (w + gap), bottom - len + i * less, w, len - i * less, 'n');
  P.disc(mx, my, mr, 's');
  P.outline();
  return P;
};
const STRUCK = {
  12: P => P.bits(0, 0, ['............', '.####.......', '.#nn#.####..', '.#nn#.#ss#..', '.#nn#.#ss#..', '.#nn#.####..', '.#nn#.......', '.#nn####....', '.#nn#nn#....', '.#nn#nn#....', '.#######....', '............']),
  16: P => P.bits(0, 0, ['................', '................', '..####..........', '..#nn#..####....', '..#nn#.#ssss#...', '..#nn#.#ssss#...', '..#nn#.#ssss#...', '..#nn#..####....', '..#nn####.......', '..#nn#nn#.......', '..#nn#nn####....', '..#nn#nn#nn#....', '..#nn#nn#nn#....', '..#nn#nn#nn#....', '..##########....', '................']),
  24: struck(3, 4, 1, 4, 21, 17, 5, 16, 6, 3),
  32: struck(4, 4, 1, 6, 28, 23, 5, 21, 8, 4),
};

// ---------------------------------------------------------------- WILD: a loudhailer
// its flare to the right with a red rim, the grip under it
const wild = (x0, x1, cy, small, big, rim, gx, gw, grip) => P => {
  P.rect(gx, cy, gw, grip, 's');
  P.poly([[x0, cy - small], [x1, cy - big], [x1, cy + big], [x0, cy + small]], 'n');
  P.rect(x1, cy - big, rim, 2 * big, 'r');
  P.outline();
  return P;
};
const WILD = {
  12: wild(1, 9, 5, 1, 4, 2, 3, 2, 6),
  16: wild(2, 12, 7, 2, 5, 2, 4, 3, 7),
  24: wild(2, 19, 10, 3, 8, 3, 6, 4, 11),
  32: wild(3, 25, 14, 4, 11, 4, 8, 5, 15),
};

const KINDS = {
  PHYS: ['a row of organ pipes on their wind chest: a body blown, bowed or struck', PHYS],
  ADD: ['the drawbars of an organ, pulled out: partials added up', ADD],
  SPECTRA: ['a prism parting a beam into its colours: a sound held as its spectrum', SPECTRA],
  VECTOR: ['a joystick: four sources mixed by where it leans', VECTOR],
  SPLICE: ['a scope whose wave starts ragged and settles into a sine: a sampled attack on a synthesised sustain', {
    12: scope12(samp(splice, 10, 4.5, 2.5), 'A', 'b'), 16: scope16(samp(splice, 12, 5.5, 3), 'A', 'b'), 24: scope24(splice, 'A', 'b'), 32: scope32(splice, 'A', 'b') }],
  SHAPER: ['a scope showing an S-shaped transfer curve: a sine bent through it', {
    12: scope12(samp(shape, 10, 4.5, 2.5), 'O', 'y', true), 16: scope16(samp(shape, 12, 5.5, 3), 'O', 'y', true), 24: scope24(shape, 'O', 'y', true), 32: scope32(shape, 'O', 'y', true) }],
  FORMANT: ['a pair of open lips: formants, the mouth shaping a vowel', FORMANT],
  CHAOS: ['a double pendulum: two arms that never swing the same way twice', CHAOS],
  FM6: ['three stacks of two boxes: six operators, each modulating the one under it', FM6],
  FM4: ['two stacks of two boxes: four operators, each modulating the one under it', FM4],
  PIANO: ['a felt hammer rising to the strings: a grand piano, modelled', PIANO],
  WIND: ['a saxophone: a reed on a cone, blown', WIND],
  BRASS: ['a trumpet: a mouthpiece, three valves, a bell', BRASS],
  BUILT: ['a hammer on a string on a body: an instrument put together from parts', BUILT],
  GUITAR: ['a guitar standing up: strings plucked over a body, modelled', GUITAR],
  STRUCK: ['four tuned bars and a mallet: a struck keyboard, a bar or a bell, modelled', STRUCK],
  WILD: ['a loudhailer: people, birds, machines and strange bodies', WILD],
};
export const icons = {};
for (const [k, [is, d]] of Object.entries(KINDS)) icons['T_' + k] = { is, 32: d[32], 24: d[24], 16: d[16], 12: d[12] };
