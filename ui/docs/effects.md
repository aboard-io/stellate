# The effect block

<!-- language -->

An effect block is a program that changes the sound of a track. The engine runs it once for each sample of the sound, on the left and the right side. The block is compiled when the script runs, and the song keeps the result as a design.

## The form of an effect

```text
effect NAME
  about "TEXT"
  knob NAME = START
  control KNOB "LABEL" SCALE LOW HIGH "UNIT" "TIP"
  line NAME = SECONDS
  state NAME = START
  STATEMENTS
end
```

- The first line has the word `effect` and a name. Put quotation marks around a name with spaces. A name has at most 24 characters.
- The declarations come next: `about`, the knobs, the delay lines, the states and the lines that describe [the front of the effect](#the-front-of-the-effect).
- The statements follow them. They run from top to bottom for every sample.
- `left` and `right` hold the sound that comes in. The values that they hold at the end go out.
- Functions made with `def` can stand after the statements.

An effect works with numbers only. These parts of SPL work inside it:

- `let`, and setting a name again
- `if` with `elif` and `else`
- `repeat` with a fixed number of turns
- `def` with `return`
- the operators `+ - * / %`, the comparisons, `and`, `or` and `not`

Strings, maps, `while`, commands, `use` and the form `a ? b : c` do not work inside it. A list works only as [a table of fixed numbers](#controls-and-scales).

A sample is a number from about −1 to 1. Silence is 0. The engine runs 44,100 or 48,000 samples a second, and `sr` holds the number.

### A song to listen with

The cells of this chapter put each effect on a short part. This cell makes a function that writes the part. `bench("KEYS")` writes chords, `bench("DRUMS")` a beat and `bench("BASS")` a bass line.

```spl
use "songs"
def bench(kind)
  song.name value="EFFECT BENCH"
  song.bpm value=104
  song.key value=2
  song.scale value="MINOR"
  if kind == "DRUMS"
    drums(0, "DRUMS", "Club kit", 72, [0, 0, 0])
    beat("BEAT", {K: "x.....x...x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 104, 70, 118, 0)
  elif kind == "BASS"
    setup(1, 1, "BASS", 66, [0, 0, 0])
    preset.load for="patch" name="Sub bass" track=1
    phrase.put track=1 bar=1 bars=1 text="d2@3 d2@1 ~@2 d2@2 f2@2 ~@2 c2@2 d2@2"
  else
    setup(2, 0, "KEYS", 66, [0, 0, 0])
    preset.load for="patch" name="FM piano, sampled" track=2
    phrase.put track=2 bar=1 bars=2 text="[d3,f3,a3]@3 ~@3 [d3,f3,a3]@2 ~@4 c4@2 a3@2 | [bb2,d3,f3]@3 ~@3 [bb2,d3,f3]@2 ~@4 [c3,e3,g3]@4"
  end
end
```

This effect makes the peaks of the sound round. The block makes the design, and [`design.use`](ref/cmd-design.md#design-use) puts it on the selected track as an insert.

```spl
song.init
bench("BASS")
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
design.use
```

Listen for the extra overtones in the bass. The drawing under the cell shows what feeds what.

## Knobs

`knob NAME = START` makes a control. START is a whole number from 0 to 100, and 50 when it is left out. In the statements the name of the knob reads from 0 to 1.

- An effect has at most 16 knobs.
- A song remembers the value of a knob by its place in the list. When songs use an effect, add a new knob after the others and keep the order.
- A knob is read-only inside the effect.
- The engine reads the knobs every 64 samples. The declaration `automation 16` or `automation 32` makes it read them more often. The declaration `automation step` makes the value change at each block of 64 samples without a ramp.

### Turning a knob from a script

`turn`, from [the `effects` library](ref/lib-effects.md#turn), sets a knob of an effect on the selected track. It takes the name in the `knob` line and a whole number from 0 to 100. [`turn_on`](ref/lib-effects.md#turn-on) also takes the track and the insert slot, both counted from 0. Use it when two effects on the track have a knob of the same name.

```spl
use "widgets"
let push_ = slider("push_", "Drive", 0, 100, 60)
let blend = slider("blend", "Mix", 0, 100, 100)
```

```spl
use "effects"
song.init
bench("BASS")
effect "WARM TWO"
  knob DRIVE = 40
  knob MIX = 100
  let gain = 1 + 7 * DRIVE
  for x in stereo
    let wet = softLimit(x * gain) / sqrt(gain)
    x = x + MIX * (wet - x)
  end
end
design.use
turn("DRIVE", push_.value)
turn("MIX", blend.value)
```

### Controls and scales

A `control` line gives a knob a label, a range, a unit and a tip. The unit and the tip can be left out. `scaled(KNOB)` returns the value of the knob in that range.

Table: The scales of a control

| Scale | Range | Value of `scaled` |
| --- | --- | --- |
| `linear` | LOW below HIGH | Moves evenly from LOW to HIGH. |
| `exp` | LOW above 0 | Moves by equal ratios. Use it for a frequency or a time. |
| `steps` | Whole numbers | A whole number. Each number takes an equal part of the travel. |
| `choice` | Whole numbers | The nearest whole number. The first and last take half as much travel. |
| `powers` | HIGH is LOW doubled a whole number of times | Moves by doubling: 1, 2, 4, 8. |

A `switch` line is a control with two values. `scaled` returns 1 when the knob is at 50 or above, and 0 below.

A list of 1 to 32 fixed numbers can stand before `[scaled(KNOB)]`. The control must be a `choice`, `steps` or `switch` that starts at 0, and the list needs one number for each place.

```spl
song.init
bench("KEYS")
effect "THREE LEVELS"
  knob LEVEL = 50
  control LEVEL "Level" choice 0 2 "" "Loud, half or quiet."
  let gain = [1, 0.5, 0.2][scaled(LEVEL)]
  left = left * gain
  right = right * gain
end
design.use
```

## Both sides at once

`for x in stereo` runs its statements for the left side and then for the right. The name after `for` stands for the sample of that side. A `state` or a `line` declared at the start of the loop is separate for each side.

This is a low-pass filter made from its sums. `prewarp(hz)` returns the coefficient that such a filter needs for a cutoff.

```spl
song.init
bench("KEYS")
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
design.use
```

The loop stands at the top level of the effect. `mono()`, on a line of its own before everything else, replaces both sides by their average.

## States and delay lines

`state NAME = START` keeps one number from each sample to the next. `line NAME = SECONDS` keeps a length of sound. An effect has at most 8 lines, with 25.6 seconds in all.

- `write(line, signal)` puts a sample on the line. It stands on a line of its own.
- `tap(line, seconds)` returns the sample that was written that long ago.
- Write each line once for each sample, and not inside an `if`. To write silence, write 0.
- Read a line as often as you like.

This echo has a state that makes each repeat duller than the one before.

```spl
song.init
bench("KEYS")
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
design.use
```

Listen for the high frequencies, which fade first.

Table: Ways to read a line

| Function | Use |
| --- | --- |
| `tap(line, seconds)` | A delay given in seconds. |
| `tapSamples(line, samples)` | A delay given in samples. A fraction reads on a straight line between two samples. |
| `cubicTap(line, samples)` | The same on a curve. Use it for a line that moves or rings, such as a string. |
| `blockTap(line, samples)` | A long delay at a lower cost. It reads the line as it was before this block of 64 samples. |
| `delaySamples(line, signal, samples)` | Writes and reads a line that nothing else uses. |
| `feedbackDelay(line, signal, samples, feedback, damping)` | A short delay that feeds itself. Feedback is −1 to 1 and damping is 0 to 1. It returns the delayed sound alone. |

`delaySamples` and `feedbackDelay` need one of the first four lines. If an effect uses `blockTap`, it uses `blockTap` for every read, and each read comes before the `write`.

### Reading a drawing

`drawing NAME = LINES` holds up to 16 lines that are drawn by hand and kept with the song. An effect has 4 drawings at most.
`drawn(NAME, line, turns)` reads one of the lines. `line` is a number from 0, and `turns` is how far along it, 0 to 1.
Between two points it reads a straight line.

A new effect has an empty drawing, and reads 0. The commands of a room fill it, as [Handwriting](studios.md#handwriting) does.

### Moving a delay without a click

`glide(target, amount)` returns a value that goes part of the way to its target at each sample. The amount is a fixed number above 0 and at most 1. Put it around a delay that a knob sets. The pitch then bends while the knob moves.

```spl
let distance_ = slider("distance_", "Time", 0, 100, 45)
let again_ = slider("again_", "Repeats", 0, 100, 55)
```

```spl
song.init
bench("KEYS")
effect "PORCH ECHO"
  about "Two heads on one tape, the right a little later than the left."
  knob TIME = 45
  knob REPEATS = 55
  control TIME "Time" linear 60 600 "ms" "The time until the first repeat."
  control REPEATS "Repeats" linear 0 90 "%" "How much of each repeat goes round again."
  line tape = 1.0
  let distance = glide(scaled(TIME) * sr / 1000, 0.0005)
  let near = tapSamples(tape, distance)
  let far = tapSamples(tape, distance * 1.5)
  write(tape, (left + right) * 0.5 + near * REPEATS * 0.9)
  left = left + near * 0.6
  right = right + far * 0.6
end
design.use
turn("TIME", distance_.value)
turn("REPEATS", again_.value)
```

`lag(signal, amount)` does the same for a signal that changes at every sample. It starts from 0. `slideKnob(KNOB)` moves a knob evenly across each block, for use with `automation step`.

Read [Echo](#spl:effects/echo/in), [Tape](#spl:effects/tape/in), [Flanger](#spl:effects/flanger/in) and [Plucked string](#spl:effects/plucked-string/in) for larger effects made of lines.

## Filters

`lowpass`, `highpass`, `bandpass` and `allpass` take a frequency in Hz and a Q from 0.1 to 128. They have two forms.

- With two arguments, on a line of its own, the filter works on both sides. These lines come before the first `let`.
- With the signal as a first argument, in a `let`, the filter works on that signal and returns the result.

```spl
song.init
bench("DRUMS")
effect "RADIO"
  knob NARROW = 60
  highpass(200 + 600 * NARROW, 0.7)
  lowpass(6000 - 3500 * NARROW, 0.7)
end
design.use
```

This effect adds a bright copy of the high frequencies and leaves the rest alone.

```spl
song.init
bench("DRUMS")
effect "SPARKLE"
  knob AMOUNT = 30
  let highL = highpass(left, 4000, 0.7)
  let highR = highpass(right, 4000, 0.7)
  left = left + saturate(highL * 3) * AMOUNT
  right = right + saturate(highR * 3) * AMOUNT
end
design.use
```

The frequency and Q of these filters can come from numbers and knobs, but not from the sound or from a value that moves at every sample. For a cutoff that moves at every sample, use `svfLow`, `svfBand`, `svfHigh` or `svfNotch`. They take a signal, a cutoff in Hz and a resonance from 0 to 1.

```spl
song.init
bench("KEYS")
effect "SLOW SWEEP"
  knob WIDTH = 60
  let hz = 700 * exp2(2 * WIDTH * sinTurns(beatPhase(8)))
  let l = svfLow(left, hz, 0.5)
  let r = svfLow(right, hz, 0.5)
  left = l
  right = r
end
design.use
```

The forms with `When`, such as `lowpassWhen(gate, signal, hz, q)`, hold the filter still while the gate is 0. Read [Wah](#spl:effects/wah/in), [Formant](#spl:effects/formant/in) and [ZDF ladder](#spl:effects/zdf-ladder/in).

## Phases and the beat

A phase is a number that rises from 0 to 1 and starts again. `sinTurns(phase)` turns it into a sine wave from −1 to 1.

`beatPhase(beats)` goes round once in that many beats, in time with the song. It goes on when the song stops. `songPhase(beats)` is the same while the song plays, and −1 when it does not. The shortest time is 1/16 of a beat. `phaseHz(hz)` runs at its own rate.

```spl
song.init
bench("KEYS")
effect "ROCKING"
  knob DEPTH = 70
  let phase = beatPhase(2)
  let side = sinTurns(phase) * DEPTH
  left = left * (1 - max(0, side))
  right = right * (1 + min(0, side))
end
design.use
```

Listen for the sound moving from one side to the other once every two beats.

`stepMask("x..x", step)` returns 1 when the step has an `x` and 0 when it has a full stop. The text has 1 to 32 marks, and the step goes round at its end. `lag` takes the click off each edge of this gate.

```spl
song.init
bench("KEYS")
effect "GATE THREES"
  knob DEPTH = 90
  let step = floor(beatPhase(4) * 16)
  let open = lag(stepMask("x..x..x...x..x..", step), 0.01)
  let gain = 1 - DEPTH * (1 - open)
  left = left * gain
  right = right * gain
end
design.use
```

Read [Tremolo](#spl:effects/tremolo/in), [Trance gate](#spl:effects/trance-gate/in) and [Autopan](#spl:effects/autopan/in).

## Levels

These four functions measure a level and act on it:

- `toDb(x)` returns the level of a sample in decibels.
- `fromDb(db)` returns the number to multiply by.
- `follow(signal, attackMs, releaseMs)` returns a level that rises and falls at the speeds you give.
- `peakHold(signal, releaseMs)` returns the last peak, which falls away.

Together they make a compressor.

```spl
song.init
bench("DRUMS")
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
design.use
```

### Looking ahead

`lookahead KNOB`, among the declarations, delays the sound by the value of a knob. The gain can then fall before a peak arrives. The knob needs a `linear` control in `"ms"` within 1 to 50. Measure `left` and `right`, and send out `delayedLeft` and `delayedRight`. The mixer delays the other tracks by the same time. A lookahead uses two of the eight delay lines.

```spl
song.init
bench("DRUMS")
effect "CEILING"
  knob LOOK = 40
  control LOOK "Look ahead" linear 1 10 "ms"
  lookahead LOOK
  let peak = peakHold(max(abs(left), abs(right)), 80)
  let gain = follow(min(1, 0.25 / max(peak, 0.0001)), 1, 1)
  left = delayedLeft * gain
  right = delayedRight * gain
end
design.use
```

Read [Compressor](#spl:effects/compressor/in), [Noise gate](#spl:effects/noise-gate/in), [De-esser](#spl:effects/de-esser/in) and [Look comp](#spl:effects/look-comp/in).

## Functions and copies

A `def` takes numbers or lines, and ends with a `return` and a value. It reads the values that you pass to it and the names that it makes. Pass `scaled(KNOB)` or a line of the effect as an argument.

`repeat` writes its statements out a fixed number of times, from 0 to 64. `as` names the count, which starts at 0.

A `def` can stand before or after the statements that call it. A function that calls others goes at most 8 deep.

### States and lines of a copy

A `def` and a `repeat` can declare a `state` or a `line` on their first lines. Each call and each turn then has its own copy, with a memory of its own. The same is true of `lag`, `follow`, the filters and the other functions that keep a memory.

Here each turn of the `repeat` is a filter that takes 6 dB more from each octave. The four turns have four states on each side, and all of them are named `low`.

```spl
song.init
bench("KEYS")
effect "FOUR IN A ROW"
  knob TONE = 20
  let amount = 0.02 + TONE * 0.5
  for x in stereo
    repeat 4
      state low = 0
      low = low + (x - low) * amount
      x = low
    end
  end
end
design.use
```

Listen for the high frequencies, which are softer. With one state outside the `repeat`, the four turns would share one memory.

A function with a line of its own works the same way. Each call of `string` below has its own delay line and its own state.

```spl
song.init
bench("DRUMS")
effect "THREE STRINGS"
  knob RING = 70
  let hit = (left + right) / 2
  let total = 0
  for i in 0..3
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
design.use
```

Listen for the three pitches that ring after each drum. Read [Eight strings](#spl:effects/eight-strings/in).

- A copy counts towards the limits. Three calls of a function with one line use three of the 8 lines, and their lengths add up.
- A `state` starts at a fixed number, and a `line` has a fixed length.
- A `state` or a `line` cannot be declared in an `if`.

A declaration after the first statement of the function is an error:

```text wrong
effect A
  left = one(left)
  def one(x)
    let y = x * 2
    state z = 0
    z = y
    return z
  end
end
```

```result
Line 5: Declare a state at the start of a function, a repeat or an oversample block, before its other lines.
```

The start value cannot be left out:

```text wrong
effect A
  repeat 2
    state z
    left = left + z
  end
end
```

```result
Line 3: Say where it starts, like state y = 0.
```

Nine turns with a line each need nine lines:

```text wrong
effect A
  repeat 9
    line loop = 0.1
    let y = tap(loop, 0.05)
    write(loop, left)
    left = y
  end
end
```

```result
Line 3: An effect has eight delay lines at most. Use fewer copies.
```

### Folding a wave with a function

This effect is a wavefolder. When the wave passes the limit, it turns back.

```spl
song.init
bench("BASS")
effect "PAPER FOLD"
  about "Fold the wave back each time it meets the edge."
  knob DRIVE = 35
  let gain = 1 + 9 * DRIVE
  left = fold(left * gain) * 0.6
  right = fold(right * gain) * 0.6
  def fold(x)
    let t = (x + 1) % 4
    if t > 2
      t = 4 - t
    end
    return t - 1
  end
end
design.use
```

## Oversampling

Distortion makes overtones above the highest frequency that the sample rate can hold. They fold back as other pitches, which is called aliasing. An `oversample` block runs its statements several times for each sample, so that there is room for the overtones. A filter on the way out then removes them.

The block starts with `oversample 2`, `oversample 4` or `oversample 8`. A higher rate leaves less aliasing and costs more.

```spl
song.init
bench("BASS")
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
design.use
```

Take out the line `oversample 4` and its `end`, and press the button under the cell again. Listen for added tones that are not in tune with the bass.

### The rules of a faster block

- The block stands at the top level of the effect or of a `for x in stereo` loop. It cannot stand in an `if`, a `def` or another `oversample` block.
- The block sets `left`, `right` or a name made before it. A name made inside it does not exist outside.
- Inside the block, `sr` is the higher rate.
- `state` can be declared on its first lines. The state then moves at the higher rate.
- The filters, `lag`, `follow`, `noise` and `phaseHz` work inside. Delay lines, `write`, `glide`, `slideKnob`, `noiseHz`, `noiseBlock` and the clocks of the song stay outside.
- To mix in the dry sound, do it before the `end` of the block. The dry sound then has the same delay.

Table: The rates

| Block | Cost of the statements inside | Delay of the sound |
| --- | --- | --- |
| `oversample 2` | 2 times | 3 samples |
| `oversample 4` | 4 times | 5 samples |
| `oversample 8` | 8 times | 6 samples |

The mixer delays the other tracks to match.

This block has a state of its own on each side: a low-pass filter that runs four times for each sample.

```spl
song.init
bench("BASS")
effect "ROUND DIRT"
  knob DRIVE = 60
  knob TONE = 40
  for x in stereo
    oversample 4
      state low = 0
      low = low + (saturate(x * (1 + 20 * DRIVE)) - low) * (0.02 + TONE * 0.4)
      x = low
    end
  end
end
design.use
```

### Two rates in one effect

An effect can have several blocks, one after another, and each block has its own rate. Use the higher rate only where there is more distortion. This effect divides the sound at 250 Hz. It drives the low part softly at twice the rate, and the high part hard at eight times the rate.

```spl
song.init
bench("BASS")
effect "TWO RATES"
  knob DRIVE = 60
  let low = lowpass((left + right) / 2, 250, 0.7)
  let high = highpass((left + right) / 2, 250, 0.7)
  oversample 2
    low = softLimit(low * (1 + 4 * DRIVE))
  end
  oversample 8
    high = saturate(high * (1 + 20 * DRIVE))
  end
  left = (low + high) * 0.4
  right = left
end
design.use
```

Listen for the rough overtones above the low notes. The low part comes out 3 samples before the high part, because its block has the shorter delay. The mixer uses the longer delay, 6 samples.

### Feedback around a faster block

The sound that leaves a block cannot return to it at the next sample, because the filters of the block need a few samples. Put the whole loop inside the block. For a long echo, read the line with `blockTap` and write it after the block:

```spl
song.init
bench("KEYS")
effect "DRIVEN ECHO"
  knob REPEATS = 60
  line echo = 1
  let back = blockTap(echo, 0.29 * sr)
  let send = (left + right) / 2 + back * REPEATS
  oversample 4
    send = saturate(send * 1.5)
  end
  write(echo, send)
  left = left + back * 0.6
  right = right + back * 0.6
end
design.use
```

Listen for the repeats, which become rougher each time.

### Errors of a faster block

There are three rates.

```text wrong
effect A
  oversample 3
    left = saturate(left)
  end
end
```

```result
Line 2: Use oversample 2, oversample 4 or oversample 8, with end after the lines it holds.
```

One block cannot hold another.

```text wrong
effect A
  oversample 2
    oversample 4
      left = saturate(left)
    end
  end
end
```

```result
Line 3: This block already runs faster. Set the higher rate on the outer one.
```

A block has to change something outside it.

```text wrong
effect A
  oversample 2
    let hot = left * 2
  end
end
```

```result
Line 2: Nothing leaves this block. Set left, right or a name made before it.
```

A delay line runs at the rate of the song.

```text wrong
effect A
  oversample 2
    line loop = 0.1
    left = saturate(left)
  end
end
```

```result
Line 3: Keep delay lines outside the faster block.
```

A loop that leaves the block and returns at the next sample is refused.

```text wrong
effect A
  state again = 0
  left = left + again * 0.5
  oversample 2
    left = saturate(left)
  end
  again = left
end
```

```result
Line 4: What leaves this block comes back into it, a sample or more later. Put that loop inside the block, or read the delay with blockTap.
```

`softClip(gain, bias, rate)` and `waveFold(gain, bias, rate)` have their own oversampling. Each stands on a line of its own before the first `let`, works on both sides, and takes a rate of 1, 2, 4 or 8. Read [Fuzz 2X](#spl:effects/fuzz-2x/in) and [Folder 2X](#spl:effects/folder-2x/in).

## Grains

A grain is a short piece of sound that fades in and out. An effect makes grains from a delay line. It chooses a new place in the line for each grain, and multiplies what it reads by a window. Two grains that overlap by half give an even level.

This effect reads the last second in grains of 20 to 200 ms. `turn` rises from 0 to 1 during a grain. When it falls back to 0, `sampleHold` takes a new number from `noise`, which is the place of the next grain. The delay changes evenly during the grain, and that sets the pitch.

```spl
let size_ = slider("size_", "Size of a grain", 0, 100, 50)
let scatter_ = slider("scatter_", "Scatter", 0, 100, 40)
let pitch_ = slider("pitch_", "Pitch, 50 is none", 0, 100, 100)
```

```spl
song.init
bench("KEYS")
effect "GRAINS"
  about "Two overlapping pieces of the last second."
  knob SIZE = 50
  knob SCATTER = 40
  knob PITCH = 100
  control SIZE "Size" exp 20 200 "ms" "The length of a grain."
  control SCATTER "Scatter" linear 0 700 "ms" "How far back a grain can start."
  control PITCH "Pitch" linear -12 12 "st" "The pitch of the grains."
  line past = 1.2
  let size = scaled(SIZE) / 1000
  let spread = scaled(SCATTER) / 1000
  let ratio = exp2(scaled(PITCH) / 12)
  let clock = phaseHz(1 / size)
  let sum = 0
  for i in 0..2
    sum = sum + grain(past, (clock + i / 2) % 1, size, spread, ratio, i)
  end
  write(past, (left + right) / 2)
  left = left * 0.5 + sum * 0.7
  right = right * 0.5 + sum * 0.7

  def grain(tape, turn, size, spread, ratio, i)
    state was = 0
    let dice = noise(7 + i)
    let place = sampleHold(dice, turn < was)
    was = turn
    let start = 0.001 + size * max(0, ratio - 1) + abs(place) * spread
    let back = start + turn * size * (1 - ratio)
    return tap(tape, back) * (0.5 - 0.5 * cosTurns(turn))
  end
end
design.use
turn("SIZE", size_.value)
turn("SCATTER", scatter_.value)
turn("PITCH", pitch_.value)
```

Listen for the chords an octave higher, in pieces that do not keep to the beat. Set "Scatter" to 0 for a plain change of pitch.

- Each copy of `grain` has its own `was`, its own noise and its own held number.
- The line is written once, outside the function, and both grains read it.
- The line is longer than the farthest place that a grain reads: 0.7 seconds of scatter, and up to 0.2 seconds for the grain.
- The delay is never shorter than 1 ms, because `start` includes the time that a raised grain catches up.
- A grain is a use of the ordinary functions, so it has no errors and no limits of its own. Two more grains cost about as much again.

The insert [GRANULAR](ref/ref-inserts.md#granular) makes grains without a block. Read [Chopper](#spl:effects/chopper/in) for slices that keep to the beat.

## Bands

`bands(count, lowHz, highHz, q, stages)` divides the sound, with both sides added, into 1 to 32 bands. One or two stages set how narrow a band is. `mixBands(bands, mix, gain)` puts the bands back. It is needed once.

A loop `for i in NAME` runs once for each band, from 0 at the lowest. It sets `pan`, from −1 on the left to 1 on the right. `let x = bandState(0)` in the loop keeps a number for each band. The loop runs once in each block of 64 samples.

```spl
song.init
bench("KEYS")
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
design.use
```

Listen for the odd bands on one side and the even bands on the other.

Each function returns a new set of bands. A vocoder uses `keyBands` to divide Input B, `bandLevels` to measure the bands of the track, and `multiplyBands` to put one on the other. Four sets can be in use at once. Read `left` and `right` in other statements only after `mixBands`. Read [Chaos vocoder](#spl:effects/chaos-vocoder/in) and [Band shuffle](#spl:effects/band-shuffle/in).

## Notes and a second input

Table: What an effect can read

| Name | Value |
| --- | --- |
| `left`, `right` | The sample that came in. |
| `sr` | The samples in a second. |
| `bpm` | The tempo of the song. |
| `pos` | The place in the song, in steps. |
| `trackNote` | The key of the newest note on the track. 60 is middle C. −1 before the first note. |
| `trackGate` | 1 while a key is held, and 0 when none is. |
| `trackVelocity` | The velocity of the newest note, 0 to 1. |
| `inputB` | The sound of the track that is chosen as the second input. |
| `hasInputB` | Whether a second input is chosen. |
| `delayedLeft`, `delayedRight` | The sound after `lookahead`. |

[`insert.key`](ref/cmd-insert.md#insert-key) chooses the track of the second input.

This effect multiplies the sound by a sine wave that follows the notes of the track.

```spl
song.init
bench("BASS")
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
design.use
```

Read [Second string](#spl:effects/string/in), [Key swell](#spl:effects/key-swell/in) and [Duck](#spl:effects/duck/in).

## The front of the effect

These lines say how the effect looks and how it is tried out. They take no time in the engine. They come before the statements, and a line that names a knob comes after that `knob` line. The song keeps them with the effect. The box of the effect in the tab [**Devices**](effects-rack.md#the-inserts-of-a-track) has a knob for each `knob` line, in the same order, from 0 to 100.

Table: The lines that describe the front

| Line | What it sets |
| --- | --- |
| `about "TEXT"` | What the effect does, in at most 160 characters. |
| `faceplate "TEXT"` | The name on the panel, in at most 24 characters. |
| `control KNOB "LABEL" SCALE LOW HIGH "UNIT" "TIP"` | A label of 1 to 16 characters, a scale, a unit of at most 5 characters and a tip of at most 140. |
| `switch KNOB "LABEL" "TIP"` | The knob as a switch, which is on from 50. |
| `mark KNOB 50 "TEXT"` | A word of at most 8 characters, shown when the knob is at that place. |
| `family KIND` | The kind of effect, which gives the picture its colour: `dynamics`, `eq`, `drive`, `echo`, `space`, `movement`, `stereo`, `pitch`, `grains` or `measure`. |
| `main KNOB` | The knob that the small box shows, and the largest one on the face. |
| `group "TEXT"` | A heading over the controls that follow it. |
| `group "TEXT" KNOB KNOB` | The knobs that wait under **More**, with a heading over them. |
| `preset "TEXT" { KNOB: VALUE }` | A starting point. A value is a number from 0 to 100, a mark, or a text in the unit of the knob, such as `"5ms"`. |
| `input B optional "TEXT"` | The name of the menu that chooses what the effect listens to. |
| `listen KNOB` | A switch that plays only what the effect does. |
| `live KIND KIND` | What the picture asks the engine for while the song plays: `gain`, `level`, `spectrum` or `hits`. |
| `beside KIND` | A second picture beside the main one. |
| `meter level` | A level meter beside the power button. |
| `picture KIND` | A drawing of what the effect does: `taps`, `response`, `transfer`, `cycle`, `field`, `dip` or `loudness`. |
| `handle KNOB ROLE` | A knob that you drag in the picture. The role is `across`, `up`, `shade` or `width`. |
| `cube KNOB RULE KNOB RULE KNOB RULE` | Three knobs as a cube. The rule says how each is spaced: `step`, `oct`, `db`, `time`, `decay`, `slope` or `lin`. |
| `signal hit 8 beats from beat 1` | The test sound: `hit` for a burst or `buzz` for a steady tone. The beats, 1 to 16, and the first beat can be left out. |
| `scope 160 ms` | What the trace shows. The other forms are `scope wave 16 ms`, `scope stereo`, `scope bands`, `scope spectrum 5000 Hz` and `scope partials KNOB`. |

An effect with a `picture` line needs one to three `handle` lines, each with its own role and its own knob. [The picture on an effect](pictures.md#the-picture-on-an-effect) says how to choose one.

```spl
song.init
bench("DRUMS")
effect "SLAP"
  about "One echo and its repeats."
  knob TIME = 25
  knob FEEDBACK = 40
  faceplate "Slap"
  meter level
  signal hit 4 beats
  scope 500 ms
  group "Echo"
  control TIME "Delay" linear 20 500 "ms" "The time until the repeat."
  control FEEDBACK "Repeats" linear 0 90 "%" "How much of each echo goes back."
  mark FEEDBACK 0 "Once"
  picture taps
  handle TIME across
  handle FEEDBACK up
  line echo = 1
  let back = tap(echo, scaled(TIME) / 1000)
  write(echo, (left + right) * 0.5 + back * FEEDBACK * 0.9)
  left = left + back * 0.6
  right = right + back * 0.6
end
design.use
```

## A patch instead of a program

[`design.dsp`](ref/cmd-design.md#design-dsp) makes an effect from nodes and wires. `design.tool value=2` chooses the effect tool first. A node is a list of its name, its kind, its place on the board and its settings. A wire is a list of a node, its output, another node and its input. [Sound program nodes](ref/words-dsp.md) lists every kind of node.

This patch changes the left and the right side over.

```spl
song.init
bench("KEYS")
design.tool value=2
design.dsp name="SWAP" knobs=["P1", "P2", "P3", "P4"] nodes=[
  ["input", "IN", 30, 100],
  ["output", "OUT", 240, 100]
] wires=[
  ["input", "L", "output", "R"],
  ["input", "R", "output", "L"]
]
track.select track=2
design.use
```

Read [the tremolo patch](#spl:effects/patch-tremolo/in).

## Functions of an effect

A function that keeps a memory needs a `let` of its own, outside any `if`: write `let turn = phaseHz(5)` and then `sinTurns(turn)`. The table marks these functions with "Yes". [Words in an effect block](ref/words-effect.md) lists every word with its arguments.

Table: Controls

| Function | Own `let` | Returns |
| --- | --- | --- |
| `scaled(KNOB)` | No | The value of the knob in the range of its `control` line. |
| `slideKnob(KNOB)` | Yes | The knob, moved evenly across each block. |
| `glide(target, amount)` | Yes | A value that moves towards its target. It is never below 0. |
| `lag(signal, amount)` | Yes | A signal that moves towards its input, from 0. The amount is a fixed number from 0 to 1. |

Table: Filters

| Function | Own `let` | Returns |
| --- | --- | --- |
| `lowpass(signal, hz, q)`, `highpass`, `bandpass`, `allpass` | Yes | The filtered signal. Without the signal, filters both sides and returns nothing. |
| `lowpassWhen(gate, signal, hz, q)`, `highpassWhen`, `bandpassWhen`, `allpassWhen` | Yes | The filtered signal, with the filter held still while the gate is 0. |
| `svfLow(signal, hz, resonance)`, `svfBand`, `svfHigh`, `svfNotch` | Yes | The filtered signal. The cutoff can move at every sample. |
| `prewarp(hz)` | No | The coefficient of a filter that you write yourself. |

Table: Shaping

| Function | Own `let` | Returns |
| --- | --- | --- |
| `saturate(x)` | No | The value with rounded peaks, within −1 to 1. |
| `softLimit(x)` | No | The value with rounded peaks, which reach 1 at an input of 3. |
| `cubicSat(x)` | No | The value rounded by a cubic curve, within −1 to 1. |
| `softClip(gain, bias, rate)`, `waveFold(gain, bias, rate)` | A line of its own | Nothing. Clips or folds both sides. |
| `roundAway(x)` | No | The nearest whole number. A half goes away from 0. |
| `mono()` | A line of its own | Nothing. Makes both sides their average. |

Table: Clocks and waves

| Function | Own `let` | Returns |
| --- | --- | --- |
| `beatPhase(beats)` | No | A phase in time with the song, which goes on when the song stops. |
| `songPhase(beats)` | No | The same while the song plays, and −1 when it does not. |
| `beatCycle(beats)` | No | How many turns have gone by, as a whole number. |
| `blockPhase(beats)` | No | The phase at the end of each block of 64 samples. Use it with bands. |
| `syncPhase(beats, hz)` | Yes | A phase that follows the song, or runs at `hz` when `beats` is 0. |
| `phaseHz(hz)` | Yes | A phase at its own rate. |
| `phaseFrom(hz, start)` | Yes | The same, from a starting place. |
| `phaseStep(turns)` | Yes | A phase that moves by so many turns for each sample. |
| `blockPhaseHz(hz)` | Yes | A slow phase, moved once in each block. |
| `tickHz(hz)` | No | 1 in each block in which a tick falls, and 0 in the others. |
| `sinTurns(phase)`, `cosTurns(phase)` | No | A sine or a cosine wave from a phase. |
| `fastSinTurns(phase)` | No | A sine wave that is less exact and costs less. |
| `stepMask("x..x", step)` | No | 1 on the marked steps. |

Table: Levels

| Function | Own `let` | Returns |
| --- | --- | --- |
| `toDb(x)` | No | The level in decibels. Silence is about −600. |
| `fromDb(db)` | No | The number to multiply by. |
| `exp2(octaves)` | No | 2 to that power, the ratio of so many octaves. |
| `follow(signal, attackMs, releaseMs)` | Yes | The level of the signal, smoothed. |
| `peakHold(signal, releaseMs)` | Yes | The last peak, falling away. |
| `sampleHold(signal, trigger)` | Yes | The signal as it was when the trigger last rose. |

Table: Noise

| Function | Own `let` | Returns |
| --- | --- | --- |
| `noise(seed)` | Yes | A new number from −1 to 1 at each sample. |
| `noiseHz(seed, hz)` | Yes | A new number that many times a second. |
| `noiseBlock(seed)` | Yes | Noise from a stream that every call with the same seed shares. |
| `nextSeed(bits)` | No | The seed after this one. |
| `seedNoise(bits)` | No | The number that a seed gives. |

A seed is a whole number from 0 to 4294967295. The same seed gives the same noise.

Table: Bands

| Function | Own `let` | Returns |
| --- | --- | --- |
| `bands(count, lowHz, highHz, q, stages)` | Yes | The sound, divided. |
| `keyBands(bands, fallback)` | Yes | Input B, divided the same way. Without an input, the fallback: `levelled` or `sawPair`. |
| `levelled(ms, floor, gain)` | In `keyBands` | The track itself, with its level made even. |
| `sawPair(note, detune, noise, gain)` | In `keyBands` | Two saw waves at the note of the track, with noise. |
| `bandLevels(bands, attackMs, releaseMs)` | Yes | How loud each band is. |
| `multiplyBands(a, b)` | Yes | One set multiplied by another of the same count. |
| `rotateBands(bands, shift)` | Yes | The bands moved round, with the highest going to the lowest. |
| `bandState(start)` | Yes, in the loop | A number kept for each band. |
| `mixBands(bands, mix, gain)` | A line of its own | Nothing. Puts the bands back. Two more numbers, a frequency and a level, add the high frequencies of the original. |

These functions of SPL also work:

- [`min`](ref/functions.md#min) and [`max`](ref/functions.md#max), with 2 to 8 values
- `floor`, `round`, `ceil`, `abs`, `sign`, `sqrt` and `clamp`
- `sin`, `cos`, `tan`, `exp`, `log`, `log2` and `pow`
- `float32`

`float32` rounds a number to 32 bits.

## Values at the edges

- A number divided by a fixed 0 is an error. A number divided by a value that becomes 0 gives 0.
- `pow` of a negative number gives 0.
- Both sides of an `if` are worked out, and the condition chooses. An `if` does not save time.
- A name made inside an `if`, a `repeat` or a `def` does not exist outside it.
- An empty effect lets the sound through.
- A delay longer than its line is held to the length of the line.

## Limits

Table: The limits of an effect

| Part | Most |
| --- | --- |
| Knobs | 16 |
| Drawings | 4, each of up to 16 lines |
| Delay lines | 8, with 25.6 seconds in all |
| Filters | 16, each for both sides |
| Turns of a `repeat` | 64 |
| Functions that call each other | 8 deep |
| Rate of an `oversample` block | 8 times |
| Sets of bands in use at once | 4, each of up to 32 bands |
| Clocks | 8, or 6 with `lookahead` |
| Instructions after compiling | 1024 |
| Cost of one effect | 1536 cycles |

An effect that does not fit is refused when the script runs, and the message says what ran out.

These are the limits of one effect. A new song has no limit for all its effects together. The limit `effects` of [the song](limits.md#what-a-song-may-use) sets one, in cycles. An insert that does not fit in it then passes its sound through unchanged. [Memory and the budget](memory.md) shows what a song uses.

## Errors

An error names the line inside the block. These are common ones.

A string has no meaning in an effect.

```text wrong
effect A
  let word = "loud"
end
```

```result
Line 2: An effect is numbers only
```

A line can be written once for each sample.

```text wrong
effect A
  line tape = 1
  write(tape, left)
  write(tape, right)
end
```

```result
Line 4: tape is already written on line 3. Write each line ONCE A SAMPLE.
```

A function that keeps a memory cannot stand inside a branch.

```text wrong
effect A
  if left > 0
    let soft = lag(left, 0.1)
    left = soft
  end
end
```

```result
Line 3: Use let value = lag(...) on a line of its own, outside a branch.
```

The declarations come before the statements.

```text wrong
effect A
  left = left * 0.5
  knob LEVEL = 50
end
```

```result
Line 3: The knobs, lines and states come first
```

`repeat` needs a fixed number, because the compiler writes the turns out.

```text wrong
effect A
  knob MANY = 50
  repeat MANY * 8
    left = left * 0.9
  end
end
```

```result
Line 3: Repeat in an effect: a number, 0 to 64 (it is written out)
```

## Related topics

- [Insert effects](ref/ref-inserts.md): the effects that STELLATE has, with their controls.
- [Mixing](mixing.md): sends, groups and the order of the signal.
- [Words in an effect block](ref/words-effect.md): every word and its arguments.
- [Panels and controls](panels.md): the other places where a script makes controls.
- [Writing a library](libraries.md): how to share an effect.
