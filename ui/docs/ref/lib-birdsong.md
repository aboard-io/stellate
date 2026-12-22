# The birdsong library

<!-- reference -->

The `birdsong` library writes a melody as a bird would sing it. It turns a tune and a line of signs into notes and lanes for a sound such as Small bird.

```text
use "birdsong"
```

It brings in [`pitch`](lib-pitch.md), and their functions work too.

A tune is a list of rows, each with a step, a key and a length in steps. The line has one sign for each row, with spaces between them, and starts again when the tune is longer.

The signs are these. After a sign, `!` makes the sweep wide and `,` makes it small.

- `-` is a plain whistle, `/` a rise and `\` a fall.
- `^` is an arch and `v` a dip.
- `t4` is a trill with 4 notes in a step.
- `<` gets faster and `>` gets slower.
- `~` goes to and fro, `x` is a harsh call, and `3` says the note three times.
- `.` is silence.

Table: Functions of birdsong

| Function | What it does |
| --- | --- |
| [`syllable`](#syllable) | Returns one note of the song as a map. |
| [`bird_shape`](#bird-shape) | Returns the value of SHAPE that a sign gives. |
| [`bird_sweep`](#bird-sweep) | Returns the value of SWEEP that a sign gives, before `!` or `,`. |
| [`birdsong`](#birdsong) | Returns the notes and the lanes of a song from a tune and a line of signs. |
| [`answered`](#answered) | Returns a tune with a second copy of it, higher or lower and later. |

## syllable

```text
syllable(s, key, l, v, r)
```

Returns one note of the song as a map.

Table: Parameters of syllable

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | number | The step where it starts. |
| `key` | number | The key number. |
| `l` | number | The length in steps. |
| `v` | number | The velocity, from 1 to 127. |
| `r` | number | How many times it sounds in a step. |

Returns: a map with `s`, `n`, `l`, `v` and `r`.

```spl alone
use "birdsong"
say syllable(0, 79, 0.8, 90, 4)
```

```result
{s: 0, n: 79, l: 0.8, v: 90, r: 4}
```

See also: [`birdsong`](lib-birdsong.md#birdsong).

## bird_shape

```text
bird_shape(mark)
```

Returns the value of SHAPE that a sign gives.

Table: Parameters of bird_shape

| Parameter | Type | Description |
| --- | --- | --- |
| `mark` | string | The sign, one character. |

Returns: a number from 0 to 127.

```spl alone
use "birdsong"
say bird_shape("/")
```

```result
32
```

See also: [`bird_sweep`](lib-birdsong.md#bird-sweep).

## bird_sweep

```text
bird_sweep(mark)
```

Returns the value of SWEEP that a sign gives, before `!` or `,`.

Table: Parameters of bird_sweep

| Parameter | Type | Description |
| --- | --- | --- |
| `mark` | string | The sign, one character. |

Returns: a number from 0 to 127.

```spl alone
use "birdsong"
say bird_sweep("t")
```

```result
30
```

See also: [`bird_shape`](lib-birdsong.md#bird-shape).

## birdsong

```text
birdsong(tune, line, steps)
```

Returns the notes and the lanes of a song from a tune and a line of signs.

Table: Parameters of birdsong

| Parameter | Type | Description |
| --- | --- | --- |
| `tune` | list | The rows of the tune, each `[step, key, length]`. The key is a number or a name such as "G5". |
| `line` | string | The signs, with a space between them. |
| `steps` | number | The length of the pattern in steps. |

Returns: a map with `notes` and `lanes`.

```spl alone
use "birdsong"
let bird = birdsong([[0, "G5", 4], [4, "E5", 4]], "- t6", 8)
say len(bird.notes)
say len(bird.lanes)
```

```result
5
3
```

See also: [`answered`](lib-birdsong.md#answered), [`WILD`](ref-operators.md#wild).

## answered

```text
answered(tune, keys_up, later)
```

Returns a tune with a second copy of it, higher or lower and later.

Table: Parameters of answered

| Parameter | Type | Description |
| --- | --- | --- |
| `tune` | list | The rows of the tune, each `[step, key, length]`. |
| `keys_up` | number | How many semitones higher the answer is. A negative number is lower. |
| `later` | number | How many steps later the answer starts. |

Returns: a list of rows.

```spl alone
use "birdsong"
say answered([[0, "G5", 4]], -5, 8)
```

```result
[[0, "G5", 4], [8, 74, 4]]
```

See also: [`birdsong`](lib-birdsong.md#birdsong).

## Related topics

- [Notes and the note editor](../notes.md)
