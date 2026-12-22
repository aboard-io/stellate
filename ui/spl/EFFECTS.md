# Writing effects in SPL

An effect is a small program the engine runs for every sample of a track's sound. This page shows how to write one, then lists every word an effect can use.

[Write an effect and hear it](../docs/effects.md) is the same subject as a page you can play, at `#/docs/effects` in the Studio. Read that first if you have not written one.

The shipped effects are in [effects](effects), each a file you can open in the Library at `#/source/effects/NAME`. RUN / OPEN there puts it on the selected track. Its controls are in the track's sound view.

- [The shape of one](#the-shape-of-one)
- [Memory](#memory)
- [Filters](#filters)
- [Time and the beat](#time-and-the-beat)
- [Levels](#levels)
- [Copies of a circuit](#copies-of-a-circuit)
- [Running faster](#running-faster)
- [Bands](#bands)
- [Keys, and another track](#keys-and-another-track)
- [Its face](#its-face)
- [A patch in place of a program](#a-patch-in-place-of-a-program)
- [Reference](#reference)

## The shape of one

```spl
effect "WARM"
  about "Round off the peaks."
  knob DRIVE = 40
  knob MIX = 100
  control DRIVE "Drive" linear 1 8 "x" "How hard the sound is pushed."
  control MIX "Mix" linear 0 100 "%" "How much of the pushed sound you hear."

  let gain = scaled(DRIVE)
  let wetL = softLimit(left * gain) / sqrt(gain)
  let wetR = softLimit(right * gain) / sqrt(gain)
  left = left + MIX * (wetL - left)
  right = right + MIX * (wetR - right)
end
```

- `left` and `right` hold the sound that came in. What they hold at the end goes out.
- `knob NAME = 40` makes a control and says where it starts, from 0 to 100. In the program its name reads from 0 to 1.
- `control` gives the knob a label, a range and a tip. `scaled(DRIVE)` reads the knob in that range, here 1 to 8.
- `let` names a value of this sample's. `if`, `repeat` with a number and `def` work as in the rest of SPL, on numbers only. There are no strings, lists or loops with `while` inside, and no `a ? b : c`.

Put the knobs and what belongs to them first, then lines and states, then the sums.

To say a thing once for both sides, use `for x in stereo`. It runs for the left and then for the right, and each has its own memory.

```spl
effect SMOOTH
  knob CUTOFF = 50
  control CUTOFF "Cutoff" exp 20 20000 "Hz"
  let g = prewarp(scaled(CUTOFF))
  let amount = g / (1 + g)
  for x in stereo
    state memory = 0
    let change = (x - memory) * amount
    x = memory + change
    memory = x + change
  end
end
```

## Memory

`state` keeps a number from one sample to the next. `line` keeps a length of sound, in seconds.

```spl
effect "TWO REPEATS"
  knob TIME = 40
  knob AGAIN = 45
  control TIME "Time" linear 60 900 "ms"
  line tape = 1
  state dull = 0
  let back = tap(tape, scaled(TIME) / 1000)
  dull = dull + 0.3 * (back - dull)
  write(tape, (left + right) / 2 + dull * AGAIN)
  left = left + back * 0.6
  right = right + back * 0.6
end
```

`tap(LINE, SECONDS)` reads some way back and `write(LINE, X)` puts this sample on. Write each line once a sample. Read it as often as you like. Do not put a `write` inside an `if`: change what you write instead, so the line keeps moving.

There are other ways to read. Each suits a job:

| Read with | For |
| --- | --- |
| `tap` | A delay in seconds |
| `tapSamples` | A delay in samples, between two of them if need be. For strings and other tuned lines |
| `cubicTap` | The same, smoother, for a line that is moving or ringing |
| `blockTap` | A long delay, cheaper. It reads the line as it was before this block of 64 samples |
| `delaySamples` | A short copy of a sound, with no feedback, reading and writing in one |
| `feedbackDelay` | A short delay with feedback and damping, for a flanger or a comb |

When a knob sets a delay, put `glide` round it so the pitch bends and does not click: `glide(scaled(TIME) * sr / 1000, 0.0005)`.

Read [Echo](effects/delay/echo.spl), [Tape](effects/delay/tape.spl), [Flanger](effects/modulation/flanger.spl) and [Plucked string](effects/string/plucked-string.spl).

## Filters

A filter on a line of its own works on both sides at once. Put these first, before any sum.

```spl
effect "RADIO"
  knob NARROW = 60
  highpass(200 + 600 * NARROW, 0.7)
  lowpass(6000 - 3500 * NARROW, 0.7)
end
```

Give it a sound in a `let` and it works on that sound alone. This one adds a bright copy.

```spl
effect "SPARKLE"
  knob AMOUNT = 30
  let highL = highpass(left, 4000, 0.7)
  let highR = highpass(right, 4000, 0.7)
  left = left + saturate(highL * 3) * AMOUNT
  right = right + saturate(highR * 3) * AMOUNT
end
```

`lowpass`, `highpass`, `bandpass` and `allpass` take a frequency and a Q from 0.1 to 128. They are cheap, and a knob may move them. For a cutoff that sweeps quickly, use `svfLow`, `svfBand`, `svfHigh` or `svfNotch`, which take a signal, a cutoff and a resonance from 0 to 1, and may change every sample.

```spl
effect "SLOW SWEEP"
  knob WIDTH = 60
  let hz = 700 * exp2(2 * WIDTH * sinTurns(beatPhase(8)))
  let l = svfLow(left, hz, 0.5)
  let r = svfLow(right, hz, 0.5)
  left = l
  right = r
end
```

Read [Wah](effects/filter/wah.spl), [Formant](effects/filter/formant.spl), and [ZDF ladder](effects/filter/zdf-ladder.spl), which builds a filter from its parts.

## Time and the beat

A phase runs from 0 up to 1 and starts again. `sinTurns(phase)` turns it into a wave.

```spl
effect "ROCKING"
  knob DEPTH = 70
  let phase = beatPhase(2)
  let side = sinTurns(phase) * DEPTH
  left = left * (1 - max(0, side))
  right = right * (1 + min(0, side))
end
```

`beatPhase(2)` goes round once every two beats, in step with the song. It keeps going when the song is stopped. `songPhase` does the same while the song plays and is -1 when it does not. `phaseHz(5)` goes round five times a second and takes no notice of the song.

`stepMask("x..x..x.", step)` is 1 on the steps marked `x`. With `floor(beatPhase(4) * 16)` for the step it makes a gate.

```spl
effect "GATE THREES"
  knob DEPTH = 90
  let step = floor(beatPhase(4) * 16)
  let open = lag(stepMask("x..x..x...x..x..", step), 0.01)
  let gain = 1 - DEPTH * (1 - open)
  left = left * gain
  right = right * gain
end
```

Read [Tremolo](effects/modulation/tremolo.spl), [Trance gate](effects/modulation/trance-gate.spl) and [Autopan](effects/modulation/autopan.spl).

## Levels

`toDb` measures a sound in decibels and `fromDb` turns decibels into something to multiply by. `follow` rises and falls at the speeds you give it, in milliseconds. That is all a compressor needs.

```spl
effect "SQUEEZE"
  knob THRESH = 50
  knob RATIO = 40
  control THRESH "Threshold" linear -48 0 "dB"
  control RATIO "Ratio" exp 1 20 ":1"
  let level = follow(max(abs(left), abs(right)), 5, 120)
  let over = max(0, toDb(level) - scaled(THRESH))
  let gain = fromDb(over * (1 / scaled(RATIO) - 1))
  left = left * gain
  right = right * gain
end
```

`lookahead LOOK` names a knob in milliseconds and delays the sound by it, so the gain can fall before the peak arrives. Measure `left` and `right`, and send out `delayedLeft` and `delayedRight`. The mixer delays the other tracks to match. Read [Look comp](effects/dynamics/look-comp.spl).

Read [Compressor](effects/dynamics/compressor.spl), [Noise gate](effects/dynamics/noise-gate.spl) and [De-esser](effects/dynamics/de-esser.spl), which take one measurement three ways.

## Copies of a circuit

A `def` or a `repeat` may own its memory. Declare its states and lines on its first lines and every call, and every turn, has its own.

```spl
effect "THREE STRINGS"
  knob RING = 70
  let hit = (left + right) / 2
  let total = 0
  repeat 3 as i
    total = total + string(hit, 110 * pow(2, i * 7 / 12), 0.9 + 0.095 * RING)
  end
  left = left * 0.5 + total * 0.4
  right = right * 0.5 + total * 0.4

  def string(x, hz, ring)
    line loop = 0.03
    state dark = 0
    let y = cubicTap(loop, sr / hz)
    dark = dark + (y - dark) * 0.5
    write(loop, softLimit(x + dark * ring))
    return y
  end
end
```

`repeat` counts from 0 and its number must be fixed. An effect has room for eight lines and 16 filters, counting every copy. Read [Eight strings](effects/string/eight-strings.spl).

## Running faster

Distortion makes tones too high for the sample rate, and they come back as notes nobody played. `oversample 2`, `4` or `8` runs the lines inside it that many times a sample, with a filter on the way in and on the way out.

```spl
effect "CLEAN DIRT"
  knob DRIVE = 60
  let gain = 1 + 30 * DRIVE * DRIVE
  oversample 4
    left = saturate(left * gain)
    right = saturate(right * gain)
  end
  left = left * 0.6
  right = right * 0.6
end
```

Inside, `sr` is the faster rate. Keep lines, `write` and the song's clocks outside. The filters delay the sound by 3 samples at 2, 5 at 4 and 6 at 8, and the other tracks are delayed to match. To mix the dry sound back in, do it before the `end`.

`softClip(gain, bias, rate)` and `waveFold(gain, bias, rate)` have this built in. Each goes on a line of its own, works on both sides, and takes a rate of 1, 2, 4 or 8. Read [Fuzz 2X](effects/drive/fuzz-2x.spl) and [Folder 2X](effects/drive/folder-2x.spl).

## Bands

`bands` splits the sound, both sides mixed, into up to 32 filters. You can place, level and reorder them, then `mixBands` puts them back.

```spl
effect "BAND PAIRS"
  knob WIDTH = 70
  signal buzz
  scope bands
  let sound = bands(8, 120, 7200, 2.6, 1)
  for i in sound
    pan = (2 * (i % 2) - 1) * WIDTH
  end
  mixBands(sound, 1, 1)
end
```

The loop runs once for each band, from 0 at the bottom. `pan` goes from -1 to 1. For memory in the loop, use `let x = bandState(0)`. Four sets of bands can be in use at once.

For a vocoder, split Input B with `keyBands`, take the levels of the track's own bands with `bandLevels`, and put one on the other with `multiplyBands`. Read [Chaos vocoder](effects/spectral/chaos-vocoder.spl) and [Band shuffle](effects/spectral/band-shuffle.spl).

## Keys, and another track

| Read | It is |
| --- | --- |
| `trackNote` | The track's newest note, 60 for middle C. -1 before the first |
| `trackGate` | 1 while any key is held, or 0 |
| `trackVelocity` | How hard the newest key was struck, 0 to 1 |
| `inputB` | The sound of the track chosen as the effect's second input |
| `hasInputB` | Whether one is chosen |

```spl
effect "TUNED RING"
  knob MIX = 50
  let hz = 220
  if trackNote >= 0
    hz = 440 * pow(2, (trackNote - 69) / 12)
  end
  let turn = phaseHz(hz * 1.5)
  let wave = sinTurns(turn)
  left = left + MIX * (left * wave - left)
  right = right + MIX * (right * wave - right)
end
```

Read [Second string](effects/string/string.spl), [Key swell](effects/dynamics/key-swell.spl) and [Duck](effects/dynamics/duck.spl).

## Its face

These lines say how the effect looks and how it is tried out. They cost nothing when it plays.

| Line | It sets |
| --- | --- |
| `about "..."` | A line about it |
| `faceplate "Echo"` | The name on its panel |
| `control NAME "Label" SCALE low high "unit" "tip"` | A knob's label, range and tip. The scale is `linear`, `exp`, `steps`, `choice` or `powers` |
| `switch NAME "Label" "tip"` | The same knob as a switch, on from 50 |
| `mark NAME 50 "Band"` | A word shown when the knob is at that place |
| `group "Colour"` | A heading over the controls that follow |
| `meter level` | A meter beside its power button |
| `picture taps` | What it does, drawn: `taps`, `response`, `transfer`, `cycle` or `field` ([how to choose](../../docs/PICTURES.md)) |
| `handle TIME across` | A knob you can drag in the picture: `across`, `up`, `shade` or `width`, three at most |
| `cube TIME step FEEDBACK decay TONE oct` | Three knobs as a cube, and how each is spaced: `step`, `oct`, `db`, `time`, `decay`, `slope` or `lin` |
| `signal hit 8 beats from beat 1` | What it is tried with: `hit`, a burst, or `buzz`, a steady tone. The beats may be left out |
| `scope 160 ms` | What the trace shows. Also `scope wave 16 ms`, `scope stereo`, `scope bands`, `scope spectrum 5000 Hz`, `scope partials PITCH` |
| `automation 16` | Follow a moving knob every 16 samples. Also `32`, or `step` to jump at each block. Left out, it is 64 |

You may put the `control` lines in any order. Keep the `knob` lines where they are once songs use the effect: a song remembers a knob by its place.

## A patch in place of a program

An effect can also be boxes and wires. This one swaps left and right.

```spl
design.tool value=2
design.dsp name="SWAP" knobs=["P1","P2","P3","P4"] nodes=[
  ["input","IN",30,100],
  ["output","OUT",240,100]
] wires=[
  ["input","L","output","R"],
  ["input","R","output","L"]
]
```

A node is a name, a kind, a place on the board and its settings. A wire goes from a node's output to a node's input. [The tremolo patch](effects/modulation/patch-tremolo.spl) and the other `patch-` files are written this way.

## Reference

What keeps a memory of its own (`follow`, `lag`, `glide`, the noises, the `phase` functions, a filter on a signal) needs a `let` to itself, outside any `if`: `let turn = phaseHz(5)`, then `sinTurns(turn)`.

### Limits

| What | Most |
| --- | --- |
| Knobs | 16 |
| Delay lines | 8, each up to 8 seconds, 25.6 seconds together. `lookahead` uses two |
| Filters | 16, for both sides |
| Turns of a `repeat` | 64 |
| Sets of bands in use at once | 4, of up to 32 bands |

The Studio shows an effect's cost in cycles. An effect that does not fit is refused, and the message says what ran out.

### What it can read

`left` `right` `sr` (samples a second) `bpm` `pos` (the song's place, in steps) `inputB` `hasInputB` `trackNote` `trackGate` `trackVelocity`, and `delayedLeft` `delayedRight` after `lookahead`.

### SPL's own functions

`min max floor round ceil abs sign sqrt sin cos tan exp log log2 pow clamp float32`

### Controls

| Function | Gives |
| --- | --- |
| `scaled(KNOB)` | The knob in the range its `control` line gives |
| `slideKnob(KNOB)` | The knob, moved evenly across each block. For use with `automation step` |
| `glide(target, amount)` | A value that moves part of the way to its target each sample. Never below 0 |
| `lag(signal, amount)` | The same for a signal, starting from 0. The amount is a fixed number, 0 to 1 |
| `[a, b, c][scaled(KNOB)]` | One fixed number for each place of a `choice` or `steps` control |

### Lines

| Function | Gives |
| --- | --- |
| `tap(line, seconds)` | The line that long ago |
| `tapSamples(line, samples)`, `cubicTap(line, samples)` | The line that many samples ago, on a straight line or a curve between samples |
| `blockTap(line, samples)` | The line as it was before this block |
| `write(line, signal)` | Nothing. Puts the signal on |
| `delaySamples(line, signal, samples)` | The signal that many samples late. The line is one of the first four and has no other use |
| `feedbackDelay(line, signal, samples, feedback, damping)` | The delayed sound alone. Feedback is -1 to 1 and damping 0 to 1 |

### Filters

| Function | Gives |
| --- | --- |
| `lowpass(hz, q)` `highpass(hz, q)` `bandpass(hz, q)` `allpass(hz, q)` | Both sides filtered, on a line of its own |
| `lowpass(signal, hz, q)` and the others | That signal filtered, in a `let` |
| `lowpassWhen(gate, signal, hz, q)` and the others | The same, held still when the gate is 0 |
| `svfLow(signal, hz, resonance)` `svfBand` `svfHigh` `svfNotch` | A filter that may move every sample |
| `prewarp(hz)` | The number a filter you write yourself needs for a cutoff |

### Shaping

| Function | Gives |
| --- | --- |
| `saturate(x)` | Rounded peaks |
| `softLimit(x)` | Rounded peaks that reach full scale at 3 |
| `cubicSat(x)` | Rounded by a cubic curve, within -1 to 1 |
| `softClip(gain, bias, rate)`, `waveFold(gain, bias, rate)` | Both sides clipped or folded, on a line of its own |
| `roundAway(x)` | The nearest whole number, halves away from 0 |
| `mono()` | Both sides made their average, on a line of its own |

### Clocks and waves

| Function | Gives |
| --- | --- |
| `beatPhase(beats)` | A phase in time with the song, running on when it stops |
| `songPhase(beats)` | The same while the song plays, or -1 |
| `beatCycle(beats)` | How many turns have gone by, a whole number |
| `blockPhase(beats)` | The phase at the end of each block of 64 samples. For moving bands |
| `syncPhase(beats, hz)` | A phase set by the song at each block, or by `hz` when `beats` is 0 |
| `phaseHz(hz)`, `phaseFrom(hz, start)`, `phaseStep(turns)` | A phase of its own: by rate, by rate from a starting place, by turns a sample |
| `blockPhaseHz(hz)` | A slow phase, moved once a block |
| `tickHz(hz)` | 1 for each block a tick falls in, or 0 |
| `sinTurns(phase)`, `cosTurns(phase)`, `fastSinTurns(phase)` | A wave from a phase. The last is rougher and cheaper |
| `stepMask("x..x", step)` | 1 on the marked steps, up to 32 |

### Levels

| Function | Gives |
| --- | --- |
| `toDb(x)`, `fromDb(db)` | Decibels from a level, a level from decibels. Silence is -600 |
| `exp2(octaves)` | The multiplier for that many octaves |
| `follow(signal, attackMs, releaseMs)` | The signal's level, smoothed |
| `peakHold(signal, releaseMs)` | The last peak, falling away |
| `sampleHold(signal, trigger)` | The signal as it was when the trigger last rose |

### Noise

A seed is a whole number from 0 to 4294967295. The same seed makes the same noise.

| Function | Gives |
| --- | --- |
| `noise(seed)` | A new number each sample, -1 to 1 |
| `noiseHz(seed, hz)` | A new number that many times a second |
| `noiseBlock(seed)` | A new number each block. Several with one seed take turns |
| `nextSeed(bits)`, `seedNoise(bits)` | For dice you throw yourself: the next seed, and the number a seed gives |

### Bands

| Function | Gives |
| --- | --- |
| `bands(count, lowHz, highHz, q, stages)` | The sound split up. A second stage makes each band narrower |
| `keyBands(bands, fallback)` | Input B split the same way. The fallback, with no input chosen, is `levelled(...)` or `sawPair(...)` |
| `levelled(ms, floor, gain)` | The track itself, its level evened out |
| `sawPair(note, detune, noise, gain)` | Two saw waves at the track's note, with noise |
| `bandLevels(bands, attackMs, releaseMs)` | How loud each band is |
| `multiplyBands(a, b)` | One set shaped by another |
| `rotateBands(bands, shift)` | The bands moved round, the top to the bottom |
| `bandState(start)` | A number kept for each band |
| `mixBands(bands, mix, gain)` | Nothing. Puts them back. Two more numbers, a frequency and a level, add the original's highs |
