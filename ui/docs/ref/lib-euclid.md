# The euclid library

<!-- reference -->

EUCLID: hits spread as evenly as a bar of steps allows (the walk that draws a line, the rhythms of the world's drums: 3 in 8.

```text
use "euclid"
```

Table: Functions of euclid

| Function | What it does |
| --- | --- |
| [`euclid`](#euclid) | A list of STEPS true or false, N of them true, turned ROT steps to the left. |
| [`onsets`](#onsets) | The steps a rhythm hits on: euclid's trues as step numbers. |
| [`picture`](#picture) | The rhythm as letters: X a hit, . |

## euclid

```text
euclid(steps, n, rot)
```

A list of STEPS true or false, N of them true, turned ROT steps to the left.

Table: Parameters of euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` |  |  |
| `n` |  |  |
| `rot` |  |  |

## onsets

```text
onsets(steps, n, rot)
```

The steps a rhythm hits on: euclid's trues as step numbers.

Table: Parameters of onsets

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` |  |  |
| `n` |  |  |
| `rot` |  |  |

## picture

```text
picture(steps, n, rot)
```

The rhythm as letters: X a hit, . a rest ("X..X..X." for 3 in 8).

Table: Parameters of picture

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` |  |  |
| `n` |  |  |
| `rot` |  |  |
