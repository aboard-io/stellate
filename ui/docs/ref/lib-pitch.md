# The pitch library

<!-- reference -->

```text
use "pitch"
```

It brings in [`intervals`](lib-intervals.md), and their functions work too.

Table: Functions of pitch

| Function | What it does |
| --- | --- |
| [`spelling`](#spelling) | The same key by name or number. |
| [`pitch`](#pitch) |  |
| [`interval`](#interval) | Keep letter distance separate from keyboard distance. |
| [`notename`](#notename) | A note's name as a phrase line writes it: 60 is c4, 61 c#4. |

## spelling

```text
spelling(word)
```

The same key by name or number. Middle C is C4, key 60.

Table: Parameters of spelling

| Parameter | Type | Description |
| --- | --- | --- |
| `word` |  |  |

## pitch

```text
pitch(word)
```

Table: Parameters of pitch

| Parameter | Type | Description |
| --- | --- | --- |
| `word` |  |  |

## interval

```text
interval(first, second)
```

Keep letter distance separate from keyboard distance. C to F# and C to Gb share the same keys. Only the latter spans five letters.

Table: Parameters of interval

| Parameter | Type | Description |
| --- | --- | --- |
| `first` |  |  |
| `second` |  |  |

## notename

```text
notename(n)
```

A note's name as a phrase line writes it: 60 is c4, 61 c#4.

Table: Parameters of notename

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
