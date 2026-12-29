# Selection commands

<!-- reference -->

These commands choose notes in the pattern shown now and change the chosen notes together. The commands that start with `sub` divide part of a pattern into versions that take turns.

The commands act on the current pattern of the selected track. Choose notes with `sel.set` or `sel.all`, and then change them. The selection is part of the editor and not of the song, and choosing another pattern leaves it behind. Notes are counted from 0, in the order of the pattern's list.

A command that needs a selection answers `SELECT SOME NOTES FIRST` when there is none.

A SUB is a box in a pattern, some steps wide and some rows high. It has versions of the notes inside it, A, B, C and so on, and each time the pattern plays, the next version sounds. Version A is the notes that were there. The version that is shown is the one you edit. Boxes and versions are counted from 0. A pattern holds up to 8 boxes, and a box up to 16 versions.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sel.all`](#sel-all) | Selects every note of the pattern. |
| [`sel.arp`](#sel-arp) | Plays the selected notes one after another in place of together. |
| [`sel.chord`](#sel-chord) | Makes a chord of each selected note, with the notes that the scale of the song has over it. |
| [`sel.copy`](#sel-copy) | Copies the selected notes, so that `sel.paste` can add them in another place. |
| [`sel.copyTo`](#sel-copyto) | Copies the selected notes to a place some steps and rows away, and selects the copies. |
| [`sel.cut`](#sel-cut) | Copies the selected notes and removes them from the pattern. |
| [`sel.duplicate`](#sel-duplicate) | Repeats the selected notes after themselves and selects the copies. |
| [`sel.field`](#sel-field) | Sets one field of each selected note to the same value. |
| [`sel.flip`](#sel-flip) | Turns the selected notes upside down: the highest becomes the lowest and the lowest the highest. |
| [`sel.humanize`](#sel-humanize) | Moves each selected note a little off its step and changes its velocity a little, as a player would. |
| [`sel.join`](#sel-join) | Joins selected notes on the same key that touch or overlap into one long note, and clears the selection. |
| [`sel.legato`](#sel-legato) | Holds each selected note until the next selected note starts. |
| [`sel.length`](#sel-length) | Makes the selected notes longer or shorter, and leaves their starts where they are. |
| [`sel.louder`](#sel-louder) | Makes every selected note louder or softer by the same amount. |
| [`sel.move`](#sel-move) | Moves the selected notes in time, in pitch, or both. |
| [`sel.none`](#sel-none) | Clears the selection. |
| [`sel.nudge`](#sel-nudge) | Moves the selected notes as the arrow keys do. |
| [`sel.paste`](#sel-paste) | Adds the copied notes at the step `at` and selects them. |
| [`sel.quantize`](#sel-quantize) | Puts each selected note exactly on its step, and makes its length a whole number of steps. |
| [`sel.remove`](#sel-remove) | Removes the selected notes. |
| [`sel.repeat`](#sel-repeat) | Plays each selected note again and again. |
| [`sel.reverse`](#sel-reverse) | Reverses the order of the selected notes in time. |
| [`sel.set`](#sel-set) | Selects notes by their place in the pattern's list, in place of the notes that were selected. |
| [`sel.slide`](#sel-slide) | Holds each selected note until the next one starts, and glides into it. |
| [`sel.split`](#sel-split) | Divides each selected note into two notes of half the length, and clears the selection. |
| [`sel.stretch`](#sel-stretch) | Makes the selected notes longer or shorter by part of a step, off the grid. |
| [`sel.strum`](#sel-strum) | Starts the notes of each selected chord a little after one another, as a hand plays strings. |
| [`sel.time`](#sel-time) | Brings the selected notes closer together or further apart in time. |
| [`sel.toggle`](#sel-toggle) | Adds one note to the selection, or takes it out if it was selected. |
| [`sel.velocity`](#sel-velocity) | Sets the velocity of the selected notes: how hard they are played. |
| [`sub.add`](#sub-add) | Makes a SUB from a box of steps and rows. |
| [`sub.addVar`](#sub-addvar) | Adds an empty version after the one that is shown, and shows it. |
| [`sub.dissolve`](#sub-dissolve) | Removes a SUB and keeps the version that is shown as ordinary notes. |
| [`sub.duplicateVar`](#sub-duplicatevar) | Copies the version that is shown, puts the copy after it and shows the copy. |
| [`sub.group`](#sub-group) | Puts notes of a SUB in a group, or changes how a group picks. |
| [`sub.life`](#sub-life) | Sets how a LIFE SUB grows and how its cells become notes. |
| [`sub.line`](#sub-line) | Draws a line from one note of a SUB to another. |
| [`sub.move`](#sub-move) | Moves the box of a SUB. |
| [`sub.moveVar`](#sub-movevar) | Moves a version to another place in the order in which the versions play. |
| [`sub.mutate`](#sub-mutate) | Changes a few of the notes of the version of a SUB that is shown: some move to a near note of the scale, and some play softer or louder. |
| [`sub.pick`](#sub-pick) | Chooses the SUB whose versions the note editor shows. |
| [`sub.removeVar`](#sub-removevar) | Deletes a version of a SUB. |
| [`sub.rep`](#sub-rep) | Sets how many times a version plays before the next one takes its turn. |
| [`sub.resize`](#sub-resize) | Changes the steps and rows that a SUB covers. |
| [`sub.show`](#sub-show) | Shows a version of a SUB in the pattern, so that you can hear and edit it. |
| [`sub.type`](#sub-type) | Changes what makes the notes of a SUB. |
| [`sub.ungroup`](#sub-ungroup) | Takes a group of a SUB apart. |
| [`sub.unline`](#sub-unline) | Takes away the line between two notes of a SUB, or every line to a note. |

## sel.all

```text
sel.all
```

Selects every note of the pattern.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.all
sel.velocity velocity=70
```

