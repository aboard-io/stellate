# The intervals library

<!-- reference -->

The `intervals` library holds the table of interval qualities. The library `pitch` uses it to name an interval, and most scripts use `interval` there.

```text
use "intervals"
```

Table: Functions of intervals

| Function | What it does |
| --- | --- |
| [`tonalquality`](#tonalquality) | Returns the quality of an interval from the letters and the semitones it spans. |

## tonalquality

```text
tonalquality(steps, span)
```

Returns the quality of an interval from the letters and the semitones it spans.

Table: Parameters of tonalquality

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | The letters between the two notes: 0 for a unison, 2 for a third, 7 for an octave. A whole number, 0 or more. |
| `span` | number | The semitones between the two notes. For a spelling such as Cb to B# it can lie outside the usual size. |

Returns: `"perfect"`, `"major"`, `"minor"`, `"augmented"`, `"diminished"`, `"doubly augmented"`, `"doubly diminished"`, `"triply augmented"` or `"triply diminished"`. It returns `none` when the span is too wide for that number of letters.

> **Note:** A span that is too narrow is not checked. Use `interval` of the library `pitch`, which works out both values.

```spl alone
use "intervals"
say tonalquality(2, 4)
say tonalquality(2, 3)
say tonalquality(4, 7)
say tonalquality(2, 12)
```

```result
major
minor
perfect
none
```

See also: [`interval`](lib-pitch.md#interval).

## Related topics

- [Chords and voices](../chords.md)
- [Notes and the note editor](../notes.md)
