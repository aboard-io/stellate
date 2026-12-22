# The motif-scale library

<!-- reference -->

The `motif-scale` library turns the notes of a pattern into scale steps and back. The libraries `motif-time`, `motif-pitch`, `motif-ops` and `transform-lanes` are built on it.

```text
use "motif-scale"
```

It brings in [`theory`](lib-theory.md), and their functions work too.

A note in motif form is a map. Its start is `t`, in steps from the start of the bar, and its length is `d`, in steps. Its place in the scale is `st`. This counts scale steps from the lowest octave, so in C major `C4` is 28, `D4` is 29 and `C5` is 35.

A note can also have `acc`, the semitones above or below its scale step, and `vel`, the velocity from 0 to 1. Without `vel` it counts as 0.8. The parts `p`, `r`, `o`, `a`, `g` and `rv` are those of a note of the song: chance, ratchet, offset, accent, glide and release velocity.

The usual way through is `motif_ctx`, then `motif_from_stellate`, then the changes, then `motif_to_stellate`. For a whole bar and a list of changes, `motif_run_ops` of the library `motif-ops` does all of it.

Table: Functions of motif-scale

| Function | What it does |
| --- | --- |
| [`motif_nn`](#motif-nn) | Returns a copy of a note with some of its parts changed. |
| [`motif_sort_t`](#motif-sort-t) | Returns the notes in order of time. |
| [`motif_fit`](#motif-fit) | Returns the notes that start inside a span, each cut to end with it. |
| [`motif_keep_rhythm`](#motif-keep-rhythm) | Returns the notes with new pitches and the same rhythm. |
| [`motif_frac`](#motif-frac) | Returns a factor as short text, with a sign such as `½` where there is one. |
| [`motif_fmt_v`](#motif-fmt-v) | Returns a number as text with at most two decimal places. |
| [`motif_iv_name`](#motif-iv-name) | Returns the name of a distance in scale steps. |
| [`motif_ctx`](#motif-ctx) | Returns the scale and the chord of a bar in the form that the other functions need. |
| [`motif_to_midi`](#motif-to-midi) | Returns the key number of a scale step. |
| [`motif_from_midi`](#motif-from-midi) | Returns the scale step that is nearest to a key, and how far the key is from it. |
| [`motif_note_midi`](#motif-note-midi) | Returns the key number of a note in motif form, or its pad on a drum track. |
| [`motif_is_ct`](#motif-is-ct) | Tells whether a key belongs to the chord of the bar, in any octave. |
| [`motif_ct_below`](#motif-ct-below) | Returns the nearest key of the chord that is not above a key. |
| [`motif_ct_above`](#motif-ct-above) | Returns the nearest key of the chord that is not below a key. |
| [`motif_near_ct`](#motif-near-ct) | Returns the key of the chord that is nearest to a key. |
| [`motif_root_below`](#motif-root-below) | Returns the root of the chord at a key or below it, less than an octave away. |
| [`motif_at_midi`](#motif-at-midi) | Returns a copy of a note, moved to a key. |
| [`motif_expand_bars`](#motif-expand-bars) | Returns the notes of a pattern divided into bars. |
| [`motif_from_stellate`](#motif-from-stellate) | Returns the notes of one bar in motif form. |
| [`motif_to_stellate`](#motif-to-stellate) | Returns the notes of the song from notes in motif form. |

## motif_nn

```text
motif_nn(nt, patch)
```

Returns a copy of a note with some of its parts changed.

Table: Parameters of motif_nn

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` | map | The note. It is not changed. |
| `patch` | map | The parts to change or to add. |

Returns: a new map.

```spl alone
use "motif-scale"
let note = {t: 0, d: 4, st: 28}
say motif_nn(note, {d: 1, acc: 1})
say note
```

```result
{t: 0, d: 1, st: 28, acc: 1}
{t: 0, d: 4, st: 28}
```

See also: [`fill`](functions.md#fill), [`copy`](functions.md#copy).

## motif_sort_t

```text
motif_sort_t(ns)
```

Returns the notes in order of time. Notes that start together come from low to high.

Table: Parameters of motif_sort_t

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |

Returns: a new list.

```spl alone
use "motif-scale"
say motif_sort_t([{t: 4, d: 1, st: 28}, {t: 0, d: 1, st: 32}, {t: 0, d: 1, st: 30}])
```

```result
[{t: 0, d: 1, st: 30}, {t: 0, d: 1, st: 32}, {t: 4, d: 1, st: 28}]
```

See also: [`sort`](functions.md#sort), [`motif_fit`](lib-motif-scale.md#motif-fit).

## motif_fit

```text
motif_fit(ns, span)
```

Returns the notes that start inside a span, each cut to end with it. The others are left out.

Table: Parameters of motif_fit

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `span` | number | The length to fit in, in steps. |

Returns: a new list in order of time. No note is shorter than a quarter of a step.

```spl alone
use "motif-scale"
say motif_fit([{t: 14, d: 4, st: 28}, {t: 16, d: 1, st: 30}], 16)
```

```result
[{t: 14, d: 2, st: 28}]
```

See also: [`motif_sort_t`](lib-motif-scale.md#motif-sort-t).

## motif_keep_rhythm

```text
motif_keep_rhythm(ns, ps)
```

Returns the notes with new pitches and the same rhythm.

Table: Parameters of motif_keep_rhythm

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. |
| `ps` | list | A map with `st` and `acc` for each note, in the same order. It needs as many items as there are notes: a note without one gets `none` for its pitch. |

Returns: a new list.

```spl alone
use "motif-scale"
let bar = [{t: 0, d: 3, st: 28}, {t: 3, d: 1, st: 30}]
say motif_keep_rhythm(bar, [{st: 32, acc: 0}, {st: 31, acc: 0}])
```

```result
[{t: 0, d: 3, st: 32, acc: 0}, {t: 3, d: 1, st: 31, acc: 0}]
```

See also: [`motif_nn`](lib-motif-scale.md#motif-nn), [`op_revp`](lib-motif-time.md#op-revp).

## motif_frac

```text
motif_frac(v)
```

Returns a factor as short text, with a sign such as `½` where there is one.

Table: Parameters of motif_frac

| Parameter | Type | Description |
| --- | --- | --- |
| `v` | number | The factor. |

Returns: a string. A factor without a sign is written with at most two decimal places.

```spl alone
use "motif-scale"
say motif_frac(0.5)
say motif_frac(1.5)
say motif_frac(1.25)
```

```result
½
1½
1.25
```

See also: [`motif_fmt_v`](lib-motif-scale.md#motif-fmt-v), [`motif_op_label`](lib-motif-ops.md#motif-op-label).

## motif_fmt_v

```text
motif_fmt_v(v)
```

Returns a number as text with at most two decimal places.

Table: Parameters of motif_fmt_v

| Parameter | Type | Description |
| --- | --- | --- |
| `v` | number | The number. |

Returns: a string.

```spl alone
use "motif-scale"
say motif_fmt_v(2)
say motif_fmt_v(1 / 3)
```

```result
2
0.33
```

See also: [`motif_frac`](lib-motif-scale.md#motif-frac), [`str`](functions.md#str).

## motif_iv_name

```text
motif_iv_name(n)
```

Returns the name of a distance in scale steps.

Table: Parameters of motif_iv_name

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | The distance in scale steps. Below 0 it goes down. |

Returns: a string, such as `"3rd up"`. A distance above 7 is given in steps.

```spl alone
use "motif-scale"
say motif_iv_name(2)
say motif_iv_name(-4)
say motif_iv_name(9)
say motif_iv_name(0)
```

```result
3rd up
5th down
9 steps up
unison
```

See also: [`interval`](lib-pitch.md#interval).

## motif_ctx

```text
motif_ctx(key_pc, scale_name, chord_root, chord_tones, is_drums, bar_steps)
```

Returns the scale and the chord of a bar in the form that the other functions need.

Table: Parameters of motif_ctx

| Parameter | Type | Description |
| --- | --- | --- |
| `key_pc` | number | The key as a pitch class, from 0 for C to 11 for B. |
| `scale_name` | string | A scale, such as `"MINOR"`. A name that is not known, or a scale of fewer than five notes, counts as MAJOR. |
| `chord_root` | number | The root of the chord as a pitch class. With `none` the chord is the triad on the key. |
| `chord_tones` | list | The notes of the chord in semitones above its root, such as `[0, 4, 7]`. With `none` the chord is the triad on the key. |
| `is_drums` | true or false | True for a drum track. The notes are then pads and have no scale. |
| `bar_steps` | number | The length of the bar in steps, 16 for 4/4. |

Returns: a map. In it, `L` is the length of the bar, `N` the number of notes in the scale, and `steps` the scale in semitones. The root of the chord is `root`, its pitch classes are in `pcs`, and `drums` is true for a drum track.

```spl alone
use "motif-scale"
let c = motif_ctx(9, "MINOR", 5, [0, 4, 7], false, 16)
say c.steps
say c.pcs
say c.N
```

```result
[0, 2, 3, 5, 7, 8, 10]
[5, 9, 0]
7
```

See also: [`motif_from_stellate`](lib-motif-scale.md#motif-from-stellate), [`motif_run_ops`](lib-motif-ops.md#motif-run-ops).

## motif_to_midi

```text
motif_to_midi(st, acc, ctx)
```

Returns the key number of a scale step.

Table: Parameters of motif_to_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `st` | number | The scale step, a whole number. |
| `acc` | number | Semitones to add. `none` counts as 0. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a key number, held to the range from 0 to 127.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_to_midi(28, 0, c)
say motif_to_midi(30, -1, c)
say motif_to_midi(200, 0, c)
```

```result
60
63
127
```

See also: [`motif_from_midi`](lib-motif-scale.md#motif-from-midi), [`motif_note_midi`](lib-motif-scale.md#motif-note-midi).

## motif_from_midi

```text
motif_from_midi(midi, ctx)
```

Returns the scale step that is nearest to a key, and how far the key is from it.

Table: Parameters of motif_from_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `midi` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a map: `st` is the scale step and `acc` the semitones that are left over.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_from_midi(64, c)
say motif_from_midi(61, c)
```

```result
{st: 30, acc: 0}
{st: 28, acc: 1}
```

See also: [`motif_to_midi`](lib-motif-scale.md#motif-to-midi), [`motif_from_stellate`](lib-motif-scale.md#motif-from-stellate).

## motif_note_midi

```text
motif_note_midi(nt, ctx)
```

Returns the key number of a note in motif form, or its pad on a drum track.

Table: Parameters of motif_note_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` | map | The note. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a number.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_note_midi({t: 0, d: 4, st: 32}, c)
```

```result
67
```

See also: [`motif_to_midi`](lib-motif-scale.md#motif-to-midi), [`motif_at_midi`](lib-motif-scale.md#motif-at-midi).

## motif_is_ct

```text
motif_is_ct(p, ctx)
```

Tells whether a key belongs to the chord of the bar, in any octave.

Table: Parameters of motif_is_ct

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: `true` or `false`.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_is_ct(64, c)
say motif_is_ct(65, c)
```

```result
true
false
```

See also: [`motif_near_ct`](lib-motif-scale.md#motif-near-ct), [`in_scale`](lib-theory.md#in-scale).

## motif_ct_below

```text
motif_ct_below(p, ctx, strict)
```

Returns the nearest key of the chord that is not above a key.

Table: Parameters of motif_ct_below

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |
| `strict` | true or false | With true it looks below the key only. With false the key itself counts too. |

Returns: a key number.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_ct_below(64, c, false)
say motif_ct_below(64, c, true)
```

```result
64
60
```

See also: [`motif_ct_above`](lib-motif-scale.md#motif-ct-above), [`motif_near_ct`](lib-motif-scale.md#motif-near-ct).

## motif_ct_above

```text
motif_ct_above(p, ctx, strict)
```

Returns the nearest key of the chord that is not below a key.

Table: Parameters of motif_ct_above

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |
| `strict` | true or false | With true it looks above the key only. With false the key itself counts too. |

Returns: a key number.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_ct_above(64, c, false)
say motif_ct_above(64, c, true)
```

```result
64
67
```

See also: [`motif_ct_below`](lib-motif-scale.md#motif-ct-below), [`motif_near_ct`](lib-motif-scale.md#motif-near-ct).

## motif_near_ct

```text
motif_near_ct(p, ctx)
```

Returns the key of the chord that is nearest to a key. When two are equally near, it is the lower one.

Table: Parameters of motif_near_ct

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a key number.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_near_ct(62, c)
say motif_near_ct(66, c)
```

```result
60
67
```

See also: [`motif_ct_below`](lib-motif-scale.md#motif-ct-below), [`motif_ct_above`](lib-motif-scale.md#motif-ct-above), [`op_snap`](lib-motif-pitch.md#op-snap).

## motif_root_below

```text
motif_root_below(p, ctx)
```

Returns the root of the chord at a key or below it, less than an octave away.

Table: Parameters of motif_root_below

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a key number.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_root_below(67, c)
say motif_root_below(60, c)
```

```result
60
60
```

See also: [`motif_ct_below`](lib-motif-scale.md#motif-ct-below), [`op_pedal`](lib-motif-pitch.md#op-pedal).

## motif_at_midi

```text
motif_at_midi(nt, q, ctx)
```

Returns a copy of a note, moved to a key.

Table: Parameters of motif_at_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` | map | The note. It is not changed. |
| `q` | number | A key number, from 0 to 127. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new note with `st` and `acc` set.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say motif_at_midi({t: 0, d: 4, st: 28}, 67, c)
```

```result
{t: 0, d: 4, st: 32, acc: 0}
```

See also: [`motif_note_midi`](lib-motif-scale.md#motif-note-midi), [`motif_near_ct`](lib-motif-scale.md#motif-near-ct).

## motif_expand_bars

```text
motif_expand_bars(notes, pat_len, num_bars, bar_steps)
```

Returns the notes of a pattern divided into bars. A pattern that is shorter than the bars asked for is repeated.

Table: Parameters of motif_expand_bars

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes of the song, each with `s`, `n`, `l` and `v`. |
| `pat_len` | number | The length of the pattern in steps. |
| `num_bars` | number | How many bars to return. |
| `bar_steps` | number | The length of a bar in steps. |

Returns: a list of bars, each a list of notes with `s` counted from the start of the bar. A length is cut to two bars at most.

```spl alone
use "motif-scale"
let bars = motif_expand_bars([{s: 0, n: 60, l: 4, v: 96}, {s: 20, n: 64, l: 4, v: 96}], 32, 3, 16)
for b in bars
  say b
end
```

```result
[{s: 0, n: 60, l: 4, v: 96}]
[{s: 4, n: 64, l: 4, v: 96}]
[{s: 0, n: 60, l: 4, v: 96}]
```

See also: [`motif_from_stellate`](lib-motif-scale.md#motif-from-stellate), [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern).

## motif_from_stellate

```text
motif_from_stellate(bar_notes, ctx)
```

Returns the notes of one bar in motif form.

Table: Parameters of motif_from_stellate

| Parameter | Type | Description |
| --- | --- | --- |
| `bar_notes` | list | Notes of the song, each with `s`, `n`, `l` and `v`. The first step of the bar is 0. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a list of notes in motif form, with every part filled in.

```spl alone
use "motif-scale"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
for x in motif_from_stellate([{s: 0, n: 60, l: 4, v: 127}, {s: 4, n: 61, l: 4, v: 127}], c)
  say {t: x.t, d: x.d, st: x.st, acc: x.acc, vel: x.vel}
end
```

```result
{t: 0, d: 4, st: 28, acc: 0, vel: 1}
{t: 4, d: 4, st: 28, acc: 1, vel: 1}
```

See also: [`motif_to_stellate`](lib-motif-scale.md#motif-to-stellate), [`motif_ctx`](lib-motif-scale.md#motif-ctx).

## motif_to_stellate

```text
motif_to_stellate(cur, ctx)
```

Returns the notes of the song from notes in motif form. It rounds each start to a step and each length to a quarter of a step.

Table: Parameters of motif_to_stellate

| Parameter | Type | Description |
| --- | --- | --- |
| `cur` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a list of notes with `s`, `n`, `l` and `v`, in order of time and then of pitch. Two notes on the same step and key become one, the first in the list.

> **Note:** Keys are held to the range from 24 to 108, and pads from 0 to 7.

> **Note:** A start outside the bar goes to its first or its last step.

```spl alone
use "motif-pitch"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
track.select t=2
note.add notes=motif_to_stellate(op_trans([{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}], 1), c)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 2
```

See also: [`motif_from_stellate`](lib-motif-scale.md#motif-from-stellate), [`note.add`](cmd-pattern.md#note-add).

## Related topics

- [Notes and the note editor](../notes.md)
- [Two tunes at once](../counterpoint.md)
- [Music that writes itself](../generative.md)
