# The course library

<!-- reference -->

A course's own words (ui/spl/courses/*.spl): a course is a script in phases, run a phase at a time by COURSES.

```text
use "course"
```

It brings in [`pitch`](lib-pitch.md), [`notes`](lib-notes.md), and their functions work too.

Table: Functions of course

| Function | What it does |
| --- | --- |
| [`course`](#course) | The course's name. |
| [`voices`](#voices) | The tracks the course writes on: the cantus and the line the learner writes, and the example's two. |
| [`phase`](#phase) | A phase begins: what it is about. |
| [`card`](#card) | A line of the phase's card: the one idea of the phase, in a few short lines. |
| [`cue`](#cue) | One caption per interval in the example. |
| [`guide`](#guide) | A short prompt for the roll, the number of progress segments and the initial length of a tapped note in steps. |
| [`example`](#example) | The worked example begins: the lines after it write it on the example's tracks; it keeps the rules of SPECIES (0: no check, only the intervals shown). |
| [`mistake`](#mistake) | An example that breaks the rules of SPECIES on purpose: its marks are the lesson. |
| [`task`](#task) | What the learner does: the lines after it set the task up (the cantus given, the line cleared or begun). |
| [`cantus`](#cantus) | Another cantus the task offers (NEW CANTUS on the card): the cantus, a model answer over it, and the line given to mend over it ("" when the line starts empty). |
| [`answer`](#answer) | A model answer: the lines after it write one. |
| [`check`](#check) | The rules the learner's line is checked by: a species (1 note against note ... |
| [`voice`](#voice) | Track T's shown pattern made 4 bars and written as a line, a word a note: c5 a unit long (UNIT steps), c5/2 half a unit, c5/4 a quarter, c5@2 two units, ~ a rest (~/2 half a unit), as notes' parse_line reads them. |
| [`silence`](#silence) | Track T's shown pattern emptied. |

## course

```text
course(title)
```

The course's name.

Table: Parameters of course

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |

## voices

```text
voices(cantus, line, excantus, exline)
```

The tracks the course writes on: the cantus and the line the learner writes, and the example's two.

Table: Parameters of voices

| Parameter | Type | Description |
| --- | --- | --- |
| `cantus` |  |  |
| `line` |  |  |
| `excantus` |  |  |
| `exline` |  |  |

## phase

```text
phase(title)
```

A phase begins: what it is about. The lines after it, up to the next phase, are the phase.

Table: Parameters of phase

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |

## card

```text
card(text)
```

A line of the phase's card: the one idea of the phase, in a few short lines.

Table: Parameters of card

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## cue

```text
cue(text)
```

One caption per interval in the example. The guide points as it reads.

Table: Parameters of cue

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## guide

```text
guide(prompt, segments, duration)
```

A short prompt for the roll, the number of progress segments and the initial length of a tapped note in steps.

Table: Parameters of guide

| Parameter | Type | Description |
| --- | --- | --- |
| `prompt` |  |  |
| `segments` |  |  |
| `duration` |  |  |

## example

```text
example(species)
```

The worked example begins: the lines after it write it on the example's tracks; it keeps the rules of SPECIES (0: no check, only the intervals shown).

Table: Parameters of example

| Parameter | Type | Description |
| --- | --- | --- |
| `species` |  |  |

## mistake

```text
mistake(species)
```

An example that breaks the rules of SPECIES on purpose: its marks are the lesson.

Table: Parameters of mistake

| Parameter | Type | Description |
| --- | --- | --- |
| `species` |  |  |

## task

```text
task(text)
```

What the learner does: the lines after it set the task up (the cantus given, the line cleared or begun).

Table: Parameters of task

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## cantus

```text
cantus(given, model, mend)
```

Another cantus the task offers (NEW CANTUS on the card): the cantus, a model answer over it, and the line given to mend over it ("" when the line starts empty). Run whole, the phase's own cantus is the one written; the course's tests hold each model answer to the phase's check.

Table: Parameters of cantus

| Parameter | Type | Description |
| --- | --- | --- |
| `given` |  |  |
| `model` |  |  |
| `mend` |  |  |

## answer

```text
answer()
```

A model answer: the lines after it write one. The course's runner leaves them out; run whole, they are the song.

## check

```text
check(species)
```

The rules the learner's line is checked by: a species (1 note against note ... 5 florid).

Table: Parameters of check

| Parameter | Type | Description |
| --- | --- | --- |
| `species` |  |  |

## voice

```text
voice(t, text, unit)
```

Track T's shown pattern made 4 bars and written as a line, a word a note: c5 a unit long (UNIT steps), c5/2 half a unit, c5/4 a quarter, c5@2 two units, ~ a rest (~/2 half a unit), as notes' parse_line reads them. Its notes before are taken away.

Table: Parameters of voice

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `text` |  |  |
| `unit` |  |  |

## silence

```text
silence(t)
```

Track T's shown pattern emptied.

Table: Parameters of silence

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
