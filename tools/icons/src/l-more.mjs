import { addTouchSizes } from "../effects24.mjs";
// Icons for the things that came after the set: the STELLATE 84 music driver (a tracker's table on a screen, its playing row
// lit), a pad muted (a pad struck through), LOW CUT (the high-pass curve on a screen), the chip budget (a strip of
// slots, most of them taken), and four effects coming with the effects chain: FUZZ (a round fuzz pedal), DOUBLER (a
// wave and its copy a little behind), REVERSE (a hit's envelope backwards: a swell cut off) and WIDTH (the sound
// pushed out to both sides). Each size drawn for itself; the screens are the screen of OSC, PD and TRANSIENT.

// a dark screen filling the box at n (12: touching the outline; 16 and 24: a pixel clear)
const screen = (P, n) => n === 12 ? P.rect(1, 1, 10, 10, 'k').outline() : P.rect(2, 2, n - 4, n - 4, 'k').outline();
// a line of flat colour through columns x0.., one y per column, joined up and down
// an envelope: dim under its edge down to the floor, the edge bright
const env = (P, x0, tops, floor) => { tops.forEach((y, i) => P.rect(x0 + i, y, 1, floor - y + 1, 'T')); return trace(P, x0, tops, 'A'); };
const trace = (P, x0, ys, ch) => { ys.forEach((y, i) => { const p = i ? ys[i - 1] : y; P.rect(x0 + i, Math.min(p, y), 1, Math.abs(p - y) + 1, ch); }); return P; };

// a 3x5 type for the tracker's numbers at 32
const GLYPH = { C: ['###', '#..', '#..', '#..', '###'], D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], G: ['###', '#..', '#.#', '#.#', '###'],
  '-': ['...', '...', '###', '...', '...'], '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'], '7': ['###', '..#', '.#.', '.#.', '.#.'], F: ['###', '#..', '##.', '#..', '#..'], A: ['###', '#.#', '###', '#.#', '#.#'] };
