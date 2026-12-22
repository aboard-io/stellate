# Lesson commands

<!-- reference -->

Lesson commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`course.back`](#course-back) | Return to the previous phase, each cantus keeping its own line. |
| [`course.cantus`](#course-cantus) | Another cantus to write against: your line starts again. |
| [`course.card`](#course-card) | Bring the card back. |
| [`course.check`](#course-check) | Show one place to revise and explain why. |
| [`course.find`](#course-find) | Find this mark on the grid and select the sounding oboe note. |
| [`course.forget`](#course-forget) | Forget what is done of : back to its first phase and first cantus. |
| [`course.hear`](#course-hear) | Hear the example: its two voices together, once through, on the mixer. |
| [`course.map`](#course-map) | Choose a phase and cantus. Check marks show the exercises you have passed. |
| [`course.mark`](#course-mark) | Mark. |
| [`course.mend`](#course-mend) | Move the suggested note, then check again. |
| [`course.next`](#course-next) | The next phase of the course (once your line holds: CHECK it, or SKIP). |
| [`course.open`](#course-open) | Start the course : a card a phase, an example, a task, a check. |
| [`course.place`](#course-place) | Put C-1 here, or tap it again to take it out. |
| [`course.read`](#course-read) | Locate this step on the roll and the keys. |
| [`course.restore`](#course-restore) | Restore the fixed cello melody and keep your oboe line. |
| [`course.resume`](#course-resume) | Go back to where you left. |
| [`course.show`](#course-show) | See the example on NOTES: both voices, the intervals figured. |
| [`course.skip`](#course-skip) | Go on to the next phase without the check. |
| [`course.staff`](#course-staff) | Switch between reading both voices and editing the notes. |
| [`course.stop`](#course-stop) | Leave the course: what it made and what you wrote stay, and where you were (RESUME). |
| [`course.visit`](#course-visit) | Visit. |
| [`tutorial.skip`](#tutorial-skip) | Skip this step. |
| [`tutorial.start`](#tutorial-start) | Start this tutorial: follow the steps on screen. |
| [`tutorial.stop`](#tutorial-stop) | Put the tutorial away (your song stays as it is). |

## course.back

```text
course.back
```

Return to the previous phase, each cantus keeping its own line.

See also: [`course.cantus`](cmd-lesson.md#course-cantus), [`course.card`](cmd-lesson.md#course-card).

## course.cantus

```text
course.cantus
```

Another cantus to write against: your line starts again.

See also: [`course.back`](cmd-lesson.md#course-back), [`course.card`](cmd-lesson.md#course-card), [`course.check`](cmd-lesson.md#course-check).

## course.card

```text
course.card [open=TRUE]
```

Bring the card back.

Table: Arguments of course.card

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `open` | true or false | No |  |  |  |

See also: [`course.back`](cmd-lesson.md#course-back), [`course.cantus`](cmd-lesson.md#course-cantus), [`course.check`](cmd-lesson.md#course-check), [`course.find`](cmd-lesson.md#course-find).

## course.check

```text
course.check
```

Show one place to revise and explain why.

See also: [`course.cantus`](cmd-lesson.md#course-cantus), [`course.card`](cmd-lesson.md#course-card), [`course.find`](cmd-lesson.md#course-find), [`course.forget`](cmd-lesson.md#course-forget).

## course.find

```text
course.find
```

Find this mark on the grid and select the sounding oboe note.

See also: [`course.card`](cmd-lesson.md#course-card), [`course.check`](cmd-lesson.md#course-check), [`course.forget`](cmd-lesson.md#course-forget), [`course.hear`](cmd-lesson.md#course-hear).

## course.forget

```text
course.forget name=TEXT
```

Forget what is done of : back to its first phase and first cantus.

Table: Arguments of course.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`course.check`](cmd-lesson.md#course-check), [`course.find`](cmd-lesson.md#course-find), [`course.hear`](cmd-lesson.md#course-hear), [`course.map`](cmd-lesson.md#course-map).

## course.hear

```text
course.hear [which=TEXT]
```

Hear the example: its two voices together, once through, on the mixer.

Table: Arguments of course.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `which` | string | No |  |  |  |

See also: [`course.find`](cmd-lesson.md#course-find), [`course.forget`](cmd-lesson.md#course-forget), [`course.map`](cmd-lesson.md#course-map), [`course.mark`](cmd-lesson.md#course-mark).

## course.map

```text
course.map
```

Choose a phase and cantus. Check marks show the exercises you have passed.

See also: [`course.forget`](cmd-lesson.md#course-forget), [`course.hear`](cmd-lesson.md#course-hear), [`course.mark`](cmd-lesson.md#course-mark), [`course.mend`](cmd-lesson.md#course-mend).

## course.mark

```text
course.mark number=WHOLE
```

Mark.

Table: Arguments of course.mark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `number` | whole number | Yes |  |  |  |

See also: [`course.hear`](cmd-lesson.md#course-hear), [`course.map`](cmd-lesson.md#course-map), [`course.mend`](cmd-lesson.md#course-mend), [`course.next`](cmd-lesson.md#course-next).

## course.mend

```text
course.mend [k=WHOLE]
```

Move the suggested note, then check again.

Table: Arguments of course.mend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`course.map`](cmd-lesson.md#course-map), [`course.mark`](cmd-lesson.md#course-mark), [`course.next`](cmd-lesson.md#course-next), [`course.open`](cmd-lesson.md#course-open).

## course.next

```text
course.next
```

The next phase of the course (once your line holds: CHECK it, or SKIP).

See also: [`course.mark`](cmd-lesson.md#course-mark), [`course.mend`](cmd-lesson.md#course-mend), [`course.open`](cmd-lesson.md#course-open), [`course.place`](cmd-lesson.md#course-place).

## course.open

```text
course.open name=TEXT
```

Start the course : a card a phase, an example, a task, a check.

Table: Arguments of course.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`course.mend`](cmd-lesson.md#course-mend), [`course.next`](cmd-lesson.md#course-next), [`course.place`](cmd-lesson.md#course-place), [`course.read`](cmd-lesson.md#course-read).

## course.place

```text
course.place s=WHOLE n=WHOLE
```

Put C-1 here, or tap it again to take it out.

Table: Arguments of course.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |
| `n` | whole number | Yes |  |  |  |

See also: [`course.next`](cmd-lesson.md#course-next), [`course.open`](cmd-lesson.md#course-open), [`course.read`](cmd-lesson.md#course-read), [`course.restore`](cmd-lesson.md#course-restore).

## course.read

```text
course.read step=WHOLE
```

Locate this step on the roll and the keys.

Table: Arguments of course.read

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  |  |

See also: [`course.open`](cmd-lesson.md#course-open), [`course.place`](cmd-lesson.md#course-place), [`course.restore`](cmd-lesson.md#course-restore), [`course.resume`](cmd-lesson.md#course-resume).

## course.restore

```text
course.restore
```

Restore the fixed cello melody and keep your oboe line.

See also: [`course.place`](cmd-lesson.md#course-place), [`course.read`](cmd-lesson.md#course-read), [`course.resume`](cmd-lesson.md#course-resume), [`course.show`](cmd-lesson.md#course-show).

## course.resume

```text
course.resume name=TEXT
```

Go back to where you left.

Table: Arguments of course.resume

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`course.read`](cmd-lesson.md#course-read), [`course.restore`](cmd-lesson.md#course-restore), [`course.show`](cmd-lesson.md#course-show), [`course.skip`](cmd-lesson.md#course-skip).

## course.show

```text
course.show [which=TEXT]
```

See the example on NOTES: both voices, the intervals figured.

Table: Arguments of course.show

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `which` | string | No |  |  |  |

See also: [`course.restore`](cmd-lesson.md#course-restore), [`course.resume`](cmd-lesson.md#course-resume), [`course.skip`](cmd-lesson.md#course-skip), [`course.staff`](cmd-lesson.md#course-staff).

## course.skip

```text
course.skip
```

Go on to the next phase without the check.

See also: [`course.resume`](cmd-lesson.md#course-resume), [`course.show`](cmd-lesson.md#course-show), [`course.staff`](cmd-lesson.md#course-staff), [`course.stop`](cmd-lesson.md#course-stop).

## course.staff

```text
course.staff
```

Switch between reading both voices and editing the notes.

See also: [`course.show`](cmd-lesson.md#course-show), [`course.skip`](cmd-lesson.md#course-skip), [`course.stop`](cmd-lesson.md#course-stop), [`course.visit`](cmd-lesson.md#course-visit).

## course.stop

```text
course.stop
```

Leave the course: what it made and what you wrote stay, and where you were (RESUME).

See also: [`course.skip`](cmd-lesson.md#course-skip), [`course.staff`](cmd-lesson.md#course-staff), [`course.visit`](cmd-lesson.md#course-visit).

## course.visit

```text
course.visit phase=WHOLE cantus=WHOLE
```

Visit.

Table: Arguments of course.visit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `phase` | whole number | Yes |  |  |  |
| `cantus` | whole number | Yes |  |  |  |

See also: [`course.staff`](cmd-lesson.md#course-staff), [`course.stop`](cmd-lesson.md#course-stop).

## tutorial.skip

```text
tutorial.skip
```

Skip this step.

See also: [`tutorial.start`](cmd-lesson.md#tutorial-start), [`tutorial.stop`](cmd-lesson.md#tutorial-stop).

## tutorial.start

```text
tutorial.start key=TEXT
```

Start this tutorial: follow the steps on screen.

Table: Arguments of tutorial.start

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |

See also: [`tutorial.skip`](cmd-lesson.md#tutorial-skip), [`tutorial.stop`](cmd-lesson.md#tutorial-stop).

## tutorial.stop

```text
tutorial.stop
```

Put the tutorial away (your song stays as it is).

See also: [`tutorial.skip`](cmd-lesson.md#tutorial-skip), [`tutorial.start`](cmd-lesson.md#tutorial-start).
