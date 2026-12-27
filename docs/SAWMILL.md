# SAWMILL

Beat repeat, and slices. It holds the last bar of what it hears, and plays pieces of it again in time with the song. An insert like
any other: Devices, Effects, Rhythm.

![At the desk, repeats](pictures/sawmill-desk-repeats.jpg)
![At the desk, slices](pictures/sawmill-desk-slices.jpg)
![On a phone](pictures/sawmill-phone-slices.jpg)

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
its line whatever the tempo did meanwhile. All places come from the song's grid (`Tempo.h`, `SongGrid`): its metre, its loop, its swing.
Where the sound is in it, however late, `HeardClock` says, as for Camshaft. While the transport stands, a clock of its own begins with
the sound that wakes it.

A bar is the song's. In a waltz *1 bar* is three beats, and slices of 1/16 are twelve. Beats and notes are the same in any metre. A
run that would begin past the end of its time begins at the last place where it fits. Slices are cut on the song's swung lines. A run's
own lines are even: a roll that swings is not a roll.

| Word | What it is |
| --- | --- |
| A run | A piece and its repeats. Its first pass is the sound itself, so nothing is late |
| A seam | The change from one piece to the next. It goes across before the line, so a hit on the line is whole |
| Find the hit | An attack a little ahead of the line moves the seam ahead of it: 18 ms early is still whole |
| Repeat now | From the last line on. Pressed late, it plays at once what the line began. It is played, not edited: Undo does not know of it. Any way of letting go ends it, also when the face goes away. If a song was kept with it on, the button says *Let go* |
| Backwards | A piece turns on its line and ends in its attack. Before the line it runs up to the turn, so there is no gap |
| Dice | Fall by the bar, the step and the number under Dice, never by the clock. An export is what was heard |

A step plays its slice from this bar if it has gone by, and from the last bar if not. Its own slice, as it is, is the sound that
comes in. The same slice turned round or pitched is the last bar's.

A size that changes: halves and doubles go by whole repeats. Faster and Slower go by a part of an octave a repeat, and the whole
run is then stretched a little so that it ends on its line.

A seam's length is a part of the piece, at most what Seam says. How alike the two sides are says how much each gives, so a
steady tone does not swell and noise does not dip.

## Settings past the hundredth

An insert may have 160 settings (`insertCapacity`). `INSERT 1 P101` to `INSERT 3 P160` stand at the very end of the list of
destinations, so the numbers in older songs hold. A program's text is cut at 20000 letters: this one's is 19831, and
`tools/make_micro_ports.mjs` now says so when one is longer.

## Measured

| What | Measured |
| --- | --- |
| 19 sizes at 60, 120 and 174 BPM, at 44.1, 48 and 96 kHz: 513 repeats | The furthest 0.50 samples from its line |
| A tempo that goes from 90 to 130 | 0.73 samples |
| Runs in a loop at 60, 120, 123 and 174.3 BPM | None in a wrong place |
| Begun in the middle of a run | On the grid from the next line |
| After an effect 1000 samples late | The same, 1000 samples later |
| Held 40 seconds as the tempo goes from 90 to 150 and back | The same piece, within 2 samples of its line |
| A kit's hits 0, 4, 10 and 18 ms ahead of the line | Their attacks bit for bit |
| The steepest step at a seam against the dry sound's | 1.0 to 2.2 times. The sharpest bend no more than the dry's |
| Blocks of 1, 17, 64, 100 and 256 | Apart by 0.00000012 at most |
| Chance at 50 % | 48 % of the runs |
| Memory | 2.04 MB at 44.1 and 48 kHz, 4.04 at 96. None until it is used: a slot is 904 bytes |
| The longest piece | 5.35 s at any rate: a bar of four at 45 BPM |
| 23 presets as loud as the sound before | -0.7 to +1.2 dB |

| Against HALL 16, whose price is 364 | |
| --- | ---: |
| As it comes | 5 |
| Repeats | 19 |
| Pitched down and filtered | 203 to 213 |
| Up by octaves | 226 to 362 |

Priced at 24 as it starts, 220 where pieces are turned or go down, 400 where they go up.

## Round 3

Each of these has a test in `tests/sawmill.cpp` that fails on the engine of before, or one in the page's tests.

**Mended**

- A bar was sixteen sixteenths in every song (`metre`), and slices ignored the swing (`swung`).
- It ran by the transport alone. With the song stopped a held repeat had no time to go by, and let go it could stay (`stands`).
- Another number of slices while it plays moved the pattern off the beat (`finer`).
- A leap by whole bars went on with the old run, and Mix back from 0 played what it had held before (`leaps`).
- A slower tempo left a hole before the next repeat. Behind a late effect a new tempo was taken for a leap. A long hold lost its piece as the
  tempo turned (`slower`).
- Begun in the middle of a run of dotted pieces, it repeated on other lines. A run went over the loop's seam (`middle`).
- An octave up with *Doubles* read what the ring had held five seconds ago (`beyond`). Backwards, a piece began early and read past its edge
  (`pattern`).
- The longest piece was not the same at every rate (`memory`). The price left out what a hand can hold over slices (`beyond`).
- *Repeat now* made steps of Undo and wiped Redo, could not let go what it found held, and stayed on when the face went away. Something else
  that is edited meanwhile and undone does not bring the hold back.
- The picture shows what is held, and where it was cut. It draws the song's bar.
- *Shuffle* is **Other slices**, and *End* is **Out**. Slices are called by their length. Beats in goes only as far as it does something, and
  a slice no further than the bar has slices.
- At the desk Piece, Slices, Mix and the line under them are in sight at 1440 by 900. For that Piece stands under Length while it plays slices.
- *Pickup into the bar*, which is also how it starts, came in every bar: now in every second one. *Stutter a voice* has 1/16 for 1/32, an open
  gate and longer seams. *There and back* turns halves of a bar, once in four bars.

**Not so**

- The loop's start was lost: true of the copy that was read. The branch had it right before this round.
- The phone's message over the cells comes to a mouse that rests there. A finger does not get it: the pictures were made with a mouse.
- The browser's engine was built again when the effects were joined.

**Left**

- The picture of what it makes is worked out from the settings. It does not show which slices the dice chose, nor the tape stop or the filter.
- No hearing a slice before it is laid down, no keeping a bar as it is, and no button for backwards or nothing on a step: on a phone that is
  the slider, with a keyboard `-` and `0`.
- What a hand holds cannot be recorded from the button. A lane on Repeat now can be drawn.
- Printing a take (`TakeEdit.cpp`) has no metre and no place in the song: there a bar is sixteen.
- A search for a hit is still a burst of work on one block.

## Not known

- Nobody has heard the takes of this round. Whether the three presets are good now is for an ear to say.
- Bars are counted from the song's start. A section that is not a whole number of the metre's bars moves them against the parts.
- The first seam's old side is the sound as it comes. A hit more than 12 ms ahead of that line cannot be foreseen there.
- A repeat pitched up runs out of its piece early, and is then silent. So is a short swung slice on a long step.
- The seams were measured on a synthetic kit, a tone and noise.