```result
song.tracks[2].patterns[0].notes[0].v: was 100, now 70
song.tracks[2].patterns[0].notes[1].v: was 100, now 70
song.tracks[2].patterns[0].notes[2].v: was 100, now 70
song.tracks[2].patterns[0].notes[3].v: was 100, now 70
```

See also: [`sel.none`](cmd-select.md#sel-none), [`sel.set`](cmd-select.md#sel-set), [`sel.toggle`](cmd-select.md#sel-toggle).

## sel.arp

```text
sel.arp every=NUMBER [octaves=WHOLE] [seed=WHOLE] [to=TEXT] [way=TEXT] [heardAt=NUMBER]
```

Plays the selected notes one after another in place of together. One note alone takes the chord that the song has there.

Table: Arguments of sel.arp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `every` | number | Yes |  |  | How far apart the notes start, in steps: 1 is a sixteenth note, 2 an eighth, and 0.5 a thirty-second. |
| `octaves` | whole number | No |  |  | How many octaves it goes through. |
| `seed` | whole number | No |  |  | A whole number that decides a random order. The same number gives the same order. |
| `to` | string | No |  |  | How far they go on: `NOTE`, the end of the chosen note, `BAR`, the end of its bar, or `PART`, the end of the pattern. |
| `way` | string | No |  |  | The order: `UP`, `DOWN`, `UP DOWN`, `PLAYED` or `RANDOM`. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8], [0, "E4", 8], [0, "G4", 8]]
sel.all
sel.arp every=1 way="UP DOWN"
```

```result
song.tracks[2].patterns[0].notes length: was 3, now 8
```

See also: [`note.arp`](cmd-pattern.md#note-arp), [`sel.repeat`](cmd-select.md#sel-repeat), [Notes and the note editor](../notes.md#the-menu-of-a-note).

## sel.chord

```text
sel.chord [shape=TEXT] [heardAt=NUMBER]
```

Makes a chord of each selected note, with the notes that the scale of the song has over it.

Table: Arguments of sel.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `shape` | string | No |  |  | The kind of chord, as in `roll.chord`. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8]]
sel.all
sel.chord shape="TRIAD"
```

```result
song.tracks[2].patterns[0].notes length: was 1, now 3
```

