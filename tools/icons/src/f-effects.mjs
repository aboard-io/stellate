import { addTouchSizes } from "../effects24.mjs";
// The effects, sixteen pixels (the send slots and the inserts' menus: one pixel clear all round) and twelve (the
// inserts on a mixer strip), each size drawn for itself on whole pixels: a level-crossing barrier (TRANCE GATE), a
// cleaver (CHOPPER), a funnel (FILTER), a flame (DRIVE), a wave in blocks (CRUSHER), two speakers and the sound
// between them (AUTOPAN), a concert hall, a steel plate on springs, a room with a door, a fence (GATED), repeats
// dying away (ECHO), a bat and ball (PING-PONG), three singers (ENSEMBLE), a comb (FLANGER), a swirl (PHASER), two
// tape reels (TAPE ECHO), a sparkle (SHIMMER), a spring between two plates (COMPRESSOR), the sharp attack of a hit
// (TRANSIENT), a garden gate shut, its latch (NOISE GATE).

// a four-pointed star centred on (c, c): the pixels where (|dx| + 1/2)(|dy| + 1/2) <= k
const star = (P, c, k, ch) => { for (let y = 0; y < P.h; ++y) for (let x = 0; x < P.w; ++x) if ((Math.abs(x + 0.5 - c) + 0.5) * (Math.abs(y + 0.5 - c) + 0.5) <= k) P.px(x, y, ch); return P; };

