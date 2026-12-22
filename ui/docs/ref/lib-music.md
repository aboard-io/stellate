# The music library

<!-- reference -->

Musical values. These functions leave the score and their arguments untouched.

```text
use "music"
```

It brings in [`pitch`](lib-pitch.md), [`rhythm`](lib-rhythm.md), and their functions work too.

Table: Functions of music

| Function | What it does |
| --- | --- |
| [`firstpitch`](#firstpitch) | At a shared onset, keep the first voice in the supplied list. |
| [`pitches`](#pitches) | A list of semitone offsets measured from a single starting pitch. |
| [`transpose`](#transpose) |  |
| [`pulse`](#pulse) | Turn a list of pitches into notes for note.add. |
| [`beats`](#beats) | A duration in quarter-note beats, reduced: rhythm's fraction(). |
| [`plusbeats`](#plusbeats) |  |
| [`melody`](#melody) | Each pitch has one duration. |
| [`stretch`](#stretch) |  |
| [`score`](#score) | Project exact onsets onto the machine's step grid only when placing a phrase. |

## firstpitch

```text
firstpitch(notes, fallback)
```

At a shared onset, keep the first voice in the supplied list.

Table: Parameters of firstpitch

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `fallback` |  |  |

## pitches

```text
pitches(root, offsets)
```

A list of semitone offsets measured from a single starting pitch.

Table: Parameters of pitches

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `offsets` |  |  |

## transpose

```text
transpose(line, semitones)
```

Table: Parameters of transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |
| `semitones` |  |  |

## pulse

```text
pulse(line, start, spacing, duration, velocity)
```

Turn a list of pitches into notes for note.add. A step is a sixteenth here.

Table: Parameters of pulse

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |
| `start` |  |  |
| `spacing` |  |  |
| `duration` |  |  |
| `velocity` |  |  |

## beats

```text
beats(count, parts)
```

A duration in quarter-note beats, reduced: rhythm's fraction(). Reduce each fraction before using it again.

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `count` |  |  |
| `parts` |  |  |

## plusbeats

```text
plusbeats(a, b)
```

Table: Parameters of plusbeats

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## melody

```text
melody(line, lengths)
```

Each pitch has one duration. none holds a space without playing a note.

Table: Parameters of melody

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |
| `lengths` |  |  |

## stretch

```text
stretch(phrase, count, parts)
```

Table: Parameters of stretch

| Parameter | Type | Description |
| --- | --- | --- |
| `phrase` |  |  |
| `count` |  |  |
| `parts` |  |  |

## score

```text
score(phrase, start, velocity)
```

Project exact onsets onto the machine's step grid only when placing a phrase. o is the signed offset from the nearest step in hundredths of a step.

Table: Parameters of score

| Parameter | Type | Description |
| --- | --- | --- |
| `phrase` |  |  |
| `start` |  |  |
| `velocity` |  |  |
