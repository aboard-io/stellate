# The motif-scale library

<!-- reference -->

MOTIF-SCALE: scale-step coordinates, chord-tone snapping, bar expansion and Stellate note conversion for pure.

```text
use "motif-scale"
```

It brings in [`theory`](lib-theory.md), and their functions work too.

Table: Functions of motif-scale

| Function | What it does |
| --- | --- |
| [`motif_nn`](#motif-nn) | Copy a note map and merge fields from PATCH. |
| [`motif_sort_t`](#motif-sort-t) | Insertion-sort motif notes by time T, breaking ties by scale step ST. |
| [`motif_fit`](#motif-fit) | Keep notes inside [0, span) and clamp duration to fit the bar. |
| [`motif_keep_rhythm`](#motif-keep-rhythm) | Keep note timing/duration/velocity from NS while applying a new pitch list PS ({st, acc}). |
| [`motif_frac`](#motif-frac) | Format a multiplier as a readable musical fraction ("1/2" -> "½", "1.5" -> "1½"). |
| [`motif_fmt_v`](#motif-fmt-v) | Format a lane value cleanly (whole numbers without decimals). |
| [`motif_iv_name`](#motif-iv-name) | Human-readable interval label for scale-step distance N. |
| [`motif_ctx`](#motif-ctx) | Build scale + chord context for a bar CHORD_ROOT is a pitch class 0..11 (or none), CHORD_TONES is a list of semitone offsets (or none). |
| [`motif_to_midi`](#motif-to-midi) | Scale-step + accidental -> MIDI key 0..127. |
| [`motif_from_midi`](#motif-from-midi) | MIDI key 0..127 -> {st, acc} in the context's scale. |
| [`motif_note_midi`](#motif-note-midi) | MIDI pitch (or drum pad) of a motif note. |
| [`motif_is_ct`](#motif-is-ct) |  |
| [`motif_ct_below`](#motif-ct-below) |  |
| [`motif_ct_above`](#motif-ct-above) |  |
| [`motif_near_ct`](#motif-near-ct) |  |
| [`motif_root_below`](#motif-root-below) |  |
| [`motif_at_midi`](#motif-at-midi) |  |
| [`motif_expand_bars`](#motif-expand-bars) | Expand a Stellate pattern's notes into NUM_BARS bar buckets (each BAR_STEPS long), preserving all native NoteEv expression fields (p, r, o, a, g, rv). |
| [`motif_from_stellate`](#motif-from-stellate) | Convert Stellate bar notes ({s, n, l, v, ...}) into motif notes ({t, d, st, acc, vel, p, r, o, a, g, rv}). |
| [`motif_to_stellate`](#motif-to-stellate) | Convert motif notes back into deduplicated, sorted Stellate MIDI notes ({s, n, l, v, ...}). |

## motif_nn

```text
motif_nn(nt, patch)
```

Copy a note map and merge fields from PATCH.

Table: Parameters of motif_nn

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` |  |  |
| `patch` |  |  |

## motif_sort_t

```text
motif_sort_t(ns)
```

Insertion-sort motif notes by time T, breaking ties by scale step ST.

Table: Parameters of motif_sort_t

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## motif_fit

```text
motif_fit(ns, span)
```

Keep notes inside [0, span) and clamp duration to fit the bar.

Table: Parameters of motif_fit

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `span` |  |  |

## motif_keep_rhythm

```text
motif_keep_rhythm(ns, ps)
```

Keep note timing/duration/velocity from NS while applying a new pitch list PS ({st, acc}).

Table: Parameters of motif_keep_rhythm

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ps` |  |  |

## motif_frac

```text
motif_frac(v)
```

Format a multiplier as a readable musical fraction ("1/2" -> "½", "1.5" -> "1½").

Table: Parameters of motif_frac

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |

## motif_fmt_v

```text
motif_fmt_v(v)
```

Format a lane value cleanly (whole numbers without decimals).

Table: Parameters of motif_fmt_v

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |

## motif_iv_name

```text
motif_iv_name(n)
```

Human-readable interval label for scale-step distance N.

Table: Parameters of motif_iv_name

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## motif_ctx

```text
motif_ctx(key_pc, scale_name, chord_root, chord_tones, is_drums, bar_steps)
```

Build scale + chord context for a bar CHORD_ROOT is a pitch class 0..11 (or none), CHORD_TONES is a list of semitone offsets (or none).

Table: Parameters of motif_ctx

| Parameter | Type | Description |
| --- | --- | --- |
| `key_pc` |  |  |
| `scale_name` |  |  |
| `chord_root` |  |  |
| `chord_tones` |  |  |
| `is_drums` |  |  |
| `bar_steps` |  |  |

## motif_to_midi

```text
motif_to_midi(st, acc, ctx)
```

Scale-step + accidental -> MIDI key 0..127.

Table: Parameters of motif_to_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `st` |  |  |
| `acc` |  |  |
| `ctx` |  |  |

## motif_from_midi

```text
motif_from_midi(midi, ctx)
```

MIDI key 0..127 -> {st, acc} in the context's scale.

Table: Parameters of motif_from_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `midi` |  |  |
| `ctx` |  |  |

## motif_note_midi

```text
motif_note_midi(nt, ctx)
```

MIDI pitch (or drum pad) of a motif note.

Table: Parameters of motif_note_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` |  |  |
| `ctx` |  |  |

## motif_is_ct

```text
motif_is_ct(p, ctx)
```

Table: Parameters of motif_is_ct

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `ctx` |  |  |

## motif_ct_below

```text
motif_ct_below(p, ctx, strict)
```

Table: Parameters of motif_ct_below

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `ctx` |  |  |
| `strict` |  |  |

## motif_ct_above

```text
motif_ct_above(p, ctx, strict)
```

Table: Parameters of motif_ct_above

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `ctx` |  |  |
| `strict` |  |  |

## motif_near_ct

```text
motif_near_ct(p, ctx)
```

Table: Parameters of motif_near_ct

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `ctx` |  |  |

## motif_root_below

```text
motif_root_below(p, ctx)
```

Table: Parameters of motif_root_below

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `ctx` |  |  |

## motif_at_midi

```text
motif_at_midi(nt, q, ctx)
```

Table: Parameters of motif_at_midi

| Parameter | Type | Description |
| --- | --- | --- |
| `nt` |  |  |
| `q` |  |  |
| `ctx` |  |  |

## motif_expand_bars

```text
motif_expand_bars(notes, pat_len, num_bars, bar_steps)
```

Expand a Stellate pattern's notes into NUM_BARS bar buckets (each BAR_STEPS long), preserving all native NoteEv expression fields (p, r, o, a, g, rv).

Table: Parameters of motif_expand_bars

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `pat_len` |  |  |
| `num_bars` |  |  |
| `bar_steps` |  |  |

## motif_from_stellate

```text
motif_from_stellate(bar_notes, ctx)
```

Convert Stellate bar notes ({s, n, l, v, ...}) into motif notes ({t, d, st, acc, vel, p, r, o, a, g, rv}).

Table: Parameters of motif_from_stellate

| Parameter | Type | Description |
| --- | --- | --- |
| `bar_notes` |  |  |
| `ctx` |  |  |

## motif_to_stellate

```text
motif_to_stellate(cur, ctx)
```

Convert motif notes back into deduplicated, sorted Stellate MIDI notes ({s, n, l, v, ...}).

Table: Parameters of motif_to_stellate

| Parameter | Type | Description |
| --- | --- | --- |
| `cur` |  |  |
| `ctx` |  |  |
