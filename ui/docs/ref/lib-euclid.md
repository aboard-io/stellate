# The euclid library

<!-- reference -->

The `euclid` library spreads a number of hits as evenly as possible over a number of steps. Such patterns are called Euclidean rhythms.

```text
use "euclid"
```

Three hits in 8 steps make the tresillo, and five in 8 make the cinquillo. The mangle `EUCLID` makes the same rhythms while the song plays.

Table: Functions of euclid

| Function | What it does |
| --- | --- |
| [`euclid`](#euclid) | Returns a rhythm as true for each hit and false for each rest. |
| [`onsets`](#onsets) | Returns the steps on which a rhythm has a hit. |
| [`picture`](#picture) | Returns a rhythm as text, with `X` for a hit and `.` for a rest. |

## euclid

```text
euclid(steps, n, rot)
```

Returns a rhythm as true for each hit and false for each rest.

Table: Parameters of euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | How many steps the rhythm has. |
| `n` | number | How many of them are hits. With 0 there are none, and with `steps` or more every step is a hit. |
| `rot` | number | How many steps to turn the rhythm to the left. With 0 it starts on a hit. |

Returns: a list of `true` and `false`, one for each step. With 0 steps it is empty.

```spl alone
use "euclid"
say euclid(8, 3, 0)
say euclid(4, 0, 0)
```

```result
[true, false, false, true, false, false, true, false]
[false, false, false, false]
```

See also: [`onsets`](lib-euclid.md#onsets), [`picture`](lib-euclid.md#picture).

## onsets

```text
onsets(steps, n, rot)
```

Returns the steps on which a rhythm has a hit.

Table: Parameters of onsets

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | How many steps the rhythm has. |
| `n` | number | How many of them are hits. With 0 there are none, and with `steps` or more every step is a hit. |
| `rot` | number | How many steps to turn the rhythm to the left. With 0 it starts on a hit. |

Returns: a list of steps, counted from 0, in rising order.

```spl alone
use "euclid"
let notes = []
for s in onsets(16, 5, 0)
  push(notes, {s: s, n: 0, l: 1, v: 110})
end
track.select track=0
note.add notes=notes
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 5
```

See also: [`euclid`](lib-euclid.md#euclid), [`grid_hits`](lib-rhythm.md#grid-hits).

## picture

```text
picture(steps, n, rot)
```

Returns a rhythm as text, with `X` for a hit and `.` for a rest.

Table: Parameters of picture

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | How many steps the rhythm has. |
| `n` | number | How many of them are hits. With 0 there are none, and with `steps` or more every step is a hit. |
| `rot` | number | How many steps to turn the rhythm to the left. With 0 it starts on a hit. |

Returns: a string with one character for each step.

```spl alone
use "euclid"
say picture(8, 3, 0)
say picture(8, 3, 1)
say picture(12, 7, 0)
say picture(8, 0, 0)
```

```result
X..X..X.
..X..X.X
X.X.X.XX.X.X
........
```

See also: [`euclid`](lib-euclid.md#euclid), [`grid_hits`](lib-rhythm.md#grid-hits).

## Related topics

- [Rhythm from numbers](../rhythm.md)
- [Mangles and transform lanes](../mangles.md)
- [Generative music](../generative.md)
