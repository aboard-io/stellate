# SAWMILL

Beat repeat, and slices. It holds the last bar of what it hears, and plays pieces of it again in time with the song. An insert like
any other: Devices, Effects, Rhythm.

| Where | What |
| --- | --- |
| `src/stellate88/Sawmill.h`, `Sawmill.cpp` | The sound: 155 settings, their order for good, its meters, its price |
| `ui/spl/effects/modulation/sawmill.spl` | The settings' names, units and words, and 23 presets |
| `ui/kit/fx-sawmill.js` | The picture, the button, the ready patterns, and the parts under it |
| `ui/model.js` | Where each setting starts, and the price again (`M.sawmillCost`) |
| `tests/sawmill.cpp` (`s88sawmill`) | The sound's test. With a name, one part of it: `s88sawmill clicks` |
| `tests/sawmill.test.mjs`, `tests/commands/sawmill.js`, `tests/browser/sawmill.mjs` | The picture against the engine, the commands, the page |
| `tools/sawmill_lab.cpp`, `tools/listen/sawmill.mjs` | The page's fixture, and every preset for the ear, dry and wet at the same loudness |

## The sound's way

What comes in is written round a ring. Beside it stands where each line of the song fell, 24 to a sixteenth, so a piece begins on
its line whatever the tempo did meanwhile. All places come from the song's clock. A loop's seam is known ahead (`FxCtx.turn16`),
and so is how late the effects before it are (`FxCtx.late`).

| Word | What it is |
| --- | --- |
| A run | A piece and its repeats. Its first pass is the sound itself, so nothing is late |
| A seam | The change from one piece to the next. It goes across before the line, so a hit on the line is whole |
| Find the hit | An attack a little ahead of the line moves the seam ahead of it: 18 ms early is still whole |
| Repeat now | From the last line on. Pressed late, it plays at once what the line began |
| Dice | Fall by the bar, the step and the number under Dice, never by the clock. An export is what was heard |

A step plays its slice from this bar if it has gone by, and from the last bar if not. Its own slice, as it is, is the sound that
comes in. The same slice turned round or pitched is the last bar's.

A size that changes: halves and doubles go by whole repeats. Faster and Slower go by a part of an octave a repeat, and the whole
run is then stretched a little so that it ends on its line.

A seam's length is a part of the piece, at most what Seam says. How alike the two sides are says how much each gives, so a
steady tone does not swell and noise does not dip.

## Settings past the hundredth

An insert may have 160 settings (`insertCapacity`). `INSERT 1 P101` to `INSERT 3 P160` stand at the very end of the list of
destinations, so the numbers in older songs hold. A program's text is cut at 20000 letters: this one's is 19892, and
`tools/make_micro_ports.mjs` now says so when one is longer.

## Measured

| What | Measured |
| --- | --- |
| 19 sizes at 60, 120 and 174 BPM, at 44.1, 48 and 96 kHz: 513 repeats | The furthest 0.50 samples from its line |
| A tempo that goes from 90 to 130 | 0.73 samples |
| Runs in a loop at 60, 120, 123 and 174.3 BPM | None in a wrong place |
| Begun in the middle of a run | On the grid from the next line |
| After an effect 1000 samples late | The same, 1000 samples later |
| A kit's hits 0, 4, 10 and 18 ms ahead of the line | Their attacks bit for bit |
| The steepest step at a seam against the dry sound's | 1.0 to 2.2 times. The sharpest bend no more than the dry's |
| Blocks of 1, 17, 64, 100 and 256 | Apart by 0.00000012 at most |
| Chance at 50 % | 48 % of the runs |
| Memory | 2.02 MB at 44.1 and 48 kHz, 4.02 at 96. None until it is used: a slot is 888 bytes |
| The longest piece | 5.36 s: a bar at 45 BPM |

| Against HALL 16, whose price is 364 | |
| --- | ---: |
| As it comes | 5 |
| Repeats | 19 |
| Pitched down and filtered | 203 to 213 |
| Up by octaves | 226 to 362 |

Priced at 24 as it starts, 220 where pieces are turned or go down, 400 where they go up.

## Not known

- Nobody has heard it. The presets were seen as numbers: where each differs from the dry sound, and by how much.
- The first seam's old side is the sound as it comes. A hit more than 12 ms ahead of that line cannot be foreseen there.
- A repeat pitched up runs out of its piece early, and is then silent.
- The engine in `ui/` is older than SAWMILL: until it is built again, the page shows it and it does not sound. The browser test feeds
  the picture its readings.
- `s88dests` fails on every setting past the sixteenth, as it did before: its songs have no insert with so many. That lanes reach
  SAWMILL's is held by `s88sawmill lanes`.
- The seams were measured on a synthetic kit, a tone and noise.
