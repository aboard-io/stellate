# Word and sign commands

<!-- reference -->

These commands change the line of words or the page of signs in a lesson on music theory.

The `verse` commands work in a lesson on words and singing, and the `signs` commands in a lesson on writing music down. Each change is heard the next time the line comes round, and is one step of undo.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`signs.across`](#signs-across) | Moves a note of a tablature to the string beside it, at the fret where it sounds the same. |
| [`signs.draw`](#signs-draw) | Draws a shape on the page of a drawn score. |
| [`signs.keep`](#signs-keep) | Puts the line that you made in the song that you came from. |
| [`signs.lift`](#signs-lift) | Writes a neume higher or lower on its lines. |
| [`signs.long`](#signs-long) | Makes a sign half as long, or twice as long. |
| [`signs.mark`](#signs-mark) | Marks a sign as the strong beat or the gong, or takes the mark away. |
| [`signs.octave`](#signs-octave) | Puts a sign an octave higher or lower. |
| [`signs.rub`](#signs-rub) | Takes a drawn shape off the page. |
| [`signs.set`](#signs-set) | Sets how the page is read or written. |
| [`signs.shift`](#signs-shift) | Moves a drawn shape along the page, or up and down. |
| [`signs.split`](#signs-split) | Splits a bar of a chart between two chords. |
| [`signs.tap`](#signs-tap) | Taps in time with the signs as they are read. |
| [`signs.tilt`](#signs-tilt) | Raises or lowers the end of a drawn line. |
| [`signs.use`](#signs-use) | Changes the lesson to another page of signs. |
| [`signs.write`](#signs-write) | Writes a sign in a place on the page. |
| [`verse.flip`](#verse-flip) | Changes a syllable from the chest voice to the head voice, or back. |
| [`verse.keep`](#verse-keep) | Puts the line that you made in the song that you came from. |
| [`verse.long`](#verse-long) | Holds a syllable longer or shorter. |
| [`verse.move`](#verse-move) | Starts one syllable sooner or later. |
| [`verse.notes`](#verse-notes) | Spreads a syllable over more notes, or fewer. |
| [`verse.pitch`](#verse-pitch) | Sings a syllable, or one of its notes, higher or lower. |
| [`verse.say`](#verse-say) | Sings another syllable in this place. |
| [`verse.set`](#verse-set) | Sets how the line is sung. |
| [`verse.slide`](#verse-slide) | Starts the whole line sooner or later. |
| [`verse.tap`](#verse-tap) | Taps in time with the words. |
| [`verse.use`](#verse-use) | Changes the lesson to another line of words. |
| [`verse.weigh`](#verse-weigh) | Makes a syllable short or long. |

## signs.across

```text
signs.across sign=WHOLE by=WHOLE
```

Moves a note of a tablature to the string beside it, at the fret where it sounds the same.

Table: Arguments of signs.across

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The sign, counted from 0. |
| `by` | whole number | Yes |  |  | 1 for the string below, -1 for the string above. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.draw

```text
signs.draw kind=TEXT x=NUMBER y=NUMBER width=NUMBER [to=NUMBER]
```

Draws a shape on the page of a drawn score.

Table: Arguments of signs.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `line`, `dots` or `block`. |
| `x` | number | Yes |  |  | Where it starts, in steps. |
| `y` | number | Yes |  |  | How high it is on the page. |
| `width` | number | Yes |  |  | How wide it is, in steps. |
| `to` | number | No |  |  | How high a line ends. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.keep

```text
signs.keep
```

Puts the line that you made in the song that you came from.

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.lift

```text
signs.lift sign=WHOLE by=WHOLE
```

Writes a neume higher or lower on its lines.

Table: Arguments of signs.lift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The sign, counted from 0. |
| `by` | whole number | Yes |  |  | How many places higher. A number below 0 is lower. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.long

```text
signs.long sign=WHOLE [by=WHOLE] [to=WHOLE]
```

Makes a sign half as long, or twice as long.

Table: Arguments of signs.long

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The sign, counted from 0. |
| `by` | whole number | No |  |  | 1 for twice as long, -1 for half as long. |
| `to` | whole number | No |  |  | The length in steps, in place of `by`. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.mark

```text
signs.mark sign=WHOLE
```

Marks a sign as the strong beat or the gong, or takes the mark away.

Table: Arguments of signs.mark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The sign, counted from 0. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.octave

```text
signs.octave sign=WHOLE by=WHOLE
```

Puts a sign an octave higher or lower.

Table: Arguments of signs.octave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The sign, counted from 0. |
| `by` | whole number | Yes |  |  | 1 for higher, -1 for lower. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.rub

```text
signs.rub sign=WHOLE
```

Takes a drawn shape off the page.

Table: Arguments of signs.rub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The drawn shape, counted from 0. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.set

```text
signs.set what=TEXT value=ANY
```

Sets how the page is read or written.

Table: Arguments of signs.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  | `bpm` for the tempo, or the name of a choice that the step offers, such as `reader` or `script`. |
| `value` | any value | Yes |  |  | The value of the choice. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.shift

```text
signs.shift shape=WHOLE [x=WHOLE] [y=WHOLE]
```

Moves a drawn shape along the page, or up and down.

Table: Arguments of signs.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `shape` | whole number | Yes |  |  | The drawn shape, counted from 0. |
| `x` | whole number | No |  |  | How many steps later. A number below 0 is sooner. |
| `y` | whole number | No |  |  | How far up. A number below 0 is down. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.split

```text
signs.split place=WHOLE [sign=TEXT]
```

Splits a bar of a chart between two chords.

Table: Arguments of signs.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `place` | whole number | Yes |  |  | The bar, counted from 0. |
| `sign` | string | No |  |  | The second chord, such as `5`. Without it, the lesson gives one. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.tap

```text
signs.tap [at=NUMBER]
```

Taps in time with the signs as they are read. The lesson measures how early or late the tap was.

Table: Arguments of signs.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | The place of the tap in steps. Without it, the place that is heard now. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.tilt

```text
signs.tilt sign=WHOLE by=WHOLE
```

Raises or lowers the end of a drawn line.

Table: Arguments of signs.tilt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sign` | whole number | Yes |  |  | The drawn shape, counted from 0. |
| `by` | whole number | Yes |  |  | How far up. A number below 0 is down. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.use

```text
signs.use id=TEXT
```

Changes the lesson to another page of signs.

Table: Arguments of signs.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the page on the shelf, such as `writing/china/jianpu`. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## signs.write

```text
signs.write place=WHOLE sign=TEXT
```

Writes a sign in a place on the page.

Table: Arguments of signs.write

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `place` | whole number | Yes |  |  | The sign, counted from 0. |
| `sign` | string | Yes |  |  | The sign, as the notation has it: a number, a letter, a fret, a shape or a chord. |

Needs: an open lesson on writing music down.

This command has no example here. It works only inside a lesson on writing, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.flip

```text
verse.flip syllable=WHOLE [track=WHOLE]
```

Changes a syllable from the chest voice to the head voice, or back.

Table: Arguments of verse.flip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.keep

```text
verse.keep
```

Puts the line that you made in the song that you came from.

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.long

```text
verse.long syllable=WHOLE by=WHOLE [track=WHOLE]
```

Holds a syllable longer or shorter. The syllables after it make room.

Table: Arguments of verse.long

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `by` | whole number | Yes |  |  | How many steps longer. A number below 0 is shorter. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.move

```text
verse.move syllable=WHOLE by=WHOLE [track=WHOLE]
```

Starts one syllable sooner or later. The syllable before it makes room.

Table: Arguments of verse.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `by` | whole number | Yes |  |  | How many steps later. A number below 0 is sooner. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.notes

```text
verse.notes syllable=WHOLE by=WHOLE [track=WHOLE]
```

Spreads a syllable over more notes, or fewer. The syllable stays as long as it was.

Table: Arguments of verse.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `by` | whole number | Yes |  |  | How many notes more. A number below 0 is fewer. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.pitch

```text
verse.pitch syllable=WHOLE by=WHOLE [part=WHOLE] [track=WHOLE]
```

Sings a syllable, or one of its notes, higher or lower.

Table: Arguments of verse.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `by` | whole number | Yes |  |  | How many keys higher. A number below 0 is lower. |
| `part` | whole number | No |  |  | The note of the syllable, counted from 0. Without it, all its notes move. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.say

```text
verse.say syllable=WHOLE word=TEXT [track=WHOLE]
```

Sings another syllable in this place.

Table: Arguments of verse.say

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `word` | string | Yes |  |  | The syllable, in English. End it with `-` when the word goes on. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.set

```text
verse.set what=TEXT value=ANY
```

Sets how the line is sung.

Table: Arguments of verse.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  | `bpm` for the tempo, or the name of a choice that the step offers. |
| `value` | any value | Yes |  |  | The value of the choice. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.slide

```text
verse.slide by=WHOLE
```

Starts the whole line sooner or later.

Table: Arguments of verse.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many steps later. A number below 0 is sooner. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.tap

```text
verse.tap [at=NUMBER]
```

Taps in time with the words. The lesson measures how early or late the tap was.

Table: Arguments of verse.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | The place of the tap in steps. Without it, the place that is heard now. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.use

```text
verse.use id=TEXT
```

Changes the lesson to another line of words.

Table: Arguments of verse.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the line on the shelf, such as `words/iran/ramal`. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## verse.weigh

```text
verse.weigh syllable=WHOLE [to=WHOLE] [track=WHOLE]
```

Makes a syllable short or long. A long syllable lasts as long as two short ones.

Table: Arguments of verse.weigh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syllable` | whole number | Yes |  |  | The syllable, counted from 0. |
| `to` | whole number | No |  |  | 1 for short, 2 for long, 3 for overlong in a line that has them. Without it, the syllable changes. |
| `track` | whole number | No |  |  | The singer, counted from 0. Without it, the first. |

Needs: an open lesson on words and singing.

This command has no example here. It works only inside a lesson on words, which needs the screen.

See also: [Music of the world](../theory.md).

## Related topics

- [Music of the world](../theory.md)
