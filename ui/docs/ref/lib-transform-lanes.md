# The transform-lanes library

<!-- reference -->

The `transform-lanes` library changes a pattern bar by bar with lanes of values, and leaves the original notes alone. The transform lanes of the Studio run on it.

```text
use "transform-lanes"
```

It brings in [`motif-ops`](lib-motif-ops.md), and their functions work too.

A lane is a list of values for one change, such as `trans: [0, 0, 2, -1]`. One value stands for one bar, unless a grid divides the bar further. A value that is equal to the rest value of the lane changes nothing.

The changes are those of the library `motif-ops`, by the same short names.

Table: Functions of transform-lanes

| Function | What it does |
| --- | --- |
| [`lane_defs`](#lane-defs) | Returns the 19 lanes there are, each with its name, its range and its rest value. |
| [`deck_defs`](#deck-defs) | Returns the changes that the Studio offers as buttons, in four groups. |
| [`lane_v2f`](#lane-v2f) | Returns the height at which a lane draws a value. |
| [`lane_f2v`](#lane-f2v) | Returns the value that a height in a lane stands for. |
| [`lane_fmt_val`](#lane-fmt-val) | Returns a value of a lane as the text that the lane shows. |
| [`lane_repeat_cycle`](#lane-repeat-cycle) | Returns a lane in which the first values repeat to the end. |
| [`apply_lanes_pattern`](#apply-lanes-pattern) | Returns the notes of a pattern after its lanes and its changes, over a number of bars. |
| [`transform_pattern_notes`](#transform-pattern-notes) | Returns the notes of a pattern after a list of changes, which runs on each of its bars. |
| [`lane_render_view`](#lane-render-view) | Returns what a screen needs to draw a lane. |

## lane_defs

```text
lane_defs()
```

Returns the 19 lanes there are, each with its name, its range and its rest value.

Returns: a list of maps. `op` is the short name of the change, `name` the name on the screen, `lo` and `hi` the range, and `ident` the rest value.

```spl alone
use "transform-lanes"
for d in slice(lane_defs(), 0, 5)
  say d.name + " (" + d.op + "): " + d.lo + " to " + d.hi + ", rest " + d.ident
end
say len(lane_defs())
```

```result
Step (trans): -7 to 7, rest 0
Note Stretch (stacc): 0 to 1, rest 0.5
Slice / Chop (slice): 1 to 8, rest 1
Density (dense): -2 to 2, rest 0
Gate / Mute (gate): 0 to 1, rest 1
19
```

See also: [`lane_render_view`](lib-transform-lanes.md#lane-render-view), [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern).

## deck_defs

```text
deck_defs()
```

Returns the changes that the Studio offers as buttons, in four groups.

Returns: a map with the lists `time`, `pitch`, `order` and `shape`. Each item has a `title`, an `op` and its values in `args`.

```spl alone
use "transform-lanes"
let deck = deck_defs()
say keys(deck)
say deck.order[0]
say len(deck.pitch)
```

```result
["time", "pitch", "order", "shape"]
{title: "Retrograde", op: "rev", args: {}}
19
```

See also: [`motif_apply_op`](lib-motif-ops.md#motif-apply-op), [`lane_defs`](lib-transform-lanes.md#lane-defs).

## lane_v2f

```text
lane_v2f(ax, v)
```

Returns the height at which a lane draws a value.

Table: Parameters of lane_v2f

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` | map | A lane, one of the maps from `lane_defs`. |
| `v` | number | The value. It is held to the range of the lane. |

Returns: a number from 0 at the bottom to 1 at the top.

```spl alone
use "transform-lanes"
let step = lane_defs()[0]
say lane_v2f(step, 0)
say lane_v2f(step, 7)
say lane_v2f(step, 99)
```

```result
0.5
1
1
```

See also: [`lane_f2v`](lib-transform-lanes.md#lane-f2v), [`lane_render_view`](lib-transform-lanes.md#lane-render-view).

## lane_f2v

```text
lane_f2v(ax, f)
```

Returns the value that a height in a lane stands for. It goes to the nearest value that the lane can hold.

Table: Parameters of lane_f2v

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` | map | A lane, one of the maps from `lane_defs`. |
| `f` | number | The height, from 0 at the bottom to 1 at the top. |

Returns: a number. It is whole, one of the fixed values of the lane, or a multiple of 0.05.

```spl alone
use "transform-lanes"
let step = lane_defs()[0]
say lane_f2v(step, 0.6)
say lane_f2v(step, 1)
say lane_f2v(lane_defs()[2], 0.5)
```

```result
1
7
4
```

See also: [`lane_v2f`](lib-transform-lanes.md#lane-v2f).

## lane_fmt_val

```text
lane_fmt_val(ax, v)
```

Returns a value of a lane as the text that the lane shows.

Table: Parameters of lane_fmt_val

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` | map | A lane, one of the maps from `lane_defs`. |
| `v` | number | The value. |

Returns: a string.

```spl alone
use "transform-lanes"
let lanes = lane_defs()
say lane_fmt_val(lanes[0], 2)
say lane_fmt_val(lanes[5], 1.5)
say lane_fmt_val(lanes[4], 0)
```

```result
+2st
150%
MUTE
```

See also: [`lane_render_view`](lib-transform-lanes.md#lane-render-view).

## lane_repeat_cycle

```text
lane_repeat_cycle(arr, cycle_len, num_cells)
```

Returns a lane in which the first values repeat to the end.

Table: Parameters of lane_repeat_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `arr` | list | The values. |
| `cycle_len` | number | How many values to repeat. It is held between 1 and the length of the list. |
| `num_cells` | number | How many values the result has. |

Returns: a list of `num_cells` values. From an empty list every value is `none`.

```spl alone
use "transform-lanes"
say lane_repeat_cycle([0, 2, 4, 5], 2, 6)
say lane_repeat_cycle([0, 2], 9, 5)
```

```result
[0, 2, 0, 2, 0, 2]
[0, 2, 0, 2, 0]
```

See also: [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern), [`range`](functions.md#range).

## apply_lanes_pattern

```text
apply_lanes_pattern(base_notes, base_len, num_bars, bar_steps, key_pc, scale_name, bar_chords, is_drums, state)
```

Returns the notes of a pattern after its lanes and its changes, over a number of bars.

Table: Parameters of apply_lanes_pattern

| Parameter | Type | Description |
| --- | --- | --- |
| `base_notes` | list | Notes of the song, each with `s`, `n`, `l` and `v`. They are not changed. |
| `base_len` | number | The length of the pattern in steps. It repeats until the bars are full. |
| `num_bars` | number | How many bars to return. |
| `bar_steps` | number | The length of a bar in steps, 16 for 4/4. |
| `key_pc` | number | The key as a pitch class, from 0 for C to 11 for B. |
| `scale_name` | string | A scale, such as `"MINOR"`. A name that is not known counts as MAJOR. |
| `bar_chords` | list | A chord for each bar, `{root: 5, tones: [0, 4, 7]}`. The root is a pitch class, and the tones are semitones above it. With `none`, or for a bar without one, the chord is the triad on the key. |
| `is_drums` | true or false | True for a drum track. Changes of pitch are then skipped. |
| `state` | map | What to do. `lanes` holds a list of values for each lane by its short name. `grids` holds how many values a bar has, by the same name, 1 when it is left out. `ops` is a list of changes for every bar. `locked` is a list of bars, counted from 0, that skip the lanes. `fit_on: false` stops the move to notes of the chord after a change of pitch. `layers` gives the order of the lanes, and can hold a lane for one pad. |

Returns: a list of notes, with `s` counted from the start of the first bar.

> **Note:** After the lane `trans` or `widen` changes a bar, the notes on its beats go to the nearest note of the chord. Set `fit_on: false` to keep the plain steps.

> **Note:** A locked bar still gets the changes in `ops`.

```spl alone
use "transform-lanes"
let bar = [{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 64, l: 4, v: 100}]
let state = {lanes: {trans: [0, 2]}, fit_on: false}
let part = apply_lanes_pattern(bar, 16, 2, 16, 0, "MAJOR", none, false, state)
for note in part
  say note
end
```

```result
{s: 0, n: 60, l: 4, v: 100}
{s: 4, n: 64, l: 4, v: 100}
{s: 16, n: 64, l: 4, v: 100}
{s: 20, n: 67, l: 4, v: 100}
```

See also: [`transform_pattern_notes`](lib-transform-lanes.md#transform-pattern-notes), [`lane_defs`](lib-transform-lanes.md#lane-defs), [`motif_run_ops`](lib-motif-ops.md#motif-run-ops).

## transform_pattern_notes

```text
transform_pattern_notes(pat_notes, pat_len, bar_steps, key_pc, scale_name, ch_root, ch_tones, is_drums, ops, fit_strong)
```

Returns the notes of a pattern after a list of changes, which runs on each of its bars.

Table: Parameters of transform_pattern_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `pat_notes` | list | Notes of the song, each with `s`, `n`, `l` and `v`. They are not changed. |
| `pat_len` | number | The length of the pattern in steps. A part of a bar counts as a whole one. |
| `bar_steps` | number | The length of a bar in steps, 16 for 4/4. |
| `key_pc` | number | The key as a pitch class, from 0 for C to 11 for B. |
| `scale_name` | string | A scale, such as `"MINOR"`. A name that is not known counts as MAJOR. |
| `ch_root` | number | The root of the chord as a pitch class, or `none` for the key. |
| `ch_tones` | list | The notes of the chord in semitones above its root, or `none` for the triad on the key. |
| `is_drums` | true or false | True for a drum track. Changes of pitch are then skipped. |
| `ops` | list | The changes, each a map with `op`, as in the library `motif-ops`. |
| `fit_strong` | true or false | With true the notes on the beats then go to the nearest note of the chord. |

Returns: a list of notes. With no notes it is empty.

```spl alone
use "transform-lanes"
let bar = [{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 64, l: 4, v: 100}]
track.select t=2
note.add notes=transform_pattern_notes(bar, 16, 16, 0, "MAJOR", none, none, false, [{op: "rev"}, {op: "harm", v: 3}], false)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 4
```

See also: [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern), [`motif_run_ops`](lib-motif-ops.md#motif-run-ops).

## lane_render_view

```text
lane_render_view(ax, vals, num_cells)
```

Returns what a screen needs to draw a lane.

Table: Parameters of lane_render_view

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` | map | A lane, one of the maps from `lane_defs`. |
| `vals` | list | The values of the lane. A value that is not there counts as the rest value. |
| `num_cells` | number | How many values to draw. |

Returns: a map: `ident_f` is the height of the rest value, and `points` is a list. For each value it holds `v`, its height `f`, its text `label`, and `active`, which is true when it changes something.

```spl alone
use "transform-lanes"
for p in lane_render_view(lane_defs()[0], [0, 2], 3).points
  say p.label + " " + p.active
end
```

```result
0st false
+2st true
0st false
```

See also: [`lane_v2f`](lib-transform-lanes.md#lane-v2f), [`lane_fmt_val`](lib-transform-lanes.md#lane-fmt-val).

## Inside the library

These functions serve the others. A script has no need to call them.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_apply_subbar_lane(cur, ax, arr, b, div, bar_steps, ctx)` | Runs one lane on a bar that is divided into more than one cell. |
| `_apply_one_lane(cur, ax, arr, b, div, bar_steps, is_drums, voice, ctx)` | Runs one lane on one bar, for all the notes or for one pad. |

```spl alone
use "transform-lanes"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
say _apply_one_lane([{t: 0, d: 4, st: 28}], lane_defs()[8], [0, 1], 1, 1, 16, false, -1, c)
```

```result
[{t: 0, d: 4, st: 35}]
```

## Related topics

- [Notes and the note editor](../notes.md)
- [Automation](../automation.md)
- [Music that writes itself](../generative.md)
