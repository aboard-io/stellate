# Sung note commands

<!-- reference -->

These commands find the notes in a recording of one voice, and move them, put them in tune and shape them. The recording itself never changes: a clip keeps the notes and what was done to them.

Give the notes in `notes`, as a list of numbers counted from 0, or as `all`. Without it, a command takes the notes that `sung.select` chose. `sung.snap`, `sung.set`, `sung.quantise`, `sung.notes` and `sung.match` take every note that the clip plays when none is chosen.

A pitch is a key number and can have a fraction, so 57.23 is A3 and 23 cents. A place in time is in sixteenths from the start of the song. Each command is one step of undo.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sung.find`](#sung-find) | Finds the notes in a recording. |
| [`sung.harmony`](#sung-harmony) | Copies the clip to a new track and moves its notes by steps of the scale. |
| [`sung.join`](#sung-join) | Joins notes that are beside each other into one. |
| [`sung.match`](#sung-match) | Moves each sung note to the note that another track plays at that time. |
| [`sung.move`](#sung-move) | Moves notes up or down, or to a pitch. |
| [`sung.notes`](#sung-notes) | Writes the sung notes as notes of a pattern on another track. |
| [`sung.quantise`](#sung-quantise) | Moves the starts of notes to the grid. |
| [`sung.remove`](#sung-remove) | Takes notes out of the list. |
| [`sung.reset`](#sung-reset) | Restores the original pitch, timing, loudness and voice settings. |
| [`sung.select`](#sung-select) | Chooses notes for the commands that follow. |
| [`sung.set`](#sung-set) | Sets how much of a note's own movement stays, its level and the size of the throat. |
| [`sung.snap`](#sung-snap) | Puts notes on the nearest right pitch, all the way or a part of it. |
| [`sung.split`](#sung-split) | Cuts a note in two. |
| [`sung.stop`](#sung-stop) | Stops the listening. |
| [`sung.time`](#sung-time) | Moves notes in time, or one end of a note. |

## sung.find

```text
sung.find [track=WHOLE] [clip=WHOLE]
```

Finds the notes in a recording. A new listen replaces the notes and their edits in the part it hears.

Table: Arguments of sung.find

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |

Needs: a clip whose recording is here. Changes: the notes of the clip.

Errors: It ends with a sentence when the recording sounds like chords, when it finds no notes, and when this version cannot listen.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.stop`](cmd-sung.md#sung-stop), [`sung.snap`](cmd-sung.md#sung-snap).

## sung.harmony

```text
sung.harmony [track=WHOLE] [clip=WHOLE] [by=WHOLE] [name=TEXT]
```

Copies the clip to a new track and moves its notes by steps of the scale.

Table: Arguments of sung.harmony

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `by` | whole number | No |  |  | How far, in steps of the scale. 2 is a third above, and less than 0 is below. |
| `name` | string | No |  |  | The name of the new track. |

Needs: a clip whose notes were found. Changes: the list of tracks.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.match`](cmd-sung.md#sung-match).

## sung.join

```text
sung.join [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT]
```

Joins notes that are beside each other into one.

Table: Arguments of sung.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |

Needs: a clip whose notes were found, and a chosen note. Changes: the list of notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.split`](cmd-sung.md#sung-split).

## sung.match

```text
sung.match [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] from=WHOLE [octave=TRUE] [was=LIST]
```

Moves each sung note to the note that another track plays at that time.

Table: Arguments of sung.match

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `from` | whole number | Yes |  |  | The track to follow, counted from 0. |
| `octave` | true or false | No |  |  | Goes to the nearest octave of the other note. |
| `was` | list | No |  |  | The notes as they were when a drag began, so that going back and forth loses nothing. A script leaves it out. |

Needs: a clip whose notes were found, and a track with notes. Changes: the pitches of the notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.notes`](cmd-sung.md#sung-notes), [`sung.harmony`](cmd-sung.md#sung-harmony).

## sung.move

```text
sung.move [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [by=NUMBER] [cents=NUMBER] [steps=WHOLE] [to=NUMBER] [snap=TEXT] [was=LIST]
```

Moves notes up or down, or to a pitch.

Table: Arguments of sung.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `by` | number | No |  |  | How far, in semitones. Less than 0 is down. |
| `cents` | number | No |  |  | How far, in cents. |
| `steps` | whole number | No |  |  | How far, in steps of the scale. |
| `to` | number | No |  |  | The pitch, as a key number that can have a fraction. |
| `snap` | string | No |  |  | What to land on: `key`, `scale` or `semitone`. Without it, the exact place. |
| `was` | list | No |  |  | The notes as they were when a drag began, so that going back and forth loses nothing. A script leaves it out. |

Needs: a clip whose notes were found, and a chosen note. Changes: the pitches of the notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.snap`](cmd-sung.md#sung-snap), [`sung.time`](cmd-sung.md#sung-time).

## sung.notes

```text
sung.notes [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [to=WHOLE] [name=TEXT]
```

Writes the sung notes as notes of a pattern on another track.

Table: Arguments of sung.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `to` | whole number | No |  |  | The track that gets the notes, counted from 0. Without it, a new one. |
| `name` | string | No |  |  | The name of the new track. |

Needs: a clip whose notes were found. Changes: a pattern of the other track, which is new without `to`.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.match`](cmd-sung.md#sung-match), [`sung.harmony`](cmd-sung.md#sung-harmony).

## sung.quantise

```text
sung.quantise [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [grid=NUMBER] [amount=NUMBER]
```

Moves the starts of notes to the grid.

Table: Arguments of sung.quantise

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `grid` | number | No |  |  | The grid, in sixteenths. Without it, 2. |
| `amount` | number | No |  |  | How far to go, in percent. |

Needs: a clip whose notes were found. Changes: the start and the end of the notes.

Errors: It is refused on a clip that plays backwards.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.time`](cmd-sung.md#sung-time).

## sung.remove

```text
sung.remove [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT]
```

Takes notes out of the list. Their sound stays, as it was sung.

Table: Arguments of sung.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |

Needs: a clip whose notes were found, and a chosen note. Changes: the list of notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.find`](cmd-sung.md#sung-find), [`sung.reset`](cmd-sung.md#sung-reset).

## sung.reset

```text
sung.reset [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT]
```

Restores the original pitch, timing, loudness and voice settings.

Table: Arguments of sung.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |

Needs: chosen notes, a list of notes or `notes=all`. Changes: only the chosen notes, or every note the clip plays with `notes=all`.

> **Note:** A cut, join or removal stays. Use Undo to take it back.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.snap`](cmd-sung.md#sung-snap).

## sung.select

```text
sung.select [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT]
```

Chooses notes for the commands that follow. An empty list chooses none.

Table: Arguments of sung.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |

Needs: a clip whose notes were found.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.move`](cmd-sung.md#sung-move), [`sung.set`](cmd-sung.md#sung-set).

## sung.set

```text
sung.set [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [drift=NUMBER] [vibrato=NUMBER] [bend=NUMBER] [gain=NUMBER] [throat=NUMBER]
```

Sets how much of a note's own movement stays, its level and the size of the throat.

Table: Arguments of sung.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `drift` | number | No |  |  | How much of the slow wander stays, in percent. |
| `vibrato` | number | No |  |  | How much of the vibrato stays, in percent. 200 is twice as much. |
| `bend` | number | No |  |  | How much of the slide in from the note before stays, in percent. |
| `gain` | number | No |  |  | The level, in decibels. |
| `throat` | number | No |  |  | The size of the throat, in semitones. Less than 0 is a larger one. |

Needs: a clip whose notes were found. Changes: the settings of the notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.snap`](cmd-sung.md#sung-snap).

## sung.snap

```text
sung.snap [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [to=TEXT] [key=WHOLE] [scale=TEXT] [amount=NUMBER] [drift=NUMBER] [was=LIST]
```

Puts notes on the nearest right pitch, all the way or a part of it.

Table: Arguments of sung.snap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `to` | string | No |  |  | What is right: `key`, `scale` or `semitone`. Without it, the key and the scale of the song. |
| `key` | whole number | No |  |  | The key, 0 to 11 from C. Without it, the key of the song. |
| `scale` | string | No |  |  | The scale, by its name. Without it, the scale of the song. |
| `amount` | number | No |  |  | How far to go, in percent. 100 is exactly in tune. |
| `drift` | number | No |  |  | How much of the slow wander stays, in percent. |
| `was` | list | No |  |  | The notes as they were when a drag began, so that going back and forth loses nothing. A script leaves it out. |

Needs: a clip whose notes were found. Changes: the pitches of the notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.move`](cmd-sung.md#sung-move), [`sung.reset`](cmd-sung.md#sung-reset).

## sung.split

```text
sung.split [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [at=NUMBER]
```

Cuts a note in two. Each part finds its own pitch.

Table: Arguments of sung.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `at` | number | No |  |  | Where to cut, in sixteenths from the start of the song. Without it, the middle. |

Needs: a clip whose notes were found, and a chosen note. Changes: the list of notes.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.join`](cmd-sung.md#sung-join).

## sung.stop

```text
sung.stop [track=WHOLE] [clip=WHOLE]
```

Stops the listening. The clip stays as it was.

Table: Arguments of sung.stop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.find`](cmd-sung.md#sung-find).

## sung.time

```text
sung.time [track=WHOLE] [clip=WHOLE] [notes=LIST|TEXT] [start=NUMBER] [end=NUMBER] [by=NUMBER] [was=LIST]
```

Moves notes in time, or one end of a note.

Table: Arguments of sung.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the command acts on the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `notes` | list or string | No |  |  | The notes, as a list of numbers counted from 0, or `all`. Without it, the chosen notes. |
| `start` | number | No |  |  | Where the note starts, in sixteenths from the start of the song. |
| `end` | number | No |  |  | Where the note ends, in sixteenths from the start of the song. |
| `by` | number | No |  |  | How far to move the notes, in sixteenths. |
| `was` | list | No |  |  | The notes as they were when a drag began, so that going back and forth loses nothing. A script leaves it out. |

Needs: a clip whose notes were found, and a chosen note. Changes: the start and the end of the notes.

> **Note:** A note stops at the note beside it.

This command has no example here. It needs a recording of a voice, and a script in the manual has none.

See also: [`sung.quantise`](cmd-sung.md#sung-quantise).

## Related topics

- [Putting a voice in tune](../sung-notes.md)
- [Recording audio](../recording.md)
