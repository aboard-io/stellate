# The transform-lanes library

<!-- reference -->

TRANSFORM-LANES: variable-grid nondestructive MIDI transform lanes, one-tap transform decks, curve mapping and surprise recipes.

```text
use "transform-lanes"
```

It brings in [`motif-ops`](lib-motif-ops.md), and their functions work too.

Table: Functions of transform-lanes

| Function | What it does |
| --- | --- |
| [`lane_defs`](#lane-defs) | Drawable variable-grid nondestructive MIDI transform automation lanes (with hierarchy metadata). |
| [`deck_defs`](#deck-defs) | One-tap musical transform tile deck grouped by Time, Pitch, Order and Shape. |
| [`lane_v2f`](#lane-v2f) | Parameter value -> normalized 0..1 lane coordinate. |
| [`lane_f2v`](#lane-f2v) | Normalized 0..1 lane coordinate -> snapped parameter value. |
| [`lane_fmt_val`](#lane-fmt-val) | Format one lane value for compact summary display. |
| [`lane_repeat_cycle`](#lane-repeat-cycle) | Repeat the first CYCLE_LEN cells of a lane curve across NUM_CELLS. |
| [`_apply_subbar_lane`](#apply-subbar-lane) | Apply one sub-bar variable-grid lane AX across DIV cells inside a single bar CUR. |
| [`_apply_one_lane`](#apply-one-lane) | Helper: apply one lane AX (with curve ARR and grid DIV) to bar notes CUR (optionally scoped to drum VOICE >= 0). |
| [`apply_lanes_pattern`](#apply-lanes-pattern) | Apply variable-grid transform automation lanes, bar locks and global ops across NUM_BARS of a pattern. |
| [`transform_pattern_notes`](#transform-pattern-notes) | Apply an op pipeline across every bar of a single pattern (used by Step-by-Step musical variations). |
| [`lane_render_view`](#lane-render-view) | Compute normalized coordinates and labels for a variable-grid lane strip UI in one SPL call. |

## lane_defs

```text
lane_defs()
```

Drawable variable-grid nondestructive MIDI transform automation lanes (with hierarchy metadata).

## deck_defs

```text
deck_defs()
```

One-tap musical transform tile deck grouped by Time, Pitch, Order and Shape.

## lane_v2f

```text
lane_v2f(ax, v)
```

Parameter value -> normalized 0..1 lane coordinate.

Table: Parameters of lane_v2f

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` |  |  |
| `v` |  |  |

## lane_f2v

```text
lane_f2v(ax, f)
```

Normalized 0..1 lane coordinate -> snapped parameter value.

Table: Parameters of lane_f2v

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` |  |  |
| `f` |  |  |

## lane_fmt_val

```text
lane_fmt_val(ax, v)
```

Format one lane value for compact summary display.

Table: Parameters of lane_fmt_val

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` |  |  |
| `v` |  |  |

## lane_repeat_cycle

```text
lane_repeat_cycle(arr, cycle_len, num_cells)
```

Repeat the first CYCLE_LEN cells of a lane curve across NUM_CELLS.

Table: Parameters of lane_repeat_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `arr` |  |  |
| `cycle_len` |  |  |
| `num_cells` |  |  |

## _apply_subbar_lane

```text
_apply_subbar_lane(cur, ax, arr, b, div, bar_steps, ctx)
```

Apply one sub-bar variable-grid lane AX across DIV cells inside a single bar CUR.

Table: Parameters of _apply_subbar_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `cur` |  |  |
| `ax` |  |  |
| `arr` |  |  |
| `b` |  |  |
| `div` |  |  |
| `bar_steps` |  |  |
| `ctx` |  |  |

## _apply_one_lane

```text
_apply_one_lane(cur, ax, arr, b, div, bar_steps, is_drums, voice, ctx)
```

Helper: apply one lane AX (with curve ARR and grid DIV) to bar notes CUR (optionally scoped to drum VOICE >= 0).

Table: Parameters of _apply_one_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `cur` |  |  |
| `ax` |  |  |
| `arr` |  |  |
| `b` |  |  |
| `div` |  |  |
| `bar_steps` |  |  |
| `is_drums` |  |  |
| `voice` |  |  |
| `ctx` |  |  |

## apply_lanes_pattern

```text
apply_lanes_pattern(base_notes, base_len, num_bars, bar_steps, key_pc, scale_name, bar_chords, is_drums, state)
```

Apply variable-grid transform automation lanes, bar locks and global ops across NUM_BARS of a pattern. STATE is {lanes: {key: [...]}, grids: {key: 1..16}, layers: [{key, op, voice}], locked: [...], fit_on: bool, ops: [{op, voice?, ...}]}.

Table: Parameters of apply_lanes_pattern

| Parameter | Type | Description |
| --- | --- | --- |
| `base_notes` |  |  |
| `base_len` |  |  |
| `num_bars` |  |  |
| `bar_steps` |  |  |
| `key_pc` |  |  |
| `scale_name` |  |  |
| `bar_chords` |  |  |
| `is_drums` |  |  |
| `state` |  |  |

## transform_pattern_notes

```text
transform_pattern_notes(pat_notes, pat_len, bar_steps, key_pc, scale_name, ch_root, ch_tones, is_drums, ops, fit_strong)
```

Apply an op pipeline across every bar of a single pattern (used by Step-by-Step musical variations).

Table: Parameters of transform_pattern_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `pat_notes` |  |  |
| `pat_len` |  |  |
| `bar_steps` |  |  |
| `key_pc` |  |  |
| `scale_name` |  |  |
| `ch_root` |  |  |
| `ch_tones` |  |  |
| `is_drums` |  |  |
| `ops` |  |  |
| `fit_strong` |  |  |

## lane_render_view

```text
lane_render_view(ax, vals, num_cells)
```

Compute normalized coordinates and labels for a variable-grid lane strip UI in one SPL call.

Table: Parameters of lane_render_view

| Parameter | Type | Description |
| --- | --- | --- |
| `ax` |  |  |
| `vals` |  |  |
| `num_cells` |  |  |