const FX = {
  // a level-crossing barrier: its post, its lamp, its striped arm across
  'TRANCE GATE': P => P.rect(2, 2, 2, 2, 'r').rect(2, 5, 2, 7, 'd').rect(2, 12, 4, 2, 'd').rect(4, 6, 10, 3, 'W').outline()
    .rect(6, 6, 2, 3, 'E').rect(10, 6, 2, 3, 'E'),
  // a cleaver: its blade (a hole to hang it by, its edge bright) and its wooden handle
  CHOPPER: P => P.rect(2, 3, 8, 9, 'm').rect(10, 5, 4, 3, 'n').outline().rect(7, 5, 1, 1, '#').rect(3, 11, 7, 1, 'W'),
  // a funnel, its rim, a drop falling from its spout
  FILTER: P => { P.rect(2, 2, 12, 2, 'o'); for (let j = 0; j < 5; ++j) P.rect(3 + j, 4 + j, 10 - 2 * j, 1, 'o'); return P.rect(7, 9, 2, 2, 'o').outline().rect(2, 2, 12, 1, 'B').rect(7, 13, 2, 1, 'A'); },
  // a flame: red outside, yellow at its heart
  DRIVE: P => P.bits(2, 2, [
    '.....rr.....',
    '.....rr.....',
    '....rrr..r..',
    '..r.rrr.rr..',
    '.rr.rrrrrr..',
    '.rrrrrrrrrr.',
    '.rrrrryrrrr.',
    'rrrrryyyrrrr',
    'rrrryyyyyrrr',
    'rrrryyyyyrrr',
    '.rrryyyyyrr.',
    '..rrrrrrrr..']).outline(),
  // a wave sampled as a few blocks either side of its line: fewer bits
  CRUSHER: P => steps(P.rect(2, 2, 12, 12, 'K').outline(), 3, 2, [8, 6, 5, 5, 7, 10, 11, 11, 9, 8], 'V'),
  // two speakers and a two-way arrow over them: the sound moving between them
  AUTOPAN: P => P.bits(2, 2, [
    '..b......b..',
    '.bb......bb.',
    'bbbbbbbbbbbb',
    'bbbbbbbbbbbb',
    '.bb......bb.',
    '..b......b..']).rect(2, 10, 4, 4, 'S').rect(10, 10, 4, 4, 'S').outline().rect(3, 11, 2, 2, 'K').rect(11, 11, 2, 2, 'K'),
  // a concert hall: its pediment, its columns, its steps
  HALL: P => P.bits(2, 2, [
    '.....ww.....',
    '...wwwwww...',
    '.wwwwwwwwww.',
    'wwwwwwwwwwww',
    '............',
    'ww.ww..ww.ww',
    'ww.ww..ww.ww',
    'ww.ww..ww.ww',
    'ww.ww..ww.ww',
    '............',
    'wwwwwwwwwwww',
    'wwwwwwwwwwww']).outline(),
  // a steel plate hung on two springs, ringing
  PLATE: P => P.rect(2, 7, 12, 6, 'm').outline().pxs([[4, 1], [5, 2], [4, 3], [5, 4], [4, 5], [11, 1], [10, 2], [11, 3], [10, 4], [11, 5]], '#'),
  // a room: its yellow walls, its wooden floor, a door in the back wall
  ROOM: P => P.rect(2, 2, 12, 8, 'y').rect(2, 10, 12, 4, 'n').outline().rect(6, 4, 4, 6, 'B').rect(8, 7, 1, 1, 'J'),
  // a fence: four posts and two rails (the reverb cut short)
  GATED: P => { for (const x of [2, 5, 8, 11]) P.rect(x, 2, 2, 12, 'n'); return P.rect(2, 5, 11, 2, 'n').rect(2, 10, 11, 2, 'n').outline(); },
  // repeats, each lower than the last
  ECHO: P => { [11, 8, 5, 3].forEach((h, i) => P.rect(2 + i * 3, 14 - h, 2, h, 'c')); return P.outline(); },
  // a bat and its ball
  'PING-PONG': P => P.disc(7, 7, 5, 'r').rect(6, 12, 2, 2, 'n').outline().rect(12, 2, 2, 2, 'W').outline(),
  // three singers, the middle one in front: a chorus
  ENSEMBLE: P => P.bits(2, 2, [
    'sss......sss',
    'sss......sss',
    'sss.ssss.sss',
    '....ssss....',
    'rrr.ssss.bbb',
    'rrr.ssss.bbb',
    'rrr......bbb',
    'rrr.gggg.bbb',
    'rrr.gggg.bbb',
    'rrr.gggg.bbb',
    'rrr.gggg.bbb',
    'rrr.gggg.bbb']).outline(),
  // a comb
  FLANGER: P => { P.rect(2, 2, 11, 3, 'y'); for (const x of [2, 5, 8, 11]) P.rect(x, 5, 2, 8, 'y'); return P.outline(); },
  // a swirl, square cut, winding in
  PHASER: P => P.bits(2, 2, [
    'qqqqqqqqqqqq',
    'qqqqqqqqqqqq',
    '..........qq',
    'qqqqqqqqq.qq',
    'qqqqqqqqq.qq',
    'qq.....qq.qq',
    'qq.qq..qq.qq',
    'qq.qqqqqq.qq',
    'qq.qqqqqq.qq',
    'qq........qq',
    'qqqqqqqqqqqq',
    'qqqqqqqqqqqq']).outline(),
  // two tape reels on a deck, the tape between them past the head
  // a reel, the brown tape wound on it round its hub
  'TAPE ECHO': P => P.disc(8, 8, 6, 'm').outline().disc(8, 8, 4, 'B').rect(7, 7, 2, 2, 'S'),
  // a sparkle
  SHIMMER: P => star(P, 8, 6, 'y').outline().rect(2, 2, 1, 1, 'A').rect(13, 13, 1, 1, 'A'),
  // a spring squeezed between two plates
  COMPRESSOR: P => P.rect(2, 2, 12, 2, 'd').rect(2, 12, 12, 2, 'd').outline()
    .line(3, 10, 5, 6, '#').line(5, 6, 7, 10, '#').line(7, 10, 9, 6, '#').line(9, 6, 11, 10, '#').line(11, 10, 12, 8, '#'),
  // on a screen, the envelope of a hit: up at once, a sharp peak, falling away
  TRANSIENT: P => P.rect(2, 2, 12, 12, 'k').outline().rect(4, 5, 2, 8, 'T').rect(6, 8, 2, 5, 'T').rect(8, 10, 5, 3, 'T')
    .pxs([[4, 11], [4, 10], [4, 9], [4, 8], [4, 7], [4, 6], [4, 5], [4, 4], [5, 4], [5, 5], [5, 6], [6, 7], [6, 8], [7, 8], [7, 9], [8, 9], [9, 9], [9, 10], [10, 10], [11, 10], [12, 10]], 'A'),
  // a garden gate between its two posts, shut, its latch: kept shut to the hiss, opened by a strong sound
  'NOISE GATE': P => P.rect(2, 2, 2, 12, 'd').rect(12, 2, 2, 12, 'd').rect(4, 4, 8, 2, 'm').rect(4, 10, 8, 2, 'm').rect(7, 4, 2, 8, 'm').outline().rect(10, 7, 2, 2, 'y'),
};
const IS = {
  'TRANCE GATE': 'a level-crossing barrier: the sound let through, then stopped, in time', CHOPPER: 'a cleaver: chops the sound', FILTER: 'a funnel: lets some through', DRIVE: 'a flame: hot, driven',
  CRUSHER: 'a wave cut into stairs on a screen: fewer bits, a lower rate', AUTOPAN: 'two speakers and a two-way arrow over them: the sound moving between them', HALL: 'a concert hall', PLATE: 'a steel plate on springs, ringing',
  ROOM: 'a room with a door', GATED: 'a fence: the reverb cut short', ECHO: 'repeats, dying away', 'PING-PONG': 'a bat and its ball: left, right',
  ENSEMBLE: 'three singers: a chorus', FLANGER: 'a comb', PHASER: 'a swirl', 'TAPE ECHO': 'a reel of tape, the tape wound on it', SHIMMER: 'a sparkle',
  COMPRESSOR: 'a spring squeezed between two plates: the compressor', TRANSIENT: 'the envelope of a hit on a screen, a sharp peak then falling away: the transient shaper',
  'NOISE GATE': 'a garden gate shut between its posts, its latch: the noise gate, shut to the hiss, opened by the sound',
};
// every effect again at twelve, drawn for twelve: the strips, the menus, the pickers
const FX12 = {
  'TRANCE GATE': P => P.rect(1, 1, 2, 2, 'r').rect(1, 4, 2, 5, 'd').rect(1, 9, 4, 2, 'd').rect(3, 3, 8, 3, 'W').outline().rect(5, 3, 2, 3, 'E').rect(9, 3, 2, 3, 'E'),
  CHOPPER: P => P.rect(1, 2, 6, 7, 'm').rect(7, 3, 4, 3, 'n').outline().rect(5, 3, 1, 1, '#').rect(2, 8, 5, 1, 'W'),
  FILTER: P => { P.rect(1, 1, 10, 2, 'o'); for (let j = 0; j < 4; ++j) P.rect(2 + j, 3 + j, 8 - 2 * j, 1, 'o'); return P.rect(5, 7, 2, 1, 'o').outline().rect(1, 1, 10, 1, 'B').rect(5, 10, 2, 1, 'A'); },
  DRIVE: P => P.bits(1, 1, [
    '....rr....',
    '....rr.r..',
    '..r.rrrr..',
    '.rrrrrrrr.',
    '.rrrryrrr.',
    'rrrryyyrrr',
    'rrryyyyyrr',
    'rrryyyyyrr',
    '.rryyyyyr.',
    '..rrrrrr..']).outline(),
  CRUSHER: P => steps(P.rect(1, 1, 10, 10, 'K').outline(), 2, 2, [5, 3, 3, 6, 8, 8, 6, 5], 'V'),
  AUTOPAN: P => P.bits(1, 1, [
    '.b......b.',
    'bbbbbbbbbb',
    'bbbbbbbbbb',
    '.b......b.']).rect(1, 7, 3, 4, 'S').rect(8, 7, 3, 4, 'S').outline().rect(2, 8, 1, 2, 'K').rect(9, 8, 1, 2, 'K'),
  HALL: P => P.bits(1, 1, [
    '....ww....',
    '..wwwwww..',
    'wwwwwwwwww',
    '..........',
    'ww..ww..ww',
    'ww..ww..ww',
    'ww..ww..ww',
    '..........',
    'wwwwwwwwww',
    'wwwwwwwwww']).outline(),
  PLATE: P => P.rect(1, 5, 10, 5, 'm').outline().pxs([[3, 0], [4, 1], [3, 2], [4, 3], [8, 0], [7, 1], [8, 2], [7, 3]], '#'),
  ROOM: P => P.rect(1, 1, 10, 6, 'y').rect(1, 7, 10, 4, 'n').outline().rect(4, 3, 4, 4, 'B').rect(6, 5, 1, 1, 'J'),
  GATED: P => { for (const x of [2, 5, 8]) P.rect(x, 1, 2, 10, 'n'); return P.rect(2, 3, 8, 2, 'n').rect(2, 7, 8, 2, 'n').outline(); },
  ECHO: P => { [9, 6, 3].forEach((h, i) => P.rect(2 + i * 3, 11 - h, 2, h, 'c')); return P.outline(); },
  'PING-PONG': P => P.disc(5, 5, 4, 'r').rect(4, 9, 2, 2, 'n').outline().rect(9, 1, 2, 2, 'W').outline(),
  ENSEMBLE: P => P.bits(1, 1, [
    'ss......ss',
    'ss......ss',
    '...ssss...',
    'rr.ssss.bb',
    'rr.ssss.bb',
    'rr......bb',
    'rr.gggg.bb',
    'rr.gggg.bb',
    'rr.gggg.bb',
    'rr.gggg.bb']).outline(),
  FLANGER: P => { P.rect(2, 1, 8, 3, 'y'); for (const x of [2, 5, 8]) P.rect(x, 4, 2, 6, 'y'); return P.outline(); },
  PHASER: P => P.bits(1, 1, [
    'qqqqqqqqqq',
    'qqqqqqqqqq',
    '........qq',
    'qqqqqqq.qq',
    'qqqqqqq.qq',
    'qq...qq.qq',
    'qq.qqqq.qq',
    'qq......qq',
    'qqqqqqqqqq',
    'qqqqqqqqqq']).outline(),
  'TAPE ECHO': P => P.disc(6, 6, 5, 'm').outline().disc(6, 6, 3, 'B').rect(5, 5, 2, 2, 'S'),
  SHIMMER: P => star(P, 6, 5, 'y').outline().rect(1, 1, 1, 1, 'A').rect(10, 10, 1, 1, 'A'),
  COMPRESSOR: P => P.rect(1, 1, 10, 2, 'd').rect(1, 9, 10, 2, 'd').outline().line(2, 7, 3, 4, '#').line(3, 4, 5, 7, '#').line(5, 7, 7, 4, '#').line(7, 4, 9, 7, '#'),
  TRANSIENT: P => P.rect(1, 1, 10, 10, 'k').outline().rect(3, 4, 2, 6, 'T').rect(5, 7, 5, 3, 'T')
    .pxs([[3, 9], [3, 8], [3, 7], [3, 6], [3, 5], [3, 4], [3, 3], [4, 3], [4, 4], [4, 5], [5, 6], [5, 7], [6, 7], [7, 8], [8, 8], [9, 8]], 'A'),
  'NOISE GATE': P => P.rect(1, 1, 2, 10, 'd').rect(9, 1, 2, 10, 'd').rect(3, 3, 6, 2, 'm').rect(3, 7, 6, 2, 'm').rect(5, 3, 2, 6, 'm').outline().rect(7, 5, 2, 2, 'y'),
};
// at twenty-four, drawn for it: LO-RES's two dots a pixel (SAMPLE's CHOP, section 31)
const FX24 = {
  CHOPPER: P => P.rect(3, 5, 13, 14, 'm').rect(16, 9, 5, 5, 'n').outline().rect(11, 8, 2, 2, '#').rect(4, 17, 11, 2, 'W'),
};
// rules the lint is told to let pass, and why
const LINT = {};
// a wave held in steps: one level per pair of columns, the risers joining them
const steps = (P, x0, w, ys, ch) => { let py = null; ys.forEach((y, i) => { if (i % w === 0) { if (py != null) P.rect(x0 + i, Math.min(py, y), 1, Math.abs(py - y) + 1, ch); py = y; } P.rect(x0 + i, py, 1, 1, ch); }); return P; };
export const icons = {};
for (const [k, f] of Object.entries(FX)) icons['fx:' + k] = Object.assign({ is: IS[k] || k, 16: f }, FX12[k] ? { 12: FX12[k] } : {}, FX24[k] ? { 24: FX24[k] } : {}, LINT[k] ? { lint: LINT[k] } : {});

addTouchSizes(icons);
