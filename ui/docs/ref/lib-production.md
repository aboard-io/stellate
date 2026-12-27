# The production library

<!-- reference -->

PRODUCTION, part of SPL's standard library: steps for mixing, EQ, dynamics, space, and finishing lessons.

```text
use "production"
```

Table: Functions of production

| Function | What it does |
| --- | --- |
| [`pr_set`](#pr-set) | Move control K of track TRACK (the mix has no track of its own: 0) into [LO, HI]; TO is where Show me takes it. |
| [`pr_ab`](#pr-ab) | Hear the mix with and without what was done to it: N switches of the A/B. |
| [`pr_solo`](#pr-solo) | Hear track TRACK alone, then the whole band again. |
| [`pr_mono`](#pr-mono) | Hear the mix from one speaker, then in stereo again. |
| [`pr_keep`](#pr-keep) | The last step: the mix becomes the open song. |
| [`pr_with`](#pr-with) | What a step begins from: [{track, k, v}, ...]. |

## pr_set

```text
pr_set(goal, ask, track, k, lo, hi, to, recap, view)
```

Move control K of track TRACK (the mix has no track of its own: 0) into [LO, HI]; TO is where Show me takes it.

Table: Parameters of pr_set

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `track` |  |  |
| `k` |  |  |
| `lo` |  |  |
| `hi` |  |  |
| `to` |  |  |
| `recap` |  |  |
| `view` |  |  |

## pr_ab

```text
pr_ab(goal, ask, track, n, recap, view)
```

Hear the mix with and without what was done to it: N switches of the A/B.

Table: Parameters of pr_ab

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `track` |  |  |
| `n` |  |  |
| `recap` |  |  |
| `view` |  |  |

## pr_solo

```text
pr_solo(goal, ask, track, recap, view)
```

Hear track TRACK alone, then the whole band again.

Table: Parameters of pr_solo

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `track` |  |  |
| `recap` |  |  |
| `view` |  |  |

## pr_mono

```text
pr_mono(goal, ask, recap, view)
```

Hear the mix from one speaker, then in stereo again.

Table: Parameters of pr_mono

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `recap` |  |  |
| `view` |  |  |

## pr_keep

```text
pr_keep(ask, view, recap)
```

The last step: the mix becomes the open song.

Table: Parameters of pr_keep

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` |  |  |
| `view` |  |  |
| `recap` |  |  |

## pr_with

```text
pr_with(s, setup)
```

What a step begins from: [{track, k, v}, ...].

Table: Parameters of pr_with

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `setup` |  |  |
