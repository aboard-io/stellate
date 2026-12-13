// The operator kinds, at 32 (the operator cards), 16 and 12 (menus, lists, buttons), each size drawn for itself.
// Each is the thing that makes the sound. Three of them are a screen showing a wave, the same screen at every size
// (black glass, the wave in its colour, the case's strip of controls under it): OSC a sine on a grey scope, PD the
// sine bent on a magenta one, TABLE a stack of such screens, front to back. FM a transistor radio, PLUCK a guitar,
// SAMPLE a cassette, VOICE a singer in profile (hair swept back, mouth open, a note going out), MANGLE the laundry
// mangle of the MANGLE page (its 12 and 16 are the page's; 32 drawn for the card), DRUM a snare and its sticks, OFF
// an empty wall socket.
import { sin, pd } from '../pen.mjs';

// a hand-placed bitmap: rows of the size, every pixel decided
const bm = rows => P => { if (rows.length !== P.h || rows.some(r => r.length !== P.w)) throw new Error('bitmap not ' + P.w + 'x' + P.h); return P.bits(0, 0, rows); };
// a wave, one pixel wide, a column per x from x0, joined up (a step of more than one pixel fills the column between)
const wave = (P, x0, ys, ch) => { let py = null; ys.forEach((y, i) => { const x = x0 + i; if (py == null || Math.abs(y - py) <= 1) P.px(x, y, ch); else { const a = y > py ? py + 1 : y, b = y > py ? y : py - 1; P.rect(x, a, 1, b - a + 1, ch); } py = y; }); return P; };
// the same, two pixels thick (for 32)
const wave2 = (P, x0, ys, ch) => { wave(P, x0, ys, ch); return wave(P, x0, ys.map(y => y + 1), ch); };
// a wave function sampled across w columns, centred on yc, amp pixels up and down
const samp = (fn, w, yc, amp) => Array.from({ length: w }, (_, i) => Math.round(yc - fn((i + 0.5) / w) * amp));

// ---------------------------------------------------------------- 12
const OPS12 = {
  MANGLE: 'pMangle@12',
  // a scope: a sine on the black glass, the grey strip of controls under it, its lamp
  OSC: bm([
    '............',
    '############',
    '#KKKKKKKKKK#',
    '#KKAAKKKKKK#',
    '#KAKKAKKKKK#',
    '#KKKKKAKKAK#',
    '#KKKKKKAAKK#',
    '#KKKKKKKKKK#',
    '############',
    '#mmmmmmmmEm#',
    '#mmmmmmmmmm#',
    '############']),
  // the same scope, the sine bent (a fast rise, a long fall), the case magenta
  PD: bm([
    '............',
    '############',
    '#KKKKKKKKKK#',
    '#KKFFKKKKKK#',
    '#KFKKFKKKKK#',
    '#KFKKKFKKKK#',
    '#FKKKKKFFFK#',
    '#KKKKKKKKKK#',
    '############',
    '#qqqqqqqqEq#',
    '#qqqqqqqqqq#',
    '############']),
  // three of the screens stacked, front to back, a wave on each
  TABLE: bm([
    '....########',
    '....#KKKKKK#',
    '....#KXXKKX#',
    '..########K#',
    '..#KKKKKK#X#',
    '..#KXXKKX###',
    '########K#..',
    '#KKKKKK#X#..',
    '#KXXKKK###..',
    '#XKKXKKX#...',
    '#KKKKXXK#...',
    '#########...']),
  // a transistor radio: its aerial, the grille, the dial and its needle
  FM: bm([
    '..........#.',
    '.........#..',
    '........#...',
    '############',
    '#ooooooWWEW#',
    '#ooooooWWEW#',
    '#KKKKKooooo#',
    '#GGGGGooooo#',
    '#KKKKKooooo#',
    '#GGGGGooooo#',
    '############',
    '............']),
  // an acoustic guitar lying on the slant: the body low on the left, the neck up to the right
  PLUCK: P => P.disc(4, 8, 3, 'n').disc(6, 6, 2, 'n').line(7, 4, 9, 2, 'B', 2).rect(9, 1, 2, 2, 'B').outline().rect(3, 7, 2, 2, 'K'),
  // a cassette: its label and stripe, the window with the two hubs, the head opening below
  SAMPLE: bm([
    '............',
    '############',
    '#WWWWWWWWWW#',
    '#OOOOOOOOOO#',
    '#WWKKKKKKWW#',
    '#WWKWKKWKWW#',
    '#WWKKKKKKWW#',
    '#WWWWWWWWWW#',
    '#dddddddddd#',
    '#dddKKKKddd#',
    '#dddKKKKddd#',
    '############']),
  // a head in profile, facing right, singing: the mouth open, the sound going out
  VOICE: P => P.bits(1, 1, [' nnnn   ', 'nnnnss  ', 'nnnssss ', 'nnnsssss', 'nnnssss ', 'nnnsss  ', ' nnssss ', '  ssss  ', '  sss   ', '  sss   ']).outline()
    .px(6, 3, 'K').px(7, 6, 'R').rect(9, 6, 2, 2, 'K').rect(11, 1, 1, 7, '#'),
  // a snare drum, its head on top, two sticks over it
  DRUM: bm([
    '............',
    '.B........B.',
    '..B......B..',
    '...B....B...',
    '.##########.',
    '#wwwwwwwwww#',
    '#wwwwwwwwww#',
    '############',
    '#rrSrrrrSrr#',
    '#rrSrrrrSrr#',
    '#rrSrrrrSrr#',
    '.##########.']),
  // an empty wall socket
  OFF: bm([
    '.##########.',
    '#wwwwwwwwww#',
    '#www####www#',
    '#ww#mmmm#ww#',
    '#w#mmmmmm#w#',
    '#w#m#mm#m#w#',
    '#w#m#mm#m#w#',
    '#w#mmmmmm#w#',
    '#ww#mmmm#ww#',
    '#www####www#',
    '#wwwwwwwwww#',
    '.##########.']),
};

