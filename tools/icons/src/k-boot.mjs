// The start-up screen (ui/os/hires/boot.js, spec 13.8): the machine's parts as they come online, and the extensions. Each
// size is drawn for itself on its own grid (house style, tools/icons/pen.mjs): the parts at 12 (a LO-RES line and a
// menu) and 16 (a HI-RES line and the LO-RES extensions row), the extensions at 16 and 32 (the HI-RES row), the 32
// a finer drawing with more in it, its outline still one pixel.
//   parts: a chip on its legs (ISD-88 with the track colours on its label, DSP-88 a wave, MXA-88 three faders),
//   the 68000 (CPU A and B, a long chip), the VDP-88 (a monitor), the IO-88 (a MIDI socket), the FDC-88 (a 3.5"
//   drive), the engine (an expansion card), the audio out (a loudspeaker), the sample and wavetable ROMs (cartridges),
//   DMAOS (the system disk), a song (a disk with a note), the sounds (keys), the effects (a stomp box), the grooves (a
//   grid of steps), the start-up screen (a monitor showing the badge).
//   extensions: VOICE a studio microphone, TABLE wave cards, CUBE the wavetable cube, SUBS a box in a box, MANGLES a
//   laundry mangle (two rollers and a crank), CHORDS three notes stacked, REMIX a record on a turntable, SMART MIX
//   faders and a spark, BAND a constellation, LO-RES a portable television, MIDI a five-pin plug, FLOPPY a disk with
//   a picture on its label.
const sin = p => Math.sin(p * 2 * Math.PI);
const TRACKS = ['O', 'Z', 'L', 'A', 'U', 'V', 'Q', 'F']; // the eight track colours, near enough, in flat colours
// a cube seen from above and to the right: its front square s wide at (L, T), its depth d at 45 degrees; the faces
// a black line apart
const cube = (P, L, T, s, d) => {
  P.rect(L, T, s, s, 'g');
  for (let j = 1; j <= d; ++j) { P.rect(L + j, T - 1 - j, s, 1, 'c'); P.rect(L + s + j, T - j, 1, s, 'b'); }
  P.outline().rect(L, T - 1, s + 1, 1, '#').rect(L + s, T - 1, 1, s + 1, '#');
  for (let j = 1; j < d; ++j) P.px(L + s + j, T - 1 - j, '#');
  return P;
};
const pins = (P, xs, ys) => { for (const x of xs) for (const y of ys) P.px(x, y, '#'); return P; };

// ---------------------------------------------------------------- the chips: a dark body, black pins, a notch, a label
// 12: the body 9 x 6 (columns 1..9, rows 3..8), four pins a side; the label 5 x 2 in its middle
const dip12 = P => { P.rect(1, 3, 9, 6, 'd').rect(1, 5, 1, 2, '.').outline(); return pins(P, [2, 4, 6, 8], [0, 1, 10, 11]); };
// 16: the body 11 x 8 (columns 2..12, rows 4..11), five pins a side; the label 7 x 4
const dip16 = P => { P.rect(2, 4, 11, 8, 'd').rect(2, 7, 1, 2, '.').outline(); return pins(P, [3, 5, 7, 9, 11], [1, 2, 13, 14]); };
// a monitor on its foot, its screen dark
const monitor12 = P => P.rect(1, 1, 10, 8, 'm').outline().rect(3, 3, 6, 4, 'K').rect(3, 10, 6, 1, 'G').outline();
const monitor16 = P => P.rect(2, 2, 12, 8, 'm').outline().rect(4, 4, 8, 4, 'K').rect(5, 11, 6, 2, 'd').outline();
// a 3.5" disk: its shutter and window at the top, its label below
const disk12 = (P, m) => P.rect(1, 1, 10, 10, m).outline().rect(3, 1, 6, 4, 'S').rect(6, 2, 2, 2, 'K').rect(3, 6, 6, 5, 'W');
const disk16 = (P, m) => P.rect(2, 2, 12, 12, m).outline().rect(5, 2, 6, 5, 'S').rect(8, 3, 2, 3, 'K').rect(5, 8, 6, 6, 'W');
const disk32 = (P, m) => P.rect(3, 3, 26, 26, m).outline().rect(9, 3, 14, 10, 'S').rect(17, 5, 4, 6, 'K').rect(6, 16, 20, 13, 'W').rect(7, 18, 18, 1, 'G').px(5, 26, '#').px(26, 26, '#');
// a cartridge with its corners cut, a label, its contacts
const cart12 = (P, m) => P.poly([[1, 1], [11, 1], [11, 9], [9, 11], [3, 11], [1, 9]], m).outline().rect(3, 3, 6, 4, 'W').rect(4, 9, 4, 1, '#');
const cart16 = (P, m) => P.poly([[2, 2], [14, 2], [14, 12], [12, 14], [4, 14], [2, 12]], m).outline().rect(4, 4, 8, 6, 'W').rect(5, 12, 6, 1, '#');

