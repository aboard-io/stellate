# The motif-ops library

<!-- reference -->

The `motif-ops` library runs changes on the notes of a bar by a short name. A change is a map, such as `{op: "trans", v: 1}`, so a list of them can be kept, shown and run in order.

```text
use "motif-ops"
```

It brings in [`motif-time`](lib-motif-time.md), [`motif-pitch`](lib-motif-pitch.md), and their functions work too.

A bar goes through `motif_run_ops` with a list of changes. A value that is left out takes its default. `off: true` in a change skips it. On a drum track a change of pitch does nothing.

Table: The changes

| Name | Values and their defaults | Function |
| --- | --- | --- |
| `stretch` | `v` 2 | [`op_stretch`](lib-motif-time.md#op-stretch) |
| `stretchEnd` | `v` 2 | [`op_stretch_end`](lib-motif-time.md#op-stretch-end) |
| `shift` | `v` 2 | [`op_shift`](lib-motif-time.md#op-shift) |
| `swing` | `v` 0.33 | [`op_swing`](lib-motif-time.md#op-swing) |
| `warp` | `v` 1.6 | [`op_warp`](lib-motif-time.md#op-warp) |
| `dot` | None | [`op_dot`](lib-motif-time.md#op-dot) |
| `quant` | `v` 2 | [`op_quant`](lib-motif-time.md#op-quant) |
| `legato` | None | [`op_legato`](lib-motif-time.md#op-legato) |
| `stacc` | `v` 0.5 | [`op_stacc`](lib-motif-time.md#op-stacc) |
| `slice` | `v` 2 | [`op_slice`](lib-motif-time.md#op-slice) |
| `gate` | `v` 1 | [`op_gate`](lib-motif-time.md#op-gate) |
| `vel` | `v` 1 | [`op_vel`](lib-motif-time.md#op-vel) |
| `velRamp` | `v` 1 | [`op_vel_ramp`](lib-motif-time.md#op-vel-ramp) |
| `prob` | `v` 75 | [`op_prob`](lib-motif-time.md#op-prob) |
| `ratchet` | `v` 2 | [`op_ratchet`](lib-motif-time.md#op-ratchet) |
| `accent` | `v` 1 | [`op_accent`](lib-motif-time.md#op-accent) |
| `glide` | `v` 1 | [`op_glide`](lib-motif-time.md#op-glide) |
| `human` | `v` 0.45 | [`op_human`](lib-motif-time.md#op-human) |
| `harm` | `v` 3 | [`op_harm`](lib-motif-time.md#op-harm) |
| `echo` | `v` 2, `delay` 3 | [`op_echo`](lib-motif-time.md#op-echo) |
| `strum` | `v` 1 | [`op_strum`](lib-motif-time.md#op-strum) |
| `fold` | None | [`op_fold`](lib-motif-time.md#op-fold) |
| `stutter` | `v` 2 | [`op_stutter`](lib-motif-time.md#op-stutter) |
| `tie` | None | [`op_tie`](lib-motif-time.md#op-tie) |
| `rev` | None | [`op_rev`](lib-motif-time.md#op-rev) |
| `revp` | None | [`op_revp`](lib-motif-time.md#op-revp) |
| `rotp` | `v` 1 | [`op_rotp`](lib-motif-time.md#op-rotp) |
| `sortup` | None | [`op_sortup`](lib-motif-time.md#op-sortup) |
| `sortdn` | None | [`op_sortdn`](lib-motif-time.md#op-sortdn) |
| `shuffle` | `v` 7 | [`op_shuffle`](lib-motif-time.md#op-shuffle) |
| `keepevery` | `v` 2, `o` 0 | [`op_keepevery`](lib-motif-time.md#op-keepevery) |
| `dropevery` | `v` 2, `o` 1 | [`op_dropevery`](lib-motif-time.md#op-dropevery) |
| `palin` | None | [`op_palin`](lib-motif-time.md#op-palin) |
| `dedupe` | None | [`op_dedupe`](lib-motif-time.md#op-dedupe) |
| `trans` | `v` 1 | [`op_trans`](lib-motif-pitch.md#op-trans) |
| `chroma` | `v` 1 | [`op_chroma`](lib-motif-pitch.md#op-chroma) |
| `oct` | `v` 1 | [`op_oct`](lib-motif-pitch.md#op-oct) |
| `invert` | `axis` "first note" | [`op_invert`](lib-motif-pitch.md#op-invert) |
| `widen` | `v` 2 | [`op_widen`](lib-motif-pitch.md#op-widen) |
| `snap` | `who` "all notes" | [`op_snap`](lib-motif-pitch.md#op-snap) |
| `penta` | None | [`op_penta`](lib-motif-pitch.md#op-penta) |
| `pedal` | None | [`op_pedal`](lib-motif-pitch.md#op-pedal) |
| `frag` | `part` "head" | [`op_frag`](lib-motif-pitch.md#op-frag) |
| `seqs` | `v` -1 | [`op_seqs`](lib-motif-pitch.md#op-seqs) |
| `liquid` | None | [`op_liquid`](lib-motif-pitch.md#op-liquid) |
| `simplify` | None | [`op_simplify`](lib-motif-pitch.md#op-simplify) |
| `passing` | None | [`op_passing`](lib-motif-pitch.md#op-passing) |
| `neighbor` | `v` 1 | [`op_neighbor`](lib-motif-pitch.md#op-neighbor) |
| `trill` | None | [`op_trill`](lib-motif-pitch.md#op-trill) |
| `arp` | None | [`op_arp`](lib-motif-pitch.md#op-arp) |
| `canon` | `delay` 3, `v` 2 | [`op_canon`](lib-motif-pitch.md#op-canon) |
| `loop` | None | [`op_loop`](lib-motif-pitch.md#op-loop) |
| `dense` | `v` 0 | [`op_dense`](#op-dense) |

Table: Functions of motif-ops

| Function | What it does |
| --- | --- |
| [`op_dense`](#op-dense) | Makes a bar busier or sparser. |
| [`motif_op_is_pitch`](#motif-op-is-pitch) | Tells whether a change works on pitch. |
| [`motif_def_args`](#motif-def-args) | Returns the default values of a change. |
| [`motif_op_label`](#motif-op-label) | Returns a change as a few words to show on a screen. |
| [`motif_apply_op`](#motif-apply-op) | Runs one change on notes in motif form. |
| [`motif_run_ops`](#motif-run-ops) | Runs a list of changes on one bar of notes of the song, in order. |
| [`motif_op_labels`](#motif-op-labels) | Returns the words for each change in a list. |
| [`lane_surprise_recipes`](#lane-surprise-recipes) | Returns lists of changes that work well together, to choose one from at random. |

## op_dense

```text
op_dense(ns, v, ctx)
```

Makes a bar busier or sparser.

Table: Parameters of op_dense

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. They are not changed. They are in motif form. |
| `v` | number | From -2 to 2, rounded. -2 keeps the notes on the beats and holds them, and -1 leaves out some of the others. 1 adds passing notes, or soft extra hits on a drum track. 2 repeats every note twice as fast. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a new list of notes in motif form. With 0 it is a copy.

```spl alone
use "motif-ops"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}]
say op_dense(bar, 1, c)
say len(op_dense(bar, 2, c))
```

```result
[{t: 0, d: 2, st: 28}, {t: 2, d: 2, st: 29}, {t: 4, d: 4, st: 30}]
4
```

See also: [`op_passing`](lib-motif-pitch.md#op-passing), [`op_simplify`](lib-motif-pitch.md#op-simplify), [`op_stutter`](lib-motif-time.md#op-stutter).

## motif_op_is_pitch

```text
motif_op_is_pitch(name)
```

Tells whether a change works on pitch. Such a change is skipped on a drum track.

Table: Parameters of motif_op_is_pitch

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The short name of the change. |

Returns: `true` or `false`. A name that is not known gives `false`.

```spl alone
use "motif-ops"
say motif_op_is_pitch("trans")
say motif_op_is_pitch("shift")
```

```result
true
false
```

See also: [`motif_apply_op`](lib-motif-ops.md#motif-apply-op).

## motif_def_args

```text
motif_def_args(name)
```

Returns the default values of a change.

Table: Parameters of motif_def_args

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The short name of the change. |

Returns: a map. It is empty for a change without values and for a name that is not known.

```spl alone
use "motif-ops"
say motif_def_args("echo")
say motif_def_args("rev")
```

```result
{v: 2, delay: 3}
{}
```

See also: [`motif_apply_op`](lib-motif-ops.md#motif-apply-op).

## motif_op_label

```text
motif_op_label(spec)
```

Returns a change as a few words to show on a screen.

Table: Parameters of motif_op_label

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` | map | The change: `op` is its short name, and the other parts are its values. |

Returns: a string. For a name that is not known it is the name.

```spl alone
use "motif-ops"
say motif_op_label({op: "oct", v: 1})
say motif_op_label({op: "swing"})
say motif_op_label({op: "zigzag"})
```

```result
8va
swing 33%
zigzag
```

See also: [`motif_op_labels`](lib-motif-ops.md#motif-op-labels), [`motif_def_args`](lib-motif-ops.md#motif-def-args).

## motif_apply_op

```text
motif_apply_op(ns, spec, ctx)
```

Runs one change on notes in motif form.

Table: Parameters of motif_apply_op

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` | list | The notes of one bar in motif form, each with `t`, `d` and `st`. |
| `spec` | map | The change: `op` is its short name, and the other parts are its values. `none` is no change. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a list of notes in motif form. When the name is not known, or the change is off, it is the same list with no error.

```spl alone
use "motif-ops"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}]
say motif_apply_op(bar, {op: "trans", v: 2}, c)
say motif_apply_op(bar, {op: "trans", v: 2, off: true}, c)
```

```result
[{t: 0, d: 4, st: 30}, {t: 4, d: 4, st: 32}]
[{t: 0, d: 4, st: 28}, {t: 4, d: 4, st: 30}]
```

See also: [`motif_run_ops`](lib-motif-ops.md#motif-run-ops), [`motif_ctx`](lib-motif-scale.md#motif-ctx).

## motif_run_ops

```text
motif_run_ops(bar_notes, ops, ctx)
```

Runs a list of changes on one bar of notes of the song, in order. It turns the notes into motif form and back.

Table: Parameters of motif_run_ops

| Parameter | Type | Description |
| --- | --- | --- |
| `bar_notes` | list | Notes of one bar, each with `s`, `n`, `l` and `v`. The first step of the bar is 0. |
| `ops` | list | The changes, each a map with `op`. |
| `ctx` | map | The scale, the chord and the length of the bar, from `motif_ctx`. |

Returns: a list of notes for `note.add`. With no notes or no changes it is a copy.

```spl alone
use "motif-ops"
let c = motif_ctx(0, "MAJOR", none, none, false, 16)
let bar = [{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 64, l: 4, v: 100}, {s: 8, n: 67, l: 8, v: 100}]
for note in motif_run_ops(bar, [{op: "invert"}, {op: "rev"}], c)
  say note
end
```

```result
{s: 0, n: 53, l: 8, v: 100}
{s: 8, n: 57, l: 4, v: 100}
{s: 12, n: 60, l: 4, v: 100}
```

See also: [`motif_apply_op`](lib-motif-ops.md#motif-apply-op), [`transform_pattern_notes`](lib-transform-lanes.md#transform-pattern-notes), [`note.add`](cmd-pattern.md#note-add).

## motif_op_labels

```text
motif_op_labels(ops)
```

Returns the words for each change in a list.

Table: Parameters of motif_op_labels

| Parameter | Type | Description |
| --- | --- | --- |
| `ops` | list | Changes, each a map with `op`. |

Returns: a list of strings.

```spl alone
use "motif-ops"
say motif_op_labels([{op: "rev"}, {op: "quant", v: 4}])
say motif_op_labels([])
```

```result
["reversed", "quant beats"]
[]
```

See also: [`motif_op_label`](lib-motif-ops.md#motif-op-label).

## lane_surprise_recipes

```text
lane_surprise_recipes(is_drums)
```

Returns lists of changes that work well together, to choose one from at random.

Table: Parameters of lane_surprise_recipes

| Parameter | Type | Description |
| --- | --- | --- |
| `is_drums` | true or false | True for the lists for a drum track. |

Returns: a list of 10 lists for drums, or of 14 for other tracks. Each is a list of changes for `motif_run_ops`.

```spl alone
use "motif-ops"
seed(3)
say motif_op_labels(pick(lane_surprise_recipes(false)))
say len(lane_surprise_recipes(true))
```

```result
["dotted"]
10
```

See also: [`motif_run_ops`](lib-motif-ops.md#motif-run-ops), [`pick`](functions.md#pick).

## Inside the library

This function serves the others. A script has no need to call it.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_with_defaults(spec)` | Returns a change with its default values filled in. `motif_apply_op` and `motif_op_label` call it. |

```spl alone
use "motif-ops"
say _with_defaults({op: "echo", v: 4})
```

```result
{v: 4, delay: 3, op: "echo"}
```

## Related topics

- [Notes and the note editor](../notes.md)
- [Generative music](../generative.md)
- [Mangles and transform lanes](../mangles.md)
