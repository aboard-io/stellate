# Pitch lesson commands

<!-- reference -->

The pitch lessons. A step has notes to play, a note to slide, a string to touch or two sounds to tell apart.

These commands work inside a pitch lesson, such as `studio.open name="pitch-fifth"`. The lessons are in **Music of the world**, under Pitch and tuning.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`tune.chord`](#tune-chord) | Holds one of the chords that the step offers. |
| [`tune.down`](#tune-down) | Adds a note a pure major third under the last one of the stack. |
| [`tune.finger`](#tune-finger) | Presses the string of a step, so that a part of it sounds. |
| [`tune.hear`](#tune-hear) | Plays one of the two sounds that a step asks you to tell apart. |
| [`tune.home`](#tune-home) | Starts the row from another of its notes, and holds that note underneath. |
| [`tune.keep`](#tune-keep) | Puts the tuning and the tune that you made in the song that you came from. |
| [`tune.less`](#tune-less) | Takes off the last note of the stack, or of the tune that you are making. |
| [`tune.move`](#tune-move) | Slides the free note of a step, while it sounds. |
| [`tune.play`](#tune-play) | Plays a note of the row in a pitch lesson. |
| [`tune.shift`](#tune-shift) | Starts the tune of a step from another note of the row. |
| [`tune.size`](#tune-size) | Makes every fifth of the stack wider or narrower. |
| [`tune.tell`](#tune-tell) | Answers which of the two sounds is the one that the step asks for. |
| [`tune.touch`](#tune-touch) | Touches the string of a step lightly and plucks it. |
| [`tune.up`](#tune-up) | Adds a note a fifth above the last one of the stack. |
| [`tune.use`](#tune-use) | Changes the lesson to another scale or tuning. |

## tune.chord

```text
tune.chord note=WHOLE
```

Holds one of the chords that the step offers.

Table: Arguments of tune.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The chord, counted from 0. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.down

```text
tune.down
```

Adds a note a pure major third under the last one of the stack.

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.finger

```text
tune.finger at=NUMBER
```

Presses the string of a step, so that a part of it sounds.

Table: Arguments of tune.finger

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | Yes |  |  | How much of the string sounds: 0.5 is a half. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.hear

```text
tune.hear choice=WHOLE
```

Plays one of the two sounds that a step asks you to tell apart.

Table: Arguments of tune.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `choice` | whole number | Yes |  |  | 0 for the first, 1 for the second. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.home

```text
tune.home note=WHOLE
```

Starts the row from another of its notes, and holds that note underneath.

Table: Arguments of tune.home

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.keep

```text
tune.keep
```

Puts the tuning and the tune that you made in the song that you came from.

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.less

```text
tune.less
```

Takes off the last note of the stack, or of the tune that you are making.

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.move

```text
tune.move cents=NUMBER
```

Slides the free note of a step, while it sounds.

Table: Arguments of tune.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cents` | number | Yes |  |  | How far it is above the lowest note, in cents. 100 is a half step of a piano, 1200 an octave. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.play

```text
tune.play note=WHOLE
```

Plays a note of the row in a pitch lesson. Where the step is to make a tune, the note is added to it.

Table: Arguments of tune.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0. A number below 0 is under the first note. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.shift

```text
tune.shift by=WHOLE
```

Starts the tune of a step from another note of the row.

Table: Arguments of tune.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many notes higher. A number below 0 is lower. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.size

```text
tune.size cents=NUMBER
```

Makes every fifth of the stack wider or narrower.

Table: Arguments of tune.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cents` | number | Yes |  |  | The size of each fifth in cents. A pure one is 702, and a piano's is 700. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.tell

```text
tune.tell choice=WHOLE
```

Answers which of the two sounds is the one that the step asks for.

Table: Arguments of tune.tell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `choice` | whole number | Yes |  |  | 0 for the first, 1 for the second. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.touch

```text
tune.touch at=NUMBER
```

Touches the string of a step lightly and plucks it. At a half, a third or another simple part, a harmonic sounds.

Table: Arguments of tune.touch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | Yes |  |  | The place on the string, from 0 to 1. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.up

```text
tune.up
```

Adds a note a fifth above the last one of the stack.

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## tune.use

```text
tune.use id=TEXT
```

Changes the lesson to another scale or tuning.

Table: Arguments of tune.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the scale or tuning on the shelf. |

Needs: an open pitch lesson.

This command has no example here. It works only inside a pitch lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## Related topics

- [Music of the world](../theory.md)