See also: [`note.chord`](cmd-pattern.md#note-chord), [`sel.strum`](cmd-select.md#sel-strum).

## sel.copy

```text
sel.copy [heardAt=NUMBER]
```

Copies the selected notes, so that `sel.paste` can add them in another place. The pattern does not change.

Table: Arguments of sel.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[0, 1]
sel.copy
```

The song does not change.

See also: [`sel.paste`](cmd-select.md#sel-paste), [`sel.cut`](cmd-select.md#sel-cut), [`sel.duplicate`](cmd-select.md#sel-duplicate).

## sel.copyTo

```text
sel.copyTo up=WHOLE later=NUMBER [exact=TRUE] [heardAt=NUMBER]
```

Copies the selected notes to a place some steps and rows away, and selects the copies. The notes that were selected stay where they are.

Table: Arguments of sel.copyTo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `up` | whole number | Yes |  |  | The number of semitones, or of pads on a drum track. A negative number moves the notes down. With `track.snap` on, a note goes on to the next note of the scale. |
| `later` | number | Yes |  |  | The number of steps. A negative number moves the notes earlier. The notes stop at the ends of the pattern. |
| `exact` | true or false | No |  |  | `true` moves by semitones and ignores the scale. Without it, with `track.snap` on, a note goes on to the next note of the scale. |
| `heardAt` | number | No |  |  |  |

Needs: selected notes. Changes: the notes of the pattern; the copies are selected.

Errors: `sel.copyTo REFUSED` when no note is selected.

> **Note:** A copy that would start past the end of the pattern is not made.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2], [8, "G4", 2]]
sel.all
sel.copyTo later=16 up=0
say len(song.tracks[2].patterns[0].notes)
```

```result
3
```

See also: [`sel.move`](cmd-select.md#sel-move), [`sel.duplicate`](cmd-select.md#sel-duplicate).

## sel.cut

```text
sel.cut [heardAt=NUMBER]
```

Copies the selected notes and removes them from the pattern.

Table: Arguments of sel.cut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[2, 3]
sel.cut
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 2
```

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.paste`](cmd-select.md#sel-paste), [`sel.remove`](cmd-select.md#sel-remove).

## sel.duplicate

```text
sel.duplicate
```

Repeats the selected notes after themselves and selects the copies. Copies that start past the end of the pattern are left out.

```spl alone
track.select track=1
note.add notes=[[0, "C2", 2], [2, "C3", 2]]
sel.all
sel.duplicate
```

```result
song.tracks[1].patterns[0].notes length: was 2, now 4
```

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.paste`](cmd-select.md#sel-paste), [`pattern.length`](cmd-pattern.md#pattern-length).

## sel.field

```text
sel.field field=TEXT value=WHOLE
```

Sets one field of each selected note to the same value.

Table: Arguments of sel.field

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes | v, p, c, r, g, a, rv, f |  | The field: `"v"` velocity, `"p"` chance, `"c"` condition, `"r"` number of strikes, `"g"` slide, `"a"` accent, `"rv"` release velocity, or `"f"` a flam. |
| `value` | whole number | Yes |  |  | The value: `v` 1 to 127, `p` 0 to 100, `r` 1 to 8, `g` and `a` 0 or 1, `rv` 0 to 127, `f` 0 to 60 milliseconds between the two strokes. For `c`, 0 always plays, 1 to 3 play one time in 2, 3 or 4, 4 plays in a fill and 5 outside a fill. |

> **Note:** A value out of range changes nothing, except for `rv` and `f`, which stop at the end of their range.

```spl alone
track.select track=1
phrase.put text="c2 eb g c3"
sel.set notes=[1, 3]
sel.field field="p" value=50
```

```result
song.tracks[1].patterns[0].notes[1].p: was 100, now 50
song.tracks[1].patterns[0].notes[3].p: was 100, now 50
```

See also: [`sel.velocity`](cmd-select.md#sel-velocity), [`note.add`](cmd-pattern.md#note-add), [Notes and the note editor](../notes.md#setting-how-a-note-is-played).

## sel.flip

```text
sel.flip [heardAt=NUMBER]
```

Turns the selected notes upside down: the highest becomes the lowest and the lowest the highest. With `track.snap` on, the notes stay in the scale.

Table: Arguments of sel.flip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
phrase.put text="c4 eb g c5"
sel.all
sel.flip
```

```result
song.tracks[2].patterns[0].notes[0].n: was 60, now 72
song.tracks[2].patterns[0].notes[1].n: was 63, now 68
song.tracks[2].patterns[0].notes[2].n: was 67, now 65
song.tracks[2].patterns[0].notes[3].n: was 72, now 60
```

See also: [`sel.reverse`](cmd-select.md#sel-reverse), [`phrase.move`](cmd-pattern.md#phrase-move).

## sel.humanize

```text
sel.humanize [amount=WHOLE] [seed=WHOLE]
```

Moves each selected note a little off its step and changes its velocity a little, as a player would.

Table: Arguments of sel.humanize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `amount` | whole number | No | 0 to 50 |  | How far a note may drift, 0 to 50. It is the largest shift in hundredths of a step, and the velocity changes by half as much. The default is 28. |
| `seed` | whole number | No |  |  | A number that decides the outcome: the same number gives the same result. The default is 1. |

Needs: selected notes. Changes: the offset and velocity of the selected notes.

Errors: `sel.humanize REFUSED` when no note is selected.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2], [8, "G4", 2]]
sel.all
sel.humanize amount=20 seed=7
say song.tracks[2].patterns[0].notes[1].o
```

```result
-13
```

See also: [`sel.quantize`](cmd-select.md#sel-quantize), [`sel.velocity`](cmd-select.md#sel-velocity).

## sel.join

```text
sel.join [heardAt=NUMBER]
```

Joins selected notes on the same key that touch or overlap into one long note, and clears the selection.

Table: Arguments of sel.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

Needs: two or more selected notes on a melodic track.

```spl alone
track.select track=2
phrase.put text="c4 c4 g bb"
sel.all
sel.join
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 3
```

See also: [`sel.split`](cmd-select.md#sel-split), [`sel.length`](cmd-select.md#sel-length).

## sel.legato

```text
sel.legato
```

Holds each selected note until the next selected note starts. The last one is held to the end of the pattern.

Needs: selected notes, on a track that is not DRUMS. Changes: the lengths of the selected notes.

Errors: `sel.legato REFUSED` on a drum track, or when no note is selected.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2], [8, "G4", 2]]
sel.all
sel.legato
say song.tracks[2].patterns[0].notes[0].l
```

```result
4
```

See also: [`sel.length`](cmd-select.md#sel-length), [`sel.stretch`](cmd-select.md#sel-stretch).

## sel.length

```text
sel.length longer=WHOLE
```

Makes the selected notes longer or shorter, and leaves their starts where they are.

Table: Arguments of sel.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `longer` | whole number | Yes |  |  | The number of steps to add. A negative number makes the notes shorter, down to 1 step. |

Errors: `DRUM HITS HAVE NO LENGTH` on a drum track.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.all
sel.length longer=-2
```

```result
song.tracks[2].patterns[0].notes[0].l: was 4, now 2
song.tracks[2].patterns[0].notes[1].l: was 4, now 2
song.tracks[2].patterns[0].notes[2].l: was 4, now 2
song.tracks[2].patterns[0].notes[3].l: was 4, now 2
```

See also: [`sel.join`](cmd-select.md#sel-join), [`sel.split`](cmd-select.md#sel-split), [`note.edit`](cmd-pattern.md#note-edit).

## sel.louder

```text
sel.louder by=WHOLE
```

Makes every selected note louder or softer by the same amount.

Table: Arguments of sel.louder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | What is added to the velocity. A negative number makes the notes softer. |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8]]
sel.all
sel.louder by=-20
```

```result
song.tracks[2].patterns[0].notes[0].v: was 100, now 80
```

See also: [`sel.velocity`](cmd-select.md#sel-velocity).

## sel.move

```text
sel.move up=WHOLE later=NUMBER [exact=TRUE] [wrap=TRUE] [heardAt=NUMBER]
```

Moves the selected notes in time, in pitch, or both. They keep their distances from each other in time.

Table: Arguments of sel.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `up` | whole number | Yes |  |  | The number of semitones, or of pads on a drum track. A negative number moves the notes down. With `track.snap` on, a note goes on to the next note of the scale. |
| `later` | number | Yes |  |  | The number of steps. A negative number moves the notes earlier. The notes stop at the ends of the pattern. |
| `exact` | true or false | No |  |  | `true` moves by semitones and ignores the scale. Without it, with `track.snap` on, a note goes on to the next note of the scale. |
| `wrap` | true or false | No |  |  | `true` brings what goes past one end of the pattern in at the other end. Without it, the notes stop at the ends. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2]]
sel.all
sel.move later=2 up=12
```

```result
song.tracks[2].patterns[0].notes[0].s: was 0, now 2
song.tracks[2].patterns[0].notes[0].n: was 60, now 72
song.tracks[2].patterns[0].notes[1].s: was 4, now 6
song.tracks[2].patterns[0].notes[1].n: was 63, now 75
```

See also: [`sel.nudge`](cmd-select.md#sel-nudge), [`note.edit`](cmd-pattern.md#note-edit), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## sel.none

```text
sel.none
```

Clears the selection. The notes stay in the pattern.

Errors: `NO NOTES ARE SELECTED` when there is no selection.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.all
sel.none
```

The song does not change.

See also: [`sel.all`](cmd-select.md#sel-all), [`sel.set`](cmd-select.md#sel-set).

## sel.nudge

```text
sel.nudge [up=WHOLE] [later=NUMBER] [exact=TRUE] [wrap=TRUE] [heardAt=NUMBER]
```

Moves the selected notes as the arrow keys do. It does the work of `sel.move`, and either distance can be left out.

Table: Arguments of sel.nudge

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `up` | whole number | No |  |  | The number of semitones, or of pads on a drum track. A negative number moves the notes down. With `track.snap` on, a note goes on to the next note of the scale. |
| `later` | number | No |  |  | The number of steps. A negative number moves the notes earlier. The notes stop at the ends of the pattern. |
| `exact` | true or false | No |  |  | `true` moves by semitones and ignores the scale. Without it, with `track.snap` on, a note goes on to the next note of the scale. |
| `wrap` | true or false | No |  |  | `true` brings what goes past one end of the pattern in at the other end. Without it, the notes stop at the ends. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[0]
sel.nudge later=1
```

```result
song.tracks[2].patterns[0].notes[0].s: was 0, now 1
```

See also: [`sel.move`](cmd-select.md#sel-move), [`track.snap`](cmd-track.md#track-snap).

## sel.paste

```text
sel.paste [at=NUMBER] [heardAt=NUMBER]
```

Adds the copied notes at the step `at` and selects them. Without `at`, they go after the selected notes, or at the playhead while the song plays. With no selection and the song stopped, they start at step 0.

Table: Arguments of sel.paste

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | The step where the first copied note goes, counted from 0. |
| `heardAt` | number | No |  |  |  |

Errors: `COPY SOME NOTES FIRST` when nothing was copied. `NO ROOM AFTER THE SELECTION` when they do not fit: clear the selection with `sel.none`. Drum hits paste only into a drum track, and notes only into a melodic one.

```spl alone
track.select track=2
phrase.put text="[c4 eb g c5]"
sel.all
sel.copy
pattern.new
sel.paste
```

```result
song.tracks[2].patterns[1].notes length: was 0, now 4
```

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.cut`](cmd-select.md#sel-cut), [`sel.duplicate`](cmd-select.md#sel-duplicate).

## sel.quantize

```text
sel.quantize [grid=NUMBER] [amount=WHOLE] [heardAt=NUMBER]
```

Puts each selected note exactly on its step, and makes its length a whole number of steps.

Table: Arguments of sel.quantize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `grid` | number | No |  |  | How far apart the places are. |
| `amount` | whole number | No |  |  | How far a note may drift. |
| `heardAt` | number | No |  |  |  |

Changes: the fields `o` and `l` of the notes.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 3.6, {o: 20}], [8, "D#4", 4.2, {o: -12}]]
sel.all
sel.quantize
```

```result
song.tracks[2].patterns[0].notes[0].l: was 3.6, now 4
song.tracks[2].patterns[0].notes[0].o: was 20, now 0
song.tracks[2].patterns[0].notes[1].l: was 4.2, now 4
song.tracks[2].patterns[0].notes[1].o: was -12, now 0
```

See also: [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`track.human`](cmd-track.md#track-human).

## sel.remove

```text
sel.remove
```

Removes the selected notes.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[3]
sel.remove
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 3
```

