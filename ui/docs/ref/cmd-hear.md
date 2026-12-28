# Sound lesson commands

<!-- reference -->

The sound lessons play a few exact sounds and let you change them. These commands do what the sliders, buttons and pads of a lesson do, and bring the sound you made to your song.

Open a lesson with `studio.open name="sound-partials"`, or from [the room](#room:theory/in). Each step allows only what it is about.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`hear.add`](#hear-add) | Adds the tracks that a sound lesson made to the song, with their effects. |
| [`hear.keep`](#hear-keep) | Finishes the last step of a sound lesson. |
| [`hear.part`](#hear-part) | Puts one of the eight tones inside a tone in, or takes it out. |
| [`hear.pick`](#hear-pick) | Plays the sound in one of the ways that the step offers. |
| [`hear.set`](#hear-set) | Moves a setting of the sound that the step is about. |
| [`hear.tap`](#hear-tap) | Taps in time with what is heard. |

## hear.add

```text
hear.add made=MAP
```

Adds the tracks that a sound lesson made to the song, with their effects.

Table: Arguments of hear.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `made` | map | Yes |  |  | What the lesson made: a map with `tracks`, `micro`, `bpm` and `len`. |

Changes: the tracks. An empty song takes the tempo too.

This command has no example here. It takes what a sound lesson made, which needs the screen.

See also: [`hear.keep`](cmd-hear.md#hear-keep), [`theory.use`](cmd-theory.md#theory-use).

## hear.keep

```text
hear.keep
```

Finishes the last step of a sound lesson.

Needs: an open sound lesson.

This command has no example here. It works only inside a sound lesson, which needs the screen.

See also: [`hear.add`](cmd-hear.md#hear-add).

## hear.part

```text
hear.part part=WHOLE [on=TRUE]
```

Puts one of the eight tones inside a tone in, or takes it out.

Table: Arguments of hear.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The tone, 1 to 8. |
| `on` | true or false | No |  |  | With `true` it is heard, with `false` it is not. Without it, the tone changes over. |

Needs: an open sound lesson.

This command has no example here. It works only inside a sound lesson, which needs the screen.

See also: [`hear.set`](cmd-hear.md#hear-set).

## hear.pick

```text
hear.pick choice=WHOLE
```

Plays the sound in one of the ways that the step offers.

Table: Arguments of hear.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `choice` | whole number | Yes |  |  | The place of the way in the row, from 0. |

Needs: an open sound lesson.

This command has no example here. It works only inside a sound lesson, which needs the screen.

See also: [`hear.set`](cmd-hear.md#hear-set).

## hear.set

```text
hear.set setting=TEXT value=NUMBER
```

Moves a setting of the sound that the step is about.

Table: Arguments of hear.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `setting` | string | Yes |  |  | The short name of the setting, such as `b` for the second tone. |
| `value` | number | Yes |  |  | The new value, in the unit of the setting. |

Needs: an open sound lesson.

This command has no example here. It works only inside a sound lesson, which needs the screen.

See also: [`hear.part`](cmd-hear.md#hear-part), [`hear.pick`](cmd-hear.md#hear-pick).

## hear.tap

```text
hear.tap [at=NUMBER]
```

Taps in time with what is heard. The lesson measures how far apart the taps are.

Table: Arguments of hear.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | The time of the tap in milliseconds. Without it, now. |

Needs: an open sound lesson.

This command has no example here. It works only inside a sound lesson, which needs the screen.

See also: [`beat.tap`](cmd-lesson.md#beat-tap).

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