// ---------------------------------------------------------------- 16
const scope16 = (ys, wch, mat) => P => {
  P.rect(1, 1, 14, 14, '#').rect(2, 2, 12, 8, 'K').rect(2, 11, 12, 3, mat);
  wave(P, 2, ys, wch);
  return P.px(12, 12, 'E');
};
const card16 = (P, x, y, ys) => { P.rect(x, y, 10, 7, '#').rect(x + 1, y + 1, 8, 5, 'K'); return wave(P, x + 1, ys, 'X'); };
const OPS16 = {
  MANGLE: 'pMangle@16',
  OSC: scope16(samp(sin, 12, 5.5, 2.5), 'A', 'm'),
  PD: scope16([6, 4, 3, 3, 4, 4, 5, 6, 7, 8, 8, 7], 'F', 'q'),
  TABLE: P => { card16(P, 5, 1, [4, 3, 3, 4, 5, 5, 4, 3]); card16(P, 3, 4, [7, 6, 6, 7, 8, 8, 7, 6]); return card16(P, 1, 7, [10, 9, 9, 10, 11, 11, 10, 9]); },
  FM: bm([
    '................',
    '.............#..',
    '............#...',
    '...........#....',
    '.##############.',
    '.#oooooooooooo#.',
    '.#oooooooooooo#.',
    '.#KKKKKooooooo#.',
    '.#GGGGGoWWEWWo#.',
    '.#KKKKKoWWEWWo#.',
    '.#GGGGGooooooo#.',
    '.#KKKKKoo##ooo#.',
    '.#GGGGGoo##ooo#.',
    '.#oooooooooooo#.',
    '.##############.',
    '................']),
  PLUCK: P => P.disc(6, 10, 4, 'n').disc(9, 7, 2.5, 'n').line(10, 5, 12, 3, 'B', 2).rect(12, 2, 2, 2, 'B').outline().line(5, 11, 12, 4, 'S').disc(6, 10, 1, 'K').rect(3, 12, 2, 1, 'K'),
  SAMPLE: bm([
    '................',
    '................',
    '.##############.',
    '.#WWWWWWWWWWWW#.',
    '.#OOOOOOOOOOOO#.',
    '.#WWKKKKKKKKWW#.',
    '.#WWKWWKKWWKWW#.',
    '.#WWKWWKKWWKWW#.',
    '.#WWKKKKKKKKWW#.',
    '.#WWWWWWWWWWWW#.',
    '.#dddddddddddd#.',
    '.#ddddKKKKdddd#.',
    '.#ddddKKKKdddd#.',
    '.##############.',
    '................',
    '................']),
  VOICE: P => P.bits(2, 2, ['  nnnn   ', ' nnnnnn  ', 'nnnnssss ', 'nnnsssss ', 'nnnssssss', 'nnnsssss ', 'nnnsss   ', 'nnnsssss ', ' nnssss  ', '  sssss  ', '  sss    ', '  sss    ']).outline()
    .px(8, 5, 'K').px(8, 8, 'R').rect(11, 9, 2, 2, 'K').rect(13, 3, 1, 8, '#').px(14, 4, '#'),
  DRUM: bm([
    '................',
    '..B..........B..',
    '...B........B...',
    '....B......B....',
    '.....B....B.....',
    '..############..',
    '.#wwwwwwwwwwww#.',
    '.#wwwwwwwwwwww#.',
    '.##############.',
    '.#rrSrrrrrrSrr#.',
    '.#rrSrrrrrrSrr#.',
    '.#rrSrrrrrrSrr#.',
    '.#rrSrrrrrrSrr#.',
    '.#rrSrrrrrrSrr#.',
    '..############..',
    '................']),
  OFF: bm([
    '................',
    '..############..',
    '.#wwwwwwwwwwww#.',
    '.#wwww####wwww#.',
    '.#www#mmmm#www#.',
    '.#ww#mmmmmm#ww#.',
    '.#w#mmmmmmmm#w#.',
    '.#w#mm#mm#mm#w#.',
    '.#w#mm#mm#mm#w#.',
    '.#w#mmmmmmmm#w#.',
    '.#ww#mmmmmm#ww#.',
    '.#www#mmmm#www#.',
    '.#wwww####wwww#.',
    '.#wwwwwwwwwwww#.',
    '..############..',
    '................']),
};

