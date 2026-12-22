# The motif-pitch library

<!-- reference -->

MOTIF-PITCH: pure Pitch and Shape musical transform operations on motif notes ({t, d, st, acc, vel}).

```text
use "motif-pitch"
```

It brings in [`motif-scale`](lib-motif-scale.md), and their functions work too.

Table: Functions of motif-pitch

| Function | What it does |
| --- | --- |
| [`op_trans`](#op-trans) | Shift diatonically by V scale steps. |
| [`op_chroma`](#op-chroma) | Shift chromatically by V semitones. |
| [`op_oct`](#op-oct) | Shift by V octaves (scale length * V). |
| [`op_invert`](#op-invert) | Invert contour around "first note", "chord root", or "middle". |
| [`op_widen`](#op-widen) | Widen or narrow intervals relative to the first note. |
| [`op_snap`](#op-snap) | Snap pitches to nearest chord tone ("all notes" or "strong beats"). |
| [`op_penta`](#op-penta) | Collapse 7-note scale into its 5-note pentatonic subset. |
| [`op_pedal`](#op-pedal) | Alternate odd notes onto the chord root below. |
| [`op_frag`](#op-frag) | Repeat either the first half ("head") or second half ("tail") twice. |
| [`op_seqs`](#op-seqs) | Repeat phrase compressed into half bar, then transposed by V scale steps. |
| [`op_liquid`](#op-liquid) | Thin out the second half of the bar (classical liquidation). |
| [`op_simplify`](#op-simplify) | Keep beat-anchored notes and sustain them to the next beat note. |
| [`op_passing`](#op-passing) | Insert diatonic passing notes across consecutive leaps of a 3rd. |
| [`op_neighbor`](#op-neighbor) | Decorate long notes (d >= 4) with an upper or lower neighbor turn. |
| [`op_trill`](#op-trill) | Subdivide long notes (d >= 4) into alternating scale-step trills. |
| [`op_arp`](#op-arp) | Arpeggiate sustained notes (d >= 4) up through active chord tones. |
| [`op_canon`](#op-canon) | Delayed harmonic echo / canon. |
| [`op_loop`](#op-loop) | Repeat a short motif across the bar at its smallest power-of-2 span. |

## op_trans

```text
op_trans(ns, v)
```

Shift diatonically by V scale steps.

Table: Parameters of op_trans

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_chroma

```text
op_chroma(ns, v)
```

Shift chromatically by V semitones.

Table: Parameters of op_chroma

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_oct

```text
op_oct(ns, v, ctx)
```

Shift by V octaves (scale length * V).

Table: Parameters of op_oct

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_invert

```text
op_invert(ns, axis, ctx)
```

Invert contour around "first note", "chord root", or "middle".

Table: Parameters of op_invert

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `axis` |  |  |
| `ctx` |  |  |

## op_widen

```text
op_widen(ns, v)
```

Widen or narrow intervals relative to the first note.

Table: Parameters of op_widen

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_snap

```text
op_snap(ns, who, ctx)
```

Snap pitches to nearest chord tone ("all notes" or "strong beats").

Table: Parameters of op_snap

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `who` |  |  |
| `ctx` |  |  |

## op_penta

```text
op_penta(ns, ctx)
```

Collapse 7-note scale into its 5-note pentatonic subset.

Table: Parameters of op_penta

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_pedal

```text
op_pedal(ns, ctx)
```

Alternate odd notes onto the chord root below.

Table: Parameters of op_pedal

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_frag

```text
op_frag(ns, part_name, ctx)
```

Repeat either the first half ("head") or second half ("tail") twice.

Table: Parameters of op_frag

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `part_name` |  |  |
| `ctx` |  |  |

## op_seqs

```text
op_seqs(ns, v, ctx)
```

Repeat phrase compressed into half bar, then transposed by V scale steps.

Table: Parameters of op_seqs

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_liquid

```text
op_liquid(ns, ctx)
```

Thin out the second half of the bar (classical liquidation).

Table: Parameters of op_liquid

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_simplify

```text
op_simplify(ns, ctx)
```

Keep beat-anchored notes and sustain them to the next beat note.

Table: Parameters of op_simplify

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_passing

```text
op_passing(ns)
```

Insert diatonic passing notes across consecutive leaps of a 3rd.

Table: Parameters of op_passing

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_neighbor

```text
op_neighbor(ns, v)
```

Decorate long notes (d >= 4) with an upper or lower neighbor turn.

Table: Parameters of op_neighbor

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_trill

```text
op_trill(ns)
```

Subdivide long notes (d >= 4) into alternating scale-step trills.

Table: Parameters of op_trill

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_arp

```text
op_arp(ns, ctx)
```

Arpeggiate sustained notes (d >= 4) up through active chord tones.

Table: Parameters of op_arp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_canon

```text
op_canon(ns, delay_steps, v, ctx)
```

Delayed harmonic echo / canon.

Table: Parameters of op_canon

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `delay_steps` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_loop

```text
op_loop(ns, ctx)
```

Repeat a short motif across the bar at its smallest power-of-2 span.

Table: Parameters of op_loop

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |
