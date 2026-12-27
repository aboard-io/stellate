# FURNACE

Up to three stages of saturation, joined seven ways, with a loop round them. An insert like any other: Devices, Effects, Drive.

| Where | What |
| --- | --- |
| `src/stellate88/Furnace.h`, `Furnace.cpp` | The sound: 68 settings, their order for good, its meters, its price |
| `ui/spl/effects/drive/furnace.spl` | The settings' names, units and words, and 24 presets |
| `ui/kit/fx-furnace.js` | The picture, and the parts under it |
| `ui/model.js` | Where each setting starts, and the price again (`M.furnaceCost`) |
| `tests/furnace.cpp` (`s88furnace`) | The sound's test |
| `tests/furnace.test.mjs`, `tests/commands/furnace.js`, `tests/browser/furnace.mjs` | The picture against the engine, the commands, the page |
| `tools/furnace_lab.cpp` | What the numbers below were measured with |

## The sound's way

Drive, tilt, the stages, the tilt undone (if asked), the compressor, output, the safe clip, Mix. The dry sound waits as long as the
wet one, so Mix never combs.

| Joined | How |
| --- | --- |
| One | The first stage of the order |
| In a row | Each into the next |
| Parallel | All on the same sound, and their mean. Balance leans to the first or the last |
| Bands | Low, mid and high. The crossovers add up flat |
| Mid/side | The first on the middle, the second on the sides |
| Feedback | The first on what comes in, the second on what comes back |
| Echo | The first is heard at once. Its sound, late, goes through the second and round that |

A curve is averaged between samples (`Shaper.h`) at four times the rate. Its rest is taken away, so Lean adds even harmonics and
no DC. Even loudness undoes what a curve does to the level of usual music. That is worked out from how often real parts and mixes
stand at each level (29 of them, the table LOUD).

The loop is as long as it says, in milliseconds, in notes, on a note, or on the note the track plays. A length over 1.2 s is
halved until it fits. It has its own band, it can be turned over, and a compressor in it holds a howl under Held at. Dies away
closes it when the sound stops.

The LFOs, envelopes and lanes of the song move every setting. Follow is its own: it hears the input, or the track under Hears, in
a band of its own, and moves the amounts and the filters.

## Measured

Folded sound under a tone of 5001 Hz driven by 20 dB, everything counted (`s88furnace`):

| Soft | Tape | Valve | Diode | Hard | Fold | Half | Full | Poly | Bits | Glass | Fractal |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| -83 | -80 | -78 | -84 | -68 | -53 | -63 | -48 | -70 | -81 | -56 | -48 |

At 36 dB, under 16 kHz, it is worse: hard -57, fold -25, full -29, fractal -42. A lower tone folds less (1245 Hz: -74, -43, -47, -62).

| What | Measured |
| --- | --- |
| Off, or Mix 0 | The sound bit for bit |
| Late | 4 samples (3.75) at 44.1 and 48 kHz, 2 (2.13) at 96. The engine makes up for it |
| Bands, all three stages off | Flat within 0.114 dB to 11 kHz |
| As it starts, on 31 parts and mixes | 30 within 1 dB, the worst -1.2 dB |
| 340 random settings at 44.1, 48 and 96 kHz | Never over 0 dB with the safe clip, no bad number, itself again afterwards |
| NaN, infinity or 1e30 put in | Gone, and the sound comes back |
| Howling on a note | 0 to 4 cents off. A low note whose octave is louder in the source can stand on that, 26 cents off (110 Hz) |
| A loop of 100 ms | 100.00 ms |
| Every setting turned while it sounds | No step over the limit of the test (0.03) |

| Nanoseconds a stereo sample, one core | |
| --- | ---: |
| No stage on | 61 |
| One stage: tape, noise, fractal, glass | 164, 121, 122, 113 |
| One stage: any other curve | 88 to 110 |
| A filter | 13 to 43 more |
| Three in a row, parallel, bands | 253, 321, 308 |
| A loop | 43 more |

Priced at three cycles a nanosecond: 480 as it starts, 1030 for three bands and a loop. A stage that is off costs nothing.

The curves on the page are the engine's within 0.0005, at 3780 places (`tests/fixtures/furnace-curves.json`; make it again with
`furnace_lab curves`). Each preset was measured on a part it is for: its loudness is within 3.5 dB of what came in. Howl in key adds
the howl, 8 dB on a quiet guitar.

## Not known

Nobody has heard it. The very top loses 0.1 to 0.3 dB to the averaging. There is no Mac plug-in of it yet.

The engine in `ui/` has to be built again before the page can sound it.
