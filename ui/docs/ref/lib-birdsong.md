# The birdsong library

<!-- reference -->

BIRDSONG: a melody said the way a bird would say it. A tune is rows of [step, key, length]; the song is a line of.

```text
use "birdsong"
```

It brings in [`pitch`](lib-pitch.md), and their functions work too.

Table: Functions of birdsong

| Function | What it does |
| --- | --- |
| [`syllable`](#syllable) | One syllable: where, which key, how long, how loud, and how many to its step. |
| [`bird_shape`](#bird-shape) | What each sign does to the syllable's shape (OP A TABLE Y): a dip, a rise, an arch, a fall. |
| [`bird_sweep`](#bird-sweep) | How far it sweeps (OP A TABLE Z) before ! |
| [`birdsong`](#birdsong) | The song: {notes, lanes}. |
| [`answered`](#answered) | A phrase answered: the tune, then the same again KEYS higher (lower when negative) and STEPS later. |

## syllable

```text
syllable(s, key, l, v, r)
```

One syllable: where, which key, how long, how loud, and how many to its step.

Table: Parameters of syllable

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `key` |  |  |
| `l` |  |  |
| `v` |  |  |
| `r` |  |  |

## bird_shape

```text
bird_shape(mark)
```

What each sign does to the syllable's shape (OP A TABLE Y): a dip, a rise, an arch, a fall.

Table: Parameters of bird_shape

| Parameter | Type | Description |
| --- | --- | --- |
| `mark` |  |  |

## bird_sweep

```text
bird_sweep(mark)
```

How far it sweeps (OP A TABLE Z) before ! or , is counted.

Table: Parameters of bird_sweep

| Parameter | Type | Description |
| --- | --- | --- |
| `mark` |  |  |

## birdsong

```text
birdsong(tune, line, steps)
```

The song: {notes, lanes}. STEPS is the pattern's length.

Table: Parameters of birdsong

| Parameter | Type | Description |
| --- | --- | --- |
| `tune` |  |  |
| `line` |  |  |
| `steps` |  |  |

## answered

```text
answered(tune, keys_up, later)
```

A phrase answered: the tune, then the same again KEYS higher (lower when negative) and STEPS later.

Table: Parameters of answered

| Parameter | Type | Description |
| --- | --- | --- |
| `tune` |  |  |
| `keys_up` |  |  |
| `later` |  |  |
