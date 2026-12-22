# The rhythm library

<!-- reference -->

RHYTHM, part of SPL's standard library: where hits fall, how a step is counted aloud, and exact fractions of a beat.

```text
use "rhythm"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

Table: Functions of rhythm

| Function | What it does |
| --- | --- |
| [`grid_hits`](#grid-hits) | The steps a drawn rhythm hits on: any letter but . |
| [`count_aloud`](#count-aloud) | Step I as it is counted aloud, PER_BEAT steps a beat: sixteenths "1", "1 e", "1 and", "1 a"; triplets "1", "1 trip", "1 let"; sixths (compound time, two triplets of eighths) "1 and", "1 trip", "1 let and"; eighths "1", "1 and". |
| [`fraction`](#fraction) | A duration in quarter-note beats, COUNT of PARTS, reduced: {count, parts}. |
| [`fraction_add`](#fraction-add) | Two fractions added. |
| [`fraction_steps`](#fraction-steps) | A fraction of a beat as steps of the grid, four a beat (exact only on the grid: 1/3 is 1.333...). |

## grid_hits

```text
grid_hits(text)
```

The steps a drawn rhythm hits on: any letter but . and - is a hit, | between bars is for the eye ("x..X|x..." [0, 3, 4]).

Table: Parameters of grid_hits

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## count_aloud

```text
count_aloud(i, per_beat)
```

Step I as it is counted aloud, PER_BEAT steps a beat: sixteenths "1", "1 e", "1 and", "1 a"; triplets "1", "1 trip", "1 let"; sixths (compound time, two triplets of eighths) "1 and", "1 trip", "1 let and"; eighths "1", "1 and". Other divisions give the beat and the step in it, "1.3".

Table: Parameters of count_aloud

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `per_beat` |  |  |

## fraction

```text
fraction(count, parts)
```

A duration in quarter-note beats, COUNT of PARTS, reduced: {count, parts}. The bound keeps both cross-products and their sum inside the exact integer range.

Table: Parameters of fraction

| Parameter | Type | Description |
| --- | --- | --- |
| `count` |  |  |
| `parts` |  |  |

## fraction_add

```text
fraction_add(a, b)
```

Two fractions added.

Table: Parameters of fraction_add

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## fraction_steps

```text
fraction_steps(f)
```

A fraction of a beat as steps of the grid, four a beat (exact only on the grid: 1/3 is 1.333...).

Table: Parameters of fraction_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |
