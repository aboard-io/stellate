# The cube-rhythm library

<!-- reference -->

CUBE RHYTHM: the rhythm cube (docs/CUBE.md, part two, step 4). A library: functions only (use "cube", which uses.

```text
use "cube-rhythm"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

Table: Functions of cube-rhythm

| Function | What it does |
| --- | --- |
| [`rank_mod`](#rank-mod) | (a whole number's place on a circle of N). |
| [`rank_digits`](#rank-digits) | (the order of the bar's metric weight: a step's place in the bar's divisions read backwards; 16 steps: 0 8 4 12 ...). |
| [`rank_take`](#rank-take) | (step I taken as the next rank; the distances round the circle to what is taken kept). |
| [`rank_far`](#rank-far) | (the farthest step next, ties to PREFER's lowest; the SEED first). |
| [`rank_metric`](#rank-metric) | The strong beats first: the farthest step from those taken, then the next (16 steps: 0 8 4 12 2 10 6 14 1 ...). |
| [`rank_sync`](#rank-sync) | The 3-3-2 first (Euclid's 3 in half the bar, twice), then the gaps, the weakest steps first. |
| [`rank_hits`](#rank-hits) | A ranking whose lowest ranks are these steps (metric order among them), then the rest. |
| [`rank_euclid`](#rank-euclid) | Euclid's K hits in N steps, turned T, first. |
| [`rhythm_corner`](#rhythm-corner) | A corner by name or a list of steps. |
| [`rank_mix`](#rank-mix) | Two rankings mixed, F from 0 (all A) to 1 (all B); ties go A's way. |
| [`rank_turn`](#rank-turn) | The bar turned T steps later. |
| [`rank_play`](#rank-play) | (the steps whose rank is under D). |
| [`rhythm_read`](#rhythm-read) | The steps a place plays in a bar of N, between corners A and B. |
| [`rhythm_place`](#rhythm-place) | The place nearest a bar's hits: its density exact, then the syncopation and turn that miss the fewest steps. |
| [`bar_place`](#bar-place) | The nearest place of pad (or pitch) ROW's hits in pattern K of track T (from 0), between METRIC and SYNC. |
| [`rhythm_make`](#rhythm-make) | Pad ROW of the chosen pattern (a pitch on a pitched track) written from a place, between METRIC and SYNC: one undo. |
| [`rhythm_make_from`](#rhythm-make-from) | The same between corners A and B (names: METRIC, SYNC, "EUCLID k t", "PATTERN name"). |
| [`sweep_density`](#sweep-density) | One hit more (D 1) or fewer (D -1), from the bar's nearest place. |
| [`feel_mix`](#feel-mix) | The chosen pattern's notes timed and weighted by feel A, F per cent of the way to feel B (STRAIGHT, SWING, PUSH, "LAID BACK", ACCENT). |
| [`part_clock`](#part-clock) | The chosen track's patterns at a section: "RESET" start again, "FREE" carry on counting from the song's start. |

## rank_mod

```text
rank_mod(a, n)
```

(a whole number's place on a circle of N).

Table: Parameters of rank_mod

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `n` |  |  |

## rank_digits

```text
rank_digits(n)
```

(the order of the bar's metric weight: a step's place in the bar's divisions read backwards; 16 steps: 0 8 4 12 ...).

Table: Parameters of rank_digits

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## rank_take

```text
rank_take(rank, dist, i, k)
```

(step I taken as the next rank; the distances round the circle to what is taken kept).

Table: Parameters of rank_take

| Parameter | Type | Description |
| --- | --- | --- |
| `rank` |  |  |
| `dist` |  |  |
| `i` |  |  |
| `k` |  |  |

## rank_far

```text
rank_far(n, first, prefer)
```

(the farthest step next, ties to PREFER's lowest; the SEED first).

Table: Parameters of rank_far

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `first` |  |  |
| `prefer` |  |  |

## rank_metric

```text
rank_metric(n)
```

The strong beats first: the farthest step from those taken, then the next (16 steps: 0 8 4 12 2 10 6 14 1 ...).

Table: Parameters of rank_metric

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## rank_sync

```text
rank_sync(n)
```

The 3-3-2 first (Euclid's 3 in half the bar, twice), then the gaps, the weakest steps first.

Table: Parameters of rank_sync

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## rank_hits

```text
rank_hits(hits, n)
```

A ranking whose lowest ranks are these steps (metric order among them), then the rest.

Table: Parameters of rank_hits

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` |  |  |
| `n` |  |  |

## rank_euclid

```text
rank_euclid(n, k, t)
```

Euclid's K hits in N steps, turned T, first.

Table: Parameters of rank_euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `k` |  |  |
| `t` |  |  |

## rhythm_corner

```text
rhythm_corner(spec, n)
```

A corner by name or a list of steps.

Table: Parameters of rhythm_corner

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` |  |  |
| `n` |  |  |

## rank_mix

```text
rank_mix(a, b, f)
```

Two rankings mixed, F from 0 (all A) to 1 (all B); ties go A's way.

Table: Parameters of rank_mix

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |
| `f` |  |  |

## rank_turn

```text
rank_turn(rank, t)
```

The bar turned T steps later.

Table: Parameters of rank_turn

| Parameter | Type | Description |
| --- | --- | --- |
| `rank` |  |  |
| `t` |  |  |

## rank_play

```text
rank_play(rank, d)
```

(the steps whose rank is under D).

Table: Parameters of rank_play

| Parameter | Type | Description |
| --- | --- | --- |
| `rank` |  |  |
| `d` |  |  |

## rhythm_read

```text
rhythm_read(n, place, a, b)
```

The steps a place plays in a bar of N, between corners A and B.

Table: Parameters of rhythm_read

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `place` |  |  |
| `a` |  |  |
| `b` |  |  |

## rhythm_place

```text
rhythm_place(hits, n, a, b)
```

The place nearest a bar's hits: its density exact, then the syncopation and turn that miss the fewest steps.

Table: Parameters of rhythm_place

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` |  |  |
| `n` |  |  |
| `a` |  |  |
| `b` |  |  |

## bar_place

```text
bar_place(t, k, row)
```

The nearest place of pad (or pitch) ROW's hits in pattern K of track T (from 0), between METRIC and SYNC.

Table: Parameters of bar_place

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `k` |  |  |
| `row` |  |  |

## rhythm_make

```text
rhythm_make(row, place)
```

Pad ROW of the chosen pattern (a pitch on a pitched track) written from a place, between METRIC and SYNC: one undo.

Table: Parameters of rhythm_make

| Parameter | Type | Description |
| --- | --- | --- |
| `row` |  |  |
| `place` |  |  |

## rhythm_make_from

```text
rhythm_make_from(row, place, a, b)
```

The same between corners A and B (names: METRIC, SYNC, "EUCLID k t", "PATTERN name").

Table: Parameters of rhythm_make_from

| Parameter | Type | Description |
| --- | --- | --- |
| `row` |  |  |
| `place` |  |  |
| `a` |  |  |
| `b` |  |  |

## sweep_density

```text
sweep_density(row, d)
```

One hit more (D 1) or fewer (D -1), from the bar's nearest place.

Table: Parameters of sweep_density

| Parameter | Type | Description |
| --- | --- | --- |
| `row` |  |  |
| `d` |  |  |

## feel_mix

```text
feel_mix(a, b, f)
```

The chosen pattern's notes timed and weighted by feel A, F per cent of the way to feel B (STRAIGHT, SWING, PUSH, "LAID BACK", ACCENT).

Table: Parameters of feel_mix

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |
| `f` |  |  |

## part_clock

```text
part_clock(mode)
```

The chosen track's patterns at a section: "RESET" start again, "FREE" carry on counting from the song's start.

Table: Parameters of part_clock

| Parameter | Type | Description |
| --- | --- | --- |
| `mode` |  |  |
