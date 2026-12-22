# The notes library

<!-- reference -->

NOTES, part of SPL's standard library: notes as note.add takes them ({s: step, n: key, l: length, v: level}), made,.

```text
use "notes"
```

Table: Functions of notes

| Function | What it does |
| --- | --- |
| [`note_at`](#note-at) | A note: step, key, length, level. |
| [`note_rows`](#note-rows) | Notes from rows of [step, key, length], each at level V. |
| [`shift_notes`](#shift-notes) | The notes moved STEPS later (earlier when negative). |
| [`transpose_notes`](#transpose-notes) | The notes moved SEMITONES up (down when negative). |
| [`notes_between`](#notes-between) | The notes that start from step FROM up to step TO, moved to start at step 0 (a pattern's worth of a longer part). |
| [`drum_grid`](#drum-grid) | Drum hits from lines, a line a pad (K KICK, S SNARE, C CLAP, H HAT, O OPEN, T TOM, R RIM, B BELL), a character a step from step START. |
| [`parse_line`](#parse-line) | A line of words read for its notes, a word a note or a chord, a unit long (UNIT steps): c4/2 half a unit, c4@3 three units (as in a phrase; c4*3 is read the same here), c3,e4,g4 a chord (lowest first), ~ a rest, ! |

## note_at

```text
note_at(s, p, l, v)
```

A note: step, key, length, level.

Table: Parameters of note_at

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `p` |  |  |
| `l` |  |  |
| `v` |  |  |

## note_rows

```text
note_rows(rows, v)
```

Notes from rows of [step, key, length], each at level V.

Table: Parameters of note_rows

| Parameter | Type | Description |
| --- | --- | --- |
| `rows` |  |  |
| `v` |  |  |

## shift_notes

```text
shift_notes(notes, steps)
```

The notes moved STEPS later (earlier when negative).

Table: Parameters of shift_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `steps` |  |  |

## transpose_notes

```text
transpose_notes(notes, semitones)
```

The notes moved SEMITONES up (down when negative).

Table: Parameters of transpose_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `semitones` |  |  |

## notes_between

```text
notes_between(notes, from, to)
```

The notes that start from step FROM up to step TO, moved to start at step 0 (a pattern's worth of a longer part).

Table: Parameters of notes_between

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `from` |  |  |
| `to` |  |  |

## drum_grid

```text
drum_grid(lines, feel, start)
```

Drum hits from lines, a line a pad (K KICK, S SNARE, C CLAP, H HAT, O OPEN, T TOM, R RIM, B BELL), a character a step from step START. FEEL says what each character plays: a level (x: 100), or the note's fields ({v: 120, a: 1} an accent, {v: 64, o: 30} late, {v: 80, r: 3} a roll); hat: the level of an x on the hat line; steps: each line played again until it fills so many steps. Characters FEEL leaves out are rests, | between bars is for the eye.

Table: Parameters of drum_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `lines` |  |  |
| `feel` |  |  |
| `start` |  |  |

## parse_line

```text
parse_line(text, unit)
```

A line of words read for its notes, a word a note or a chord, a unit long (UNIT steps): c4/2 half a unit, c4@3 three units (as in a phrase; c4*3 is read the same here), c3,e4,g4 a chord (lowest first), ~ a rest, ! after a note an accent, ^ a slide into it. Each word as {s: its step, l: its length, names: its notes' names, rest, accent, slide}.

Table: Parameters of parse_line

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |
| `unit` |  |  |
