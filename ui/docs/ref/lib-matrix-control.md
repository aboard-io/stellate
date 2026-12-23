# The matrix-control library

<!-- reference -->

THE MATRIX CABINET modules, the ones that move the others: the 1003, 1033 and 1046 envelopes, the 1036 sample and hold,.

```text
use "matrix-control"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

Table: Functions of matrix-control

| Function | What it does |
| --- | --- |
| [`envelopes1003`](#envelopes1003) | @module MATRIX 1003 ENVELOPES The 1003: two envelopes, each with its attack, decay, sustain and release. |
| [`envelopes1033`](#envelopes1033) | @module MATRIX 1033 DELAYED The 1033: the 1003 with a wait before each envelope starts, DELAY 1 and DELAY 2 (a key let go sooner starts none). |
| [`envelopes1046`](#envelopes1046) | @module MATRIX 1046 FOUR ENVS The 1046: four envelopes on one panel, the last two with a wait before they start. |
| [`envelopes`](#envelopes) | HOW MANY envelopes on a panel, the last LATE of them delayed. |
| [`shape`](#shape) | The knobs of envelope N of the module NAME set at once, in milliseconds and 0 to 1. |
| [`hold1036`](#hold1036) | @module MATRIX 1036 SAMPLE HOLD The 1036: two sample and holds. |
| [`sequencer1027`](#sequencer1027) | @module MATRIX 1027 SEQUENCER 4 The 1027: ten steps, with three rows of a knob each. |
| [`steps`](#steps) | Row L ("a", "b" or "c") of the 1027 NAME set to VALUES, in octaves, and it plays as many steps as there are. |
| [`mixsequencer1050`](#mixsequencer1050) | @module MATRIX 1050 MIXSEQ 4 The 1050: eight inputs in two mixers of four, and a sequencer that opens one input at a time. |
| [`voice1045`](#voice1045) | @module MATRIX 1045 VOICE The 1045: a whole voice behind one panel. |
| [`keyboard`](#keyboard) | @module MATRIX KEYBOARD The keyboard's own jacks. |
| [`stereomix`](#stereomix) | @module MATRIX STEREO MIX Four sounds, each with a LEVEL and a PAN from left (-100) to right (100), as loud all the way across, and one MASTER. |
| [`output`](#output) | @module MATRIX OUTPUT The way out, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each, and a soft ceiling. |

## envelopes1003

```text
envelopes1003(r, name)
```

@module MATRIX 1003 ENVELOPES The 1003: two envelopes, each with its attack, decay, sustain and release. The key fires both until something stands at GATE 1 or GATE 2. Out: ENV 1, ENV 2.

Table: Parameters of envelopes1003

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## envelopes1033

```text
envelopes1033(r, name)
```

@module MATRIX 1033 DELAYED The 1033: the 1003 with a wait before each envelope starts, DELAY 1 and DELAY 2 (a key let go sooner starts none).

Table: Parameters of envelopes1033

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## envelopes1046

```text
envelopes1046(r, name)
```

@module MATRIX 1046 FOUR ENVS The 1046: four envelopes on one panel, the last two with a wait before they start.

Table: Parameters of envelopes1046

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## envelopes

```text
envelopes(r, name, many, late)
```

HOW MANY envelopes on a panel, the last LATE of them delayed.

Table: Parameters of envelopes

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `many` |  |  |
| `late` |  |  |

## shape

```text
shape(name, n, a, d, s, r)
```

The knobs of envelope N of the module NAME set at once, in milliseconds and 0 to 1.

Table: Parameters of shape

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `n` |  |  |
| `a` |  |  |
| `d` |  |  |
| `s` |  |  |
| `r` |  |  |

## hold1036

```text
hold1036(r, name)
```

@module MATRIX 1036 SAMPLE HOLD The 1036: two sample and holds. Each has its own noise to catch and its own clock, until a cord goes to its SIGNAL or TRIG. RATE is catches a second, and RATE CV moves it in octaves. LAG slides from one to the next. Out: HOLD 1, HOLD 2, CLOCK 1, CLOCK 2.

Table: Parameters of hold1036

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## sequencer1027

```text
sequencer1027(r, name, rate)
```

@module MATRIX 1027 SEQUENCER 4 The 1027: ten steps, with three rows of a knob each. A row sent to a pitch counts in octaves, so 0.25 is three semitones. RATE is steps a second. STEP moves it on from another clock when RUN is off. RESET goes back to step 1, and STEPS is how many it plays. Out: ROW A, ROW B, ROW C, CLOCK (a gate a step), and a gate while each step plays.

Table: Parameters of sequencer1027

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## steps

```text
steps(name, l, values)
```

Row L ("a", "b" or "c") of the 1027 NAME set to VALUES, in octaves, and it plays as many steps as there are.

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `l` |  |  |
| `values` |  |  |

## mixsequencer1050

```text
mixsequencer1050(r, name, rate)
```

@module MATRIX 1050 MIXSEQ 4 The 1050: eight inputs in two mixers of four, and a sequencer that opens one input at a time. ON holds an input open whatever the sequencer does; ONE ROW runs the eight as one row instead of two of four side by side. RATE steps a second, or a gate at STEP with RUN off. In: CH 1 to CH 8, STEP, RESET. Out: MIX 1, MIX 2, BOTH, CLOCK.

Table: Parameters of mixsequencer1050

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## voice1045

```text
voice1045(r, name)
```

@module MATRIX 1045 VOICE The 1045: a whole voice behind one panel. It has an oscillator with its saw and pulse mixed, a ladder filter, an amplifier and two envelopes. The first envelope is for the amplifier and the second for the cutoff. The key plays it until a cord goes to GATE. PITCH moves it in octaves, and F CV moves the cutoff. Out: VOICE, ENV 1, ENV 2.

Table: Parameters of voice1045

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## keyboard

```text
keyboard(r, name)
```

@module MATRIX KEYBOARD The keyboard's own jacks. The oscillators play the key already, so PITCH is TRANSPOSE alone, in octaves. GATE is held while the key is; VELOCITY how hard it was struck. KNOB 1 to KNOB 3 are the instrument's own knobs as controls.

Table: Parameters of keyboard

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## stereomix

```text
stereomix(r, name)
```

@module MATRIX STEREO MIX Four sounds, each with a LEVEL and a PAN from left (-100) to right (100), as loud all the way across, and one MASTER. PAN CV moves a sound from where its PAN stands: 1 takes it from the middle to the right, -1 to the left. Out: LEFT and RIGHT, for the OUTPUT's IN 1 and IN 2 or anywhere else a sound goes.

Table: Parameters of stereomix

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## output

```text
output(r, name)
```

@module MATRIX OUTPUT The way out, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each, and a soft ceiling. With only one of them in use, it is heard in the middle. A rack has one.

Table: Parameters of output

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
