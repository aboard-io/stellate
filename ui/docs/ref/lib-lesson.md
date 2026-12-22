# The lesson library

<!-- reference -->

A lesson's own words (ui/spl/lessons/*.spl): a lesson is a script cut into steps, run one at a time at THE CONSOLE.

```text
use "lesson"
```

It brings in [`pitch`](lib-pitch.md), and their functions work too.

Table: Functions of lesson

| Function | What it does |
| --- | --- |
| [`lesson`](#lesson) | The lesson's name. |
| [`step`](#step) | A step begins: what it is. |
| [`play`](#play) | How a step is heard at THE CONSOLE: "loop" (the scene looping, the usual), "song" (the song from its start), "once" (the shown pattern once), "none". |
| [`notesof`](#notesof) | The notes of track T's shown pattern. |

## lesson

```text
lesson(title)
```

The lesson's name.

Table: Parameters of lesson

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |

## step

```text
step(title)
```

A step begins: what it is. The lines after it, up to the next step, are the step.

Table: Parameters of step

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |

## play

```text
play(how)
```

How a step is heard at THE CONSOLE: "loop" (the scene looping, the usual), "song" (the song from its start), "once" (the shown pattern once), "none". Run whole, nothing plays.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `how` |  |  |

## notesof

```text
notesof(t)
```

The notes of track T's shown pattern.

Table: Parameters of notesof

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
