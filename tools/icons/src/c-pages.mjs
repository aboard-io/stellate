// The pages (the tabs along the top) and the track kinds. A page is the thing you work on there: ARRANGE the clips
// on their lanes, NOTES a pair of quavers, SOUND the ISD-88 chip, TABLE a stack of wave cards, MOD a jack plug on
// its cord, SAMPLE a cassette, VOICE a microphone, MANGLE a laundry mangle (two rollers on their frame, a sheet of
// notes coming out), MIX three faders, PERFORM four pads, BAND a star chart, FILES a box of floppies. Track kinds:
// POLY a keyboard lit blue, MONO one note, DRUMS a snare. Each page is drawn three times, for itself:
// 12 (buttons, menus), 16 (the LO-RES tabs) and 24 (the HI-RES page headers, the INIT grid). The singer is one head
// of the choir (the VOICE page draws one per singer, its shirt in the track colour).
import { sin, saw, tri } from '../pen.mjs';

const TRACKS = ['O', 'Z', 'L', 'A', 'U', 'V', 'Q', 'F']; // the eight track colours, as flat colours
// a wave card: a black frame round black glass, a wave across it in the table colour
const card = (P, x, y, w, h, fn, amp) => { P.rect(x, y, w, h, '#').rect(x + 1, y + 1, w - 2, h - 2, 'K'); if (fn) P.curve(fn, x + 2, x + w - 3, y + (h >> 1), amp, 'X'); return P; };
// a microphone's grille: a rounded capsule of flat silver and grey bars, outlined
// a fader's slot: a grey line where nothing is drawn yet
const slot = (P, x, y0, y1) => { for (let y = y0; y <= y1; ++y) if (P.get(x, y) === '.') P.px(x, y, 'G'); return P; };
const grille = (P, x, y, rows) => { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ' ') P.px(x + i, y + j, j % 2 ? 'G' : 'S'); })); return P; };

function scenes(P, n) {
  const pad = n === 12 ? 1 : n === 16 ? 2 : n === 24 ? 3 : 4;
  const w = n - 2*pad, h = Math.floor((w-2)/3), top = Math.floor((n-3*h-2)/2);
  const part = Math.floor((w-1)/3);
  P.rect(pad, top, w, h, 'o').rect(pad, top+h+1, part, h, 'b')
    .rect(pad+part+1, top+h+1, w-part-1, h, 'b').rect(pad+part+1, top+2*h+2, w-part-1, h, 'g');
  return P.outline();
}

