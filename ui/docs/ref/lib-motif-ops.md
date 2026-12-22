# The motif-ops library

<!-- reference -->

MOTIF-OPS: unified dispatcher, density operator, parameter defaults and human labels for all 38 pure musical transforms.

```text
use "motif-ops"
```

It brings in [`motif-time`](lib-motif-time.md), [`motif-pitch`](lib-motif-pitch.md), and their functions work too.

Table: Functions of motif-ops

| Function | What it does |
| --- | --- |
| [`op_dense`](#op-dense) | Density (-2 sparse -> +2 dense), adapting cleanly for drums and pitched instruments. |
| [`motif_op_is_pitch`](#motif-op-is-pitch) | Whether an operation mutates pitch (skipped automatically on drum tracks). |
| [`motif_def_args`](#motif-def-args) | Default parameter map for an op name. |
| [`_with_defaults`](#with-defaults) | Merge an op spec with its defaults. |
| [`motif_op_label`](#motif-op-label) | Short readable label for an op spec ({op, v, ...}). |
| [`motif_apply_op`](#motif-apply-op) | Apply a single op spec to a motif note list. |
| [`motif_run_ops`](#motif-run-ops) | Run a pipeline of op specs on one bar of Stellate notes ({s, n, l, v}). |
| [`motif_op_labels`](#motif-op-labels) | Compute human labels for a list of op specs in one SPL call. |
| [`lane_surprise_recipes`](#lane-surprise-recipes) | Curated musical surprise recipes for melodic or drum tracks. |

## op_dense

```text
op_dense(ns, v, ctx)
```

Density (-2 sparse -> +2 dense), adapting cleanly for drums and pitched instruments.

Table: Parameters of op_dense

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## motif_op_is_pitch

```text
motif_op_is_pitch(name)
```

Whether an operation mutates pitch (skipped automatically on drum tracks).

Table: Parameters of motif_op_is_pitch

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## motif_def_args

```text
motif_def_args(name)
```

Default parameter map for an op name.

Table: Parameters of motif_def_args

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## _with_defaults

```text
_with_defaults(spec)
```

Merge an op spec with its defaults.

Table: Parameters of _with_defaults

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` |  |  |

## motif_op_label

```text
motif_op_label(spec)
```

Short readable label for an op spec ({op, v, ...}).

Table: Parameters of motif_op_label

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` |  |  |

## motif_apply_op

```text
motif_apply_op(ns, spec, ctx)
```

Apply a single op spec to a motif note list.

Table: Parameters of motif_apply_op

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `spec` |  |  |
| `ctx` |  |  |

## motif_run_ops

```text
motif_run_ops(bar_notes, ops, ctx)
```

Run a pipeline of op specs on one bar of Stellate notes ({s, n, l, v}).

Table: Parameters of motif_run_ops

| Parameter | Type | Description |
| --- | --- | --- |
| `bar_notes` |  |  |
| `ops` |  |  |
| `ctx` |  |  |

## motif_op_labels

```text
motif_op_labels(ops)
```

Compute human labels for a list of op specs in one SPL call.

Table: Parameters of motif_op_labels

| Parameter | Type | Description |
| --- | --- | --- |
| `ops` |  |  |

## lane_surprise_recipes

```text
lane_surprise_recipes(is_drums)
```

Curated musical surprise recipes for melodic or drum tracks.

Table: Parameters of lane_surprise_recipes

| Parameter | Type | Description |
| --- | --- | --- |
| `is_drums` |  |  |
