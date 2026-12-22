# The motif-pitch library

<!-- reference -->

The `motif-pitch` library changes the pitch and the shape of the notes in one bar. Each function takes a list of notes in motif form and returns a new list.

```text
use "motif-pitch"
```

It brings in [`motif-scale`](lib-motif-scale.md), and their functions work too.

A note in motif form is a map. Its start is `t`, in steps from the start of the bar, and its length is `d`, in steps. Its place in the scale is `st`. This counts scale steps from the lowest octave, so in C major `C4` is 28, `D4` is 29 and `C5` is 35.

A note can also have `acc`, the semitones above or below its scale step, and `vel`, the velocity from 0 to 1. Without `vel` it counts as 0.8. The parts `p`, `r`, `o`, `a`, `g` and `rv` are those of a note of the song: chance, ratchet, offset, accent, glide and release velocity.

The examples use the bar C, E, G in C major: two quarter notes and a half note. To run a function on notes of the song, use `motif_run_ops` of the library `motif-ops`, which knows each function by a short name.

Table: Functions of motif-pitch

| Function | What it does |
| --- | --- |
| [`op_trans`](#op-trans) | Moves the notes by steps of the scale. |
| [`op_chroma`](#op-chroma) | Moves the notes by semitones, also outside the scale. |
| [`op_oct`](#op-oct) | Moves the notes by octaves. |
| [`op_invert`](#op-invert) | Turns the melody upside down around one pitch. |
| [`op_widen`](#op-widen) | Makes the intervals from the first note larger or smaller. |
| [`op_snap`](#op-snap) | Moves notes to the nearest note of the chord. |
| [`op_penta`](#op-penta) | Moves the notes of a scale of seven notes to its pentatonic scale. |
| [`op_pedal`](#op-pedal) | Moves every second note to the root of the chord below it. |
| [`op_frag`](#op-frag) | Plays one half of the bar twice. |
| [`op_seqs`](#op-seqs) | Plays the bar at double speed, then again on other steps of the scale. |
| [`op_liquid`](#op-liquid) | Thins out the second half of the bar: every second note there is left out. |
| [`op_simplify`](#op-simplify) | Keeps the first note and the notes that start on a beat. |
| [`op_passing`](#op-passing) | Fills each leap of a third with the note between. |
| [`op_neighbor`](#op-neighbor) | Adds a turn to each note of 4 steps or more: the note, its neighbor in the scale, and the note again. |
| [`op_trill`](#op-trill) | Turns each note of 4 steps or more into a trill with the next scale step above. |
| [`op_arp`](#op-arp) | Turns each note of 4 steps or more into a rising arpeggio of the chord. |
| [`op_canon`](#op-canon) | Adds a second voice that follows the first, softer and on other steps of the scale. |
| [`op_loop`](#op-loop) | Repeats a short motif until the bar is full. |

## op_trans

```text
op_trans(ns, v)
```

Moves the notes by steps of the scale.

Table: Parameters of op_trans

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many scale steps up. Below 0 they move down. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_trans(bar, 1)
say op_trans(bar, -2)
```

```result
[{t: 0, d: 4, st: 29}, {t: 4, d: 4, st: 31}, {t: 8, d: 8, st: 33}]
[{t: 0, d: 4, st: 26}, {t: 4, d: 4, st: 28}, {t: 8, d: 8, st: 30}]
```

See also: [`op_chroma`](lib-motif-pitch.md#op-chroma), [`op_oct`](lib-motif-pitch.md#op-oct).

## op_chroma

```text
op_chroma(ns, v)
```

Moves the notes by semitones, also outside the scale.

Table: Parameters of op_chroma

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many semitones up. Below 0 they move down. |

Returns: a new list of notes in motif form. The change is in `acc`, and `st` stays.

```spl alone
use "motif-pitch"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_chroma(bar, 1)
```

```result
[{t: 0, d: 4, st: 28, acc: 1}, {t: 4, d: 4, st: 30, acc: 1}, {t: 8, d: 8, st: 32, acc: 1}]
```

See also: [`op_trans`](lib-motif-pitch.md#op-trans).

## op_oct

```text
op_oct(ns, v, ctx)
```

Moves the notes by octaves.

Table: Parameters of op_oct

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many octaves up. Below 0 they move down. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_oct(bar, 1, c)
```

```result
[{t: 0, d: 4, st: 35}, {t: 4, d: 4, st: 37}, {t: 8, d: 8, st: 39}]
```

See also: [`op_trans`](lib-motif-pitch.md#op-trans), [`op_fold`](lib-motif-time.md#op-fold).

## op_invert

```text
op_invert(ns, axis, ctx)
```

Turns the melody upside down around one pitch. A step up becomes a step down.

Table: Parameters of op_invert

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `axis` | string | The pitch to turn around: `"first note"`, `"chord root"` for the root nearest to the first note, or `"middle"` for halfway between the lowest and the highest note. Any other text counts as `"first note"`. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_invert(bar, "first note", c)
say op_invert(bar, "middle", c)
```

```result
[{t: 0, d: 4, st: 28, acc: 0}, {t: 4, d: 4, st: 26, acc: 0}, {t: 8, d: 8, st: 24, acc: 0}]
[{t: 0, d: 4, st: 32, acc: 0}, {t: 4, d: 4, st: 30, acc: 0}, {t: 8, d: 8, st: 28, acc: 0}]
```

See also: [`op_widen`](lib-motif-pitch.md#op-widen), [`op_revp`](lib-motif-time.md#op-revp).

## op_widen

```text
op_widen(ns, v)
```

Makes the intervals from the first note larger or smaller.

Table: Parameters of op_widen

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | The factor. 2 doubles each interval, 0 puts every note on the first pitch, and below 0 the melody is also upside down. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_widen(bar, 2)
say op_widen(bar, 0)
```

```result
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 32}, {t: 8, d: 8, st: 36}]
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 28}, {t: 8, d: 8, st: 28}]
```

See also: [`op_invert`](lib-motif-pitch.md#op-invert), [`op_fold`](lib-motif-time.md#op-fold).

## op_snap

```text
op_snap(ns, who, ctx)
```

Moves notes to the nearest note of the chord.

Table: Parameters of op_snap

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `who` | string | `"all notes"`, or `"strong beats"` for the notes that start on a beat, which is every 4 steps. Any other text counts as `"strong beats"`. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 29}, {t: 5, d: 1, st: 29}]
say op_snap(bar, "all notes", c)
say op_snap(bar, "strong beats", c)
```

```result
[{t: 0, d: 4, st: 28, acc: 0}, {t: 5, d: 1, st: 28, acc: 0}]
[{t: 0, d: 4, st: 28, acc: 0}, {t: 5, d: 1, st: 29}]
```

See also: [`motif_near_ct`](lib-motif-scale.md#motif-near-ct), [`op_pedal`](lib-motif-pitch.md#op-pedal).

## op_penta

```text
op_penta(ns, ctx)
```

Moves the notes of a scale of seven notes to its pentatonic scale. Two degrees go one step down: the 4th and 7th in major, the 2nd and 6th in minor.

Table: Parameters of op_penta

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. In a scale that does not have seven notes nothing changes.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_penta([{t: 0, d: 4, st: 31}, {t: 4, d: 4, st: 34}, {t: 8, d: 4, st: 32}], c)
```

```result
[{t: 0, d: 4, st: 30}, {t: 4, d: 4, st: 33}, {t: 8, d: 4, st: 32}]
```

See also: [`op_snap`](lib-motif-pitch.md#op-snap), [`snap`](lib-theory.md#snap).

## op_pedal

```text
op_pedal(ns, ctx)
```

Moves every second note to the root of the chord below it.

Table: Parameters of op_pedal

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_pedal([{t: 0, d: 4, st: 32}, {t: 4, d: 4, st: 33}, {t: 8, d: 4, st: 34}], c)
```

```result
[{t: 0, d: 4, st: 32}, {t: 4, d: 4, st: 28, acc: 0}, {t: 8, d: 4, st: 34}]
```

See also: [`motif_root_below`](lib-motif-scale.md#motif-root-below), [`op_snap`](lib-motif-pitch.md#op-snap).

## op_frag

```text
op_frag(ns, part_name, ctx)
```

Plays one half of the bar twice.

Table: Parameters of op_frag

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `part_name` | string | `"tail"` for the second half. Any other text takes the first half, usually written `"head"`. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
say op_frag(bar, "head", c)
say op_frag(bar, "tail", c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 4, st: 28}, {t: 12, d: 4, st: 30}]
[{t: 0, d: 8, st: 32}, {t: 8, d: 8, st: 32}]
```

See also: [`op_seqs`](lib-motif-pitch.md#op-seqs), [`op_loop`](lib-motif-pitch.md#op-loop).

## op_seqs

```text
op_seqs(ns, v, ctx)
```

Plays the bar at double speed, then again on other steps of the scale.

Table: Parameters of op_seqs

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | How many scale steps up the second time is. Below 0 it is lower. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
for x in op_seqs(bar, -1, c)
  say x
end
```

```result
{t: 0, d: 2, st: 28}
{t: 2, d: 2, st: 30}
{t: 4, d: 4, st: 32}
{t: 8, d: 2, st: 27}
{t: 10, d: 2, st: 29}
{t: 12, d: 4, st: 31}
```

See also: [`op_frag`](lib-motif-pitch.md#op-frag), [`op_trans`](lib-motif-pitch.md#op-trans).

## op_liquid

```text
op_liquid(ns, ctx)
```

Thins out the second half of the bar: every second note there is left out.

Table: Parameters of op_liquid

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
def hit(t)
  return {t: t, d: 2, st: 28}
end
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = map([0, 4, 8, 10, 12, 14], hit)
for x in op_liquid(bar, c)
  say x.t
end
```

```result
0
4
8
12
```

See also: [`op_simplify`](lib-motif-pitch.md#op-simplify), [`op_keepevery`](lib-motif-time.md#op-keepevery).

## op_simplify

```text
op_simplify(ns, ctx)
```

Keeps the first note and the notes that start on a beat. Each lasts until the next one.

Table: Parameters of op_simplify

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_simplify([{t: 0, d: 1, st: 28}, {t: 2, d: 1, st: 29}, {t: 8, d: 2, st: 30}], c)
```

```result
[{t: 0, d: 8, st: 28}, {t: 8, d: 8, st: 30}]
```

See also: [`op_liquid`](lib-motif-pitch.md#op-liquid), [`op_dense`](lib-motif-ops.md#op-dense).

## op_passing

```text
op_passing(ns)
```

Fills each leap of a third with the note between. The first note of the leap becomes half as long.

Table: Parameters of op_passing

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form. The two notes have to touch, and the first has to be 2 steps or longer.

```spl alone
use "motif-pitch"
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}, {t: 8, d: 8, st: 32}]
for x in op_passing(bar)
  say x
end
```

```result
{t: 0, d: 2, st: 28}
{t: 2, d: 2, st: 29}
{t: 4, d: 2, st: 30}
{t: 6, d: 2, st: 31}
{t: 8, d: 8, st: 32}
```

See also: [`op_neighbor`](lib-motif-pitch.md#op-neighbor), [`op_dense`](lib-motif-ops.md#op-dense).

## op_neighbor

```text
op_neighbor(ns, v)
```

Adds a turn to each note of 4 steps or more: the note, its neighbor in the scale, and the note again.

Table: Parameters of op_neighbor

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `v` | number | From 0 up the neighbor is the step above, and below 0 the step below. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
say op_neighbor([{t: 0, d: 4, st: 28}], 1)
say op_neighbor([{t: 0, d: 2, st: 28}], 1)
```

```result
[{t: 0, d: 2, st: 28}, {t: 2, d: 1, st: 29}, {t: 3, d: 1, st: 28}]
[{t: 0, d: 2, st: 28}]
```

See also: [`op_trill`](lib-motif-pitch.md#op-trill), [`op_passing`](lib-motif-pitch.md#op-passing).

## op_trill

```text
op_trill(ns)
```

Turns each note of 4 steps or more into a trill with the next scale step above.

Table: Parameters of op_trill

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list of notes in motif form. Each note of the trill is 1 step long.

```spl alone
use "motif-pitch"
say op_trill([{t: 0, d: 4, st: 28}])
```

```result
[{t: 0, d: 1, st: 28}, {t: 1, d: 1, st: 29}, {t: 2, d: 1, st: 28}, {t: 3, d: 1, st: 29}]
```

See also: [`op_neighbor`](lib-motif-pitch.md#op-neighbor), [`op_arp`](lib-motif-pitch.md#op-arp).

## op_arp

```text
op_arp(ns, ctx)
```

Turns each note of 4 steps or more into a rising arpeggio of the chord. It starts on the chord note nearest to the note.

Table: Parameters of op_arp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. Each note of the arpeggio is 2 steps long at most.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
for x in op_arp([{t: 0, d: 8, st: 28}], c)
  say motif_note_midi(x, c)
end
```

```result
60
64
67
72
```

See also: [`op_trill`](lib-motif-pitch.md#op-trill), [`op_snap`](lib-motif-pitch.md#op-snap).

## op_canon

```text
op_canon(ns, delay_steps, v, ctx)
```

Adds a second voice that follows the first, softer and on other steps of the scale.

Table: Parameters of op_canon

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `delay_steps` | number | How many steps later the second voice starts. |
| `v` | number | How many scale steps higher it is. 0 repeats the same notes. On a drum track it always repeats them. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. What passes the end of the bar is left out.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say op_canon([{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}], 2, 2, c)
```

```result
[{t: 0, d: 4, st: 28}, {t: 2, d: 4, st: 30, vel: 0.52}, {t: 4, d: 4, st: 30}, {t: 6, d: 4, st: 32, vel: 0.52}]
```

See also: [`op_echo`](lib-motif-time.md#op-echo), [`op_harm`](lib-motif-time.md#op-harm).

## op_loop

```text
op_loop(ns, ctx)
```

Repeats a short motif until the bar is full. The motif takes the shortest of 1, 2, 4, 8 and 16 steps that holds it.

Table: Parameters of op_loop

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let motif = [{t: 0, d: 2, st: 28}, {t: 3, d: 1, st: 30}]
for x in op_loop(motif, c)
  say x
end
```

```result
{t: 0, d: 2, st: 28}
{t: 3, d: 1, st: 30}
{t: 4, d: 2, st: 28}
{t: 7, d: 1, st: 30}
{t: 8, d: 2, st: 28}
{t: 11, d: 1, st: 30}
{t: 12, d: 2, st: 28}
{t: 15, d: 1, st: 30}
```

See also: [`op_frag`](lib-motif-pitch.md#op-frag), [`op_stretch`](lib-motif-time.md#op-stretch).

## Related topics

- [Notes and the note editor](../notes.md)
- [Two tunes at once](../counterpoint.md)
- [Music that writes itself](../generative.md)
