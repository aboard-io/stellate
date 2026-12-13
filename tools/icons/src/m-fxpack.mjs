import { addTouchSizes } from "../effects24.mjs";
// The effects of the DSP-88's second pack, each a thing a 1988 studio had, each size drawn for itself on whole pixels:
// a note and its copy a third higher (HARMONIZER), a string synth's keyboard with its gooseneck microphone (VOCODER),
// the coil of a reverb tank's spring (SPRING), a rotary speaker's horn spinning over its cabinet (ROTARY), a wah pedal
// from the side (WAH), a wave swelling and shrinking on a screen (TREMOLO), a light bulb lit (EXCITER), an open mouth
// (FORMANT), an S struck through (DE-ESSER), the ring modulator's sign (RING MOD), a rack unit's four push buttons
// (SPACE), a cassette (TAPE), a tuning fork (RESONATOR) a telephone handset (LO-FI) and a record (VINYL).
const PI = Math.PI;
// a wave's height column by column, a bar of flat colour centred on the screen's middle row (between rows c - 1 and c)
const swell = (P, x0, hs, c) => { hs.forEach((h, i) => P.rect(x0 + i, c - h / 2, 1, h, 'A')); return P; };

export const icons = {
  'fx:HARMONIZER': { is: 'a note and its copy a third higher, in a lighter colour: the harmonizer',
    12: P => P.bits(1, 7, ['.bbb', 'bbbb', 'bbbb', 'bbb.']).bits(7, 3, ['.ccc', 'cccc', 'cccc', 'ccc.']).outline().rect(4, 1, 1, 6, '#').rect(10, 0, 1, 3, '#'),
    16: P => P.bits(2, 9, ['.bbbb', 'bbbbb', 'bbbbb', 'bbbbb', 'bbbb.']).bits(9, 4, ['.cccc', 'ccccc', 'ccccc', 'ccccc', 'cccc.']).outline()
      .rect(6, 2, 1, 7, '#').rect(13, 1, 1, 3, '#') },
  'fx:VOCODER': { is: 'a string synth\'s keyboard with its gooseneck microphone: the vocoder',
    12: P => P.rect(6, 1, 3, 3, 'm').rect(1, 8, 10, 3, 'W').outline().pxs([[7, 5], [6, 6]], '#')
      .rect(2, 8, 1, 2, '#').rect(4, 8, 1, 2, '#').rect(7, 8, 1, 2, '#').rect(9, 8, 1, 2, '#'),
    16: P => P.rect(9, 2, 3, 4, 'm').rect(2, 9, 12, 2, 'd').rect(2, 11, 12, 3, 'W').outline().pxs([[10, 7], [9, 8]], '#')
      .rect(4, 9, 1, 1, 'E').rect(3, 11, 1, 2, '#').rect(5, 11, 1, 2, '#').rect(8, 11, 1, 2, '#').rect(10, 11, 1, 2, '#').rect(12, 11, 1, 2, '#') },
  'fx:SPRING': { is: 'a coiled spring, turn on turn, as in a reverb tank: spring reverb',
    12: P => { for (const t of [1, 4, 7]) P.bits(1, t, ['.....mmmm.', 'mmmmmmmmmm', '.mmmm.....']); return P.outline(); },
    16: P => { for (const t of [2, 5, 8, 11]) P.bits(2, t, ['......mmmmm.', 'mmmmmmmmmmmm', '.mmmmm......']); return P.outline(); } },
  'fx:ROTARY': { is: 'a rotary speaker: its horn spinning on top of its wooden cabinet',
    12: P => P.bits(1, 1, ['........mm', 'mmmmmmmmmm', 'mmmmmmmmmm', 'mm........']).rect(3, 5, 6, 6, 'n').outline().rect(4, 7, 4, 1, '#'),
    16: P => P.bits(2, 2, ['..........mm', 'mmmmmmmmmmmm', 'mmmmmmmmmmmm', 'mm..........']).rect(4, 6, 8, 8, 'n').outline().rect(5, 8, 6, 1, '#').rect(5, 11, 6, 1, '#') },
  'fx:WAH': { is: 'a wah pedal from the side, its treadle rocked up on its base',
    12: P => P.bits(1, 1, ['........mm', '......mmmm', '....mmmm..', '..mmmm....', 'mmmm......', 'mm........']).rect(1, 8, 10, 3, 'd').rect(3, 7, 2, 1, 'd').outline(),
    16: P => P.bits(2, 2, ['..........mm', '........mmmm', '......mmmm..', '....mmmm....', '..mmmm......', 'mmmm........', 'mm..........']).rect(2, 10, 12, 4, 'd').rect(4, 9, 2, 1, 'd').outline() },
  'fx:TREMOLO': { is: 'a wave on a screen, swelling and shrinking twice: its loudness rising and falling',
    12: P => swell(P.rect(1, 1, 10, 10, 'k').outline(), 2, [2, 4, 8, 4, 2, 2, 4, 8], 6),
    16: P => swell(P.rect(2, 2, 12, 12, 'k').outline(), 3, [2, 6, 10, 6, 2, 2, 6, 10, 6, 2], 8) },
  'fx:EXCITER': { is: 'a light bulb, lit: the sound brightened (the exciter)',
    12: P => P.bits(1, 1, ['...yyyy...', '.yyyyyyyy.', 'yyyyyyyyyy', 'yyyyyyyyyy', '.yyyyyyyy.', '..yyyyyy..', '...SSSS...', '...GGGG...', '...SSSS...']).outline().rect(3, 3, 1, 1, 'W'),
    16: P => P.bits(2, 2, ['....yyyy....', '..yyyyyyyy..', '.yyyyyyyyyy.', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', '.yyyyyyyyyy.', '..yyyyyyyy..', '...yyyyyy...', '....SSSS....', '....GGGG....', '....SSSS....', '.....GG.....']).outline().rect(4, 5, 1, 2, 'W') },
  'fx:FORMANT': { is: 'an open mouth, its lips round a vowel: the formants',
    12: P => P.bits(1, 2, ['..rr..rr..', '.rrrrrrrr.', 'rrrrrrrrrr', 'rrWWWWWWrr', 'rrKKKKKKrr', 'rrKKKKKKrr', 'rrrKKKKrrr', '.rrrrrrrr.', '..rrrrrr..']).outline(),
    16: P => P.bits(2, 3, ['...rr..rr...', '.rrrrrrrrrr.', 'rrrrrrrrrrrr', 'rrrWWWWWWrrr', 'rrKKKKKKKKrr', 'rrKKKKKKKKrr', 'rrKKKKKKKKrr', 'rrrKKKKKKrrr', '.rrrrrrrrrr.', '..rrrrrrrr..']).outline() },
  'fx:DE-ESSER': { is: 'an S, a hiss, struck through in red: the esses taken down',
    12: P => P.bits(1, 2, ['..ggggggrr', '.ggggggrrr', '.gg...rrr.', '.ggggrrr..', '..ggrrrgg.', '...rrr.gg.', '..rrrgggg.', '.rrrgggg..']).outline(),
    16: P => P.bits(2, 3, ['..ggggggggrr', '.ggggggggrrr', 'ggg.....rrr.', 'ggg....rrr..', '.gggggrrr...', '..gggrrrggg.', '....rrr..ggg', '...rrr...ggg', '..rrrgggggg.', '.rrrgggggg..']).outline() },
  'fx:RING MOD': { is: 'a ring with a cross in it: the ring modulator\'s sign, two signals multiplied',
    12: P => P.ring(6, 6, 5, 2, 'o').outline().line(4, 4, 7, 7, 'K').line(7, 4, 4, 7, 'K'),
    16: P => P.ring(8, 8, 6, 2, 'o').outline().line(5, 5, 10, 10, 'K').line(10, 5, 5, 10, 'K') },
  'fx:SPACE': { is: 'a rack unit with four push buttons in a row: the chorus\'s four modes',
    12: P => { P.rect(1, 2, 10, 4, 'd').rect(1, 6, 10, 4, 'K').outline(); for (const x of [2, 4, 7, 9]) P.rect(x, 7, 1, 2, 'W'); return P.rect(2, 3, 1, 1, 'E'); },
    16: P => { P.rect(2, 3, 11, 4, 'd').rect(2, 8, 11, 4, 'w').outline(); for (const x of [4, 7, 10]) P.rect(x, 8, 1, 4, '#'); return P.rect(2, 7, 11, 1, '#').rect(3, 4, 1, 1, 'E'); } },
  'fx:TAPE': { is: 'a cassette, its tape wound on the left hub: tape (its warmth, its hiss)',
    12: P => P.rect(1, 1, 10, 8, 'd').rect(3, 9, 6, 2, 'd').outline().rect(3, 3, 6, 3, 'K').rect(3, 3, 3, 3, 'B').rect(4, 4, 1, 1, 'W').rect(7, 4, 1, 1, 'W'),
    16: P => P.rect(2, 2, 12, 9, 'd').rect(4, 11, 8, 2, 'd').outline().rect(4, 4, 8, 4, 'K').rect(4, 4, 4, 4, 'B').rect(5, 5, 2, 2, 'W').rect(9, 5, 2, 2, 'W') },
  'fx:RESONATOR': { is: 'a tuning fork, ringing: the resonator',
    12: P => P.bits(2, 1, ['mm....mm', 'mm....mm', 'mm....mm', 'mm....mm', 'mm....mm', 'mmm..mmm', '.mmmmmm.', '...mm...', '...mm...', '...mm...']).outline(),
    16: P => P.bits(4, 2, ['mm....mm', 'mm....mm', 'mm....mm', 'mm....mm', 'mm....mm', 'mm....mm', 'mmm..mmm', '.mmmmmm.', '...mm...', '...mm...', '...mm...', '...mm...']).outline()
      .rect(1, 3, 1, 2, '#').rect(14, 3, 1, 2, '#').rect(1, 6, 1, 2, '#').rect(14, 6, 1, 2, '#') },
  'fx:VINYL': { is: 'a record seen from above, its label in the middle, a tone arm on it: a record on a turntable',
    12: P => P.ell(5, 6, 4, 4, 'K').rect(4, 5, 2, 2, 'r').rect(9, 1, 2, 2, 'W').rect(9, 3, 2, 2, 'W').rect(8, 5, 2, 2, 'W').outline(),
    16: P => P.ell(7, 8, 5, 5, 'K').ring(7, 8, 4, 2, 'd', 3.6, 5.2).rect(6, 7, 3, 3, 'r').rect(12, 1, 2, 2, 'W').rect(12, 3, 2, 3, 'W').rect(11, 6, 2, 2, 'W')
      .rect(10, 8, 2, 2, 'W').outline().shift(0, 1) },
  'fx:LO-FI': { is: 'a telephone handset: the sound down a phone line',
    12: P => P.ring(3, 9, 6, 2, 'r', 1.5 * PI, 2 * PI).rect(1, 1, 4, 3, 'r').rect(8, 7, 3, 4, 'r').outline(),
    16: P => P.ring(4, 12, 8, 3, 'r', 1.5 * PI, 2 * PI).rect(2, 2, 5, 3, 'r').rect(11, 9, 3, 5, 'r').outline() },
};

addTouchSizes(icons);