// ---------------------------------------------------------------- 32 (two pixels clear all round)
const scope32 = (fn, wch, mat, glass = 'K') => P => {
  P.rect(3, 4, 26, 20, mat).rect(6, 25, 4, 3, 'd').rect(22, 25, 4, 3, 'd').outline();
  P.rect(5, 6, 16, 16, '#').rect(6, 7, 14, 14, glass);
  for (let y = 9; y < 21; y += 4) for (let x = 8; x < 20; x += 4) P.px(x, y, 'T');
  wave2(P, 6, samp(fn, 14, 13, 4.5), wch);
  P.disc(25, 10, 2.5, 'd').disc(25, 17, 2.5, 'd').keyline('d');
  return P.rect(23, 21, 4, 1, 'G').px(24, 9, 'W').px(24, 16, 'W');
};
const card32 = (P, x, y, fn) => { P.rect(x, y, 18, 12, '#').rect(x + 1, y + 1, 16, 10, 'K'); return wave2(P, x + 1, samp(fn, 16, y + 5, 3), 'X'); };
const OPS32 = {
  // the laundry mangle of the MANGLE page, for the card: two rollers on the frame, the crank, the sheet of notes out
  MANGLE: P => P.rect(3, 3, 2, 22, 'n').rect(23, 3, 2, 22, 'n').rect(5, 4, 18, 5, 'w').rect(5, 10, 18, 5, 'w').rect(25, 5, 3, 2, 'm').rect(26, 7, 2, 6, 'm').rect(26, 13, 2, 3, 'r')
    .rect(8, 16, 12, 12, 'W').outline().rect(9, 23, 3, 2, 'K').rect(11, 20, 1, 3, 'K').rect(15, 22, 3, 2, 'K').rect(17, 19, 1, 3, 'K').rect(11, 19, 7, 1, 'K'),
  OSC: scope32(sin, 'A', 'm'),
  PD: scope32(pd, 'F', 'q'),
  TABLE: P => { card32(P, 12, 2, p => 1 - 2 * p); card32(P, 7, 9, p => (p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4)); return card32(P, 2, 17, sin); },
  // a transistor radio
  FM: P => {
    P.line(23, 9, 27, 4, 'S', 2);
    P.rect(3, 10, 26, 18, 'o').outline();
    P.rect(5, 12, 11, 14, 'K'); for (let y = 13; y < 26; y += 2) P.rect(5, y, 11, 1, 'G');
    P.rect(18, 12, 9, 6, '#').rect(19, 13, 7, 4, 'W'); wave(P, 19, samp(sin, 7, 15, 1.5), 'K'); P.rect(22, 13, 1, 4, 'E');
    P.disc(20, 23, 2, 'm').disc(25, 23, 2, 'm').keyline('m');
    return P;
  },
  // an acoustic guitar lying on the slant, its strings, the sound hole and the bridge
  PLUCK: P => {
    P.disc(11, 20, 8, 'n').disc(18, 14, 6, 'n').line(21, 10, 25, 6, 'B', 3).rect(24, 3, 5, 5, 'B').outline();
    P.line(9, 22, 26, 5, 'S').line(10, 22, 27, 5, 'S').line(9, 23, 26, 6, 'S');
    P.disc(15, 17, 2.5, 'K');
    return P.rect(7, 22, 3, 3, 'K').pxs([[25, 3], [28, 4], [24, 6], [27, 7]], 'W');
  },
  // a cassette
  SAMPLE: P => {
    P.rect(3, 5, 26, 22, 'd').outline();
    P.rect(5, 7, 22, 12, 'W').rect(5, 8, 22, 2, 'O').rect(9, 12, 14, 6, '#').rect(10, 13, 12, 4, 'K');
    P.disc(12, 15, 2, 'W').disc(20, 15, 2, 'W').px(11, 14, 'K').px(19, 14, 'K').rect(14, 14, 4, 2, 'B');
    P.rect(9, 21, 14, 6, '#').rect(10, 22, 12, 5, 'm').rect(12, 24, 2, 2, 'K').rect(18, 24, 2, 2, 'K');
    return P.px(4, 6, 'S').px(27, 6, 'S').px(4, 25, 'S').px(27, 25, 'S');
  },
  // a head in profile, facing right, singing: the eye, the ear, the open mouth, the sound going out
  VOICE: P => {
    P.ell(12, 13, 9, 9, 'n').ell(15, 15, 7, 9, 's').poly([[20, 11], [24, 16], [20, 17]], 's').rect(10, 22, 7, 6, 's').rect(4, 13, 5, 10, 'n');
    P.rect(19, 19, 4, 2, '.');
    P.outline().keyline('n');
    P.rect(18, 11, 2, 2, 'K').rect(19, 19, 3, 2, 'R').px(17, 6, '#');
    return P.rect(26, 15, 3, 3, 'K').rect(29, 4, 1, 13, '#').rect(28, 5, 1, 1, '#');
  },
  // a snare drum and its sticks
  DRUM: P => {
    P.rect(3, 13, 26, 13, 'r').ell(16, 12, 13, 3, 'w').ell(16, 26, 13, 2, 'r');
    P.line(6, 3, 14, 11, 'B', 2).line(25, 3, 17, 11, 'B', 2);
    P.outline().ell(16, 12, 13, 3, 'w').keyline('w');
    for (const x of [7, 12, 20, 25]) P.rect(x, 17, 1, 8, 'S');
    return P.rect(4, 17, 24, 1, 'S');
  },
  // an empty wall socket
  OFF: P => {
    P.rect(4, 3, 24, 26, 'w').outline();
    P.disc(16, 16, 8, 'm').ring(16, 16, 9, 1, '#');
    return P.rect(12, 13, 2, 6, '#').rect(18, 13, 2, 6, '#').rect(15, 21, 2, 2, '#').px(16, 5, 'G').px(16, 26, 'G');
  },
};

