# CAMSHAFT

Effects by steps: seven lanes over one grid, in time with the song. An insert like any other: Devices, Effects, Rhythm.

| Where | What |
| --- | --- |
| `src/stellate88/Camshaft.h`, `Camshaft.cpp` | The sound: 42 settings, their order for good, seven rows of steps, its meters, its price |
| `ui/spl/effects/modulation/camshaft.spl` | The settings' names, units and words, the rows it starts with, and 20 presets |
| `ui/kit/fx-camshaft.js` | The lanes that are drawn on, and the parts beside them |
| `ui/model.js` | Where each setting and row starts, how a row is read and written, and the price again (`M.camshaftCost`) |
| `tests/camshaft.cpp` (`s88camshaft`) | The sound's test |
| `tests/camshaft.test.mjs`, `tests/commands/camshaft.js`, `tests/browser/camshaft.mjs` | In the engine as the song plays it, the commands, the page |
| `tools/listen/camshaft.mjs` | Takes for a listener, dry and wet, equally loud |

![On a desk](pictures/camshaft-desk.jpg)
![On a phone](pictures/camshaft-phone.jpg)

## The sound's way

Pitch, crush, filter, level, pan. The echo and the room are thrown into after that, and ring on over the steps that follow. A lane
that is off or has no step takes no time, and no memory of its own.

| Lane | A step is |
| --- | --- |
| Level | How open the gate is. Gate says how long, Rise and Fall how soft |
| Filter | How far the cutoff goes from Cutoff. Low, band or high |
| Crush | How coarse, in time and in level |
| Pitch | -24 to 24: steps of the song's key, semitones, or a bend |
| Pan | -100 to 100 |
| Echo, Room | How much is thrown in |

## A row

A slot keeps `rows`, seven texts. Steps are apart by spaces.

| Written | Means |
| --- | --- |
| `80` | That much |
| `.` | A rest |
| `60?50` | Half the time |
| `80_` | Held on into the next |
| `20/` | Gliding to the next |

`insert.row` sets one (`k` the lane, `value` the text). A row may be longer than its lane's length: the rest is kept, and not played.

## Its place in the song

A step is worked out from the song's place at each sample, and not counted, so a tempo that turns, a loop and a start in the middle of
a bar need no care of their own. The step's edge falls where the sequencer puts a note on that sixteenth, swing included.
The dice are a sum of the seed, the slot, the lane, the step and the round, so an export has what was heard. Dice again says how many
bars a round is: bars of the song's own metre (`SongGrid::bar`, from `song.meter`).

When the transport stands, a clock of its own begins at the first step with the sound that wakes it, at the song's tempo. It goes on
until nothing has come in for a beat. What rings as the song is stopped goes on from its place (`HeardClock`, Tempo.h).

The sound may come to it late, and the tempo may have changed since it was made. `HeardClock` keeps the lines the transport went along, so
a step is on its own sound all the same.

## How loud

What the level lane takes away is given back, up to 6 dB, by its steps, their chance and the gate alone. So the lane can be switched off
without a leap, and Output starts next to 0 dB. There is no ceiling after it: a filter with much resonance and two throws can be louder
than what came in, and the master's limiter is what holds it.

## Measured

| What | Measured |
| --- | --- |
| The grid: 1923 steps, six divisions, three tempos, three rates, even and swung | At most 0.026 ms off |
| A tempo from 90 to 150 | At most 0.020 ms off |
| Blocks of 1, 37, 256 and 1000 samples | At most 0.0000031 apart |
| Each kick's first 150 ms, as it starts | +1.7 to +1.9 dB of what came in (it was -10.5 to +3.5) |
| Two leaps of the tempo, given its sound 0, 1000 and 5000 samples late | Each step within 0.01 ms of its sound (it was 25 ms off) |
| What is left of the sound as it came, an octave and two up | -48 dB at worst (it was -12) |
| The worst click at a step, a held tone | -52 dB (the pitch). The hardest gate -87 dB |
| A setting thrown from end to end | -45 dB over 5 kHz at worst. Another echo time runs the tone up, as on a tape |
| The tail of a kick, 40 to 80 Hz | At most -39.5 dB of it over 600 Hz |
| 40 patterns at random | The loudest sample 3.8 |
| As it starts | -0.5 and -0.6 dB on two pads, -0.2 on a bass, +1.7 and +1.1 on drums |
| Each preset, on the sound it is for | Within 1.1 dB |

| Nanoseconds a stereo sample, one core (a shared machine) | |
| --- | ---: |
| No steps | 19 |
| Level, filter, crush, pitch, pan | 1, 9, 9, 30, 1 more |
| Echo, room | 48, 103 more |
| As it starts | 100 |
| Everything | 225 |

Memory at 48 kHz: 3 KB with no steps, 672 KB as it starts, 992 KB with everything.

## Round 3

**Mended**

- The first pattern swallowed the kick. Now each beat is full, open and in the middle, and the chord moves between them.
- It had no clock of its own when the transport stands: the pattern began wherever the engine's free clock was.
- Dice again counted sixteen sixteenths in every metre.
- A change of tempo behind a late effect moved the steps and began ramps again. A glide went past its end as the song slowed.
- Any setting that was turned began every lane's ramp again, so a long fall never closed.
- Steps past a lane's end held the lane on: a lane of rests closed the sound for good.
- An octave up let the sound as it came through. The search for a like place was too short at high rates.
- Two of them threw the same dice. One bad sample stayed in the filter for good.
- An effect said it was ready before it was made, and what waited kept the old rate.
- Output started at +6 dB, which was a leap when Level was switched off.
- The face: a tap on a grey repeat or on the second of two tied steps turned a step that does not play. Pitch was drawn to 12 only and had no
  unit. The four ways had no arrow keys, and chance stopped at 5. A step can be typed, and the mouse's other button empties it. The phone's
  lamps are 44 px, no empty row is left, and *Steps are* is read on a desk. Edge is now called Resonance.
- The lane's menu has one step earlier, one step later and write it twice.
- Presets: Loose ends had two steps that could never sound, Ghosts in the grit spluttered at the end of its bar, Shut the back door cut the last
  snare, Dub corner was thick, Octaves on their toes was muddy.

**Not so**

- The step does not stand still when the song is stopped, and nothing divides by nothing there: the engine's free clock runs on.
- A swing under 50 cannot come from a song (50 to 75). The walk goes both ways now all the same.
- The browser's engine was built again when the effects were joined.

**Left**

- No lane alone, and no dice for a whole lane. The interval that a step in key really plays is not shown.
- A lane keeps its price for steps past its end, so that a turn of its length never puts it over the budget.
- The takes have not been heard by a person.

## Not known

A pitch step upwards folds a little at the very top. In the first 8 ms after a pitch step the sound as it came fades out. A single track's own groove
offset is not followed, only the song's swing and the track's shuffle. A section that is not a whole number of the metre's bars moves the
bars against the patterns, since bars are counted from the song's start.
