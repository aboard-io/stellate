# The s85 library

<!-- reference -->

The `s85` library writes a piece for the STELLATE 85, the 8-bit studio in the Library. A piece is a map with four sounds, some patterns, and the order that they play in.

```text
use "s85"
```

It brings in [`notes`](lib-notes.md), and their functions work too.

The functions return data and do not change the song. A script for the studio puts its piece in a variable with the name `piece`, and the studio plays it. A step is a sixteenth note.

The four tracks are always CHIP, FM, SPEECH and DRUMS, in that order.

Table: Functions of s85

| Function | What it does |
| --- | --- |
| [`key85`](#key85) | Returns the key number of a note name. |
| [`notes85`](#notes85) | Returns notes from a line of words, one after another. |
| [`hits85`](#hits85) | Returns hits for the DRUMS track from a line with one letter for each step. |
| [`said85`](#said85) | Returns the notes with a syllable on each, for the SPEECH track. |
| [`sound85`](#sound85) | Returns the sound of one track. |
| [`pattern85`](#pattern85) | Returns a pattern with the notes of the four tracks. |
| [`piece85`](#piece85) | Returns a whole piece. |

## key85

```text
key85(word)
```

Returns the key number of a note name.

Table: Parameters of key85

| Parameter | Type | Description |
| --- | --- | --- |
| `word` | string | A note, such as `"c4"`, `"f#3"` or `"bb2"`, in capitals or not. |

Returns: a key number, where C4 is 60.

```spl alone
use "s85"
say key85("f#3")
```

```result
54
```

See also: [`notes85`](lib-s85.md#notes85).

## notes85

```text
notes85(unit, text)
```

Returns notes from a line of words, one after another.

Table: Parameters of notes85

| Parameter | Type | Description |
| --- | --- | --- |
| `unit` | number | The length of one note, in steps. |
| `text` | string | The notes. `c4,e4,g4` is a chord, `c4@3` lasts three units, `c4/2` half of one, `~` is a rest and `c4!` is loud. A `/` has no effect. |

Returns: a list of maps with `s`, `n` and `l`, and `a` for a loud note.

```spl alone
use "s85"
say notes85(2, "c4 e4,g4 ~ c5!@2")
```

```result
[{s: 0, n: 60, l: 2}, {s: 2, n: 64, l: 2}, {s: 2, n: 67, l: 2}, {s: 6, n: 72, l: 4, a: 1}]
```

See also: [`said85`](lib-s85.md#said85), [`hits85`](lib-s85.md#hits85), [`pattern85`](lib-s85.md#pattern85).

## hits85

```text
hits85(steps, text)
```

Returns hits for the DRUMS track from a line with one letter for each step.

Table: Parameters of hits85

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | How many steps to fill. A short line starts again. |
| `text` | string | `k` kick, `s` snare, `c` clap, `h` hat, `o` open hat, `t` tom, `m` crash, `b` blip. A capital is loud, and any other sign is a rest. |

Returns: a list of maps where `n` is the pad, 0 to 7.

```spl alone
use "s85"
say hits85(8, "K.h.s.h.")
```

```result
[{s: 0, n: 0, l: 1, a: 1}, {s: 2, n: 3, l: 1}, {s: 4, n: 1, l: 1}, {s: 6, n: 3, l: 1}]
```

See also: [`pattern85`](lib-s85.md#pattern85), [`notes85`](lib-s85.md#notes85).

## said85

```text
said85(notes, words)
```

Returns the notes with a syllable on each, for the SPEECH track.

Table: Parameters of said85

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes from `notes85`. The notes of a chord share one syllable. |
| `words` | string | The syllables with spaces between them. `hel- lo` is one word on two notes, and `-` holds the vowel. |

Returns: a new list of notes, with the syllable in `w`.

```spl alone
use "s85"
say said85(notes85(4, "c3 e3 g3"), "hel- lo there")
```

```result
[{s: 0, n: 48, l: 4, w: "hel-"}, {s: 4, n: 52, l: 4, w: "lo"}, {s: 8, n: 55, l: 4, w: "there"}]
```

See also: [`notes85`](lib-s85.md#notes85), [`pattern85`](lib-s85.md#pattern85).

## sound85

```text
sound85(name, level)
```

Returns the sound of one track.

Table: Parameters of sound85

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of a sound of that track, or its eight digits, such as `"14031873"`. |
| `level` | number | The volume, 0 to 15. |

Returns: a map with `code` and `level`.

> **Note:** The name is looked up when the studio opens the piece. A name that is not known gives the first sound of the track.

```spl alone
use "s85"
say sound85("PLUCK", 14)
```

```result
{code: "PLUCK", level: 14}
```

See also: [`piece85`](lib-s85.md#piece85).

## pattern85

```text
pattern85(steps, chip, fm, speech, drums)
```

Returns a pattern with the notes of the four tracks.

Table: Parameters of pattern85

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` | number | The length: 16, 32, 48 or 64 steps. |
| `chip` | list | The notes of CHIP, from `notes85`. |
| `fm` | list | The notes of FM. |
| `speech` | list | The notes of SPEECH, from `said85`. |
| `drums` | list | The hits of DRUMS, from `hits85`. |

Returns: a map with `len` and `notes`.

```spl alone
use "s85"
let p = pattern85(16, notes85(4, "c4 e4 g4 c5"), notes85(8, "c2 g2"), [], hits85(16, "k...s..."))
say p.len
say len(p.notes)
```

```result
16
4
```

See also: [`piece85`](lib-s85.md#piece85), [`notes85`](lib-s85.md#notes85), [`said85`](lib-s85.md#said85), [`hits85`](lib-s85.md#hits85).

## piece85

```text
piece85(name, bpm, sounds, patterns, chain)
```

Returns a whole piece.

Table: Parameters of piece85

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | Its name. |
| `bpm` | number | The tempo. |
| `sounds` | list | Four sounds from `sound85`: CHIP, FM, SPEECH and DRUMS. |
| `patterns` | list | The patterns, from `pattern85`. |
| `chain` | list | The order that they play in. 0 is the first pattern. |

Returns: a map that the STELLATE 85 can open.

```spl alone
use "s85"
let p = pattern85(16, notes85(4, "c4 e4 g4 c5"), notes85(8, "c2 g2"), [], hits85(16, "k...s..."))
let piece = piece85("ONE BAR", 120, [sound85("PLUCK", 14), sound85("HARP", 13), sound85("CHOIR", 9), sound85("WOOD SHOP", 11)], [p], [0, 0])
say piece.name + ": " + len(piece.chain) + " bars"
```

```result
ONE BAR: 2 bars
```

See also: [`pattern85`](lib-s85.md#pattern85), [`sound85`](lib-s85.md#sound85).

## Related topics

- [Studios and rooms](../studios.md)
- [Notation in strings](../spl-notation.md)
