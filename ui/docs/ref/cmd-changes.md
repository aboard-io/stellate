# Chord lesson commands

<!-- reference -->

In chord lessons you can change a progression, move a single voice and play along.

Open a chord lesson such as `chords-one`. The first chord is at position 0.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`changes.answer`](#changes-answer) | Chooses the version you are listening to as your answer after you have heard another version. |
| [`changes.grow`](#changes-grow) | Adds a note four semitones above the top note of the selected chord. |
| [`changes.hit`](#changes-hit) | Adds or removes a stroke in the bossa nova pattern. |
| [`changes.keep`](#changes-keep) | Marks the chords you made as ready to add to your song. |
| [`changes.key`](#changes-key) | Moves the progression to a new key. |
| [`changes.move`](#changes-move) | Moves the chord or one note in it. |
| [`changes.note`](#changes-note) | Plays a note against the progression. |
| [`changes.partial`](#changes-partial) | Adds or removes a partial of the low note. |
| [`changes.put`](#changes-put) | Puts a chord in the progression and selects the next empty place if there is one. |
| [`changes.select`](#changes-select) | Selects a chord. |
| [`changes.tap`](#changes-tap) | Measures how early or late you tap as the chord arrives. |
| [`changes.version`](#changes-version) | Plays another version so you can compare the chords. |

## changes.answer

```text
changes.answer
```

Chooses the version you are listening to as your answer after you have heard another version.

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.grow

```text
changes.grow [off=TRUE]
```

Adds a note four semitones above the top note of the selected chord. The chord can have three to five notes.

Table: Arguments of changes.grow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `off` | true or false | No |  |  | Set to true to remove the highest note instead. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.hit

```text
changes.hit step=WHOLE
```

Adds or removes a stroke in the bossa nova pattern.

Table: Arguments of changes.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, from 0 to 31. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.keep

```text
changes.keep
```

Marks the chords you made as ready to add to your song.

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.key

```text
changes.key key=TEXT
```

Moves the progression to a new key.

Table: Arguments of changes.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The new home note, such as C, Bb or F#. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.move

```text
changes.move [voice=WHOLE] by=WHOLE [place=WHOLE] [scale=TRUE]
```

Moves the chord or one note in it.

Table: Arguments of changes.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | whole number | No |  |  | The note to move, counting from zero. Omit it to move the chord. |
| `by` | whole number | Yes |  |  | How far to move, up to 12 semitones in either direction. Negative numbers move down. |
| `place` | whole number | No |  |  | The chord position, counting from zero. Leave it out to use the selection. |
| `scale` | true or false | No |  |  | Set to true to move a whole chord in scale steps. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.note

```text
changes.note name=TEXT [at=NUMBER]
```

Plays a note against the progression.

Table: Arguments of changes.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The note name shown on a pad in this step. |
| `at` | number | No |  |  | The position in steps. Leave it out to use the moment you play. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.partial

```text
changes.partial partial=WHOLE
```

Adds or removes a partial of the low note. At least one partial must sound.

Table: Arguments of changes.partial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `partial` | whole number | Yes |  |  | The partial number, from 1 to 16. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.put

```text
changes.put word=TEXT [place=WHOLE]
```

Puts a chord in the progression and selects the next empty place if there is one.

Table: Arguments of changes.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `word` | string | Yes |  |  | A Roman numeral such as IV or V7. |
| `place` | whole number | No |  |  | The chord position, counting from zero. Leave it out to use the selection. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.select

```text
changes.select place=WHOLE
```

Selects a chord. In a listening exercise, choosing its position gives your answer.

Table: Arguments of changes.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `place` | whole number | Yes |  |  | The chord position, counting from zero. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.tap

```text
changes.tap [at=NUMBER]
```

Measures how early or late you tap as the chord arrives.

Table: Arguments of changes.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | The position in steps. Leave it out to use the moment you play. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## changes.version

```text
changes.version version=WHOLE
```

Plays another version so you can compare the chords.

Table: Arguments of changes.version

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `version` | whole number | Yes |  |  | The version to hear, counting from zero. |

Needs: an open chord lesson.

This command has no example here. It works only inside a chord lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
