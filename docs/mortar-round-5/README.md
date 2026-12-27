# MORTAR, round 5: what was heard and read

This folder is notes for the next round. Take it out again in the last commit.

## Heard, blind (one listener, twice each, dry kit hidden among the files, matched in loudness)

| Club machine kit | | Room kit, model | first / second hearing, other order |
| --- | --- | --- | --- |
| Trap low end | 9 | dry | 9 / 9 |
| Snap it forward | 8.5 | Glue and warmth | 8.5 |
| Rumble under techno | 8 | Nobody notices | – / 9 |
| Weight for house | 8 | Trap low end | 8 |
| dry | 7 | Tame the hats | 8 |
| Glue and warmth | 7 | as it starts | – / 8 |
| Dusty break | 6.5 | Boom bap | 7.5 |
| Tight machine | 6: thin, papery kick | Garage band | 6 |
| Blown speaker | 3: a hollow, pitched grunt after the kick | Open the room | **5 / 5**: fuzzy, vibrating kick tail, cymbals breathe |
| | | Dry the room | **4 / 6**: tearing at the attack |
| | | Behind the band | **2 / 4**: "a pitched, wobbling buzz follows the kick. Sounds broken" |

The new low note is what works best. **The loudest fault is in Punch, and it is not in either reader's list.**

## 1. Punch rattles: its gain goes up and down with the waves of the kick (first, by far)

Measured with `mortar_lab play` on the room kit's dry take, everything else off (`gain.py`, `sets.txt`: output over input, each 4 ms,
20 to 180 ms into the first bar):

    Attack -10 dB alone   -6.1 -4.6 -1.7  0.0 -3.5 -2.9 -2.3 -1.7 -2.7 ... -1.3 -3.4 -5.8 -4.9 ... -0.1  0.0 ... -3.8 -3.0 -2.4  0.0
    Sustain +13 dB alone  -0.1  0.2  1.2  2.2  0.8  0.7 ... 5.6 5.6 4.5 2.4 2.0 1.9 1.1 1.1 1.1 2.1 3.2 3.9 5.0 5.9 4.7 4.0

4 to 6 dB, once a wave or once in two. That is the buzz. Why: `e1` holds a peak for 9 ms (`Mortar.cpp:158`) and then falls in 18 ms. Half
a wave of 50 Hz is 10 ms, and a skin's two halves are not alike, so it is a whole wave, 20 to 25 ms, between equal peaks. `e1` falls
between them and jumps back. Then `shaped` hears each jump as a new hit (Attack), and `e3 / e1` as a sound that dies away (Sustain),
and `soon` (0.4 ms) lets all of it through.

A hold of 26 or 34 ms made it better, and did not cure it: the fall is still a run of steps. What we want: a follower that does not
move with the wave of any drum from 35 Hz up, and still meets a hit within a millisecond. One way: the greatest of the last 30 ms
(a sliding maximum, bounded work), smoothed on its way down; and a rise counts only when it stands over that. Find your own if it is
better. The proof is a number: over the tail of a steady-falling 40, 50, 60 and 80 Hz kick, and one whose halves are unlike, the gain
may turn round no more than once and by no more than 0.3 dB; the same on the room kit's own kick. Then ghost strokes (codex.md, 1E).

## 2. Then codex.md, in its own order

A (a note held back comes again when the drum stops), B (a roll loses its note), D (block size after a sleep), C and the words for it
(a bass's first moment strikes the note: say so where Under is explained). In key shows the note it really plays (G1 or D1).
Check each by a test first, as before; say which were not so.

## 3. Presets

After 1, hear for yourself what the numbers say of Behind the band, Open the room, Dry the room and Tight machine. A gentle name must
give a gentle sound. `node tools/listen/mortar.mjs`; I have the takes heard again here.
