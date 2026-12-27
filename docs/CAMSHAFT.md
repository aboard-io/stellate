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
Standing still, it goes by its own clock at the song's tempo. The dice are a sum of the seed, the lane, the step and the round (Dice
again says how many bars a round is), so an export has what was heard.

## Measured

| What | Measured |
| --- | --- |
| The grid: 1923 steps, six divisions, three tempos, three rates, even and swung | At most 0.026 ms off |
| A tempo from 90 to 150 | At most 0.020 ms off |
| Blocks of 1, 37, 256 and 1000 samples | At most 0.0000031 apart |
| The worst click at a step, a held tone | -52.4 dB (the throws). The hardest gate -93 dB |
| A setting thrown from end to end | -38 dB over 5 kHz at worst (the echo's time) |
| The tail of a kick, 40 to 80 Hz | At most -39.5 dB of it over 600 Hz |
| 40 patterns at random | The loudest sample 2.75 |
| As it starts | -1.0 and -1.5 dB on two pads, -0.9 on a bass, +0.8 and +0.2 on drums |
| Each preset, on the sound it is for | Within 1.2 dB |

| Nanoseconds a stereo sample, one core | |
| --- | ---: |
| No steps | 13 |
| Level, filter, crush, pitch, pan | 1, 25, 8, 28, 1 more |
| Echo, room | 36, 72 more |
| As it starts | 96 to 117 |
| Everything | 173 to 197 |

Memory at 48 kHz: 3 KB with no steps, 672 KB as it starts, 992 KB with everything.

## Not known

Nobody has heard it yet. A pitch step upwards folds a little at the very top, and its attack comes a little late. A single track's own groove
offset is not followed, only the song's swing and the track's shuffle. The engine in `ui/` has to be built again before the page can
sound it.
