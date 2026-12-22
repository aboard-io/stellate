# The lesson library

<!-- reference -->

The `lesson` library holds the words that a lesson for THE CONSOLE is written in: its title, its steps, and what sounds at a step. Run whole, a lesson script does all its steps at once.

```text
use "lesson"
```

It brings in [`pitch`](lib-pitch.md), and their functions work too.

Table: Functions of lesson

| Function | What it does |
| --- | --- |
| [`lesson`](#lesson) | Gives the lesson its title. |
| [`step`](#step) | Starts a step of the lesson. |
| [`play`](#play) | Says what sounds when the learner reaches this place in the lesson. |
| [`notesof`](#notesof) | Returns the notes of the pattern that a track shows, so that a step can work on what the learner wrote. |

## lesson

```text
lesson(title)
```

Gives the lesson its title. Run whole, the script says the title.

Table: Parameters of lesson

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | The title. |

Returns: `none`.

```spl alone
use "lesson"
lesson("A HOUSE BEAT")
step("THE KICK")
track.select t=0
note.add notes=map([0, 4, 8, 12], kick)
def kick(s)
  return {s: s, n: 0, l: 1, v: 110}
end
```

```result
A HOUSE BEAT
-- THE KICK
```

See also: [`step`](lib-lesson.md#step), [`course`](lib-course.md#course).

## step

```text
step(title)
```

Starts a step of the lesson. Run whole, the script says the title after two dashes.

Table: Parameters of step

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | What the step is about. |

Returns: `none`.

> **Note:** The lines up to the next `step` belong to this one.

```spl alone
use "lesson"
step("PUT A CLAP ON 2 AND 4")
track.select t=0
note.add notes=[{s: 4, n: 2, l: 1, v: 100}, {s: 12, n: 2, l: 1, v: 100}]
```

```result
-- PUT A CLAP ON 2 AND 4
```

See also: [`lesson`](lib-lesson.md#lesson), [`play`](lib-instrument.md#play).

## play

```text
play(how)
```

Says what sounds when the learner reaches this place in the lesson.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `how` | string | `"loop"` plays the pattern shown, `"song"` the whole song, `"once"` the song from its start, and `"none"` nothing. |

Returns: the text it was given. In a script that runs whole, nothing plays.

```spl alone
use "lesson"
step("LISTEN TO THE LOOP")
say play("loop")
```

```result
-- LISTEN TO THE LOOP
loop
```

See also: [`step`](lib-lesson.md#step), [`transport.play`](cmd-transport.md#transport-play).

## notesof

```text
notesof(t)
```

Returns the notes of the pattern that a track shows, so that a step can work on what the learner wrote.

Table: Parameters of notesof

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |

Returns: a list of notes, or `none` when there is no such track.

```spl alone
use "lesson"
track.select t=1
note.add notes=[{s: 0, n: 36, l: 2, v: 100}]
for note in notesof(1)
  say note.n
end
say notesof(99)
```

```result
36
none
```

See also: [`step`](lib-lesson.md#step), [`note.add`](cmd-pattern.md#note-add).

## Related topics

- [How the REPL thinks](../repl.md)
- [SPL, a tour](../spl.md)
- [A first song in five minutes](../first-song.md)