// oOSC at 24, for the INIT grid's big buttons
const OSC24 = P => {
  P.rect(2, 3, 20, 13, 'K').rect(2, 17, 20, 3, 'm').outline().rect(2, 16, 20, 1, '#').rect(1, 20, 22, 1, '#');
  for (let y = 5; y < 16; y += 4) for (let x = 4; x < 22; x += 4) P.px(x, y, 'T');
  wave(P, 3, samp(sin, 18, 9, 3.5), 'A');
  return P.rect(4, 17, 2, 2, '#').rect(8, 17, 2, 2, '#').rect(18, 18, 2, 1, 'E');
};

// the operator kinds at 24 (LO-RES at two dots a pixel draws the 12s from these, one dot a pixel)
const scope24 = (fn, wch, mat) => P => {
  P.rect(2, 3, 20, 13, 'K').rect(2, 17, 20, 3, mat).outline().rect(2, 16, 20, 1, '#').rect(1, 20, 22, 1, '#');
  for (let y = 5; y < 16; y += 4) for (let x = 4; x < 22; x += 4) P.px(x, y, 'T');
  wave(P, 3, samp(fn, 18, 9, 3.5), wch);
  return P.rect(4, 17, 2, 2, '#').rect(8, 17, 2, 2, '#').rect(18, 18, 2, 1, 'E');
};
const card24 = (P, x, y, fn) => { P.rect(x, y, 14, 9, '#').rect(x + 1, y + 1, 12, 7, 'K'); return wave(P, x + 1, samp(fn, 12, y + 4, 2), 'X'); };
const OPS24 = {
  MANGLE: 'pMangle@24',
  PD: scope24(pd, 'F', 'q'),
  TABLE: P => { card24(P, 8, 1, p => 1 - 2 * p); card24(P, 5, 7, p => (p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4)); return card24(P, 2, 13, sin); },
  FM: P => {
    P.rect(2, 7, 20, 14, 'o').outline().line(16, 6, 20, 2, '#').rect(20, 1, 2, 1, '#');
    P.rect(4, 9, 8, 10, 'K'); for (let y = 10; y < 19; y += 2) P.rect(4, y, 8, 1, 'G');
    P.rect(14, 9, 6, 5, '#').rect(15, 10, 4, 3, 'W').rect(17, 10, 1, 3, 'E');
    return P.rect(14, 16, 2, 2, 'm').rect(18, 16, 2, 2, 'm').keyline('m');
  },
  PLUCK: P => {
    P.disc(8, 15, 6, 'n').disc(13, 10, 4, 'n').line(15, 8, 18, 5, 'B', 2).rect(18, 2, 4, 3, 'B').outline();
    P.line(6, 17, 19, 4, 'S').disc(11, 12, 1.5, 'K');
    return P.rect(5, 16, 2, 2, 'K').pxs([[18, 2], [21, 4]], 'W');
  },
  SAMPLE: P => {
    P.rect(2, 4, 20, 16, 'd').outline();
    P.rect(4, 6, 16, 8, 'W').rect(4, 7, 16, 1, 'O').rect(7, 9, 10, 4, '#').rect(8, 10, 8, 2, 'K').rect(9, 10, 2, 2, 'W').rect(13, 10, 2, 2, 'W');
    P.rect(7, 16, 10, 4, '#').rect(8, 17, 8, 3, 'S').rect(9, 18, 1, 1, 'K').rect(14, 18, 1, 1, 'K');
    return P;
  },
  VOICE: P => {
    P.ell(9, 10, 7, 7, 'n').ell(12, 11, 5, 7, 's').poly([[15, 8], [18, 12], [15, 13]], 's').rect(8, 16, 5, 5, 's').rect(3, 10, 4, 8, 'n');
    P.rect(14, 14, 3, 2, '.');
    P.outline().keyline('n');
    P.rect(13, 8, 2, 1, 'K').rect(14, 14, 2, 2, 'R');
    return P.rect(19, 13, 3, 2, 'K').rect(22, 4, 1, 11, '#');
  },
  DRUM: P => {
    P.rect(2, 10, 20, 9, 'r').ell(12, 9, 10, 2.5, 'w').ell(12, 19, 10, 1.5, 'r');
    P.line(3, 2, 10, 9, 'B', 2).line(20, 2, 13, 9, 'B', 2);
    P.outline().ell(12, 9, 10, 2.5, 'w').keyline('w');
    for (const x of [6, 10, 14, 18]) P.rect(x, 13, 1, 6, 'S');
    return P.rect(3, 13, 18, 1, 'S').shift(0, 1);
  },
  OFF: P => {
    P.rect(4, 2, 16, 20, 'w').outline();
    P.disc(12, 12, 6, 'm').ring(12, 12, 7, 1, '#');
    return P.rect(9, 10, 2, 4, '#').rect(13, 10, 2, 4, '#').rect(11, 15, 2, 2, '#').px(12, 3, 'G').px(12, 20, 'G');
  },
};

