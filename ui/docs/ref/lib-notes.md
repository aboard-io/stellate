# The notes library

<!-- reference -->

The `notes` library makes lists of notes, moves them, and reads them from text. Its results go into the pattern with the command `note.add`.

```text
use "notes"
```

A note is a map with four parts. In it, `s` is the step it starts on, counted from 0, and `n` is the key or the pad. The length in steps is `l`, and `v` is the velocity from 1 to 127. A step is a sixteenth, so a bar of 4/4 has 16 steps and a pattern of four bars has 64. These functions do not check the range of a value, and they do not change the lists they are given.

Table: Functions of notes

| Function | What it does |
| --- | --- |
| [`note_at`](#note-at) | Returns one note. |
| [`note_rows`](#note-rows) | Returns notes from short rows, all with the same velocity. |
| [`shift_notes`](#shift-notes) | Returns the notes moved in time. |
| [`transpose_notes`](#transpose-notes) | Returns the notes moved up or down by semitones. |
| [`notes_between`](#notes-between) | Returns the notes that start in a range of steps, moved so that the range starts at step 0. |
| [`drum_grid`](#drum-grid) | Returns drum hits from lines of text, with one line for a pad and one character for a step. |
| [`parse_line`](#parse-line) | Returns the words of a line of notes, each with its step and its length. |

## note_at

```text
note_at(s, p, l, v)
```

Returns one note.

Table: Parameters of note_at

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | number | The step it starts on, counted from 0. |
| `p` | number | The key, from 0 to 127, or the pad of a drum track, from 0 to 7. |
| `l` | number | The length in steps. |
| `v` | number | The velocity, from 1 to 127. |

Returns: a map with `s`, `n`, `l` and `v`.

```spl alone
use "notes"
track.select track=2
note.add notes=[note_at(0, 60, 4, 96), note_at(4, 67, 4, 80)]
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 2
```

See also: [`note_rows`](lib-notes.md#note-rows), [`note.add`](cmd-pattern.md#note-add).

## note_rows

```text
note_rows(rows, v)
```

Returns notes from short rows, all with the same velocity.

Table: Parameters of note_rows

| Parameter | Type | Description |
| --- | --- | --- |
| `rows` | list | A list of rows, each `[step, key, length]`. |
| `v` | number | The velocity of every note, from 1 to 127. |

Returns: a list of notes, in the order of the rows. An empty list gives an empty list.

```spl alone
use "notes"
let tune = [[0, 60, 4], [4, 64, 4], [8, 67, 8]]
track.select track=2
note.add notes=note_rows(tune, 96)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`note_at`](lib-notes.md#note-at), [`parse_line`](lib-notes.md#parse-line), [`note.add`](cmd-pattern.md#note-add).

## shift_notes

```text
shift_notes(notes, steps)
```

Returns the notes moved in time.

Table: Parameters of shift_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes, each a map with at least `s`, the step, and `n`, the key. |
| `steps` | number | How many steps later. Below 0 they move earlier. |

Returns: a new list. Every other part of a note stays.

> **Note:** A note can move before step 0. Take it out with `notes_between` before you add the list.

```spl alone
use "notes"
let tune = note_rows([[0, 60, 4], [4, 64, 4]], 96)
say shift_notes(tune, 16)
say shift_notes(tune, -4)[0].s
```

```result
[{s: 16, n: 60, l: 4, v: 96}, {s: 20, n: 64, l: 4, v: 96}]
-4
```

See also: [`transpose_notes`](lib-notes.md#transpose-notes), [`notes_between`](lib-notes.md#notes-between).

## transpose_notes

```text
transpose_notes(notes, semitones)
```

Returns the notes moved up or down by semitones.

Table: Parameters of transpose_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes, each a map with at least `s`, the step, and `n`, the key. |
| `semitones` | number | How far up. Below 0 they move down, and 12 is an octave. |

Returns: a new list. Every other part of a note stays.

> **Note:** A key can pass 127 or fall below 0, because the result is not checked.

```spl alone
use "notes"
let tune = note_rows([[0, 60, 4], [4, 64, 4]], 96)
say transpose_notes(tune, 12)
say transpose_notes([], 12)
```

```result
[{s: 0, n: 72, l: 4, v: 96}, {s: 4, n: 76, l: 4, v: 96}]
[]
```

See also: [`shift_notes`](lib-notes.md#shift-notes), [`transpose`](lib-theory.md#transpose).

## notes_between

```text
notes_between(notes, from, to)
```

Returns the notes that start in a range of steps, moved so that the range starts at step 0. Use it to cut a long part into patterns.

Table: Parameters of notes_between

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes, each a map with at least `s`, the step, and `n`, the key. |
| `from` | number | The first step of the range, which is in it. |
| `to` | number | The end of the range, which is not in it. |

Returns: a new list. A note that starts before the range is left out, also when it sounds into it, and no length is cut.

```spl alone
use "notes"
let part = note_rows([[0, 60, 8], [16, 64, 4], [30, 67, 8]], 96)
say notes_between(part, 16, 32)
say notes_between(part, 64, 128)
```

```result
[{s: 0, n: 64, l: 4, v: 96}, {s: 14, n: 67, l: 8, v: 96}]
[]
```

See also: [`shift_notes`](lib-notes.md#shift-notes), [`four`](lib-songs.md#four).

## drum_grid

```text
drum_grid(lines, feel, start)
```

Returns drum hits from lines of text, with one line for a pad and one character for a step.

Table: Parameters of drum_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `lines` | map | A line of characters for each pad. The names are `K` KICK, `S` SNARE, `C` CLAP, `H` HAT, `O` OPEN, `T` TOM, `R` RIM and `B` BELL. A `/` between bars is left out of the count. |
| `feel` | map | What each character plays: a velocity, as in `{x: 100}`, or a map of the parts of a note, as in `{X: {v: 120, a: 1}}`. A character that is not in it is a rest. `hat` is the velocity of `x` on the `H` line. `steps` is the length in steps that every line is repeated or cut to. |
| `start` | number | The step of the first character. |

Returns: a list of notes, each 1 step long. `n` is the number of the pad, from 0 for `K` to 7 for `B`.

> **Note:** Write the pads as capital letters. Any other name for a pad gives hits on pad -1, and there is no error.

```spl alone
use "notes"
let beat = {K: "x...x...|x...x...", S: "....X...|....X...", H: "..x...x."}
let feel = {x: 100, X: {v: 120, a: 1}, hat: 70, steps: 16}
track.select track=0
note.add notes=drum_grid(beat, feel, 0)
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 10
```

See also: [`groove`](lib-writing.md#groove), [`kit`](lib-songs.md#kit), [`note.add`](cmd-pattern.md#note-add).

## parse_line

```text
parse_line(text, unit)
```

Returns the words of a line of notes, each with its step and its length. The names stay as text, and `pitch` of the library `pitch` turns one into a key.

Table: Parameters of parse_line

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | Words with spaces between them. `c4` is a note, `c3,e4,g4` is a chord and `~` is a rest. `c4/2` is half a unit long, and `c4@3` or `c4*3` is three units. `!` marks an accent and `^` a slide. |
| `unit` | number | The length in steps of a word that has no length of its own. |

Returns: a list of maps: `s` is the step, `l` the length, `names` the list of names, and `rest`, `accent` and `slide` are true or false. Empty text gives an empty list.

Errors: `DIVIDED BY 0` for a length of `/0`. It gives `NOT A NUMBER: x` when the text after `/`, `@` or `*` is not a number.

```spl alone
use "notes"
for w in parse_line("c4 e4/2 g4@2! ~ c3,g3", 4)
  say f"{w.s} for {w.l}: " + join(w.names, " ")
end
```

```result
0 for 4: c4
4 for 2: e4
6 for 8: g4
14 for 4: ~
18 for 4: c3 g3
```

See also: [`note_rows`](lib-notes.md#note-rows), [`voice`](lib-course.md#voice), [`bassline`](lib-writing.md#bassline).

## Related topics

- [Notes and the note editor](../notes.md)
- [Drum kits](../drum-kits.md)
- [Rhythm from numbers](../rhythm.md)
- [Notation in strings](../spl-notation.md)