const type = (P, x, y, text, ch) => { [...text].forEach((c, i) => { const g = GLYPH[c]; if (g) g.forEach((r, j) => [...r].forEach((b, k) => { if (b === '#') P.px(x + i * 4 + k, y + j, ch); })); }); return P; };
export const icons = {
  driver: { lint: { weight: 'a screen fills its box, like the other screens' }, is: 'a tracker\'s table on a screen, rows of numbers, the row playing lit: the STELLATE 84 music driver',
    12: P => { P.rect(1, 1, 10, 10, 'K').outline(); for (const y of [2, 4, 9]) P.rect(2, y, 2, 1, 'T').rect(5, y, 4, 1, 'T'); return P.rect(1, 6, 10, 2, 'O').rect(2, 6, 2, 1, 'K').rect(5, 6, 4, 1, 'K'); },
    16: P => { P.rect(2, 2, 12, 12, 'K').outline(); for (const y of [4, 6, 11, 13]) P.rect(4, y, 2, 1, 'T').rect(7, y, 5, 1, 'T'); return P.rect(2, 8, 12, 2, 'O').rect(4, 8, 2, 1, 'K').rect(7, 8, 5, 1, 'K'); },
    24: P => { P.rect(2, 2, 20, 20, 'K').outline(); for (const y of [4, 7, 10, 17, 20]) P.rect(4, y, 3, 1, 'T').rect(9, y, 4, 1, 'T').rect(15, y, 5, 1, 'T');
      return P.rect(2, 13, 20, 2, 'O').rect(4, 13, 3, 1, 'K').rect(9, 13, 4, 1, 'K').rect(15, 13, 5, 1, 'K'); },
    // at 32: real rows of a tracker, a note and its instrument, a dim column of row numbers, the row playing in orange
    32: P => { P.rect(3, 3, 26, 26, 'K').outline().rect(9, 4, 1, 24, 'N');
      type(P, 4, 5, '0', 'G'); type(P, 11, 5, 'C-4', 'T'); type(P, 4, 11, '1', 'G'); type(P, 11, 11, '---', 'T');
      P.rect(3, 16, 26, 7, 'O').rect(9, 16, 1, 7, 'K'); type(P, 4, 17, '3', 'K'); type(P, 11, 17, 'E-4', 'K');
      return type(P, 4, 24, '4', 'G').rect(11, 24, 15, 4, 'K').rect(11, 26, 11, 1, 'T'); } },
  padmute: { is: 'a drum pad struck through in red: this pad muted',
    12: P => P.rect(1, 1, 10, 10, 'm').outline().line(2, 9, 9, 2, 'E', 2),
    16: P => P.rect(2, 2, 12, 12, 'm').outline().line(3, 12, 12, 3, 'E', 2),
    24: P => P.rect(3, 3, 18, 18, 'm').outline().line(5, 18, 18, 5, 'E', 3) },
  lowcut: { lint: { weight: 'a screen fills its box, like the other screens' }, is: 'the high-pass curve on a screen, the lows rolled off: LOW CUT',
    12: P => trace(screen(P, 12), 2, [9, 8, 6, 4, 3, 3, 3, 3], 'A'),
    16: P => trace(screen(P, 16), 3, [13, 12, 10, 8, 6, 5, 4, 4, 4, 4], 'A').rect(5, 4, 1, 1, 'G').rect(5, 6, 1, 1, 'G').rect(5, 8, 1, 1, 'G'),
    24: P => trace(screen(P, 24), 3, [21, 20, 19, 17, 15, 12, 10, 8, 7, 6, 6, 5, 5, 5, 5, 5, 5, 5], 'A') },
  budget: { is: 'a strip of slots, most of them taken: the chip budget',
    12: P => P.rect(1, 3, 10, 6, 'G').outline().rect(2, 4, 2, 4, 'J').rect(4, 4, 1, 4, '#').rect(5, 4, 2, 4, 'J').rect(7, 4, 1, 4, '#').rect(8, 4, 2, 4, 'K'),
    16: P => P.rect(2, 4, 12, 8, 'G').outline().rect(3, 5, 2, 6, 'J').rect(5, 5, 1, 6, '#').rect(6, 5, 2, 6, 'J').rect(8, 5, 1, 6, '#').rect(9, 5, 2, 6, 'J').rect(11, 5, 1, 6, '#').rect(12, 5, 1, 6, 'K'),
    24: P => P.rect(2, 6, 20, 12, 'G').outline().rect(4, 8, 3, 8, 'J').rect(7, 8, 1, 8, '#').rect(8, 8, 3, 8, 'J').rect(11, 8, 1, 8, '#').rect(12, 8, 3, 8, 'J').rect(15, 8, 1, 8, '#').rect(16, 8, 4, 8, 'K') },
  'fx:FUZZ': { is: 'a round fuzz pedal, its two knobs and its footswitch: fuzz',
    12: P => P.disc(6, 6, 5, 'b').outline().rect(3, 3, 2, 2, 'K').rect(7, 3, 2, 2, 'K').rect(5, 7, 2, 2, 'S'),
    16: P => P.disc(8, 8, 6, 'b').outline().rect(4, 4, 2, 2, 'K').rect(10, 4, 2, 2, 'K').rect(7, 9, 2, 2, 'S').rect(6, 11, 4, 1, 'G') },
  'fx:DOUBLER': { is: 'a wave and its copy a little behind it, on a screen: doubled',
    12: P => trace(trace(P.rect(1, 1, 10, 10, 'K').outline(), 2, [3, 2, 2, 3, 4, 5, 5, 4], 'T'), 2, [7, 6, 6, 7, 8, 9, 9, 8], 'A'),
    16: P => trace(trace(P.rect(2, 2, 12, 12, 'K').outline(), 3, [4, 3, 3, 4, 5, 6, 7, 7, 6, 5], 'T'), 3, [9, 8, 8, 9, 10, 11, 12, 12, 11, 10], 'A') },
  'fx:REVERSE': { is: 'the envelope of a hit backwards on a screen, swelling then cut off: reversed',
    12: P => env(screen(P, 12), 2, [8, 8, 7, 7, 6, 5, 4, 3], 9).rect(9, 3, 1, 7, 'A'),
    16: P => env(screen(P, 16), 3, [12, 12, 11, 11, 10, 9, 8, 7, 5, 4], 13).rect(12, 4, 1, 10, 'A') },
  'fx:WIDTH': { is: 'two arrows pushing out from a line in the middle to both sides: the stereo width',
    12: P => P.rect(3, 2, 1, 1, 'g').rect(8, 2, 1, 1, 'g').rect(2, 3, 2, 1, 'g').rect(8, 3, 2, 1, 'g').rect(1, 4, 3, 1, 'g').rect(8, 4, 3, 1, 'g').rect(1, 5, 4, 1, 'g').rect(7, 5, 4, 1, 'g').rect(1, 6, 4, 1, 'g').rect(7, 6, 4, 1, 'g').rect(1, 7, 3, 1, 'g').rect(8, 7, 3, 1, 'g').rect(2, 8, 2, 1, 'g').rect(8, 8, 2, 1, 'g').rect(3, 9, 1, 1, 'g').rect(8, 9, 1, 1, 'g').outline().rect(5, 1, 2, 10, 'K'),
    16: P => P.rect(4, 3, 1, 1, 'g').rect(11, 3, 1, 1, 'g').rect(3, 4, 2, 1, 'g').rect(11, 4, 2, 1, 'g').rect(2, 5, 3, 1, 'g').rect(11, 5, 3, 1, 'g').rect(2, 6, 5, 1, 'g').rect(9, 6, 5, 1, 'g').rect(2, 7, 5, 1, 'g').rect(9, 7, 5, 1, 'g').rect(2, 8, 3, 1, 'g').rect(11, 8, 3, 1, 'g').rect(3, 9, 2, 1, 'g').rect(11, 9, 2, 1, 'g').rect(4, 10, 1, 1, 'g').rect(11, 10, 1, 1, 'g').outline().rect(7, 2, 2, 12, 'K') },
};

addTouchSizes(icons);