const IS = {
  OSC: 'a scope showing a sine: the oscillator', FM: 'a transistor radio: FM, one wave bending another',
  TABLE: 'a stack of screens, each with its wave, front to back: the wavetable', PD: 'a scope with its sine bent: phase distortion',
  PLUCK: 'an acoustic guitar: a plucked string', SAMPLE: 'a cassette: a recording', VOICE: 'a singer in profile, hair swept back, mouth open on a note',
  MANGLE: 'a laundry mangle: the notes fed through its rollers come out changed', DRUM: 'a snare drum and its sticks', OFF: 'an empty socket: nothing plugged in',
};
export const icons = {};
for (const k of Object.keys(OPS32)) {
  icons['o' + k] = { is: IS[k] + ' (small)', 12: OPS12[k] };
  icons['T_' + k] = { is: IS[k], 32: OPS32[k], 16: OPS16[k], 12: 'o' + k };
}
icons.oOSC[16] = 'T_OSC@16'; icons.oOSC[24] = OSC24;
for (const k of Object.keys(OPS32)) { if (OPS24[k]) icons['o' + k][24] = OPS24[k]; if (icons['o' + k][24]) icons['T_' + k][24] = 'o' + k + '@24'; }
icons['fx:OFF'] = { is: 'an empty socket: no effect', 32: 'T_OFF', 16: 'T_OFF', 12: 'oOFF',
  24: p => p.rect(3,3,18,18,'w').outline().disc(12,12,7,'#').disc(12,12,6,'m')
    .rect(8,10,2,4,'#').rect(14,10,2,4,'#') };