See also: [`sel.cut`](cmd-select.md#sel-cut), [`note.remove`](cmd-pattern.md#note-remove), [`pattern.clear`](cmd-pattern.md#pattern-clear).

## sel.repeat

```text
sel.repeat every=NUMBER [to=TEXT] [shape=TEXT] [heardAt=NUMBER]
```

Plays each selected note again and again.

Table: Arguments of sel.repeat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `every` | number | Yes |  |  | How far apart the notes start, in steps: 1 is a sixteenth note, 2 an eighth, and 0.5 a thirty-second. |
| `to` | string | No |  |  | How far they go on: `NOTE`, the end of the chosen note, `BAR`, the end of its bar, or `PART`, the end of the pattern. |
| `shape` | string | No |  |  | The velocity from the first to the last: `LEVEL`, `RISING` or `FALLING`. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8]]
sel.all
sel.repeat every=2 to="NOTE" shape="RISING"
```

```result
song.tracks[2].patterns[0].notes length: was 1, now 4
```

See also: [`sel.arp`](cmd-select.md#sel-arp), [`note.edit`](cmd-pattern.md#note-edit), [Notes and the note editor](../notes.md#the-menu-of-a-note).

## sel.reverse

```text
sel.reverse [heardAt=NUMBER]
```

Reverses the order of the selected notes in time. Each one keeps its key and its length.

Table: Arguments of sel.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.all
sel.reverse
```

```result
song.tracks[2].patterns[0].notes[0].s: was 0, now 12
song.tracks[2].patterns[0].notes[1].s: was 4, now 8
song.tracks[2].patterns[0].notes[2].s: was 8, now 4
song.tracks[2].patterns[0].notes[3].s: was 12, now 0
```