export const icons = {
  pSong: { preferred: true, is: 'three coloured parts aligned in scene columns',
    12: scenes, 16: scenes, 24: scenes, 32: scenes },
  pPattern: { is: 'two quavers, beamed: the notes',
    12: P => P.rect(5, 1, 6, 2, 'v').bits(1, 6, ['      vvv ', '     vvvvv', ' vvv  vvv ', 'vvvvv', ' vvv ']).outline().rect(5, 3, 1, 6, '#').rect(10, 3, 1, 4, '#'),
    16: P => P.rect(4, 2, 9, 2, 'v').rect(4, 4, 2, 7, 'v').rect(11, 4, 2, 5, 'v')
      .bits(9, 8, [' vv ', 'vvvv', 'vvvv', ' vv ']).bits(2, 10, [' vv ', 'vvvv', 'vvvv', ' vv ']).outline(),
    24: P => P.rect(7, 3, 14, 3, 'v').rect(7, 6, 2, 11, 'v').rect(19, 6, 2, 8, 'v')
      .bits(14, 13, [' vvvvv ', 'vvvvvvv', 'vvvvvvv', 'vvvvvvv', ' vvvvv ']).bits(2, 16, [' vvvvv ', 'vvvvvvv', 'vvvvvvv', 'vvvvvvv', ' vvvvv ']).outline() },
  pSound: { is: 'the ISD-88 sound chip on its legs, its label striped in the eight track colours',
    12: P => { P.rect(1, 3, 10, 6, 'd').outline(); for (const x of [2, 4, 7, 9]) P.rect(x, 0, 1, 2, '#').rect(x, 10, 1, 2, '#');
      for (let i = 0; i < 6; ++i) P.rect(3 + i, 5, 1, 2, TRACKS[i]); return P.px(2, 4, 'W'); },
    16: P => { P.rect(2, 4, 12, 8, 'd').outline(); for (const x of [3, 6, 9, 12]) P.rect(x, 1, 1, 2, '#').rect(x, 13, 1, 2, '#');
      for (let i = 0; i < 8; ++i) P.rect(4 + i, 6, 1, 4, TRACKS[i]); return P.px(3, 5, 'W'); },
    24: P => { for (const x of [3, 8, 13, 18]) P.rect(x, 2, 2, 4, 'm').rect(x, 18, 2, 4, 'm'); P.rect(2, 6, 20, 12, 'd').outline().keyline('d');
      for (let i = 0; i < 8; ++i) P.rect(4 + 2 * i, 9, 2, 6, TRACKS[i]); return P.rect(3, 7, 2, 1, 'W'); } },
  pTable: { is: 'a stack of wave cards: the wavetables', 12: 'oTABLE',
    16: P => { card(P, 5, 1, 10, 7); P.curve(saw, 7, 12, 3, 0.6, 'X'); card(P, 3, 4, 10, 7); P.curve(tri, 5, 10, 6, 0.6, 'X'); return card(P, 1, 7, 10, 7, sin, 1.4); },
    24: P => { card(P, 6, 2, 16, 10); P.curve(saw, 8, 19, 4, 1, 'X'); card(P, 4, 7, 16, 10); P.curve(tri, 6, 17, 9, 1, 'X'); return card(P, 2, 12, 16, 10, sin, 2.5); } },
  pMod: { is: 'a jack plug on its patch cord: modulation',
    12: P => P.rect(1, 4, 2, 6, 'y').rect(4, 2, 4, 6, 'r').rect(8, 3, 1, 4, 'm').rect(9, 4, 2, 2, 'm').outline().rect(8, 3, 1, 4, '#').px(5, 3, 'W'),
    16: P => P.rect(2, 6, 2, 8, 'y').rect(5, 3, 5, 8, 'r').rect(10, 4, 2, 6, 'm').rect(12, 5, 2, 4, 'm').outline().rect(10, 4, 1, 6, '#').px(6, 4, 'W'),
    24: P => P.rect(3, 8, 3, 13, 'y').rect(7, 3, 8, 12, 'r').rect(16, 5, 3, 8, 'm').rect(20, 7, 2, 4, 'm').outline()
      .rect(15, 5, 1, 8, '#').rect(19, 6, 1, 6, '#').rect(10, 5, 1, 8, '#').rect(12, 5, 1, 8, '#').px(8, 4, 'W') },
  pSample: { is: 'a cassette: the samples', 12: 'oSAMPLE',
    16: P => P.rect(2, 2, 12, 11, 'd').outline().rect(4, 4, 8, 4, 'W').rect(4, 4, 8, 1, 'O').rect(5, 5, 6, 2, 'K').px(6, 5, 'S').px(9, 5, 'S')
      .rect(4, 10, 8, 1, '#').rect(4, 11, 1, 2, '#').rect(11, 11, 1, 2, '#').rect(5, 11, 6, 2, 'G'),
    24: P => P.rect(2, 4, 20, 16, 'd').outline().rect(4, 6, 16, 8, 'W').rect(4, 6, 16, 2, 'O').rect(7, 9, 10, 4, 'K').rect(8, 10, 2, 2, 'S').rect(14, 10, 2, 2, 'S').rect(10, 11, 4, 1, 'B')
      .rect(6, 15, 12, 1, '#').rect(6, 16, 1, 4, '#').rect(17, 16, 1, 4, '#').rect(7, 16, 10, 4, 'G').rect(9, 18, 1, 1, 'K').rect(14, 18, 1, 1, 'K')
      .pxs([[3, 5], [20, 5], [3, 18], [20, 18]], 'S') },
  pVoice: { is: 'a microphone on its stand: the singer',
    12: P => { P.rect(4, 1, 4, 6, 'm').rect(3, 2, 6, 4, 'm').rect(5, 8, 2, 1, 'd').rect(3, 9, 6, 2, 'd').outline(); return grille(P, 3, 1, [' xxxx ', 'xxxxxx', 'xxxxxx', 'xxxxxx', 'xxxxxx', ' xxxx ']).px(4, 2, 'W'); },
    16: P => { P.rect(6, 2, 4, 8, 'm').rect(5, 3, 6, 6, 'm').rect(2, 6, 2, 6, 'd').rect(12, 6, 2, 6, 'd').rect(2, 10, 12, 2, 'd').rect(7, 12, 2, 2, 'd').outline();
      return grille(P, 5, 2, [' xxxx ', 'xxxxxx', 'xxxxxx', 'xxxxxx', 'xxxxxx', 'xxxxxx', 'xxxxxx', ' xxxx ']).px(6, 3, 'W'); },
    24: P => { P.rect(9, 2, 6, 12, 'm').rect(8, 3, 8, 10, 'm').rect(7, 4, 10, 8, 'm').rect(4, 8, 2, 9, 'd').rect(18, 8, 2, 9, 'd').rect(4, 15, 16, 2, 'd').rect(11, 17, 2, 3, 'd').rect(7, 20, 10, 2, 'd').outline();
      return grille(P, 7, 2, ['  xxxxxx  ', ' xxxxxxxx ', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', ' xxxxxxxx ', '  xxxxxx  ']).rect(9, 4, 2, 1, 'W').px(8, 5, 'W'); } },
  pMangle: { is: 'a laundry mangle from the front: two rollers, the crank on the top one, a sheet of notes squeezed out under them',
    12: P => P.rect(1, 1, 7, 2, 'w').rect(1, 4, 7, 2, 'w').rect(9, 1, 2, 2, 'r').rect(2, 7, 5, 4, 'W').outline()
      .rect(3, 9, 2, 1, 'K').rect(4, 8, 1, 1, 'K').rect(5, 8, 1, 1, 'K'),
    16: P => P.rect(2, 2, 9, 3, 'w').rect(2, 6, 9, 3, 'w').rect(12, 2, 2, 3, 'r').rect(3, 10, 7, 4, 'W').outline()
      .rect(4, 12, 2, 1, 'K').rect(5, 10, 1, 2, 'K').rect(7, 11, 2, 1, 'K').rect(8, 10, 1, 1, 'K'),
    24: P => P.bits(3, 2, [' wwwwwwwwwwww ', 'wwwwwwwwwwwwww', 'wwwwwwwwwwwwww', 'wwwwwwwwwwwwww', ' wwwwwwwwwwww ', '              ',
      ' wwwwwwwwwwww ', 'wwwwwwwwwwwwww', 'wwwwwwwwwwwwww', 'wwwwwwwwwwwwww', ' wwwwwwwwwwww ']).rect(18, 3, 4, 2, 'm').rect(20, 5, 2, 5, 'm').rect(20, 10, 2, 3, 'r').rect(5, 14, 10, 8, 'W').outline()
      .rect(7, 19, 2, 2, 'K').rect(11, 18, 2, 2, 'K').rect(8, 16, 1, 3, 'K').rect(12, 16, 1, 2, 'K').rect(8, 16, 5, 1, 'K') },
  pMix: { is: 'three faders: the mixer',
    12: P => { P.rect(1, 7, 3, 2, 'm').rect(4, 2, 3, 2, 'm').rect(7, 5, 3, 2, 'm').outline(); for (const x of [2, 5, 8]) slot(P, x, 1, 10); return P; },
    16: P => { P.rect(2, 9, 3, 4, 'm').rect(6, 3, 3, 4, 'm').rect(10, 6, 3, 4, 'm').outline(); for (const x of [3, 7, 11]) slot(P, x, 1, 14); return P; },
    24: P => { P.rect(3, 13, 5, 7, 'm').rect(9, 3, 5, 7, 'm').rect(15, 8, 5, 7, 'm').outline(); for (const x of [5, 11, 17]) slot(P, x, 1, 22); return P.rect(3, 16, 5, 1, 'E').rect(9, 6, 5, 1, 'E').rect(15, 11, 5, 1, 'E'); } },
  pPerform: { is: 'four drum pads, one lit: play it live',
    12: P => P.rect(1, 1, 4, 4, 'm').rect(6, 1, 4, 4, 'o').rect(1, 6, 4, 4, 'm').rect(6, 6, 4, 4, 'm').outline(),
    16: P => P.rect(2, 2, 5, 5, 'm').rect(8, 2, 5, 5, 'o').rect(2, 8, 5, 5, 'm').rect(8, 8, 5, 5, 'm').outline(),
    24: P => P.rect(2, 2, 8, 8, 'm').rect(14, 2, 8, 8, 'o').rect(2, 14, 8, 8, 'm').rect(14, 14, 8, 8, 'm').outline() },
  pBand: { lint: { weight: 'a screen fills its box, like the other screens' }, is: 'a chart of the stars: the band, Stellate',
    12: P => P.rect(1, 1, 10, 10, 'k').outline().line(3, 8, 6, 3, 'U').line(6, 3, 9, 7, 'U').bits(2, 7, [' J ', 'JJJ', ' J ']).bits(5, 2, [' J ', 'JJJ', ' J ']).bits(8, 6, [' J ', 'JJJ', ' J ']),
    16: P => { P.rect(2, 2, 12, 12, 'k').outline().line(4, 11, 7, 5, 'U').line(7, 5, 11, 9, 'U');
      for (const [x, y] of [[4, 11], [7, 5], [11, 9]]) P.bits(x - 1, y - 1, [' J ', 'JWJ', ' J ']); return P.px(11, 4, 'S').px(4, 6, 'S'); },
    24: P => { P.rect(2, 2, 20, 20, 'k').outline().line(5, 17, 9, 8, 'U').line(9, 8, 15, 13, 'U').line(15, 13, 19, 5, 'U');
      for (const [x, y] of [[5, 17], [9, 8], [15, 13], [19, 5]]) P.bits(x - 2, y - 2, ['  J  ', '  J  ', 'JJWJJ', '  J  ', '  J  ']); return P.pxs([[13, 5], [4, 5], [18, 19], [11, 18], [7, 12]], 'S'); } },
  pFiles: { is: 'a box of floppy disks: your songs',
    12: P => P.rect(2, 1, 4, 5, 'b').rect(7, 2, 3, 4, 'o').rect(1, 6, 10, 5, 'n').outline().keyline('n').rect(3, 8, 6, 1, 'W'),
    16: P => P.rect(3, 2, 5, 7, 'b').rect(9, 3, 5, 6, 'o').rect(2, 9, 12, 5, 'n').outline().keyline('n').rect(3, 2, 5, 2, 'M').rect(9, 3, 5, 2, 'M').px(6, 2, 'K').px(12, 3, 'K').rect(6, 11, 4, 1, 'K'),
    24: P => P.rect(3, 2, 6, 11, 'b').rect(10, 4, 5, 9, 'o').rect(16, 3, 5, 10, 'g').rect(2, 13, 20, 8, 'n').outline().keyline('n')
      .rect(5, 2, 2, 3, 'M').rect(11, 4, 3, 3, 'M').rect(17, 3, 3, 3, 'M').rect(8, 16, 8, 2, 'W').rect(10, 19, 4, 1, 'K') },
  mPOLY: { is: 'a keyboard lit blue: a poly track, chords (the piano keys of NOTES, in blue)',
    12: P => P.rect(1, 2, 10, 8, 'U').outline().rect(4, 7, 1, 3, '#').rect(7, 7, 1, 3, '#').rect(3, 2, 2, 5, 'K').rect(7, 2, 2, 5, 'K'),
    16: P => P.rect(2, 3, 11, 10, 'U').outline().rect(5, 9, 1, 4, '#').rect(9, 9, 1, 4, '#').rect(4, 3, 3, 6, 'K').rect(8, 3, 3, 6, 'K'),
    24: P => P.rect(2, 4, 19, 16, 'U').outline().rect(5, 13, 1, 7, '#').rect(9, 13, 1, 7, '#').rect(13, 4, 1, 16, '#').rect(17, 13, 1, 7, '#')
      .rect(4, 4, 3, 9, 'K').rect(8, 4, 3, 9, 'K').rect(16, 4, 3, 9, 'K').rect(3, 5, 1, 13, 'W') },
  mMONO: { is: 'one note with its flag: a mono line',
    12: P => P.bits(1, 1, ['     ooo  ', '     oooo ', '     oo oo', '     oo oo', '     oo   ', '     oo   ', ' oooooo   ', 'ooooooo   ', 'oooooo    ', ' oooo     ']).outline(),
    16: P => P.bits(2, 2, ['       ooo  ', '       oooo ', '       oo oo', '       oo oo', '       oo oo', '       oo    ', '       oo    ', '  ooooooo    ', ' oooooooo    ', 'ooooooooo    ', 'oooooooo     ', ' oooooo      ']).outline(),
    24: P => P.bits(3, 2, ['          oooo     ', '          ooooo    ', '          oooooo   ', '          ooooooo  ', '          ooo oooo ', '          ooo  oooo', '          ooo   ooo', '          ooo   ooo', '          ooo   ooo', '          ooo  ooo ', '          ooo      ', '          ooo      ',
      '    ooooooooo      ', '  ooooooooooo      ', ' oooooooooooo      ', 'ooooooooooooo      ', 'oooooooooooo       ', 'ooooooooooo        ', ' ooooooooo         ', '   ooooo           ']).outline() },
  mDRUMS: { is: 'a snare drum: a drum track',
    12: P => P.rect(1, 4, 10, 6, 'r').ell(6, 10, 5, 1.5, 'r').ell(6, 4, 5, 1.6, 'w').outline().ell(6, 4, 5, 1.6, 'w').line(1, 7, 10, 7, 'W'),
    16: P => P.rect(2, 4, 12, 8, 'r').bits(3, 12, ['rrrrrrrrrr', '  rrrrrr  ']).bits(2, 2, ['   wwwwww   ', ' wwwwwwwwww ', 'wwwwwwwwwwww', ' wwwwwwwwww ', '   wwwwww   ']).outline().keyline('w')
      .rect(2, 10, 12, 1, 'W').rect(5, 8, 1, 5, '#').rect(10, 8, 1, 5, '#'),
    24: P => P.rect(3, 6, 18, 13, 'r').bits(3, 19, ['  rrrrrrrrrrrrrr  ', '     rrrrrrrr     ']).bits(3, 3, ['     wwwwwwww     ', '  wwwwwwwwwwwwww  ', 'wwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwww', '  wwwwwwwwwwwwww  ', '     wwwwwwww     ']).outline().keyline('w')
      .rect(3, 17, 18, 1, 'W').rect(8, 11, 1, 9, '#').rect(15, 11, 1, 9, '#') },
  mAUDIO: { is: 'two reels of tape on the deck, the tape between them: an AUDIO track (the hard-disk recorder, section 44)',
    lint: { thin: 'two small reels, each its silver edge lit and shaded at 12 px', blob: 'a reel is round: its outline steps at the top and the bottom' },
    12: P => P.rect(1, 2, 4, 3, 's').rect(6, 2, 4, 3, 's').rect(1, 8, 9, 2, 'n').outline().rect(2, 3, 2, 1, 'K').rect(7, 3, 2, 1, 'K'),
    16: P => P.disc(5, 5, 3, 's').disc(11, 5, 3, 's').rect(2, 11, 12, 2, 'n').outline().px(5, 5, 'K').px(11, 5, 'K'),
    24: P => P.disc(6.5, 8, 4.7, 's').disc(17.5, 8, 4.7, 's').rect(2, 16, 20, 4, 'n').outline().rect(6, 7, 2, 2, 'K').rect(17, 7, 2, 2, 'K') },
  mMEMORY: { is: 'a memory card: its chips in a row on the green board, its gold fingers (the MEMORY page, section 45)',
    12: P => { P.rect(1, 2, 10, 6, 'g').rect(2, 9, 8, 1, 'Z').outline(); for (const x of [2, 5, 8]) P.rect(x, 4, 2, 2, 'K'); for (const x of [3, 5, 7]) P.px(x, 9, '#'); return P; },
    16: P => { P.rect(2, 3, 12, 8, 'g').rect(3, 12, 10, 2, 'Z').outline(); for (const x of [3, 7, 11]) P.rect(x, 5, 2, 4, 'K'); P.px(3, 5, 'G').px(7, 5, 'G').px(11, 5, 'G'); for (const x of [4, 6, 8, 10]) P.rect(x, 12, 1, 2, '#'); return P; },
    24: P => { P.rect(2, 4, 20, 12, 'g').rect(4, 17, 16, 3, 'Z').outline(); for (const x of [4, 9, 14, 19]) P.rect(x, 7, 3, 6, 'K').px(x, 7, 'G'); P.rect(4, 14, 16, 1, 'D'); for (const x of [6, 9, 12, 15, 18]) P.rect(x, 17, 1, 3, '#'); return P; },
    32: P => { P.rect(3, 6, 26, 15, 'g').rect(5, 22, 22, 4, 'Z').outline(); for (const x of [6, 12, 18, 24]) P.rect(x - 1, 9, 4, 8, 'K').px(x - 1, 9, 'G').px(x, 9, 'G'); P.rect(5, 18, 22, 1, 'D'); for (const x of [7, 10, 13, 16, 19, 22, 25]) P.rect(x, 22, 1, 4, '#'); return P; } },
  pConsole: { is: 'a little screen, a green prompt and its cursor on black: THE CONSOLE, the machine at a prompt (section 54)',
    12: P => { P.rect(1, 2, 10, 8, 'S').outline(); P.rect(2, 3, 8, 6, 'K'); P.px(3, 4, 'D').px(4, 5, 'D').px(3, 6, 'D'); P.rect(6, 7, 2, 1, 'D'); return P; },
    16: P => { P.rect(2, 3, 12, 10, 'S').outline(); P.rect(3, 4, 10, 8, 'K'); P.px(4, 5, 'D').px(5, 6, 'D').px(6, 7, 'D').px(5, 8, 'D').px(4, 9, 'D'); P.rect(8, 10, 3, 1, 'D'); return P; },
    24: P => { P.rect(3, 4, 18, 15, 'S').outline(); P.rect(5, 6, 14, 11, 'K'); for (let i = 0; i < 3; ++i) P.rect(7 + i, 8 + i, 1, 1, 'D').rect(7 + i, 14 - i, 1, 1, 'D'); P.rect(12, 14, 4, 1, 'D'); return P; },
    32: P => { P.rect(4, 6, 24, 20, 'S').outline(); P.rect(6, 8, 20, 16, 'K'); for (let i = 0; i < 4; ++i) P.rect(9 + i, 11 + i, 2, 1, 'D').rect(9 + i, 18 - i, 2, 1, 'D'); P.rect(16, 18, 6, 2, 'D'); return P; } },
  singer: { is: 'a singer, head and shoulders, mouth open on a note: one voice of the choir (the shirt takes the accent, the track colour)',
    lint: { thin: 'at 12 a face is its eyes and mouth: the skin between them is a pixel', speck: 'at 12 a face is its eyes and mouth: the skin between them is a pixel' },
    12: P => P.bits(2, 1, [' nnnn ', 'nnnnnn', 'ssssss', 'ssssss', 'ssssss', ' ssss ', '  ss  ']).bits(1, 8, [' ++++++ ', '++++++++']).outline()
      .px(3, 4, 'K').px(6, 4, 'K').rect(4, 6, 2, 1, 'K').rect(10, 1, 1, 4, 'K').rect(9, 4, 2, 2, 'K'),
    16: P => P.bits(3, 2, [' nnnnnn ', 'nnnnnnnn', 'ssssssss', 'ssssssss', 'ssssssss', 'ssssssss', ' ssssss ', '  ssss  ', '   ss   ']).bits(2, 11, [' ++++++++ ', '++++++++++', '++++++++++']).outline()
      .px(5, 5, 'K').px(8, 5, 'K').rect(6, 7, 2, 2, 'K').rect(13, 2, 1, 5, 'K').px(14, 3, 'K').rect(12, 6, 2, 2, 'K'),
    24: P => P.bits(6, 2, ['   nnnnnn   ', ' nnnnnnnnnn ', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn', 'ssssssssssss', 'ssssssssssss', 'ssssssssssss', 'ssssssssssss', 'ssssssssssss', ' ssssssssss ', '  ssssssss  ', '   ssssss   ', '    ssss    ', '    ssss    '])
      .bits(2, 16, ['   ++++++++++++   ', ' ++++++++++++++++ ', '++++++++++++++++++', '++++++++++++++++++', '++++++++++++++++++', '++++++++++++++++++']).outline()
      .rect(9, 8, 1, 2, 'K').rect(14, 8, 1, 2, 'K').bits(10, 10, [' KK ', 'KKKK', ' KK ']).rect(21, 2, 1, 7, 'K').px(22, 3, 'K').px(22, 4, 'K').rect(19, 8, 3, 2, 'K') },
};
// ---------------------------------------------------------------- 32: each page drawn again, larger and finer, for a
// screen of two dots a pixel (LO-RES's tabs and cards) and anything shown big: the same thing, more of its detail
const staff32 = (P, ys) => { for (const y of ys) for (let x = 2; x <= 29; ++x) if (P.get(x, y) === '.') P.px(x, y, 'G'); return P; };
Object.assign(icons.pPattern, { 32: P => {
  const head = ['   vvvvv ', ' vvvvvvvv', 'vvvvvvvvv', 'vvvvvvvvv', 'vvvvvvvv ', ' vvvvv   '];
  P.rect(10, 5, 17, 4, 'v').rect(10, 9, 3, 14, 'v').rect(24, 9, 3, 11, 'v').bits(3, 21, head).bits(17, 18, head).outline();
  staff32(P, [11, 15, 19, 23, 27]);
  return P.rect(5, 22, 2, 1, 'W').rect(19, 19, 2, 1, 'W').rect(11, 6, 4, 1, 'W'); } });
Object.assign(icons.pSound, { 32: P => {
  for (let x = 4; x <= 25; x += 3) P.rect(x, 3, 2, 5, 'm').rect(x, 24, 2, 5, 'm');
  P.rect(3, 8, 26, 16, 'd').outline();
  P.rect(6, 10, 20, 9, 'K'); for (let i = 0; i < 8; ++i) P.rect(8 + 2 * i, 11, 2, 7, TRACKS[i]);
  return P.rect(7, 21, 5, 1, 'G').rect(13, 21, 3, 1, 'G').rect(17, 21, 6, 1, 'G').rect(4, 9, 2, 1, 'W').rect(4, 22, 1, 1, 'K'); } });
Object.assign(icons.pVoice, { 32: P => {
  P.bits(9, 3, ['   mmmmmmmm   ', '  mmmmmmmmmm  ', ' mmmmmmmmmmmm ', 'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm',
    'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm', 'mmmmmmmmmmmmmm', ' mmmmmmmmmmmm ', '  mmmmmmmmmm  ', '   mmmmmmmm   ']);
  P.rect(4, 9, 2, 13, 'd').rect(26, 9, 2, 13, 'd').rect(4, 20, 24, 2, 'd').rect(15, 22, 2, 4, 'd').rect(9, 26, 14, 2, 'd').outline();
  grille(P, 9, 3, ['   xxxxxxxx   ', '  xxxxxxxxxx  ', ' xxxxxxxxxxxx ', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', ' xxxxxxxxxxxx ', '  xxxxxxxxxx  ', '   xxxxxxxx   ']);
  return P.rect(9, 9, 14, 1, '#').rect(9, 10, 14, 1, 'W').rect(12, 4, 3, 1, 'W').rect(11, 5, 1, 2, 'W').px(5, 11, 'S').px(26, 11, 'S'); } });
Object.assign(icons.pMix, { 32: P => {
  P.rect(3, 17, 8, 10, 'm').rect(12, 4, 8, 10, 'm').rect(21, 11, 8, 10, 'm').outline();
  for (const x of [6, 7, 15, 16, 24, 25]) for (let y = 2; y <= 29; ++y) if (P.get(x, y) === '.') P.px(x, y, 'K');
  for (const [x, y] of [[3, 17], [12, 4], [21, 11]]) P.rect(x, y + 4, 8, 2, 'E');
  return P; } });
Object.assign(icons.pPerform, { 32: P => {
  P.rect(3, 3, 12, 12, 'm').rect(16, 3, 12, 12, 'o').rect(3, 16, 12, 12, 'm').rect(16, 16, 12, 12, 'm').outline();
  for (const [x, y, c] of [[3, 3, 'S'], [16, 3, 'J'], [3, 16, 'S'], [16, 16, 'S']]) P.rect(x + 3, y + 3, 6, 6, c).rect(x + 2, y + 1, 3, 1, 'W');
  return P; } });
Object.assign(icons.pFiles, { 32: P => {
  for (const [x, y, m] of [[4, 4, 'b'], [10, 3, 'o'], [16, 5, 'g'], [22, 4, 'r']]) P.rect(x, y, 5, 15, m);
  P.rect(3, 17, 26, 11, 'n').outline().keyline('n');
  for (const [x, y] of [[4, 4], [10, 3], [16, 5], [22, 4]]) P.rect(x, y, 5, 3, 'M').px(x + 3, y + 1, 'K').rect(x, y + 6, 5, 3, 'W');
  return P.rect(10, 20, 12, 3, 'W').rect(12, 21, 8, 1, 'G').rect(14, 25, 4, 1, 'K'); } });
Object.assign(icons.pBand, { 32: P => {
  P.rect(3, 3, 26, 26, 'k').outline().line(7, 22, 12, 11, 'U').line(12, 11, 19, 17, 'U').line(19, 17, 25, 7, 'U');
  for (const [x, y] of [[7, 22], [12, 11], [19, 17], [25, 7]]) P.bits(x - 2, y - 2, ['  J  ', ' JJJ ', 'JJWJJ', ' JJJ ', '  J  ']);
  return P.pxs([[6, 6], [17, 5], [27, 14], [9, 16], [15, 25], [24, 25], [21, 11], [5, 27]], 'S').pxs([[26, 21], [13, 21], [7, 11]], 'G'); } });
Object.assign(icons.pMod, { 32: P => {
  P.rect(4, 14, 4, 14, 'y').rect(8, 11, 2, 9, 'd').rect(10, 4, 9, 15, 'r').rect(19, 6, 3, 11, 'm').rect(22, 8, 4, 7, 'm').rect(26, 9, 3, 5, 'm').outline();
  P.rect(19, 6, 1, 11, '#').rect(22, 8, 1, 7, '#').rect(26, 9, 1, 5, '#');
  for (const x of [12, 14, 16]) P.rect(x, 6, 1, 11, '#');
  return P.rect(11, 5, 2, 1, 'W').rect(5, 15, 1, 6, 'W'); } });
icons.pTable[32] = 'T_TABLE@32';
icons.pSample[32] = 'T_SAMPLE@32';
// HELP: the machine's manual, spiral bound, a question on its cover (the HELP page, roadmap 11)
icons.mHELP = { is: 'the manual: a blue book, spiral bound, a white question mark on its cover (the HELP page)',
  12: P => P.rect(2, 1, 9, 10, 'b').outline().px(1, 2, 'S').px(1, 4, 'S').px(1, 6, 'S').px(1, 8, 'S')
    .px(5, 3, 'W').px(6, 3, 'W').px(7, 4, 'W').px(6, 5, 'W').px(6, 6, 'W').px(6, 8, 'W'),
  16: P => { P.rect(3, 2, 11, 12, 'b').outline(); for (const y of [4, 7, 10, 13]) P.rect(1, y, 3, 1, 'S');
    return P.bits(6, 4, [' WWW ', 'W   W', '    W', '   W ', '  W  ', '     ', '  W  ']); },
  24: P => { P.rect(4, 2, 17, 20, 'b').outline(); for (const y of [4, 8, 12, 16, 20]) P.rect(2, y, 4, 1, 'S');
    return P.bits(9, 6, [' WWWW ', 'WW  WW', '    WW', '   WW ', '  WW  ', '  WW  ', '      ', '  WW  ', '  WW  ']); },
  32: P => { P.rect(6, 3, 22, 26, 'b').outline(); for (const y of [5, 10, 15, 20, 25]) P.rect(3, y, 5, 2, 'S');
    return P.bits(12, 8, ['  WWWW  ', ' WWWWWW ', 'WWW  WWW', '     WWW', '    WWW ', '   WWW  ', '   WW   ', '   WW   ', '        ', '        ', '   WW   ', '   WW   ']); } };
// a mortarboard, the scholar's square cap, for COURSES: the board seen from the front and a little above (a wide
// diamond, its own outline over the cap), the cap under it, a yellow tassel from the button over the board's edge
const board = (P, top, cap, tassel) => { P.rect(...cap, 'k').poly(top, 'n').keyline('n').outline().swap('n', 'k'); return tassel(P); };
icons.mCOURSE = { is: 'a mortarboard: the square board, the cap under it, a yellow tassel hanging over its edge (COURSES)',
  12: P => board(P, [[0, 4], [6, 1], [12, 4], [6, 7]], [3, 5, 6, 5], P => P.px(6, 4, 'J').line(7, 4, 10, 5, 'J').rect(10, 6, 1, 4, 'J')),
  16: P => board(P, [[2, 6], [8, 3], [14, 6], [8, 9]], [5, 7, 6, 5], P => P.rect(8, 6, 1, 1, 'J').line(9, 6, 12, 7, 'J').rect(12, 8, 1, 4, 'J')),
  24: P => board(P, [[2, 9], [12, 4], [22, 9], [12, 14]], [7, 11, 10, 8], P => P.rect(11, 8, 2, 2, 'J').line(13, 9, 19, 11, 'J').rect(19, 12, 1, 5, 'J').rect(18, 17, 3, 2, 'J')),
  32: P => board(P, [[3, 12], [16, 5.5], [29, 12], [16, 18.5]], [9, 15, 14, 11], P => P.rect(15, 11, 2, 2, 'J').line(17, 12, 25, 15, 'J').rect(25, 16, 1, 7, 'J').rect(24, 23, 3, 3, 'J')) };
void sin; void saw; void tri;