// 24 (LO-RES at two dots a pixel): the body 17 x 12, five metal legs a side, each outlined; the label 11 x 6
const dip24 = (P, label = 'G') => { P.rect(3, 6, 17, 12, 'd').rect(3, 10, 1, 4, '.'); for (const x of [5, 8, 11, 14, 17]) P.rect(x, 2, 2, 3, 'm').rect(x, 19, 2, 3, 'm');
  return P.outline().rect(6, 9, 11, 6, label).px(5, 7, 'W'); };
const monitor24 = P => P.rect(2, 2, 20, 14, 'm').rect(9, 17, 6, 2, 'd').rect(6, 19, 12, 2, 'd').outline().rect(4, 4, 16, 10, 'K').rect(4, 4, 16, 1, 'G');
const cart24 = (P, m) => P.poly([[2, 2], [22, 2], [22, 18], [19, 21], [5, 21], [2, 18]], m).outline().rect(5, 5, 14, 9, 'W').rect(5, 5, 14, 1, 'S').rect(7, 18, 10, 1, '#').rect(8, 16, 8, 1, 'S');
export const icons = {
  'bt:chip': { is: 'a chip on its legs: a part of the machine',
    12: P => dip12(P).rect(3, 5, 5, 2, 'G'),
    16: P => dip16(P).rect(4, 6, 7, 4, 'G') },
  'bt:isd': { is: 'a sound chip: its label striped in the track colours',
    12: P => { dip12(P); for (let i = 0; i < 5; ++i) P.rect(3 + i, 5, 1, 2, TRACKS[i]); return P; },
    16: P => { dip16(P); for (let i = 0; i < 7; ++i) P.rect(4 + i, 6, 1, 4, TRACKS[i]); return P; },
    24: P => { dip24(P, 'K'); for (let i = 0; i < 8; ++i) P.rect(7 + i, 10, 1, 4, TRACKS[i]); return P; } },
  'bt:dsp': { is: 'an effects chip: a wave on its label',
    12: P => dip12(P).rect(3, 5, 5, 2, 'K').bits(3, 5, ['.A.A.', 'A.A.A']),
    16: P => dip16(P).rect(4, 6, 7, 4, 'K').bits(4, 6, ['.AA....', 'A..A...', '....A..', '.....AA']).bits(4, 7, ['A', ' ']),
    24: P => dip24(P, 'K').bits(6, 10, ['.AA........', 'A..A......A', '....A....A.', '.....AAAA..']) },
  'bt:mxa': { is: 'a mixing chip: three faders on its label',
    12: P => dip12(P).rect(3, 5, 5, 2, 'G').bits(3, 5, ['W.W.W', '.W...']),
    16: P => dip16(P).rect(4, 6, 7, 4, 'G').rect(5, 6, 1, 4, '#').rect(7, 6, 1, 4, '#').rect(9, 6, 1, 4, '#').px(5, 8, 'W').px(7, 6, 'W').px(9, 7, 'W'),
    24: P => dip24(P, 'G').rect(8, 9, 1, 6, '#').rect(11, 9, 1, 6, '#').rect(14, 9, 1, 6, '#').rect(7, 12, 3, 1, 'W').rect(10, 10, 3, 1, 'W').rect(13, 11, 3, 1, 'W') },
  'bt:vse': { is: 'a video chip: colour bars on its label',
    12: P => dip12(P).rect(3, 5, 2, 2, 'E').rect(5, 5, 1, 2, 'D').rect(6, 5, 2, 2, 'U'),
    16: P => dip16(P).rect(4, 6, 2, 4, 'E').rect(6, 6, 3, 4, 'D').rect(9, 6, 2, 4, 'U'),
    24: P => dip24(P, 'K').rect(7, 10, 3, 4, 'E').rect(10, 10, 3, 4, 'D').rect(13, 10, 3, 4, 'U') },
  'bt:cpu': { is: 'the 68000: a long chip with many legs (CPU A and CPU B)',
    12: P => { P.rect(1, 4, 10, 4, 'd').rect(1, 5, 1, 2, '.').outline(); return pins(P, [2, 4, 6, 8, 10], [1, 2, 9, 10]).pxs([[4, 5], [6, 5], [8, 5]], 'S'); },
    16: P => { P.rect(2, 5, 12, 6, 'd').rect(2, 7, 1, 2, '.').outline(); return pins(P, [3, 5, 7, 9, 11, 13], [2, 3, 12, 13]).rect(5, 7, 7, 2, 'S'); } },
  'bt:vdp': { is: 'the VDP-88: a monitor with a picture on it',
    12: P => monitor12(P).rect(3, 5, 2, 2, 'O').rect(5, 4, 2, 3, 'L').rect(7, 5, 2, 2, 'U'),
    16: P => monitor16(P).rect(5, 6, 2, 2, 'O').rect(7, 4, 2, 4, 'L').rect(9, 5, 2, 3, 'U') },
  'bt:io': { is: 'the IO-88: a MIDI socket, five pins round a hole',
    12: P => P.disc(6, 6, 5, 'm').outline().disc(6, 6, 3, 'K').pxs([[4, 6], [7, 6], [4, 4], [7, 4]], 'W').rect(5, 3, 2, 1, 'W').rect(5, 9, 2, 1, '#'),
    16: P => P.disc(8, 8, 6, 'm').outline().disc(8, 8, 4, 'K').pxs([[5, 8], [10, 8], [5, 6], [10, 6]], 'W').rect(7, 5, 2, 1, 'W').rect(7, 12, 2, 1, '#') },
  'bt:fdc': { is: 'the FDC-88: a 3.5-inch drive, its slot, its button and its lamp',
    12: P => P.rect(1, 2, 10, 8, 'm').outline().rect(1, 4, 10, 1, '#').rect(7, 7, 2, 1, 'G').rect(3, 7, 2, 1, 'L'),
    16: P => P.rect(2, 4, 12, 8, 'm').outline().rect(2, 6, 12, 1, '#').rect(9, 9, 4, 1, 'G').rect(3, 9, 2, 1, 'L') },
  'bt:engine': { is: 'the engine: an expansion card, its chips and its gold fingers',
    12: P => { P.rect(1, 1, 10, 7, 'g').rect(2, 9, 8, 1, 'Z').outline().rect(3, 3, 2, 3, 'K').rect(7, 3, 2, 2, 'K'); for (const x of [3, 5, 7]) P.px(x, 9, '#'); return P; },
    16: P => { P.rect(2, 2, 12, 9, 'g').rect(4, 12, 8, 2, 'Z').outline().rect(4, 4, 3, 4, 'K').rect(9, 4, 3, 3, 'K').rect(9, 8, 3, 1, 'D'); for (const x of [5, 7, 9]) P.rect(x, 12, 1, 2, '#'); return P; },
    24: P => { P.rect(2, 2, 20, 14, 'g').rect(4, 17, 16, 3, 'Z').outline().rect(4, 4, 6, 6, 'K').rect(12, 4, 7, 4, 'K').rect(12, 10, 3, 3, 'K').rect(4, 12, 6, 1, 'D').rect(15, 11, 4, 1, 'D').px(5, 5, 'G').px(13, 5, 'G'); for (const x of [6, 9, 12, 15, 18]) P.rect(x, 17, 1, 3, '#'); return P.shift(0, 1); } },
  'bt:audio': { is: 'the audio out: a loudspeaker in its cabinet',
    12: P => P.rect(2, 0, 8, 12, 'n').rect(2, 0, 8, 1, '.').rect(2, 11, 8, 1, '.').outline().disc(6, 3, 1, 'd').disc(6, 7.5, 2.5, 'd').outline().rect(5, 7, 2, 1, 'K'),
    16: P => P.rect(3, 2, 10, 12, 'n').outline().disc(8, 5, 1, 'd').disc(8, 10, 3, 'd').outline().rect(7, 9, 2, 2, 'K'),
    24: P => P.rect(5, 2, 14, 20, 'n').outline().disc(12, 6, 2, 'K').disc(12, 14, 5, 'K').disc(12, 14, 4, 'G').disc(12, 14, 3, 'K').disc(12, 14, 1.5, 'S').px(11, 5, 'G').px(10, 11, 'S') },
  'bt:srom': { is: 'the sample ROM: a cartridge with a sound wave on its label',
    12: P => cart12(P, 'b').bits(3, 3, ['.U....', 'U.U...', '...U.U', '....U.']),
    16: P => cart16(P, 'b').bits(4, 4, ['.UU.....', 'U..U....', '....U..U', '.....UU.']).rect(4, 8, 8, 1, 'S'),
    24: P => cart24(P, 'b').bits(6, 7, ['.UU..........', 'U..U.........', '....U..UU....', '.....UU..U.UU', '..........U..']) },
  'bt:trom': { is: 'the wavetable ROM: a cartridge with three waves stacked on its label',
    12: P => cart12(P, 'g').bits(3, 3, ['X..X..', '.X..X.', '..X..X', 'XXXXXX']).rect(3, 6, 6, 1, 'W').bits(3, 5, ['X.X.X.']),
    16: P => cart16(P, 'g').bits(4, 4, ['X...X...', '.X...X..', '..X...X.', '...X...X', 'XXXXXXXX']).rect(4, 9, 8, 1, 'W'),
    24: P => cart24(P, 'g').bits(6, 7, ['X...X...X...X', '.X.X.X.X.X.X.', '..X...X...X..']).rect(6, 11, 12, 1, 'S') },
  'bt:os': { is: 'the system disk, a blue floppy labelled with the badge',
    12: P => { disk12(P, 'b'); for (let i = 0; i < 4; ++i) P.rect(3 + i + (i > 1 ? 2 : 0), 7, 1, 3, TRACKS[i * 2]); return P; },
    16: P => { disk16(P, 'b'); for (let i = 0; i < 6; ++i) P.rect(5 + i, 9, 1, 4, TRACKS[i]); return P; } },
  'bt:song': { is: 'a song: a red floppy with a note on its label',
    12: P => disk12(P, 'r').bits(4, 6, ['..KK', '..K.', '..K.', 'KKK.', 'KK..']),
    16: P => disk16(P, 'r').bits(6, 8, ['..KKK', '..K.K', '..K..', 'KKK..', 'KKK..', '.K...']) },
  'bt:sounds': { is: 'the sounds and kits: a row of piano keys',
    12: P => P.rect(2, 2, 8, 8, 'W').outline().rect(4, 2, 1, 8, '#').rect(7, 2, 1, 8, '#').rect(3, 2, 2, 4, 'K').rect(6, 2, 2, 4, 'K'),
    16: P => P.rect(2, 2, 11, 12, 'W').outline().rect(4, 2, 1, 12, '#').rect(7, 2, 1, 12, '#').rect(10, 2, 1, 12, '#').rect(3, 2, 3, 7, 'K').rect(6, 2, 3, 7, 'K') },
  'bt:effects': { is: 'the effects: a stomp box, its footswitch and its lamp',
    12: P => P.rect(2, 1, 8, 10, 'r').outline().rect(4, 3, 4, 2, 'K').px(5, 3, 'E').rect(4, 7, 4, 2, 'm').outline(),
    16: P => P.rect(3, 2, 10, 12, 'r').outline().rect(5, 4, 6, 3, 'K').px(6, 5, 'E').rect(5, 9, 6, 3, 'm').keyline('m') },
  'bt:grooves': { is: 'the grooves: a grid of steps, some lit',
    12: P => { [[2, 2, 'o'], [5, 2, 'd'], [8, 2, 'o'], [2, 6, 'd'], [5, 6, 'o'], [8, 6, 'd']].forEach(([x, y, m]) => P.rect(x, y, 2, 3, m)); return P.outline().rect(2, 5, 8, 1, '#').rect(4, 2, 1, 7, '#').rect(7, 2, 1, 7, '#'); },
    16: P => { [[2, 3, 'o'], [5, 3, 'd'], [8, 3, 'd'], [11, 3, 'o'], [2, 8, 'd'], [5, 8, 'o'], [8, 8, 'd'], [11, 8, 'o']].forEach(([x, y, m]) => P.rect(x, y, 2, 4, m)); return P.outline().rect(2, 7, 11, 1, '#').rect(4, 3, 1, 9, '#').rect(7, 3, 1, 9, '#').rect(10, 3, 1, 9, '#'); } },
  'bt:boot': { is: 'the start-up screen: a monitor showing the badge, its eight bars',
    12: P => { monitor12(P); for (let i = 0; i < 6; ++i) P.rect(3 + i, 3 + (i % 2), 1, 4 - (i % 2), TRACKS[i]); return P; },
    16: P => { monitor16(P); for (let i = 0; i < 8; ++i) P.rect(4 + i, 4 + (i % 2), 1, 4 - (i % 2), TRACKS[i]); return P; },
    24: P => { monitor24(P); for (let i = 0; i < 8; ++i) P.rect(8 + i, 6 + (i % 2), 1, 6 - (i % 2), TRACKS[i]); return P.rect(6, 12, 12, 1, 'G'); } },

  // ---------------------------------------------------------------- the extensions
  'ex:voice': { is: 'VOICE: a studio microphone, its silver grille banded, on its stand',
    16: P => { P.disc(8, 5.5, 4, 'S').rect(7, 10, 2, 2, 'd').rect(4, 12, 8, 2, 'd').outline();
      return P.rect(5, 4, 6, 1, 'G').rect(5, 7, 6, 1, 'G').rect(6, 2, 4, 1, 'G').rect(6, 9, 4, 1, 'G').rect(5, 3, 1, 1, 'W'); },
    32: P => { P.ell(16, 12.5, 9, 9, 'S').rect(7, 11, 18, 3, 'm').rect(14, 22, 4, 3, 'd').rect(8, 25, 16, 4, 'd').outline();
      for (const y of [6, 8, 16, 18, 20]) P.rect(9, y, 14, 1, 'G');
      P.rect(11, 4, 10, 1, 'G').rect(7, 10, 18, 1, '#').rect(7, 14, 18, 1, '#');
      return P.rect(10, 6, 1, 3, 'W').rect(11, 5, 1, 1, 'W').rect(10, 26, 12, 1, 'G'); } },
  'ex:table': { is: 'TABLE: wave cards fanned out, a wave on the front one',
    16: P => P.rect(5, 1, 10, 8, '#').rect(6, 2, 8, 6, 'w').rect(1, 5, 11, 10, '#').rect(2, 6, 9, 8, 'w').bits(2, 8, ['.XX......', 'X..X.....', '....X...X', '.....XXX.']),
    32: P => { P.rect(13, 2, 17, 12, '#').rect(14, 3, 15, 10, 'w').rect(8, 8, 16, 12, '#').rect(9, 9, 14, 10, 'w').rect(2, 14, 16, 16, '#').rect(3, 15, 14, 14, 'w');
      return P.curve(sin, 4, 15, 21, 4, 'X', 2); } },
  'ex:cube': { is: 'CUBE: the wavetable cube, its lattice of frames at the corners',
    16: P => cube(P, 2, 6, 8, 3).pxs([[3, 7], [8, 7], [3, 12], [8, 12]], 'J'),
    32: P => { cube(P, 3, 12, 17, 7); for (const [x, y] of [[6, 15], [16, 15], [6, 25], [16, 25]]) P.bits(x - 1, y - 1, ['.J.', 'JWJ', '.J.']); return P; } },
  'ex:subs': { is: 'SUBS: a box inside a box inside a box, a pattern within a pattern',
    16: P => P.rect(2, 2, 12, 12, 'o').outline().rect(4, 4, 8, 8, '#').rect(5, 5, 6, 6, 'Z').rect(6, 6, 4, 4, '#').rect(7, 7, 2, 2, 'r'),
    32: P => P.rect(3, 3, 26, 26, 'o').outline().rect(7, 7, 18, 18, '#').rect(8, 8, 16, 16, 'y').rect(12, 12, 8, 8, '#').rect(13, 13, 6, 6, 'r') },
  'ex:mangles': { is: 'MANGLES: a laundry mangle, two rollers in a frame and the crank to turn them',
    16: 'pMangle@16',
    32: P => { P.rect(3, 3, 4, 23, 'n').rect(22, 3, 4, 23, 'n').rect(3, 24, 23, 4, 'n').rect(8, 5, 13, 7, 'w').rect(8, 13, 13, 7, 'w').rect(26, 9, 2, 2, 'm').rect(27, 3, 2, 6, 'm').outline();
      return P.rect(9, 8, 11, 1, 'S').rect(9, 16, 11, 1, 'S'); } },
  'ex:chords': { is: 'CHORDS: three note heads on one stem, on the staff (the CHORDS page\'s own icon)', 16: 'chord@16', 32: 'chord@32' },
  'ex:remix': { is: 'TRANSITION: a record on a turntable, the arm across it',
    16: P => P.rect(2, 2, 12, 12, 'n').outline().disc(8, 8, 4, 'K').ring(8, 8, 3, 1, 'G').rect(7, 7, 2, 2, 'r').rect(12, 2, 2, 2, 'm').line(12, 4, 12, 5, '#').line(11, 6, 10, 7, '#'),
    32: P => { P.rect(3, 4, 26, 24, 'n').outline().disc(13, 16, 9, 'K').ring(13, 16, 7, 1, 'G').ring(13, 16, 5, 1, 'G').disc(13, 16, 3, 'r').rect(12, 15, 2, 2, 'K');
      return P.disc(24, 9, 2, 'm').outline().rect(24, 11, 1, 9, '#').line(24, 20, 20, 24, '#').rect(5, 24, 3, 2, 'G'); } },
  'ex:smart': { is: 'SMART MIX: three faders set by themselves, a spark over them',
    16: P => { for (const x of [3, 7, 11]) P.rect(x, 6, 1, 9, '#'); return P.rect(2, 10, 3, 4, 'm').rect(6, 6, 3, 4, 'm').rect(10, 8, 3, 4, 'm').bits(10, 2, ['.J.', 'JJJ', '.J.']).outline(); },
    32: P => { P.rect(4, 12, 23, 16, 'm').bits(19, 3, ['..J..', '..J..', 'JJJJJ', '..J..', '..J..']).bits(25, 8, ['J']).bits(16, 5, ['J']).outline();
      for (const x of [9, 15, 21]) P.rect(x, 14, 1, 12, '#');
      P.rect(7, 20, 5, 5, 'd').rect(13, 14, 5, 5, 'd').rect(19, 17, 5, 5, 'd');
      return P.rect(7, 22, 5, 1, 'E').rect(13, 16, 5, 1, 'E').rect(19, 19, 5, 1, 'E').px(21, 5, 'W'); } },
  'ex:band': { is: 'BAND: a constellation on the night sky, its stars joined',
    16: P => { P.rect(2, 2, 12, 12, 'k').outline().line(4, 11, 6, 5, 'U').line(6, 5, 9, 8, 'U').line(9, 8, 11, 4, 'U');
      for (const [x, y] of [[4, 11], [6, 5], [9, 8], [11, 4]]) P.bits(x - 1, y - 1, ['.J.', 'JWJ', '.J.']); return P; },
    32: P => { P.rect(3, 3, 26, 26, 'k').outline().line(7, 23, 12, 10, 'U').line(12, 10, 19, 16, 'U').line(19, 16, 24, 7, 'U').line(19, 16, 22, 24, 'U');
      for (const [x, y] of [[7, 23], [12, 10], [19, 16], [24, 7], [22, 24]]) P.bits(x - 2, y - 2, ['..J..', '.JJJ.', 'JJWJJ', '.JJJ.', '..J..']);
      return P.pxs([[6, 6], [27, 13], [9, 16], [16, 26], [15, 5]], 'S'); } },
  'ex:lores': { is: 'LO-RES: a portable television, its aerial up',
    16: P => { P.rect(2, 6, 12, 8, 'n').outline().rect(4, 8, 6, 4, 'K').rect(11, 8, 2, 2, 'm').rect(11, 11, 2, 1, '#').line(6, 5, 4, 1, '#').line(9, 5, 11, 1, '#');
      return P.rect(4, 9, 2, 3, 'O').rect(6, 9, 2, 3, 'A').rect(8, 9, 2, 3, 'U'); },
    32: P => { P.rect(3, 12, 26, 16, 'n').outline().rect(6, 15, 15, 10, 'K').rect(23, 15, 4, 4, 'm').keyline('m').rect(23, 21, 4, 1, '#').rect(23, 23, 4, 1, '#');
      P.line(13, 10, 7, 2, '#').line(18, 10, 24, 2, '#');
      for (let i = 0; i < 5; ++i) P.rect(7 + i * 3, 16, 3, 8, TRACKS[i * 2 % 8]); return P; } },
  'ex:midi': { is: 'MIDI: a five-pin plug on its cable',
    16: P => P.disc(8, 7, 5, 'm').rect(7, 12, 2, 2, 'd').outline().disc(8, 7, 3, 'K').pxs([[5, 7], [10, 7], [6, 5], [9, 5]], 'W').rect(7, 4, 2, 1, 'W'),
    32: P => { P.disc(16, 14, 11, 'm').rect(13, 25, 6, 4, 'd').outline().disc(16, 14, 8, 'K');
      for (const [x, y] of [[10, 15], [20, 15], [11, 10], [19, 10], [15, 8]]) P.rect(x, y, 2, 2, 'S'); return P.rect(15, 19, 2, 2, 'G'); } },
  'ex:floppy': { is: 'FLOPPY: a disk with a picture on its label, a song as a PNG',
    16: P => disk16(P, 'd').rect(5, 8, 6, 6, 'A').poly([[5, 14], [7, 10], [9, 12], [10, 11], [11, 12], [11, 14]], 'D').px(9, 9, 'J'),
    32: P => disk32(P, 'd').rect(6, 16, 20, 13, 'A').poly([[6, 29], [12, 20], [17, 26], [20, 22], [26, 29]], 'D').bits(20, 17, ['.JJ.', 'JJJJ', '.JJ.']) },
};