See also: [`sel.flip`](cmd-select.md#sel-flip), [`phrase.move`](cmd-pattern.md#phrase-move).

## sel.set

```text
sel.set [add=TRUE] notes=LIST
```

Selects notes by their place in the pattern's list, in place of the notes that were selected.

Table: Arguments of sel.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `add` | true or false | No |  |  | `true` keeps the notes that were selected and adds these. Without it, only these are selected. |
| `notes` | list | Yes |  |  | The notes: a list of numbers, counted from 0. An empty list clears the selection, and a number with no note is left out. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[0, 2]
sel.velocity velocity=120
```

```result
song.tracks[2].patterns[0].notes[0].v: was 100, now 120
song.tracks[2].patterns[0].notes[2].v: was 100, now 120
```

See also: [`sel.all`](cmd-select.md#sel-all), [`sel.toggle`](cmd-select.md#sel-toggle), [`sel.none`](cmd-select.md#sel-none).

## sel.slide

```text
sel.slide [heardAt=NUMBER]
```

Holds each selected note until the next one starts, and glides into it. Run it again to take the slide off.

Table: Arguments of sel.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "G4", 4]]
sel.all
sel.slide
```

```result
song.tracks[2].patterns[0].notes[0].l: was 2, now 4
song.tracks[2].patterns[0].notes[1].g: was 0, now 1
```

See also: [`step.slide`](cmd-pattern.md#step-slide), [`sel.legato`](cmd-select.md#sel-legato).

## sel.split

```text
sel.split [heardAt=NUMBER]
```

Divides each selected note into two notes of half the length, and clears the selection. A note shorter than 2 steps stays as it is.

Table: Arguments of sel.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `heardAt` | number | No |  |  |  |

Needs: a melodic track.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[3]
sel.split
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 5
```

See also: [`sel.join`](cmd-select.md#sel-join), [`sel.length`](cmd-select.md#sel-length).

## sel.stretch

```text
sel.stretch longer=NUMBER
```

Makes the selected notes longer or shorter by part of a step, off the grid.

Table: Arguments of sel.stretch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `longer` | number | Yes |  |  | How much longer, in steps. A negative number makes them shorter. A note stays 0.1 step long at least. |

Needs: selected notes, on a track that is not DRUMS. Changes: the lengths of the selected notes.

Errors: `sel.stretch REFUSED` on a drum track, or when no note is selected.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2], [8, "G4", 2]]
sel.all
sel.stretch longer=0.5
say song.tracks[2].patterns[0].notes[0].l
```

```result
2.5
```

See also: [`sel.length`](cmd-select.md#sel-length), [`sel.legato`](cmd-select.md#sel-legato).

## sel.strum

```text
sel.strum by=WHOLE [heardAt=NUMBER]
```

Starts the notes of each selected chord a little after one another, as a hand plays strings.

Table: Arguments of sel.strum

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The time between two notes, in hundredths of a step. Above 0 the lowest note is first, and below 0 the highest. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8], [0, "E4", 8], [0, "G4", 8]]
sel.all
sel.strum by=15
```

```result
song.tracks[2].patterns[0].notes[1].l: was 8, now 7.85
song.tracks[2].patterns[0].notes[1].o: was 0, now 15
song.tracks[2].patterns[0].notes[2].l: was 8, now 7.7
song.tracks[2].patterns[0].notes[2].o: was 0, now 30
```

See also: [`sel.chord`](cmd-select.md#sel-chord), [`sel.nudge`](cmd-select.md#sel-nudge).

## sel.time

```text
sel.time by=NUMBER [from=WHOLE] [heardAt=NUMBER]
```

Brings the selected notes closer together or further apart in time. Their lengths change in the same way.

Table: Arguments of sel.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | number | Yes | above 0 to 8 |  | How many times as long: 0.5 brings the notes twice as close, and 2 puts them twice as far apart. |
| `from` | whole number | No |  |  | The step that stays where it is. Without it, the first selected note. |
| `heardAt` | number | No |  |  |  |

Needs: selected notes. Changes: the steps and lengths of the selected notes.

Errors: `sel.time REFUSED` when no note is selected, or `by` is 0 or more than 8.

> **Note:** Steps are rounded to whole ones, and a note stays inside the pattern.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 2], [4, "D#4", 2], [8, "G4", 2]]
sel.all
sel.time by=2
say song.tracks[2].patterns[0].notes[2].s
```

```result
15
```

See also: [`sel.move`](cmd-select.md#sel-move), [`sel.stretch`](cmd-select.md#sel-stretch).

## sel.toggle

```text
sel.toggle note=WHOLE
```

Adds one note to the selection, or takes it out if it was selected.

Table: Arguments of sel.toggle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.all
sel.toggle note=0
sel.remove
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 1
```

See also: [`sel.set`](cmd-select.md#sel-set), [`sel.all`](cmd-select.md#sel-all).

## sel.velocity

```text
sel.velocity velocity=WHOLE
```

Sets the velocity of the selected notes: how hard they are played.

Table: Arguments of sel.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `velocity` | whole number | Yes | 1 to 127 |  | The velocity. A number out of range becomes the nearest end of the range. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sel.set notes=[1, 3]
sel.velocity velocity=60
```

```result
song.tracks[2].patterns[0].notes[1].v: was 100, now 60
song.tracks[2].patterns[0].notes[3].v: was 100, now 60
```

See also: [`sel.field`](cmd-select.md#sel-field), [`step.velocity`](cmd-pattern.md#step-velocity).

## sub.add

```text
sub.add high=WHOLE length=WHOLE low=WHOLE step=WHOLE
```

Makes a SUB from a box of steps and rows. The notes inside the box become version A.

Table: Arguments of sub.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `high` | whole number | Yes |  |  | The highest row of the box, which is inside it. Use 0 and 127 for every row. |
| `length` | whole number | Yes |  |  | The width of the box in steps, 1 or more. It ends inside the pattern. |
| `low` | whole number | Yes |  |  | The lowest row of the box: a key, or a pad on a drum track. |
| `step` | whole number | Yes |  |  | The first step of the box, counted from 0. |

Errors: `sub.add REFUSED` when the box goes past the pattern, covers part of another SUB, or the pattern has 8 of them.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
```

```result
song.tracks[2].patterns[0].subs: added a list of 1
```

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.duplicateVar`](cmd-select.md#sub-duplicatevar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

## sub.addVar

```text
sub.addVar sub=WHOLE
```

Adds an empty version after the one that is shown, and shows it. The notes that you add inside the box then belong to it.

Table: Arguments of sub.addVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |

Needs: fewer than 16 versions in the SUB.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.addVar sub=0
note.add notes=[[12, "C5", 2], [14, "D5", 2]]
say song.tracks[2].patterns[0].notes[4].n
```

```result
74
```

See also: [`sub.duplicateVar`](cmd-select.md#sub-duplicatevar), [`sub.show`](cmd-select.md#sub-show), [`sub.rep`](cmd-select.md#sub-rep), [`sub.removeVar`](cmd-select.md#sub-removevar).

## sub.dissolve

```text
sub.dissolve sub=WHOLE [group=WHOLE]
```

Removes a SUB and keeps the version that is shown as ordinary notes. The other versions are lost. A LIFE SUB leaves one of its pictures.

Table: Arguments of sub.dissolve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `group` | whole number | No |  |  | The picture of a LIFE SUB to keep, counted from 0. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.dissolve sub=0
```

```result
song.tracks[2].patterns[0].subs: removed
```

See also: [`sub.add`](cmd-select.md#sub-add), [`sub.show`](cmd-select.md#sub-show).

## sub.duplicateVar

```text
sub.duplicateVar sub=WHOLE
```

Copies the version that is shown, puts the copy after it and shows the copy. Change the copy to make a small variation.

Table: Arguments of sub.duplicateVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |

Needs: fewer than 16 versions in the SUB.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.duplicateVar sub=0
```

```result
song.tracks[2].patterns[0].subs[0].sel: was 0, now 1
song.tracks[2].patterns[0].subs[0].vars length: was 1, now 2
```

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.show`](cmd-select.md#sub-show).

## sub.group

```text
sub.group sub=WHOLE [notes=LIST] [group=WHOLE] [how=TEXT] [count=WHOLE]
```

Puts notes of a SUB in a group, or changes how a group picks. Some of a group's notes play each time round.

Table: Arguments of sub.group

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `notes` | list | No |  |  | The notes in their order, each as `[step, key]`. Without it, the group keeps its notes. |
| `group` | whole number | No |  |  | The group, from 1. Without it, a free one. |
| `how` | string | No |  |  | RANDOM picks any of them, IN TURN one after another, SHUFFLE each once in a new order. |
| `count` | whole number | No |  |  | How many notes play each time. |

> **Note:** A note is in one group at most. With RANDOM, the chance of a note is its weight.

```spl alone
track.select track=2
note.add notes=[[0, "C4"], [4, "E4"], [8, "G4"]]
sub.add step=0 length=16 low=60 high=72
sub.group sub=0 notes=[[0, 60], [4, 64], [8, 67]] how="IN TURN"
```

```result
song.tracks[2].patterns[0].notes[0].group: added 1
song.tracks[2].patterns[0].notes[0].place: added 1
song.tracks[2].patterns[0].notes[1].group: added 1
song.tracks[2].patterns[0].notes[1].place: added 2
and 4 more changes
```

See also: [`sub.ungroup`](cmd-select.md#sub-ungroup), [`sub.line`](cmd-select.md#sub-line), [`sub.add`](cmd-select.md#sub-add).

## sub.life

```text
sub.life sub=WHOLE [rule=TEXT] [shape=TEXT] [cells=LIST] [seed=WHOLE] [fill=WHOLE] [wrap=WHOLE] [end=TEXT] [every=WHOLE] [step=WHOLE] [keys=TEXT] [most=WHOLE] [join=WHOLE] [velocity=WHOLE] [flat=WHOLE] [fresh=WHOLE]
```

Sets how a LIFE SUB grows and how its cells become notes. A SUB of another type becomes a LIFE SUB. The cells make a new picture each time the pattern comes round.

Table: Arguments of sub.life

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `rule` | string | No |  |  | A rule by its name, as `CONWAY`, or as text, as `B3/S23` or `W30`. |
| `shape` | string | No |  |  | A first picture by its name, as `glider`. |
| `cells` | list | No |  |  | The first picture: each cell is its column + 256 times its row, from the lowest. |
| `seed` | whole number | No |  |  | A number that gives a random first picture, 0 to 999999. |
| `fill` | whole number | No |  |  | How full a random picture is, in percent. |
| `wrap` | whole number | No |  |  | 1 joins the edges, 0 makes them walls. |
| `end` | string | No |  |  | What happens when the picture dies or settles: AGAIN, NEW or HOLD. |
| `every` | whole number | No |  |  | How many times round a picture lasts, 1 to 16. |
| `step` | whole number | No |  |  | The steps a cell takes, 1 to 16. |
| `keys` | string | No |  |  | SCALE, FIVE for five notes of it, or ALL. |
| `most` | whole number | No |  |  | The most notes at once, 1 to 16. |
| `join` | whole number | No |  |  | 1 makes one long note of cells side by side. |
| `velocity` | whole number | No |  |  | The velocity, 1 to 127. |
| `flat` | whole number | No |  |  | 1 makes older cells as loud as new ones. |
| `fresh` | whole number | No |  |  | 1 plays only the cells that are new in this picture. |

Errors: `sub.life REFUSED` when the rule or the shape is not known.

> **Note:** The pictures count from the start of the song, so every play and every export has the same notes.

```spl alone
track.select track=2
sub.add step=0 length=16 low=48 high=72
sub.life sub=0 rule="CONWAY" shape="glider" keys="FIVE"
```

```result
song.tracks[2].patterns[0].subs[0].life: added a map
song.tracks[2].patterns[0].subs[0].type: added "LIFE"
```

See also: [`sub.type`](cmd-select.md#sub-type), [`sub.dissolve`](cmd-select.md#sub-dissolve), [`sub.add`](cmd-select.md#sub-add).

## sub.line

```text
sub.line sub=WHOLE from=LIST to=LIST [when=TEXT] [then=TEXT]
```

Draws a line from one note of a SUB to another. The first note then decides whether the second plays.

Table: Arguments of sub.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `from` | list | Yes |  |  | The note that decides, as `[step, key]`. |
| `to` | list | Yes |  |  | The note it decides, as `[step, key]`. |
| `when` | string | No |  |  | PLAYS acts when the first note plays, RESTS when it does not. |
| `then` | string | No |  |  | PLAY makes the second note play, STOP keeps it silent. |

Changes: the second note's `lines`. A note that always played gets a chance of 0 with its first PLAY line, and waits for the line.

Errors: `sub.line REFUSED` when a note is not in the variant, or both are the same note.

> **Note:** A STOP line wins over every PLAY line. A line from a later note acts on the next time round.

```spl alone
track.select track=2
note.add notes=[[0, "C4", {p: 50}], [4, "E4"]]
sub.add step=0 length=16 low=60 high=72
sub.line sub=0 from=[0, 60] to=[4, 64]
```

```result
song.tracks[2].patterns[0].notes[0].id: added 1
song.tracks[2].patterns[0].notes[1].p: was 100, now 0
song.tracks[2].patterns[0].notes[1].lines: added [{"from":1,"when":"PLAYS","then":"PLAY"}]
song.tracks[2].patterns[0].subs[0].type: added "LINKS"
```

See also: [`sub.unline`](cmd-select.md#sub-unline), [`sub.group`](cmd-select.md#sub-group), [`sub.add`](cmd-select.md#sub-add).

## sub.move

```text
sub.move sub=WHOLE low=WHOLE step=WHOLE
```

Moves the box of a SUB. The notes in the pattern stay where they are: the version that is shown becomes the notes in the new place, and the other versions move with the box.

Table: Arguments of sub.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `low` | whole number | Yes |  |  | The new lowest row. The box keeps its height. |
| `step` | whole number | Yes |  |  | The new first step, counted from 0. |

Errors: `sub.move REFUSED` when the box goes past the pattern or covers part of another SUB.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=8 length=4 low=48 high=84
sub.move sub=0 step=12 low=48
```

```result
song.tracks[2].patterns[0].subs[0].s: was 8, now 12
```

See also: [`sub.resize`](cmd-select.md#sub-resize), [`sub.add`](cmd-select.md#sub-add).

## sub.moveVar

```text
sub.moveVar sub=WHOLE to=WHOLE variation=WHOLE
```

Moves a version to another place in the order in which the versions play.

Table: Arguments of sub.moveVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `to` | whole number | Yes |  |  | Its new place, counted from 0. |
| `variation` | whole number | Yes |  |  | The version to move, counted from 0. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.addVar sub=0
sub.moveVar sub=0 variation=1 to=0
```

```result
song.tracks[2].patterns[0].subs[0].sel: was 1, now 0
song.tracks[2].patterns[0].subs[0].vars[0].notes length: was 1, now 0
song.tracks[2].patterns[0].subs[0].vars[1].notes length: was 0, now 1
```

See also: [`sub.rep`](cmd-select.md#sub-rep), [`sub.show`](cmd-select.md#sub-show).

## sub.mutate

```text
sub.mutate sub=WHOLE [seed=WHOLE]
```

Changes a few of the notes of the version of a SUB that is shown: some move to a near note of the scale, and some play softer or louder.

Table: Arguments of sub.mutate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `seed` | whole number | No |  |  | A number that decides the outcome: the same number gives the same result. The default is 1. |

Needs: a SUB whose notes are written. Changes: the notes of the SUB.

Errors: `sub.mutate REFUSED` when the SUB does not exist or has no notes to change.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=0 length=16 low=0 high=127
sub.mutate sub=0 seed=5
```

```result
song.tracks[2].patterns[0].notes[1].n: was 63, now 65
song.tracks[2].patterns[0].notes[2].n: was 67, now 68
```

See also: [`sub.add`](cmd-select.md#sub-add), [`sub.resize`](cmd-select.md#sub-resize).

## sub.pick

```text
sub.pick sub=WHOLE
```

Chooses the SUB whose versions the note editor shows.

Table: Arguments of sub.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.pick sub=0
```

The song does not change.

See also: [`sub.show`](cmd-select.md#sub-show), [`sub.add`](cmd-select.md#sub-add).

## sub.removeVar

```text
sub.removeVar sub=WHOLE variation=WHOLE
```

Deletes a version of a SUB. If it is the one that is shown, the version before it shows.

Table: Arguments of sub.removeVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `variation` | whole number | Yes |  |  | The version, counted from 0: 0 is A and 1 is B. |

Needs: two or more versions, because a SUB keeps at least one.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.addVar sub=0
sub.removeVar sub=0 variation=1
```

```result
song.tracks[2].patterns[0].notes length: was 3, now 4
song.tracks[2].patterns[0].subs[0].sel: was 1, now 0
song.tracks[2].patterns[0].subs[0].vars length: was 2, now 1
```

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

## sub.rep

```text
sub.rep sub=WHOLE variation=WHOLE value=NUMBER
```

Sets how many times a version plays before the next one takes its turn.

Table: Arguments of sub.rep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `variation` | whole number | Yes |  |  | The version, counted from 0: 0 is A and 1 is B. |
| `value` | number | Yes | 1 to 16 |  | The number of times. With 3 on version A and 1 on B, B plays every fourth time. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.addVar sub=0
sub.rep sub=0 variation=0 value=3
```

```result
song.tracks[2].patterns[0].subs[0].vars[0].rep: was 1, now 3
```

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.moveVar`](cmd-select.md#sub-movevar).

## sub.resize

```text
sub.resize high=WHOLE [how=TEXT] sub=WHOLE length=WHOLE low=WHOLE step=WHOLE
```

Changes the steps and rows that a SUB covers. A note of a hidden version that falls outside the new box is removed.

Table: Arguments of sub.resize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `high` | whole number | Yes |  |  | The highest row of the box, which is inside it. Use 0 and 127 for every row. |
| `how` | string | No | crop, tile, stretch |  | What becomes of the notes: `"crop"` leaves them as they are, `"tile"` repeats them to fill the new box, and `"stretch"` spreads them over it. The default is `"crop"`. |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `length` | whole number | Yes |  |  | The width of the box in steps, 1 or more. It ends inside the pattern. |
| `low` | whole number | Yes |  |  | The lowest row of the box: a key, or a pad on a drum track. |
| `step` | whole number | Yes |  |  | The first step of the box, counted from 0. |

Errors: `sub.resize REFUSED` when the box goes past the pattern or covers part of another SUB.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.resize sub=0 step=8 length=8 low=0 high=127
```

```result
song.tracks[2].patterns[0].subs[0].s: was 12, now 8
song.tracks[2].patterns[0].subs[0].len: was 4, now 8
```

See also: [`sub.move`](cmd-select.md#sub-move), [`sub.add`](cmd-select.md#sub-add).

## sub.show

```text
sub.show sub=WHOLE variation=WHOLE
```

Shows a version of a SUB in the pattern, so that you can hear and edit it. The notes of the version that was shown are kept in the SUB.

Table: Arguments of sub.show

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0 in the pattern. |
| `variation` | whole number | Yes |  |  | The version, counted from 0: 0 is A and 1 is B. |

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
sub.add step=12 length=4 low=0 high=127
sub.addVar sub=0
sub.show sub=0 variation=0
```

```result
song.tracks[2].patterns[0].notes length: was 3, now 4
song.tracks[2].patterns[0].subs[0].sel: was 1, now 0
song.tracks[2].patterns[0].subs[0].vars[0].notes length: was 1, now 0
```

See also: [`sub.pick`](cmd-select.md#sub-pick), [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

## sub.type

```text
sub.type sub=WHOLE type=TEXT
```

Changes what makes the notes of a SUB. NOTES plays variants in turn, LINKS lets some notes decide which others play, and LIFE grows them by a rule.

Table: Arguments of sub.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `type` | string | Yes |  |  | NOTES, LINKS or LIFE. |

Errors: `sub.type REFUSED` when there is no such type or no such SUB.

> **Note:** A SUB that goes back to an earlier type has its variants and its rule again. Going to NOTES takes the lines and groups away.

```spl alone
track.select track=2
note.add notes=[[0, "C4"], [4, "E4"]]
sub.add step=0 length=16 low=60 high=72
sub.type sub=0 type="LIFE"
```

```result
song.tracks[2].patterns[0].notes length: was 2, now 0
song.tracks[2].patterns[0].subs[0].vars[0].notes length: was 0, now 2
song.tracks[2].patterns[0].subs[0].life: added {"rule":"B1357/S1357","cells":[0,516]}
song.tracks[2].patterns[0].subs[0].type: added "LIFE"
```

See also: [`sub.life`](cmd-select.md#sub-life), [`sub.line`](cmd-select.md#sub-line), [`sub.add`](cmd-select.md#sub-add).

## sub.ungroup

```text
sub.ungroup sub=WHOLE group=WHOLE
```

Takes a group of a SUB apart. Its notes play by their own chance again.

Table: Arguments of sub.ungroup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `group` | whole number | Yes |  |  | The group, from 1. |

```spl alone
track.select track=2
note.add notes=[[0, "C4"], [4, "E4"]]
sub.add step=0 length=16 low=60 high=72
sub.group sub=0 group=1 notes=[[0, 60], [4, 64]]
sub.ungroup sub=0 group=1
```

```result
song.tracks[2].patterns[0].notes[0].group: removed
song.tracks[2].patterns[0].notes[0].place: removed
song.tracks[2].patterns[0].notes[1].group: removed
song.tracks[2].patterns[0].notes[1].place: removed
```

See also: [`sub.group`](cmd-select.md#sub-group).

## sub.unline

```text
sub.unline sub=WHOLE [to=LIST] [from=LIST]
```

Takes away the line between two notes of a SUB, or every line to a note.

Table: Arguments of sub.unline

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sub` | whole number | Yes |  |  | The SUB, counted from 0. |
| `to` | list | No |  |  | The note the line ends on, as `[step, key]`. |
| `from` | list | No |  |  | The note the line starts on, as `[step, key]`. Without it, every line to the second note goes. |

```spl alone
track.select track=2
note.add notes=[[0, "C4", {p: 50}], [4, "E4"]]
sub.add step=0 length=16 low=60 high=72
sub.line sub=0 from=[0, 60] to=[4, 64]
sub.unline sub=0 to=[4, 64]
```

```result
song.tracks[2].patterns[0].notes[1].p: was 0, now 100
song.tracks[2].patterns[0].notes[1].lines: removed
```

See also: [`sub.line`](cmd-select.md#sub-line).

## Related topics

- [Notes and the note editor](../notes.md#changing-several-notes-at-once)
- [Notes and the note editor](../notes.md)
- [Generative music](../generative.md)
