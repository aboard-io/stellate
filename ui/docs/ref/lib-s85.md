# The s85 library

<!-- reference -->

S85: words for writing a piece for the STELLATE 85 (docs/STELLATE-85.md). use "s85". A piece is data: the file makes.

```text
use "s85"
```

It brings in [`notes`](lib-notes.md), and their functions work too.

Table: Functions of s85

| Function | What it does |
| --- | --- |
| [`key85`](#key85) | A key by its name: "c4" is 60, "f#3", "bb2". |
| [`notes85`](#notes85) | Notes from a line of words, each UNIT steps long: c4 a note, c4,e4,g4 a chord, c4@3 three units, c4/2 half of one, ~ a rest, c4! |
| [`hits85`](#hits85) | DRUMS from a line, a letter a step: k kick, s snare, c clap, h hat, o open hat, t tom, m crash, b blip; capitals loud, anything else a rest. |
| [`said85`](#said85) | SPEECH's notes with their words: a syllable a note or chord in order, hel- lo in two; - carries the vowel on. |
| [`sound85`](#sound85) | A track: a sound by its name, or its eight digits, and its volume, 0 to 15. |
| [`pattern85`](#pattern85) | A pattern of 16, 32, 48 or 64 steps: the notes of CHIP, FM, SPEECH and DRUMS. |
| [`piece85`](#piece85) | A whole piece: its name, its tempo, four sounds, its patterns, and the order they play in (0 is pattern A). |

## key85

```text
key85(word)
```

A key by its name: "c4" is 60, "f#3", "bb2".

Table: Parameters of key85

| Parameter | Type | Description |
| --- | --- | --- |
| `word` |  |  |

## notes85

```text
notes85(unit, text)
```

Notes from a line of words, each UNIT steps long: c4 a note, c4,e4,g4 a chord, c4@3 three units, c4/2 half of one, ~ a rest, c4! a loud one. A bar line | is for the eye.

Table: Parameters of notes85

| Parameter | Type | Description |
| --- | --- | --- |
| `unit` |  |  |
| `text` |  |  |

## hits85

```text
hits85(steps, text)
```

DRUMS from a line, a letter a step: k kick, s snare, c clap, h hat, o open hat, t tom, m crash, b blip; capitals loud, anything else a rest. The line goes round until it has filled STEPS.

Table: Parameters of hits85

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` |  |  |
| `text` |  |  |

## said85

```text
said85(notes, words)
```

SPEECH's notes with their words: a syllable a note or chord in order, hel- lo in two; - carries the vowel on.

Table: Parameters of said85

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `words` |  |  |

## sound85

```text
sound85(name, level)
```

A track: a sound by its name, or its eight digits, and its volume, 0 to 15.

Table: Parameters of sound85

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `level` |  |  |

## pattern85

```text
pattern85(steps, chip, fm, speech, drums)
```

A pattern of 16, 32, 48 or 64 steps: the notes of CHIP, FM, SPEECH and DRUMS.

Table: Parameters of pattern85

| Parameter | Type | Description |
| --- | --- | --- |
| `steps` |  |  |
| `chip` |  |  |
| `fm` |  |  |
| `speech` |  |  |
| `drums` |  |  |

## piece85

```text
piece85(name, bpm, sounds, patterns, chain)
```

A whole piece: its name, its tempo, four sounds, its patterns, and the order they play in (0 is pattern A).

Table: Parameters of piece85

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `bpm` |  |  |
| `sounds` |  |  |
| `patterns` |  |  |
| `chain` |  |  |
