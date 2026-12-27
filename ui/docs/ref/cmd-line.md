# Melody lesson commands

<!-- reference -->

These commands work the melody lessons. A line in a scale goes round, and the learner changes it.

They need a melody lesson to be open, such as `melody-bhupali`. [The library `line`](lib-line.md) makes the steps of these lessons.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`line.flip`](#line-flip) | Turns the line upside down round its first note, or plays it from its end. |
| [`line.hear`](#line-hear) | Hears a player, or leaves it out. |
| [`line.keep`](#line-keep) | Says that the line goes in the open song. |
| [`line.lay`](#line-lay) | Lays a phrase of the step at the end of the line, or takes one out. |
| [`line.low`](#line-low) | Holds a note of the scale under the line. |
| [`line.note`](#line-note) | Changes one note of the line: its pitch, whether it sounds, whether it waits, the note it slides from, or its ornament. |
| [`line.pick`](#line-pick) | Says which shape the line has, in a step that asks. |
| [`line.play`](#line-play) | Plays a note of the scale of the lesson. |
| [`line.set`](#line-set) | Sets how the line is played: the length of its slides, the speed of its ornaments, how late the second player is, or the pitch of one note. |
| [`line.use`](#line-use) | Plays the same line in another scale. |

## line.flip

```text
line.flip way=TEXT
```

Turns the line upside down round its first note, or plays it from its end.

Table: Arguments of line.flip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `way` | string | Yes |  |  | `"over"` or `"back"`. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.flip way="over"
```

```result
song.tracks[1].patterns[0].notes[1].n: was 62, now 67
song.tracks[1].patterns[0].notes[2].n: was 60, now 69
song.tracks[1].patterns[0].notes[4].n: was 69, now 60
song.tracks[1].patterns[0].notes[5].n: was 67, now 62
and 4 more changes
```

See also: [`line.hear`](cmd-line.md#line-hear), [`line.keep`](cmd-line.md#line-keep).

## line.hear

```text
line.hear part=TEXT
```

Hears a player, or leaves it out.

Table: Arguments of line.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | `"TUNE"`, `"SECOND"` or `"LOW NOTE"`. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.hear part="LOW NOTE"
```

```result
song.tracks[3].patterns[0].notes length: was 2, now 0
```

See also: [`line.flip`](cmd-line.md#line-flip), [`line.keep`](cmd-line.md#line-keep), [`line.lay`](cmd-line.md#line-lay).

## line.keep

```text
line.keep
```

Says that the line goes in the open song. The button of the lesson puts it there.

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.keep
```

The song does not change.

See also: [`line.flip`](cmd-line.md#line-flip), [`line.hear`](cmd-line.md#line-hear), [`line.lay`](cmd-line.md#line-lay), [`line.low`](cmd-line.md#line-low).

## line.lay

```text
line.lay [name=TEXT] [take=WHOLE]
```

Lays a phrase of the step at the end of the line, or takes one out.

Table: Arguments of line.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The name of the phrase. |
| `take` | whole number | No |  |  | The phrase to take out, counted from 1. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-phrase"
lesson.step step=2
line.lay name="Call"
```

```result
song.sections[0].bars: was 1, now 2
song.tracks[1].patterns[0].len: was 16, now 32
song.tracks[1].patterns[0].notes length: was 0, now 6
song.tracks[2].patterns[0].len: was 16, now 32
and 2 more changes
```

See also: [`line.hear`](cmd-line.md#line-hear), [`line.keep`](cmd-line.md#line-keep), [`line.low`](cmd-line.md#line-low), [`line.note`](cmd-line.md#line-note).

## line.low

```text
line.low degree=WHOLE
```

Holds a note of the scale under the line.

Table: Arguments of line.low

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `degree` | whole number | Yes |  |  | The note, counted from 1. 0 holds none. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.low degree=1
```

The song does not change.

See also: [`line.keep`](cmd-line.md#line-keep), [`line.lay`](cmd-line.md#line-lay), [`line.note`](cmd-line.md#line-note), [`line.pick`](cmd-line.md#line-pick).

## line.note

```text
line.note note=WHOLE [by=WHOLE] [on=TRUE] [long=TRUE] [from=WHOLE] [grace=TEXT]
```

Changes one note of the line: its pitch, whether it sounds, whether it waits, the note it slides from, or its ornament.

Table: Arguments of line.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The place of the note in the line, counted from 1. |
| `by` | whole number | No |  |  | The note of the scale, counted from 1. |
| `on` | true or false | No |  |  | `false` leaves the note out. |
| `long` | true or false | No |  |  | `true` makes the note wait. |
| `from` | whole number | No |  |  | The note of the scale that it slides from. |
| `grace` | string | No |  |  | The ornament: `"wave"`, `"shake"`, `"touch"`, `"turn"`, `"flips"` or `"roll"`. The same one again takes it off. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.note note=1 by=3
```

The song does not change.

See also: [`line.lay`](cmd-line.md#line-lay), [`line.low`](cmd-line.md#line-low), [`line.pick`](cmd-line.md#line-pick), [`line.play`](cmd-line.md#line-play).

## line.pick

```text
line.pick name=TEXT
```

Says which shape the line has, in a step that asks.

Table: Arguments of line.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The shape, such as `"arch"`. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-contour"
line.pick name="fall"
```

```result
song.tracks[1].patterns[0].notes length: changed
```

See also: [`line.low`](cmd-line.md#line-low), [`line.note`](cmd-line.md#line-note), [`line.play`](cmd-line.md#line-play), [`line.set`](cmd-line.md#line-set).

## line.play

```text
line.play degree=WHOLE
```

Plays a note of the scale of the lesson.

Table: Arguments of line.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `degree` | whole number | Yes |  |  | The note, counted from 1. 0 is the last note below the first. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.play degree=1
```

The song does not change.

See also: [`line.note`](cmd-line.md#line-note), [`line.pick`](cmd-line.md#line-pick), [`line.set`](cmd-line.md#line-set), [`line.use`](cmd-line.md#line-use).

## line.set

```text
line.set what=TEXT value=NUMBER [by=WHOLE]
```

Sets how the line is played: the length of its slides, the speed of its ornaments, how late the second player is, or the pitch of one note.

Table: Arguments of line.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  | `"slide"` in milliseconds, `"rate"` in times a second, `"behind"` in milliseconds, or `"pitch"` in cents above the first note. |
| `value` | number | Yes |  |  | The value. |
| `by` | whole number | No |  |  | For `"pitch"`, the note of the scale. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.set what="slide" value=300
```

The song does not change.

See also: [`line.pick`](cmd-line.md#line-pick), [`line.play`](cmd-line.md#line-play), [`line.use`](cmd-line.md#line-use).

## line.use

```text
line.use id=TEXT
```

Plays the same line in another scale.

Table: Arguments of line.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the scale on the shelf. |

Needs: an open melody lesson.

```spl alone
studio.open name="melody-up-and-down"
line.use id="scale/europe/dorian"
```

```result
song.scale: was "PENTA MAJOR", now "DORIAN"
song.tracks[1].patterns[0].notes[0].n: was 64, now 63
song.tracks[1].patterns[0].notes[3].n: was 64, now 63
song.tracks[1].patterns[0].notes[4].n: was 69, now 67
and 5 more changes
```

See also: [`line.play`](cmd-line.md#line-play), [`line.set`](cmd-line.md#line-set).

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
