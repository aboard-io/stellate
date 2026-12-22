# The motif-time library

<!-- reference -->

The `motif-time` library changes the time, the loudness and the order of the notes in one bar. Each function takes a list of notes in motif form and returns a new list.

```text
use "motif-time"
```

It brings in [`motif-scale`](lib-motif-scale.md), and their functions work too.

A note in motif form is a map. Its start is `t`, in steps from the start of the bar, and its length is `d`, in steps. Its place in the scale is `st`. This counts scale steps from the lowest octave, so in C major `C4` is 28, `D4` is 29 and `C5` is 35.

A note can also have `acc`, the semitones above or below its scale step, and `vel`, the velocity from 0 to 1. Without `vel` it counts as 0.8. The parts `p`, `r`, `o`, `a`, `g` and `rv` are those of a note of the song: chance, ratchet, offset, accent, glide and release velocity.

The examples use the bar C, E, G in C major: two quarter notes and a half note. To run a function on notes of the song, use `motif_run_ops` of the library `motif-ops`, which knows each function by a short name.

Table: Functions of motif-time

| Function | What it does |
| --- | --- |
| [`op_stretch`](#op-stretch) | Plays the notes slower or faster from the start of the bar. |
| [`op_stretch_end`](#op-stretch-end) | Plays the notes slower or faster, measured from the end of the bar. |
| [`op_shift`](#op-shift) | Moves the notes later in the bar. |
| [`op_swing`](#op-swing) | Delays the notes on every second step. |
| [`op_warp`](#op-warp) | Bends the time of the bar along a curve. |
| [`op_dot`](#op-dot) | Turns two equal notes in a row into a dotted note and a short one. |
| [`op_quant`](#op-quant) | Moves the start and the length of each note to the nearest point of a grid. |
| [`op_legato`](#op-legato) | Makes each note last until the next one starts. |
| [`op_stacc`](#op-stacc) | Makes the notes shorter or longer, from very short to overlapping. |
| [`op_slice`](#op-slice) | Cuts each note into equal parts of the same pitch. |
| [`op_gate`](#op-gate) | Lets the notes through or silences them. |
| [`op_vel`](#op-vel) | Multiplies the velocity of each note. |
| [`op_vel_ramp`](#op-vel-ramp) | Makes the notes louder or softer across the bar. |
| [`op_prob`](#op-prob) | Sets the chance that each note plays. |
| [`op_ratchet`](#op-ratchet) | Sets how many times each note repeats inside its length. |
| [`op_accent`](#op-accent) | Turns the accent of each note on or off. |
| [`op_glide`](#op-glide) | Turns the glide of each note on or off. |
| [`op_human`](#op-human) | Moves the offset, the velocity and the length of each note by small amounts, as a player does. |
| [`op_harm`](#op-harm) | Adds a second voice or a chord to each note, inside the scale. |
| [`op_echo`](#op-echo) | Adds repeats of each note, each softer than the one before. |
| [`op_strum`](#op-strum) | Spreads the notes of a chord in time by their offset `o`, as when a hand strums strings. |
| [`op_fold`](#op-fold) | Moves notes by octaves until all lie in one octave. |
| [`op_stutter`](#op-stutter) | Repeats each note quickly inside its own length. |
| [`op_tie`](#op-tie) | Joins notes of the same pitch that touch into one long note. |
| [`op_rev`](#op-rev) | Plays the bar backward. |
| [`op_revp`](#op-revp) | Reverses the order of the pitches and keeps the rhythm. |
| [`op_rotp`](#op-rotp) | Moves the pitches along the rhythm. |
| [`op_sortup`](#op-sortup) | Puts the pitches in rising order and keeps the rhythm. |
| [`op_sortdn`](#op-sortdn) | Puts the pitches in falling order and keeps the rhythm. |
| [`op_shuffle`](#op-shuffle) | Puts the pitches in a random order and keeps the rhythm. |
| [`op_keepevery`](#op-keepevery) | Keeps one note out of every few, and leaves out the rest. |
| [`op_dropevery`](#op-dropevery) | Leaves out one note of every few, and keeps the rest. |
| [`op_palin`](#op-palin) | Plays the bar at double speed, first forward and then backward. |
| [`op_dedupe`](#op-dedupe) | Joins notes in a row that have the same scale step into one, also across a gap. |

## op_stretch

```text
op_stretch(ns, v, ctx)
```

Plays the notes slower or faster from the start of the bar. A faster bar is repeated until the bar is full.

Table: Parameters of op_stretch

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The factor. 2 makes every note twice as long, and 0.5 plays the bar twice in the same time. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. Notes that move past the end of the bar are left out.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_stretch(bar, 2, c)
say op_stretch(bar, 0.5, c)
```

```result
[{t: 0, d: 8, st: 28}, {t: 8, d: 8, st: 30}]
[{t: 0, d: 2, st: 28}, {t: 2, d: 2, st: 30}, {t: 4, d: 4, st: 32}, {t: 8, d: 2, st: 28}, {t: 10, d: 2, st: 30}, {t: 12, d: 4, st: 32}]
```

See also: [`op_stretch_end`](lib-motif-time.md#op-stretch-end), [`op_warp`](lib-motif-time.md#op-warp).

## op_stretch_end

```text
op_stretch_end(ns, v, ctx)
```

Plays the notes slower or faster, measured from the end of the bar.

Table: Parameters of op_stretch_end

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The factor. With 0.5 the notes gather in the last half of the bar. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. Notes that move before the start of the bar are left out.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_stretch_end(bar, 0.5, c)
```

```result
[{t: 8, d: 2, st: 28}, {t: 10, d: 2, st: 30}, {t: 12, d: 4, st: 32}]
```

See also: [`op_stretch`](lib-motif-time.md#op-stretch).

## op_shift

```text
op_shift(ns, v, ctx)
```

Moves the notes later in the bar. What passes the end comes back at the start.

Table: Parameters of op_shift

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many steps later. Below 0 they move earlier. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. A note that would sound past the end of the bar is cut there.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_shift(bar, 2, c)
say op_shift(bar, -2, c)
```

```result
[{t: 2, d: 4, st: 28}, {t: 6, d: 4, st: 30}, {t: 10, d: 6, st: 32}]
[{t: 2, d: 4, st: 30}, {t: 6, d: 8, st: 32}, {t: 14, d: 2, st: 28}]
```

See also: [`op_rotp`](lib-motif-time.md#op-rotp), [`shift_notes`](lib-notes.md#shift-notes).

## op_swing

```text
op_swing(ns, v, ctx)
```

Delays the notes on every second step. It changes the offset `o` and leaves the steps where they are.

Table: Parameters of op_swing

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The amount, from 0 to 0.75. At 0.33 the delay is about 20 hundredths of a step. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. The offset stays between -50 and 50 hundredths of a step.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let hats = [{t: 0, d: 1, st: 28}, {t: 1, d: 1, st: 28}, {t: 2, d: 1, st: 28}]
say op_swing(hats, 0.33, c)
```

```result
[{t: 0, d: 1, st: 28}, {t: 1, d: 1, st: 28, o: 19.8}, {t: 2, d: 1, st: 28}]
```

See also: [`op_human`](lib-motif-time.md#op-human), [`op_strum`](lib-motif-time.md#op-strum).

## op_warp

```text
op_warp(ns, v, ctx)
```

Bends the time of the bar along a curve. The start and the end stay in place.

Table: Parameters of op_warp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The power of the curve, above 0. Above 1 the notes in the middle come earlier, and below 1 they come later. At 1 nothing changes. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. The starts are not on whole steps.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let beats = [{t: 4, d: 4, st: 28}, {t: 8, d: 4, st: 28}]
for x in op_warp(beats, 2, c)
  say x.t
end
```

```result
1
4
```

See also: [`op_stretch`](lib-motif-time.md#op-stretch), [`op_quant`](lib-motif-time.md#op-quant).

## op_dot

```text
op_dot(ns, ctx)
```

Turns two equal notes in a row into a dotted note and a short one.

Table: Parameters of op_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. They stand in order of time. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. A pair that is not equal, or has a gap in it, stays.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_dot(bar, c)
```

```result
[{t: 0, d: 6, st: 28}, {t: 6, d: 2, st: 30}, {t: 8, d: 8, st: 32}]
```

See also: [`op_swing`](lib-motif-time.md#op-swing).

## op_quant

```text
op_quant(ns, g, ctx)
```

Moves the start and the length of each note to the nearest point of a grid.

Table: Parameters of op_quant

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `g` | number | The size of the grid in steps, such as 1, 2, 4 or 8. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. Two notes of the same pitch at one point become one, and a note that lands on the end of the bar is left out.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_quant([{t: 1.2, d: 1, st: 28}, {t: 5, d: 3, st: 30}], 4, c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}]
```

See also: [`op_warp`](lib-motif-time.md#op-warp), [`motif_fit`](lib-motif-scale.md#motif-fit).

## op_legato

```text
op_legato(ns, ctx)
```

Makes each note last until the next one starts. The last note lasts to the end of the bar.

Table: Parameters of op_legato

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_legato([{t: 0, d: 1, st: 28}, {t: 4, d: 1, st: 30}], c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 4, d: 12, st: 30}]
```

See also: [`op_stacc`](lib-motif-time.md#op-stacc), [`op_tie`](lib-motif-time.md#op-tie).

## op_stacc

```text
op_stacc(ns, v, ctx)
```

Makes the notes shorter or longer, from very short to overlapping.

Table: Parameters of op_stacc

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The amount, from 0 to 1. At 0 a note is a quarter of a step long, at 0.5 it keeps its length, at 0.9 it reaches the next note, and at 1 it sounds into it. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 2, st: 28}, {t: 4, d: 2, st: 30}]
for v in [0, 0.5, 0.9, 1]
  say op_stacc(bar, v, c)
end
```

```result
[{t: 0, d: 0.25, st: 28}, {t: 4, d: 0.25, st: 30}]
[{t: 0, d: 2, st: 28}, {t: 4, d: 2, st: 30}]
[{t: 0, d: 4, st: 28}, {t: 4, d: 12, st: 30}]
[{t: 0, d: 5, st: 28}, {t: 4, d: 14, st: 30}]
```

See also: [`op_legato`](lib-motif-time.md#op-legato), [`op_gate`](lib-motif-time.md#op-gate).

## op_slice

```text
op_slice(ns, v, ctx)
```

Cuts each note into equal parts of the same pitch. When a note has fewer steps than parts, its steps get a ratchet in `r`.

Table: Parameters of op_slice

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many parts, from 1 to 16. With 1 the notes stay whole. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_slice([{t: 0, d: 4, st: 28}], 2, c)
say op_slice([{t: 0, d: 1, st: 28}], 4, c)
```

```result
[{t: 0, d: 1.84, st: 28, r: 1}, {t: 2, d: 1.84, st: 28, r: 1}]
[{t: 0, d: 1, st: 28, r: 4}]
```

See also: [`op_stutter`](lib-motif-time.md#op-stutter), [`op_ratchet`](lib-motif-time.md#op-ratchet).

## op_gate

```text
op_gate(ns, v)
```

Lets the notes through or silences them.

Table: Parameters of op_gate

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | From 0.5 up the notes stay, and below 0.5 there are none. |

Returns: a new list of notes in motif form, or an empty list.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_gate(bar, 0)
say len(op_gate(bar, 1))
```

```result
[]
3
```

See also: [`op_prob`](lib-motif-time.md#op-prob), [`op_keepevery`](lib-motif-time.md#op-keepevery).

## op_vel

```text
op_vel(ns, v)
```

Multiplies the velocity of each note.

Table: Parameters of op_vel

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The factor, held between 0.05 and 2.5. |

Returns: a new list of notes in motif form. The velocity stays between 0.05 and 1.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28, vel: 0.5}, {t: 4, d: 4, st: 30, vel: 0.8}]
say op_vel(bar, 1.5)
```

```result
[{t: 0, d: 4, st: 28, vel: 0.75}, {t: 4, d: 4, st: 30, vel: 1}]
```

See also: [`op_vel_ramp`](lib-motif-time.md#op-vel-ramp), [`op_accent`](lib-motif-time.md#op-accent).

## op_vel_ramp

```text
op_vel_ramp(ns, v, ctx)
```

Makes the notes louder or softer across the bar.

Table: Parameters of op_vel_ramp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | From 0 up it makes a crescendo, and below 0 a decrescendo. The size of the number makes no difference. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. The velocity stays between 0.1 and 1.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
for x in op_vel_ramp([{t: 0, d: 4, st: 28}, {t: 8, d: 4, st: 28}, {t: 15, d: 1, st: 28}], 1, c)
  say round(x.vel * 100)
end
```

```result
36
68
96
```

See also: [`op_vel`](lib-motif-time.md#op-vel).

## op_prob

```text
op_prob(ns, v)
```

Sets the chance that each note plays.

Table: Parameters of op_prob

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The chance in percent, held between 0 and 100. |

Returns: a new list of notes in motif form, with the chance in `p`.

```spl alone
use "motif-time"
say op_prob([{t: 0, d: 4, st: 28}], 75)
```

```result
[{t: 0, d: 4, st: 28, p: 75}]
```

See also: [`op_gate`](lib-motif-time.md#op-gate), [`op_ratchet`](lib-motif-time.md#op-ratchet).

## op_ratchet

```text
op_ratchet(ns, v)
```

Sets how many times each note repeats inside its length.

Table: Parameters of op_ratchet

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The number of hits, held between 1 and 16. |

Returns: a new list of notes in motif form, with the number in `r`.

```spl alone
use "motif-time"
say op_ratchet([{t: 0, d: 4, st: 28}], 3)
```

```result
[{t: 0, d: 4, st: 28, r: 3}]
```

See also: [`op_slice`](lib-motif-time.md#op-slice), [`op_stutter`](lib-motif-time.md#op-stutter).

## op_accent

```text
op_accent(ns, v)
```

Turns the accent of each note on or off. An accented note is also about a fifth louder.

Table: Parameters of op_accent

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | From 0.5 up the accent is on, and below 0.5 it is off. |

Returns: a new list of notes in motif form, with `a` at 1 or 0.

```spl alone
use "motif-time"
say op_accent([{t: 0, d: 4, st: 28, vel: 0.5}], 1)
say op_accent([{t: 0, d: 4, st: 28, a: 1}], 0)
```

```result
[{t: 0, d: 4, st: 28, vel: 0.61, a: 1}]
[{t: 0, d: 4, st: 28, a: 0}]
```

See also: [`op_vel`](lib-motif-time.md#op-vel).

## op_glide

```text
op_glide(ns, v)
```

Turns the glide of each note on or off.

Table: Parameters of op_glide

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | From 0.5 up the glide is on, and below 0.5 it is off. |

Returns: a new list of notes in motif form, with `g` at 1 or 0.

```spl alone
use "motif-time"
say op_glide([{t: 0, d: 4, st: 28}], 1)
```

```result
[{t: 0, d: 4, st: 28, g: 1}]
```

See also: [`op_accent`](lib-motif-time.md#op-accent).

## op_human

```text
op_human(ns, v, ctx)
```

Moves the offset, the velocity and the length of each note by small amounts, as a player does. The same notes always get the same amounts.

Table: Parameters of op_human

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The amount, from 0 to 1. At 0 nothing changes. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. Its `bar`, when there is one, gives each bar its own amounts. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
for x in op_human([{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 28}], 0.5, c)
  say round(x.o) + " " + round(x.vel * 127)
end
```

```result
-19 119
12 80
```

See also: [`op_swing`](lib-motif-time.md#op-swing), [`op_vel`](lib-motif-time.md#op-vel).

## op_harm

```text
op_harm(ns, v, ctx)
```

Adds a second voice or a chord to each note, inside the scale. The added notes are a little softer.

Table: Parameters of op_harm

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | What to add: 1 an octave up, 2 a fifth, 3 a third, 4 a triad and 5 a seventh chord. -1 is an octave down and -2 a third down. With 0 nothing is added. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. On a drum track nothing is added. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_harm([{t: 0, d: 4, st: 28}], 4, c)
say op_harm([{t: 0, d: 4, st: 28}], -2, c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 0, d: 4, st: 30, vel: 0.68}, {t: 0, d: 4, st: 32, vel: 0.68}]
[{t: 0, d: 4, st: 26, vel: 0.68}, {t: 0, d: 4, st: 28}]
```

See also: [`op_canon`](lib-motif-pitch.md#op-canon), [`op_arp`](lib-motif-pitch.md#op-arp).

## op_echo

```text
op_echo(ns, v, delay_steps, ctx)
```

Adds repeats of each note, each softer than the one before.

Table: Parameters of op_echo

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many repeats, held between 0 and 4. |
| `delay_steps` | number | The steps between two repeats. `none`, 0 and numbers below 0 count as 3. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. Repeats past the end of the bar are left out.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
for x in op_echo([{t: 0, d: 2, st: 28}], 2, 4, c)
  say x.t
end
```

```result
0
4
8
```

See also: [`op_canon`](lib-motif-pitch.md#op-canon), [`op_stutter`](lib-motif-time.md#op-stutter).

## op_strum

```text
op_strum(ns, v, ctx)
```

Spreads the notes of a chord in time by their offset `o`, as when a hand strums strings.

Table: Parameters of op_strum

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The amount. Above 0 the lowest note comes first, and below 0 the highest. At 1 each note is 14 hundredths of a step after the one before. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. The offset stays between -50 and 50.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let chord = [{t: 0, d: 4, st: 28}, {t: 0, d: 4, st: 30}, {t: 0, d: 4, st: 32}]
say op_strum(chord, 1, c)
```

```result
[{t: 0, d: 4, st: 28, o: 0}, {t: 0, d: 4, st: 30, o: 14}, {t: 0, d: 4, st: 32, o: 28}]
```

See also: [`op_swing`](lib-motif-time.md#op-swing), [`op_arp`](lib-motif-pitch.md#op-arp).

## op_fold

```text
op_fold(ns, ctx)
```

Moves notes by octaves until all lie in one octave. The octave starts two scale steps below the first note.

Table: Parameters of op_fold

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. On a drum track nothing changes. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_fold([{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 37}, {t: 8, d: 4, st: 20}], c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 4, st: 27}]
```

See also: [`op_oct`](lib-motif-pitch.md#op-oct), [`op_widen`](lib-motif-pitch.md#op-widen).

## op_stutter

```text
op_stutter(ns, v, ctx)
```

Repeats each note quickly inside its own length.

Table: Parameters of op_stutter

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many repeats, 1 or more. None is shorter than half a step. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_stutter([{t: 0, d: 4, st: 28}], 4, c)
```

```result
[{t: 0, d: 1, st: 28}, {t: 1, d: 1, st: 28}, {t: 2, d: 1, st: 28}, {t: 3, d: 1, st: 28}]
```

See also: [`op_slice`](lib-motif-time.md#op-slice), [`op_ratchet`](lib-motif-time.md#op-ratchet).

## op_tie

```text
op_tie(ns)
```

Joins notes of the same pitch that touch into one long note.

Table: Parameters of op_tie

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form. Two notes with a gap between them stay apart.

```spl alone
use "motif-time"
say op_tie([{t: 0, d: 2, st: 28}, {t: 2, d: 2, st: 28}, {t: 6, d: 2, st: 28}])
```

```result
[{t: 0, d: 4, st: 28}, {t: 6, d: 2, st: 28}]
```

See also: [`op_dedupe`](lib-motif-time.md#op-dedupe), [`op_legato`](lib-motif-time.md#op-legato).

## op_rev

```text
op_rev(ns, ctx)
```

Plays the bar backward. The end of each note becomes its start.

Table: Parameters of op_rev

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_rev(bar, c)
```

```result
[{t: 0, d: 8, st: 32}, {t: 8, d: 4, st: 30}, {t: 12, d: 4, st: 28}]
```

See also: [`op_revp`](lib-motif-time.md#op-revp), [`op_palin`](lib-motif-time.md#op-palin).

## op_revp

```text
op_revp(ns)
```

Reverses the order of the pitches and keeps the rhythm.

Table: Parameters of op_revp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_revp(bar)
```

```result
[{t: 0, d: 4, st: 32, acc: 0}, {t: 4, d: 4, st: 30, acc: 0}, {t: 8, d: 8, st: 28, acc: 0}]
```

See also: [`op_rev`](lib-motif-time.md#op-rev), [`op_rotp`](lib-motif-time.md#op-rotp).

## op_rotp

```text
op_rotp(ns, v)
```

Moves the pitches along the rhythm. Each note takes the pitch of a later one.

Table: Parameters of op_rotp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many places. Below 0 each note takes the pitch of an earlier one. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_rotp(bar, 1)
say op_rotp([], 1)
```

```result
[{t: 0, d: 4, st: 30, acc: 0}, {t: 4, d: 4, st: 32, acc: 0}, {t: 8, d: 8, st: 28, acc: 0}]
[]
```

See also: [`op_revp`](lib-motif-time.md#op-revp), [`op_shift`](lib-motif-time.md#op-shift).

## op_sortup

```text
op_sortup(ns)
```

Puts the pitches in rising order and keeps the rhythm.

Table: Parameters of op_sortup

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
say op_sortup([{t: 0, d: 4, st: 32}, {t: 4, d: 2, st: 28}, {t: 6, d: 2, st: 30}])
```

```result
[{t: 0, d: 4, st: 28, acc: 0}, {t: 4, d: 2, st: 30, acc: 0}, {t: 6, d: 2, st: 32, acc: 0}]
```

See also: [`op_sortdn`](lib-motif-time.md#op-sortdn), [`op_shuffle`](lib-motif-time.md#op-shuffle).

## op_sortdn

```text
op_sortdn(ns)
```

Puts the pitches in falling order and keeps the rhythm.

Table: Parameters of op_sortdn

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_sortdn(bar)
```

```result
[{t: 0, d: 4, st: 32, acc: 0}, {t: 4, d: 4, st: 30, acc: 0}, {t: 8, d: 8, st: 28, acc: 0}]
```

See also: [`op_sortup`](lib-motif-time.md#op-sortup), [`op_shuffle`](lib-motif-time.md#op-shuffle).

## op_shuffle

```text
op_shuffle(ns, v)
```

Puts the pitches in a random order and keeps the rhythm.

Table: Parameters of op_shuffle

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The seed. The same seed always gives the same order. A number below 1 counts as 1. |

Returns: a new list of notes in motif form.

> **Note:** It calls `seed`, so the random numbers of the script start again from there.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_shuffle(bar, 7)
say op_shuffle(bar, 3)
```

```result
[{t: 0, d: 4, st: 30, acc: 0}, {t: 4, d: 4, st: 32, acc: 0}, {t: 8, d: 8, st: 28, acc: 0}]
[{t: 0, d: 4, st: 30, acc: 0}, {t: 4, d: 4, st: 28, acc: 0}, {t: 8, d: 8, st: 32, acc: 0}]
```

See also: [`op_rotp`](lib-motif-time.md#op-rotp), [`seed`](functions.md#seed).

## op_keepevery

```text
op_keepevery(ns, v, off)
```

Keeps one note out of every few, and leaves out the rest.

Table: Parameters of op_keepevery

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | Keep one note out of this many. |
| `off` | number | The first note to keep, counted from 0. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_keepevery(bar, 2, 0)
say op_keepevery(bar, 2, 1)
```

```result
[{t: 0, d: 4, st: 28}, {t: 8, d: 8, st: 32}]
[{t: 4, d: 4, st: 30}]
```

See also: [`op_dropevery`](lib-motif-time.md#op-dropevery), [`op_simplify`](lib-motif-pitch.md#op-simplify).

## op_dropevery

```text
op_dropevery(ns, v, off)
```

Leaves out one note of every few, and keeps the rest.

Table: Parameters of op_dropevery

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | Leave out one note of this many. With 1 none are left. |
| `off` | number | The first note to leave out, counted from 0. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_dropevery(bar, 2, 1)
say op_dropevery(bar, 1, 0)
```

```result
[{t: 0, d: 4, st: 28}, {t: 8, d: 8, st: 32}]
[]
```

See also: [`op_keepevery`](lib-motif-time.md#op-keepevery).

## op_palin

```text
op_palin(ns, ctx)
```

Plays the bar at double speed, first forward and then backward.

Table: Parameters of op_palin

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
for x in op_palin(bar, c)
  say x
end
```

```result
{t: 0, d: 2, st: 28}
{t: 2, d: 2, st: 30}
{t: 4, d: 4, st: 32}
{t: 8, d: 4, st: 32}
{t: 12, d: 2, st: 30}
{t: 14, d: 2, st: 28}
```

See also: [`op_rev`](lib-motif-time.md#op-rev), [`op_stretch`](lib-motif-time.md#op-stretch).

## op_dedupe

```text
op_dedupe(ns)
```

Joins notes in a row that have the same scale step into one, also across a gap.

Table: Parameters of op_dedupe

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-time"
say op_dedupe([{t: 0, d: 2, st: 28}, {t: 4, d: 2, st: 28}, {t: 8, d: 4, st: 30}])
```

```result
[{t: 0, d: 6, st: 28}, {t: 8, d: 4, st: 30}]
```

See also: [`op_tie`](lib-motif-time.md#op-tie).

## Inside the library

This function serves the others. A script has no need to call it.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_sort_pitches(ns, desc)` | Returns the notes with their pitches in rising order, or in falling order when `desc` is true. `op_sortup` and `op_sortdn` call it. |

```spl alone
use "motif-time"
say _sort_pitches([{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}], true)
```

```result
[{t: 0, d: 4, st: 30, acc: 0}, {t: 4, d: 4, st: 28, acc: 0}]
```

## Related topics

- [Notes and the note editor](../notes.md)
- [Rhythm from numbers](../rhythm.md)
- [Music that writes itself](../generative.md)
