# Pattern and note commands

<!-- reference -->

A pattern is a list of notes that a track plays, step by step. These commands make, name and divide patterns, write and change their notes, and choose which pattern plays in each section.

Most commands here act on the pattern shown now: the current pattern of the selected track. Use `track.select` first, and `pattern.launch` to choose another pattern of that track.

Tracks, patterns, sections, steps and notes are counted from 0. A step is a sixteenth note while the track's division is 1/16, and a bar of 4/4 then has 16 steps. A note is a map. `s` is its first step, `l` its length in steps and `v` its velocity. `n` is its key, where 60 is middle C. On a drum track `n` is the pad, 0 to 7. [Notes and the note editor](../notes.md) lists every field.

The commands that start with `roll` change what the note editor shows. They do not change the song. The commands that start with `step` need a track in MONO. The commands that start with `phrase` need a melodic track, and they count bars from 1.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`cell.clear`](#cell-clear) | Takes a clip off the song. |
| [`cell.clearAll`](#cell-clearall) | Takes several clips off the song together. |
| [`cell.copy`](#cell-copy) | Keeps a clip, so that `cell.paste` can put it somewhere else. |
| [`cell.copyAll`](#cell-copyall) | Keeps several clips, so that `cell.pasteAll` can put them down together. |
| [`cell.copyNotes`](#cell-copynotes) | Copies the pattern that a track plays in a section, and opens the copy in the note editor. |
| [`cell.editNotes`](#cell-editnotes) | Opens the pattern that a track plays in a section in the note editor, and selects the track. |
| [`cell.move`](#cell-move) | Puts a clip at another bar, on the same track or on another. |
| [`cell.moveAll`](#cell-moveall) | Moves several clips together. |
| [`cell.newNotes`](#cell-newnotes) | Adds an empty pattern to a track, puts it in a section and opens it in the note editor. |
| [`cell.pad`](#cell-pad) | Silences one pad of a drum track in a section, or plays it again if it was silent. |
| [`cell.paste`](#cell-paste) | Puts down the clip that `cell.copy` kept. |
| [`cell.pasteAll`](#cell-pasteall) | Puts down the clips that `cell.copyAll` kept, as they stood. |
| [`cell.repeat`](#cell-repeat) | Puts the same clip again, right after itself. |
| [`cell.set`](#cell-set) | Chooses the pattern that a track plays in a section, or makes the track rest there. |
| [`cell.split`](#cell-split) | Cuts a clip in two. |
| [`cell.trim`](#cell-trim) | Sets where a clip starts and where it ends. |
| [`note.add`](#note-add) | Adds one or more notes to the pattern shown now. |
| [`note.arp`](#note-arp) | Writes the chord that the song has at a step, one note at a time, from a given key up. |
| [`note.chord`](#note-chord) | Adds the notes of a chord of the scale at a step, on the selected track, and selects them. |
| [`note.edit`](#note-edit) | Moves a note to another step or key, or changes its length. |
| [`note.join`](#note-join) | Joins a note to the next note at its pitch: it is held until the next one ends, and the next one is taken away. |
| [`note.lead`](#note-lead) | Sets how long before its beat a sung note starts its consonants, so that the vowel falls on the beat. |
| [`note.remove`](#note-remove) | Removes one note from the pattern shown now, and clears the selection of notes. |
| [`note.split`](#note-split) | Cuts a note in two at a step. |
| [`note.word`](#note-word) | Sets the syllable that one note sings, or the exact sounds it sings. |
| [`notes.abc`](#notes-abc) | Copies the pattern to the clipboard as music in ABC notation, with the tempo and key of the song. |
| [`notes.erase`](#notes-erase) | Removes several notes at once. |
| [`notes.put`](#notes-put) | Writes a list of notes in place of all the notes of the pattern. |
| [`notes.set`](#notes-set) | Changes what is given of several notes at once, and leaves the rest of each note as it was. |
| [`notes.shape`](#notes-shape) | Notes keep their rhythm and take the pitches of a line, given as [step, pitch] points. Between two points it goes straight. |
| [`notes.svg`](#notes-svg) | Saves the pattern as a drawn score, in an SVG file with the name of the pattern. |
| [`notes.transpose`](#notes-transpose) | Moves the selected notes up or down by a number of semitones. |
| [`pattern.clear`](#pattern-clear) | Removes every note, automation lane and SUB from the pattern shown now. |
| [`pattern.double`](#pattern-double) | Makes the pattern twice as long, with its notes again in the second half. |
| [`pattern.duplicate`](#pattern-duplicate) | Copies the pattern shown now, puts the copy after it and makes the copy current. |
| [`pattern.launch`](#pattern-launch) | Chooses the pattern that the selected track plays and that the note editor shows. |
| [`pattern.length`](#pattern-length) | Sets the length of the pattern shown now. |
| [`pattern.name`](#pattern-name) | Renames the pattern shown now. |
| [`pattern.new`](#pattern-new) | Adds an empty pattern at the end of the track's list and makes it current. |
| [`pattern.put`](#pattern-put) | Puts a whole pattern in the place of the pattern in front: its notes, its lanes and its length. |
| [`pattern.queue`](#pattern-queue) | Chooses the pattern that any track plays, without selecting the track. |
| [`pattern.remove`](#pattern-remove) | Deletes the pattern shown now. |
| [`phrase.fugue`](#phrase-fugue) | Writes a fugue from a figure that is already in a track, with one voice on each of two to four melodic tracks. |
| [`phrase.move`](#phrase-move) | Changes a span of notes as a whole: transposes it, turns it upside down or backwards, adds a voice above it, or removes it. |
| [`phrase.put`](#phrase-put) | Writes a line of notes, typed as text, into a pattern. |
| [`rhythm.density`](#rhythm-density) | Adds one hit to a pad or key, or takes one away. |
| [`rhythm.feel`](#rhythm-feel) | Sets the timing and velocity of every note in the pattern from a feel, or from a mix of two feels. |
| [`rhythm.make`](#rhythm-make) | Writes the hits of one pad, or of one key, from a place in the rhythm cube. |
| [`rhythm.path`](#rhythm-path) | Writes the hits of one pad, or of one key, with a different place in the rhythm cube for each bar. |
| [`roll.brush`](#roll-brush) | Chooses the brush in the note editor: it paints notes along the grid as the pointer moves. |
| [`roll.chord`](#roll-chord) | Chooses what the drawing tool of the note editor adds at each click: one note or a chord. |
| [`roll.draw`](#roll-draw) | Selects the drawing tool of the note editor. |
| [`roll.eraser`](#roll-eraser) | Chooses the eraser in the note editor: dragging over notes removes them. |
| [`roll.fold`](#roll-fold) | Chooses which rows the note editor shows. |
| [`roll.glue`](#roll-glue) | Chooses the glue in the note editor: clicking a note joins it to the next one at its pitch. |
| [`roll.line`](#roll-line) | Draw a run in one stroke. Over notes, they keep their rhythm and take the line. |
| [`roll.loudness`](#roll-loudness) | Chooses the loudness tool in the note editor: dragging a note up or down changes its velocity. |
| [`roll.scissors`](#roll-scissors) | Chooses the scissors in the note editor: clicking inside a note cuts it there. |
| [`roll.select`](#roll-select) | Selects the selection tool of the note editor. |
| [`roll.snap`](#roll-snap) | Sets the grid that drawing and moving keep to, in steps. |
| [`roll.under`](#roll-under) | What the lane under the notes shows, and a drag in it sets: v, velocity; p, chance; r, repeats. |
| [`roll.zoom`](#roll-zoom) | Makes the steps of the note editor wider or narrower, or its rows taller or shorter. |
| [`step.accent`](#step-accent) | Turns the accent of a step on or off. |
| [`step.gate`](#step-gate) | Adds a note to an empty step, or removes the note of a step that has one. |
| [`step.pitch`](#step-pitch) | Sets the key of a step, and adds a note if the step is empty. |
| [`step.slide`](#step-slide) | Turns the slide of a step on or off. |
| [`step.tie`](#step-tie) | Ties a step into the next one, so that its note is 2 steps long. |
| [`step.velocity`](#step-velocity) | Sets the velocity of the note on a step: how hard it is played. |

## cell.clear

```text
cell.clear track=WHOLE at=NUMBER
```

Takes a clip off the song. The track is silent there. The pattern stays in the track.

Table: Arguments of cell.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | A bar that the clip plays in, counted from 0. Bar 5 of the song is 4. |

Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.clear track=5 at=0
```

```result
song.scenes[0].pats[5]: was 0, now -1
```

See also: [`cell.copy`](cmd-pattern.md#cell-copy), [`cell.set`](cmd-pattern.md#cell-set).

## cell.clearAll

```text
cell.clearAll list=LIST
```

Takes several clips off the song together. Their tracks rest there, and the notes are kept.

Table: Arguments of cell.clearAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `list` | list | Yes |  |  | The clips, each as its track, from 0, and a bar that it plays in, from 0: `[[0,4],[1,8]]`. |

Changes: the patterns of the tracks, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.clearAll list=[[5,0]]
```

```result
song.scenes[0].pats[5]: was 0, now -1
```

See also: [`cell.clear`](cmd-pattern.md#cell-clear), [`cell.moveAll`](cmd-pattern.md#cell-moveall).

## cell.copy

```text
cell.copy track=WHOLE at=NUMBER
```

Keeps a clip, so that `cell.paste` can put it somewhere else.

Table: Arguments of cell.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | A bar that the clip plays in, counted from 0. Bar 5 of the song is 4. |

Changes: nothing in the song.

```spl alone
cell.copy track=5 at=0
```

The song does not change.

See also: [`cell.paste`](cmd-pattern.md#cell-paste).

## cell.copyAll

```text
cell.copyAll list=LIST
```

Keeps several clips, so that `cell.pasteAll` can put them down together. The first of them is the one whose track `cell.pasteAll` names.

Table: Arguments of cell.copyAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `list` | list | Yes |  |  | The clips, each as its track, from 0, and a bar that it plays in, from 0: `[[0,4],[1,8]]`. |

Changes: nothing in the song.

```spl alone
cell.copyAll list=[[5,0]]
```

The song does not change.

See also: [`cell.pasteAll`](cmd-pattern.md#cell-pasteall), [`cell.copy`](cmd-pattern.md#cell-copy).

## cell.copyNotes

```text
cell.copyNotes section=WHOLE [open=TRUE] track=WHOLE
```

Copies the pattern that a track plays in a section, and opens the copy in the note editor. The section plays the copy from then on, and the other sections keep the original.

Table: Arguments of cell.copyNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the song, counted from 0. |
| `open` | true or false | No |  |  | `true`, or leaving it out, opens the copy in the note editor. `false` makes them and leaves the page as it is. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Needs: a pattern in that section, and fewer than 64 patterns on the track. An audio track has none to copy. Changes: the track's list of patterns, its current pattern, and the scene of the section.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
cell.copyNotes section=0 track=2
```

```result
song.tracks[2].patterns length: was 1, now 2
song.tracks[2].cur: was 0, now 1
song.scenes[0].pats[2]: was 0, now 1
```

See also: [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate).

## cell.editNotes

```text
cell.editNotes section=WHOLE track=WHOLE [pad=WHOLE] [lane=WHOLE]
```

Opens the pattern that a track plays in a section in the note editor, and selects the track. A change to the notes is heard everywhere the pattern plays.

Table: Arguments of cell.editNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the song, counted from 0. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | The pad to select on a drum track, 0 to 7. Do not give it together with `lane`. |
| `lane` | whole number | No |  |  | The automation lane of the pattern to show, counted from 0. Without it, the notes show. |

Needs: a pattern in that section, on a track that is not an audio track.

```spl alone
cell.editNotes section=0 track=2
```

The song does not change.

See also: [`cell.copyNotes`](cmd-pattern.md#cell-copynotes), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`pattern.launch`](cmd-pattern.md#pattern-launch).

## cell.move

```text
cell.move track=WHOLE at=NUMBER to=NUMBER [toTrack=WHOLE] [copy=TRUE]
```

Puts a clip at another bar, on the same track or on another. What was there is covered. A clip put after the end makes the song longer.

Table: Arguments of cell.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | A bar that the clip plays in, counted from 0. Bar 5 of the song is 4. |
| `to` | number | Yes |  |  | The bar where it starts then, from 0. A part of a bar is allowed: 4.5 is the middle of bar 5. |
| `toTrack` | whole number | No |  |  | The track it goes to, from 0. A drum clip goes on a drum track, and other notes on a track that plays notes. |
| `copy` | true or false | No |  |  | `true` leaves the first clip where it is. |

Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.move track=5 at=0 to=1
```

```result
song.sections length: was 1, now 2
song.tracks[5].patterns length: was 1, now 3
song.scenes length: was 1, now 2
```

See also: [`cell.trim`](cmd-pattern.md#cell-trim), [`cell.repeat`](cmd-pattern.md#cell-repeat), [`cell.set`](cmd-pattern.md#cell-set).

## cell.moveAll

```text
cell.moveAll list=LIST by=NUMBER [down=WHOLE] [copy=TRUE]
```

Moves several clips together. If one of them cannot go there, none of them moves.

Table: Arguments of cell.moveAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `list` | list | Yes |  |  | The clips, each as its track, from 0, and a bar that it plays in, from 0: `[[0,4],[1,8]]`. |
| `by` | number | Yes |  |  | How many bars later. A negative number is earlier, and a part of a bar is allowed. |
| `down` | whole number | No |  |  | How many tracks down. A negative number is up. Without it, each clip stays on its track. |
| `copy` | true or false | No |  |  | `true` leaves the first clips where they are. |

Changes: the patterns of the tracks, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.moveAll list=[[5,0]] by=1
```

```result
song.sections length: was 1, now 2
song.tracks[5].patterns length: was 1, now 3
song.scenes length: was 1, now 2
```

See also: [`cell.move`](cmd-pattern.md#cell-move), [`cell.clearAll`](cmd-pattern.md#cell-clearall).

## cell.newNotes

```text
cell.newNotes [alone=TRUE] section=WHOLE [length=WHOLE] [open=TRUE] track=WHOLE
```

Adds an empty pattern to a track, puts it in a section and opens it in the note editor. The pattern is as long as the section, up to 64 steps, and repeats if the section is longer.

Table: Arguments of cell.newNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | No |  |  | `true` changes this section only: the section gets a scene of its own. `false`, or leaving it out, changes the scene, so every section that plays it changes. |
| `section` | whole number | Yes |  |  | The section of the song, counted from 0. |
| `length` | whole number | No |  |  | The length in steps, 1 to 256. Without it, the length of the section, up to 64 steps. |
| `open` | true or false | No |  |  | `true`, or leaving it out, opens the new notes in the note editor. `false` makes them and leaves the page as it is. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Needs: fewer than 64 patterns on the track, and room for a scene when `alone` is `true`. A song holds 64 scenes. Changes: the track's list of patterns, its current pattern, and the scene of the section.

```spl alone
cell.newNotes section=0 track=5
```

```result
song.tracks[5].patterns length: was 1, now 2
song.tracks[5].cur: was 0, now 1
song.scenes[0].pats[5]: was 0, now 1
```

See also: [`cell.copyNotes`](cmd-pattern.md#cell-copynotes), [`cell.set`](cmd-pattern.md#cell-set), [`pattern.new`](cmd-pattern.md#pattern-new).

## cell.pad

```text
cell.pad alone=TRUE section=WHOLE pad=WHOLE track=WHOLE
```

Silences one pad of a drum track in a section, or plays it again if it was silent. The notes stay in the pattern.

Table: Arguments of cell.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | Yes |  |  | `true` changes this section only: the section gets a scene of its own. `false` changes every section that plays the same scene. |
| `section` | whole number | Yes |  |  | The section of the song, counted from 0. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Needs: a track in DRUMS. Changes: the scene's list of silent pads, `padMute`, where each pad is one bit.

```spl alone
cell.pad section=0 track=0 pad=3 alone=false
```

```result
song.scenes[0].padMute: added [8]
```

See also: [`cell.set`](cmd-pattern.md#cell-set), [Drum kits](../drum-kits.md).

## cell.paste

```text
cell.paste track=WHOLE at=NUMBER
```

Puts down the clip that `cell.copy` kept.

Table: Arguments of cell.paste

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | The bar where it starts, from 0. |

Needs: a clip that was copied, from a track of the same kind. Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.copy track=5 at=0
cell.paste track=5 at=4
```

```result
song.sections length: was 1, now 2
song.tracks[5].patterns length: was 1, now 3
song.scenes length: was 1, now 2
```

See also: [`cell.copy`](cmd-pattern.md#cell-copy), [`cell.move`](cmd-pattern.md#cell-move).

## cell.pasteAll

```text
cell.pasteAll track=WHOLE at=NUMBER
```

Puts down the clips that `cell.copyAll` kept, as they stood.

Table: Arguments of cell.pasteAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track that the first of them goes on, from 0. |
| `at` | number | Yes |  |  | The bar where the earliest of them starts, from 0. |

Needs: clips that `cell.copyAll` kept. Changes: the patterns of the tracks, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.copyAll list=[[5,0]]
cell.pasteAll track=5 at=4
```

```result
song.sections length: was 1, now 2
song.tracks[5].patterns length: was 1, now 3
song.scenes length: was 1, now 2
```

See also: [`cell.copyAll`](cmd-pattern.md#cell-copyall), [`cell.paste`](cmd-pattern.md#cell-paste).

## cell.repeat

```text
cell.repeat track=WHOLE at=NUMBER
```

Puts the same clip again, right after itself.

Table: Arguments of cell.repeat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | A bar that the clip plays in, counted from 0. Bar 5 of the song is 4. |

Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.repeat track=5 at=0
```

```result
song.sections length: was 1, now 2
song.scenes length: was 1, now 2
```

See also: [`cell.move`](cmd-pattern.md#cell-move), [`cell.copy`](cmd-pattern.md#cell-copy).

## cell.set

```text
cell.set [alone=TRUE] section=WHOLE pattern=WHOLE track=WHOLE
```

Chooses the pattern that a track plays in a section, or makes the track rest there.

Table: Arguments of cell.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | No |  |  | `true` changes this section only: the section gets a scene of its own. `false`, or leaving it out, changes the scene, so every section that plays it changes. |
| `section` | whole number | Yes |  |  | The section of the song, counted from 0. |
| `pattern` | whole number | Yes | -1, or a pattern of the track |  | The pattern, counted from 0. -1 makes the track rest. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Changes: the scene of the section. With `alone=true`, the song gets a new scene.

```spl alone
cell.set section=0 track=5 pattern=-1
```

```result
song.scenes[0].pats[5]: was 0, now -1
```

See also: [`cell.pad`](cmd-pattern.md#cell-pad), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`pattern.queue`](cmd-pattern.md#pattern-queue).

## cell.split

```text
cell.split track=WHOLE at=NUMBER
```

Cuts a clip in two. Each half is then a clip that moves by itself.

Table: Arguments of cell.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | The bar or the part of a bar where the cut is, from 0. It must be inside the clip. |

Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.split track=5 at=1
```

```result
song.tracks[5].patterns length: was 1, now 2
song.scenes[0].pats[5]: was 0, now 1
```

See also: [`cell.trim`](cmd-pattern.md#cell-trim), [`cell.move`](cmd-pattern.md#cell-move).

## cell.trim

```text
cell.trim track=WHOLE at=NUMBER [from=NUMBER] [to=NUMBER]
```

Sets where a clip starts and where it ends. A clip made longer than its notes plays them again from the start.

Table: Arguments of cell.trim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `at` | number | Yes |  |  | A bar that the clip plays in, counted from 0. Bar 5 of the song is 4. |
| `from` | number | No |  |  | The bar where it starts, from 0. If you leave it out, the start stays. |
| `to` | number | No |  |  | The bar where it ends, from 0. If you leave it out, the end stays. |

Changes: the patterns of the track, and the scenes of the sections where a clip changed. A clip that starts or stops inside a section gets a pattern of its own.

```spl alone
cell.trim track=5 at=0 to=2
```

```result
song.tracks[5].patterns length: was 1, now 2
song.scenes[0].pats[5]: was 0, now 1
```

See also: [`cell.move`](cmd-pattern.md#cell-move), [`cell.split`](cmd-pattern.md#cell-split).

## note.add

```text
note.add [mono=TRUE] notes=LIST [words=TEXT|LIST] [heardAt=NUMBER]
```

Adds one or more notes to the pattern shown now. A new note cuts short an earlier one on the same key, or takes its place when both start together. The other notes stay, unless `mono` is `true`.

Table: Arguments of note.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mono` | true or false | No |  |  | `true` first removes the notes that start on the step of the first new note. Without it, nothing is removed. |
| `notes` | list | Yes |  |  | The notes: a list of maps. Each needs `s`, 0 to 255, and `n`, 0 to 127. `l` is 1 and `v` is 100 when they are left out. |
| `words` | string or list | No |  |  | The words the notes sing: one string with a space between syllables, or a list with a syllable for each note. Notes that start together share a syllable. |
| `heardAt` | number | No |  |  |  |

Changes: the pattern's list of notes.

Errors: `note.add REFUSED` when the list is empty or a step or key is out of range. `DRUM HITS SING NO WORDS` when `words` is given on a drum track.

> **Note:** A note past the end of the pattern is kept, and it plays only when the pattern is made longer.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "D#4", 4], [8, "G4", 8, 80]]
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`note.edit`](cmd-pattern.md#note-edit), [`note.remove`](cmd-pattern.md#note-remove), [`phrase.put`](cmd-pattern.md#phrase-put), [Notes and the note editor](../notes.md#in-spl).

## note.arp

```text
note.arp every=NUMBER pitch=WHOLE [octaves=WHOLE] step=WHOLE [seed=WHOLE] [to=TEXT] [velocity=WHOLE] [way=TEXT] [heardAt=NUMBER]
```

Writes the chord that the song has at a step, one note at a time, from a given key up.

Table: Arguments of note.arp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `every` | number | Yes |  |  | How far apart the notes start, in steps: 1 is a sixteenth note, 2 an eighth, and 0.5 a thirty-second. |
| `pitch` | whole number | Yes |  |  | The key to start from: the lowest note is the first one of the chord at or above it. |
| `octaves` | whole number | No |  |  | How many octaves it goes through. |
| `step` | whole number | Yes |  |  | The first step, counted from 0. |
| `seed` | whole number | No |  |  | A whole number that decides a random order. |
| `to` | string | No |  |  | How far it goes on: `BAR`, the end of the bar, or `PART`, the end of the pattern. |
| `velocity` | whole number | No |  |  | The velocity of the notes, 1 to 127. |
| `way` | string | No |  |  | The order: `UP`, `DOWN`, `UP DOWN`, `PLAYED` or `RANDOM`. |
| `heardAt` | number | No |  |  |  |

```spl alone
track.select track=2
note.arp step=0 pitch=60 every=1
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 16
```

See also: [`sel.arp`](cmd-select.md#sel-arp), [`note.chord`](cmd-pattern.md#note-chord).

## note.chord

```text
note.chord [length=NUMBER] pitch=WHOLE step=WHOLE [shape=TEXT] [velocity=WHOLE] [heardAt=NUMBER]
```

Adds the notes of a chord of the scale at a step, on the selected track, and selects them.

Table: Arguments of note.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `length` | number | No |  |  | The length of each note, in steps. The default is 4. |
| `pitch` | whole number | Yes | 0 to 127 |  | The root, as a key number: 60 is middle C. |
| `step` | whole number | Yes |  |  | The step the chord starts at, counted from 0. |
| `shape` | string | No | NOTE, TRIAD, SEVENTH, SUS, OPEN, OCTAVE, POWER |  | The chord: `"NOTE"`, `"TRIAD"`, `"SEVENTH"`, `"SUS"`, `"OPEN"`, `"OCTAVE"` or `"POWER"`. The default is `"TRIAD"`. |
| `velocity` | whole number | No |  |  | The velocity of each note, 1 to 127. The default is 96. |
| `heardAt` | number | No |  |  |  |

Needs: a track that is not DRUMS. Changes: the notes of the pattern.

Errors: `note.chord REFUSED` on a drum track, when the step is past the end of the pattern, or when the scale has no whole chord on this root.

> **Note:** The other notes of the chord come from the scale of the song, so the same root gives a minor chord in a minor key.

```spl alone
track.select track=2
note.chord pitch=60 step=0 shape="SEVENTH" length=8 velocity=90
say len(song.tracks[2].patterns[0].notes)
```

```result
4
```

See also: [`note.add`](cmd-pattern.md#note-add), [`sel.set`](cmd-select.md#sel-set).

## note.edit

```text
note.edit note=WHOLE [length=NUMBER] [pitch=WHOLE] [offset=NUMBER] [step=WHOLE] [heardAt=NUMBER]
```

Moves a note to another step or key, or changes its length. What is left out stays as it was.

Table: Arguments of note.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |
| `length` | number | No |  |  | The new length in steps, 1 or more. |
| `pitch` | whole number | No |  |  | The new key, 0 to 127, or the pad, 0 to 7, on a drum track. |
| `offset` | number | No | -50 to 50 |  | How far off its step the note starts, in hundredths of a step. A note a little late is `o=20`, and one a little early `o=-20`. |
| `step` | whole number | No |  |  | The new first step. A step past the end of the pattern becomes the last step. |
| `heardAt` | number | No |  |  |  |

Errors: `note.edit REFUSED` when the pattern has no note `i`.

```spl alone
track.select track=1
note.add notes=[[0, "C2", 4], [8, "G2", 4]]
note.edit note=1 step=10 length=2
```

```result
song.tracks[1].patterns[0].notes[1].s: was 8, now 10
song.tracks[1].patterns[0].notes[1].l: was 4, now 2
```

See also: [`note.add`](cmd-pattern.md#note-add), [`note.remove`](cmd-pattern.md#note-remove), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## note.join

```text
note.join note=WHOLE [heardAt=NUMBER]
```

Joins a note to the next note at its pitch: it is held until the next one ends, and the next one is taken away.

Table: Arguments of note.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |
| `heardAt` | number | No |  |  |  |

Needs: a note that has a later note at the same pitch. Changes: the notes of the pattern.

Errors: `note.join REFUSED` on a drum track, or when no later note has this pitch.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "C4", 4]]
note.join note=0
say song.tracks[2].patterns[0].notes[0].l
```

```result
8
```

See also: [`note.split`](cmd-pattern.md#note-split).

## note.lead

```text
note.lead note=WHOLE value=WHOLE
```

Sets how long before its beat a sung note starts its consonants, so that the vowel falls on the beat.

Table: Arguments of note.lead

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |
| `value` | whole number | Yes | -1 to 400 ms |  | The time before the beat. -1 gives the consonants the time they need, which is the default. |

Needs: a melodic track. Changes: the field `cl` of the note.

```spl alone
track.select track=6
note.add notes=[[0, "C4", 8]] words="stay"
note.lead note=0 value=80
```

```result
song.tracks[6].patterns[0].notes[0].cl: added 80
```

See also: [`note.word`](cmd-pattern.md#note-word), [`note.add`](cmd-pattern.md#note-add), [`words.set`](cmd-words.md#words-set).

## note.remove

```text
note.remove note=WHOLE
```

Removes one note from the pattern shown now, and clears the selection of notes. The notes after it in the list move down by one place.

Table: Arguments of note.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |

Errors: `note.remove REFUSED` when the pattern has no note `i`.

```spl alone
track.select track=1
note.add notes=[[0, "C2", 4], [8, "G2", 4]]
note.remove note=1
```

```result
song.tracks[1].patterns[0].notes length: was 2, now 1
```

See also: [`note.add`](cmd-pattern.md#note-add), [`note.edit`](cmd-pattern.md#note-edit), [`pattern.clear`](cmd-pattern.md#pattern-clear).

## note.split

```text
note.split note=WHOLE at=NUMBER [heardAt=NUMBER]
```

Cuts a note in two at a step. The second part has the pitch and settings of the first.

Table: Arguments of note.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |
| `at` | number | Yes |  |  | The step to cut at. It is inside the note, and a part of a step is rounded to a whole one. |
| `heardAt` | number | No |  |  |  |

Needs: a note that is long enough to cut. Changes: the notes of the pattern.

Errors: `note.split REFUSED` on a drum track, or when `at` is not inside the note.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 8]]
note.split note=0 at=4
say len(song.tracks[2].patterns[0].notes)
```

```result
2
```

See also: [`note.join`](cmd-pattern.md#note-join).

## note.word

```text
note.word note=WHOLE value=TEXT
```

Sets the syllable that one note sings, or the exact sounds it sings.

Table: Arguments of note.word

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |
| `value` | string | Yes |  |  | The syllable, up to 24 characters. A hyphen after it joins it to the next note. Sounds go between slashes as ARPAbet symbols: `"/HH AY1/"`. |

Needs: a melodic track. Changes: the field `w` of the note, or `ph` for sounds.

```spl alone
track.select track=6
note.add notes=[[0, "C4", 4], [4, "D4", 4]]
note.word note=0 value="hel-"
note.word note=1 value="lo"
```

```result
song.tracks[6].patterns[0].notes[1].w: added "lo"
```

See also: [`note.add`](cmd-pattern.md#note-add), [`note.lead`](cmd-pattern.md#note-lead), [`words.set`](cmd-words.md#words-set).

## notes.abc

```text
notes.abc
```

Copies the pattern to the clipboard as music in ABC notation, with the tempo and key of the song.

Needs: a melodic track.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
notes.abc
```

The song does not change.

See also: [`notes.svg`](cmd-pattern.md#notes-svg), [Taking scores apart](../scores.md).

## notes.erase

```text
notes.erase notes=LIST
```

Removes several notes at once. The notes still selected stay selected.

Table: Arguments of notes.erase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `notes` | list | Yes |  |  | The notes to remove, each by its number in the pattern. |

Changes: the notes of the pattern.

Errors: `notes.erase REFUSED` when the list is empty or names a note that is not there.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "D#4", 4], [8, "G4", 4]]
notes.erase notes=[0, 2]
say len(song.tracks[2].patterns[0].notes)
```

```result
1
```

See also: [`note.remove`](cmd-pattern.md#note-remove), [`sel.remove`](cmd-select.md#sel-remove).

## notes.put

```text
notes.put notes=LIST
```

Writes a list of notes in place of all the notes of the pattern.

Table: Arguments of notes.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `notes` | list | Yes |  |  | The notes: each a map with `s`, `n` and, if wanted, `l` and `v`. An empty list clears the pattern. |

Changes: the notes of the pattern; nothing is selected after it.

Errors: `notes.put REFUSED` when a note has a step under 0 or past 255, or a key outside 0 to 127.

```spl alone
track.select track=2
notes.put notes=[[0, "C4", 4], [8, "G4", 4, 90]]
say len(song.tracks[2].patterns[0].notes)
```

```result
2
```

See also: [`note.add`](cmd-pattern.md#note-add), [`pattern.put`](cmd-pattern.md#pattern-put).

## notes.set

```text
notes.set to=LIST [heardAt=NUMBER]
```

Changes what is given of several notes at once, and leaves the rest of each note as it was.

Table: Arguments of notes.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | list | Yes |  |  | The changes: a list of pairs, each the number of a note and a map of what to set. The map may have `s`, `n`, `l`, `v`, `o`, `p`, `r`, `rv`, `a`, `g`, `c` and `f`. [Notes and the note editor](../notes.md) says what each is. |
| `heardAt` | number | No |  |  |  |

Changes: the notes of the pattern.

Errors: `notes.set REFUSED` when a pair names a note that is not there.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "D#4", 4], [8, "G4", 4]]
notes.set to=[[0, {v: 60}], [2, {v: 127, o: 20}]]
say song.tracks[2].patterns[0].notes[2].v
```

```result
127
```

See also: [`note.edit`](cmd-pattern.md#note-edit), [`sel.velocity`](cmd-select.md#sel-velocity).

## notes.shape

```text
notes.shape line=LIST [notes=LIST] [heardAt=NUMBER]
```

Notes keep their rhythm and take the pitches of a line, given as [step, pitch] points. Between two points it goes straight.

Table: Arguments of notes.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `line` | list | Yes |  |  |  |
| `notes` | list | No |  |  | The notes, by their numbers in the pattern. |
| `heardAt` | number | No |  |  |  |

See also: [`notes.put`](cmd-pattern.md#notes-put), [`notes.set`](cmd-pattern.md#notes-set), [`notes.svg`](cmd-pattern.md#notes-svg), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## notes.svg

```text
notes.svg
```

Saves the pattern as a drawn score, in an SVG file with the name of the pattern.

Needs: a melodic track.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
notes.svg
```

The song does not change.

See also: [`notes.abc`](cmd-pattern.md#notes-abc), [Taking scores apart](../scores.md).

## notes.transpose

```text
notes.transpose by=WHOLE [heardAt=NUMBER]
```

Moves the selected notes up or down by a number of semitones. With no selection, it moves every note of the pattern.

Table: Arguments of notes.transpose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The number of semitones. A negative number moves the notes down. A key stops at 0 or 127. |
| `heardAt` | number | No |  |  |  |

Errors: `DRUM HITS DO NOT TRANSPOSE` on a drum track.

```spl alone
track.select track=1
phrase.put text="c2 eb g c3"
notes.transpose by=5
```

```result
song.tracks[1].patterns[0].notes[0].n: was 36, now 41
song.tracks[1].patterns[0].notes[1].n: was 39, now 44
song.tracks[1].patterns[0].notes[2].n: was 43, now 48
song.tracks[1].patterns[0].notes[3].n: was 48, now 53
```

See also: [`phrase.move`](cmd-pattern.md#phrase-move), [`note.edit`](cmd-pattern.md#note-edit).

## pattern.clear

```text
pattern.clear
```

Removes every note, automation lane and SUB from the pattern shown now. The pattern keeps its name, its length and its mangles.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
pattern.clear
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 0
```

See also: [`pattern.remove`](cmd-pattern.md#pattern-remove), [`note.remove`](cmd-pattern.md#note-remove), [`phrase.move`](cmd-pattern.md#phrase-move).

## pattern.double

```text
pattern.double [to=WHOLE]
```

Makes the pattern twice as long, with its notes again in the second half.

Table: Arguments of pattern.double

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | whole number | No |  |  | How long it becomes. None given: twice as long. |

Needs: a pattern of 128 steps or less. Changes: the length and the notes of the pattern.

Errors: `pattern.double REFUSED` when the pattern would be longer than 256 steps.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "D#4", 4], [8, "G4", 4]]
pattern.double
say song.tracks[2].patterns[0].len
```

```result
32
```

See also: [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate), [`pattern.new`](cmd-pattern.md#pattern-new).

## pattern.duplicate

```text
pattern.duplicate
```

Copies the pattern shown now, puts the copy after it and makes the copy current. The name of the copy is the old name with a plus sign.

Needs: fewer than 64 patterns on the track.

```spl alone
track.select track=2
phrase.put text="c4 eb g bb"
pattern.duplicate
say song.tracks[2].patterns[1].name
```

```result
A+
```

See also: [`pattern.new`](cmd-pattern.md#pattern-new), [`cell.copyNotes`](cmd-pattern.md#cell-copynotes).

## pattern.launch

```text
pattern.launch pattern=WHOLE
```

Chooses the pattern that the selected track plays and that the note editor shows. While the song is stopped the pattern changes at once, and while it plays the pattern changes at the next bar.

Table: Arguments of pattern.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pattern` | whole number | Yes |  |  | The pattern of the selected track, counted from 0. |

```spl alone
track.select track=2
pattern.duplicate
pattern.launch pattern=0
```

```result
song.tracks[2].cur: was 1, now 0
```

See also: [`pattern.queue`](cmd-pattern.md#pattern-queue), [`pattern.new`](cmd-pattern.md#pattern-new), [`cell.set`](cmd-pattern.md#cell-set).

## pattern.length

```text
pattern.length value=NUMBER
```

Sets the length of the pattern shown now. The pattern repeats when it reaches its end.

Table: Arguments of pattern.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 256 steps | 16 | The number of steps, a whole number. A number out of range becomes the nearest end of the range. |

> **Note:** Notes past the new end stay in the pattern and do not play. They play again when the pattern is made longer.

> **Note:** A SUB that goes past the new end is cut there, and one that starts past it is removed.

```spl alone
track.select track=1
pattern.length value=12
```

```result
song.tracks[1].patterns[0].len: was 16, now 12
```

See also: [`pattern.new`](cmd-pattern.md#pattern-new), [Rhythm from numbers](../rhythm.md).

## pattern.name

```text
pattern.name value=NUMBER
```

Renames the pattern shown now.

Table: Arguments of pattern.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 16 characters | A | The new name, a string of 1 to 16 characters. |

> **Note:** A name longer than 16 characters changes nothing, and no error is given.

```spl alone
track.select track=1
pattern.name value="VERSE"
```

```result
song.tracks[1].patterns[0].name: was "A", now "VERSE"
```

See also: [`pattern.new`](cmd-pattern.md#pattern-new), [`track.rename`](cmd-track.md#track-rename).

## pattern.new

```text
pattern.new
```

Adds an empty pattern at the end of the track's list and makes it current. It has the length of the pattern shown before, and the next free letter as its name.

Needs: fewer than 64 patterns on the track.

```spl alone
track.select track=2
pattern.new
```

```result
song.tracks[2].patterns length: was 1, now 2
song.tracks[2].cur: was 0, now 1
```

See also: [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate), [`pattern.name`](cmd-pattern.md#pattern-name), [`cell.newNotes`](cmd-pattern.md#cell-newnotes).

## pattern.put

```text
pattern.put pattern=MAP [heardAt=NUMBER]
```

Puts a whole pattern in the place of the pattern in front: its notes, its lanes and its length. The pattern in front keeps its name.

Table: Arguments of pattern.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pattern` | map | Yes |  |  | The pattern: a map with a list of `notes`, and, if wanted, `lanes` and `len`. |
| `heardAt` | number | No |  |  |  |

Changes: the pattern; nothing is selected after it.

Errors: `pattern.put REFUSED` when the map has no list of notes.

```spl alone
track.select track=2
pattern.put pattern={len: 16, notes: [{s: 0, n: 60, l: 4, v: 100}]}
say song.tracks[2].patterns[0].len
```

```result
16
```

See also: [`notes.put`](cmd-pattern.md#notes-put), [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate).

## pattern.queue

```text
pattern.queue track=WHOLE value=WHOLE [light=TRUE]
```

Chooses the pattern that any track plays, without selecting the track. While the song plays, the pattern changes at the next bar.

Table: Arguments of pattern.queue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes | a pattern of the track |  | The pattern of that track, counted from 0. |
| `light` | true or false | No |  |  | `true` queues the pattern with the engine only, and leaves the song's choice of pattern alone. |

```spl alone
track.select track=2
pattern.new
track.select track=0
pattern.queue track=2 value=0
```

```result
song.tracks[2].cur: was 1, now 0
```

See also: [`pattern.launch`](cmd-pattern.md#pattern-launch), [`cell.set`](cmd-pattern.md#cell-set).

## pattern.remove

```text
pattern.remove
```

Deletes the pattern shown now. A section that played it has a rest for this track, and the pattern before it becomes the current one.

Needs: a second pattern on the track, because a track keeps at least one.

```spl alone
track.select track=2
pattern.new
pattern.remove
```

```result
song.tracks[2].patterns length: was 2, now 1
song.tracks[2].cur: was 1, now 0
```

See also: [`pattern.clear`](cmd-pattern.md#pattern-clear), [`pattern.new`](cmd-pattern.md#pattern-new).

## phrase.fugue

```text
phrase.fugue [voices=WHOLE] [develop=TRUE] [stage=WHOLE] [tracks=LIST] [track=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

Writes a fugue from a figure that is already in a track, with one voice on each of two to four melodic tracks. A fugue longer than four bars gets more patterns, named FUGUE 2, FUGUE 3 and so on, and a section for each.

Table: Arguments of phrase.fugue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voices` | whole number | No | 2 to 4 |  | The number of voices. Without it, 3. |
| `develop` | true or false | No |  |  | `true` adds the HUMANIZE mangle to each voice, and a DEVELOP mangle that varies the episode every second time. It acts only when `stage` is 6. |
| `stage` | whole number | No | 1 to 6 |  | How far the fugue goes: 1 the subject, 2 the answer, 3 the countersubject, 4 the episode, 5 the stretto, 6 the close. Without it, 6. |
| `tracks` | list | No | 2 to 4 tracks |  | The tracks of the voices, counted from 0, each once. The first one holds the figure. Without it, the track `t` and then the other melodic tracks in order. |
| `track` | whole number | No |  |  | The track that holds the figure, counted from 0. Without it, the selected track. |
| `bar` | whole number | No |  |  | The bar of the pattern where the span starts, counted from 1. Without it, the span starts at bar 1. |
| `bars` | whole number | No |  |  | The length of the figure in bars. Without it, 1. |
| `from` | whole number | No |  |  | The step where the span starts, counted from 0. It is used in place of `bar`. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |

Changes: the patterns of the voices, whose old notes are removed, and the sections from the chosen one on.

Errors: `HAS NO NOTES: A FUGUE WANTS A FIGURE THERE` when the span is empty. Write a figure first, for example with `phrase.put`.

> **Note:** The transport stops first when the fugue is longer than four bars.

```spl alone
track.select track=2
phrase.put text="c4 eb d [g3 c4]"
phrase.fugue voices=3
```

```result
song.sections length: was 1, now 2
song.tracks[1].patterns length: was 1, now 2
song.tracks[2].patterns length: was 1, now 2
song.tracks[3].patterns length: was 1, now 2
and 1 more changes
```

See also: [`phrase.put`](cmd-pattern.md#phrase-put), [`phrase.move`](cmd-pattern.md#phrase-move), [Counterpoint](../counterpoint.md).

## phrase.move

```text
phrase.move how=TEXT [by=WHOLE] [track=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

Changes a span of notes as a whole: transposes it, turns it upside down or backwards, adds a voice above it, or removes it.

Table: Arguments of phrase.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes | up, down, oct, step, inv, rev, harm, del |  | `"up"` and `"down"` move by semitones, `"oct"` by octaves and `"step"` by steps of the scale. `"inv"` turns the line upside down, `"rev"` plays it backwards, `"harm"` adds a second voice above, and `"del"` removes the notes. |
| `by` | whole number | No |  |  | How far to move. Without it, 1. For `"harm"` it is the interval of the second voice, where 3 is a third, and a third is the default. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `bar` | whole number | No |  |  | The bar of the pattern where the span starts, counted from 1. Without it, the span starts at bar 1. |
| `bars` | whole number | No |  |  | The length of the span in bars. Without `bars` and `steps`, the span goes to the end of the pattern. |
| `from` | whole number | No |  |  | The step where the span starts, counted from 0. It is used in place of `bar`. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |

Errors: `HAS NO NOTES` when the span is empty. `A DRUM TRACK: A PHRASE WANTS A MELODIC ONE` on a drum track.

```spl alone
track.select track=2
phrase.put text="c4 eb g c5"
phrase.move how="harm" by=3
```

```result
song.tracks[2].patterns[0].notes length: was 4, now 8
```

See also: [`phrase.put`](cmd-pattern.md#phrase-put), [`phrase.fugue`](cmd-pattern.md#phrase-fugue), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## phrase.put

```text
phrase.put text=TEXT [style=TEXT] [track=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

Writes a line of notes, typed as text, into a pattern. The notes that were in the span are replaced, and the pattern grows by whole bars when the line needs more room.

Table: Arguments of phrase.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The line. The places in a bar share its length equally, so `c4 eb g bb` is four beats. `[a b]` divides one place, `[c,eb,g]` sounds together, `~` rests, `c@2` takes two places, and a bar line starts the next bar. |
| `style` | string | No | notes, intervals, tracker |  | How the line is written: `"notes"`, `"intervals"`, where each note is told from the one before, or `"tracker"`, one word for each step. Without it, the style that the REPL uses, which starts as `"notes"`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `bar` | whole number | No |  |  | The bar of the pattern where the span starts, counted from 1. Without it, the span starts at bar 1. |
| `bars` | whole number | No |  |  | The length of the span in bars. Without `bars` and `steps`, the span is as long as the line. |
| `from` | whole number | No |  |  | The step where the span starts, counted from 0. It is used in place of `bar`. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |

Changes: the notes in the span, and the length of a pattern that is too short.

Errors: The message names the word that cannot be read, such as `WORD 3`. `A PATTERN HAS 64 STEPS (4 BARS) AT MOST` when the span ends past bar 4. Write the rest in a new pattern.

```spl alone
track.select track=2
phrase.put text="c4 eb g [bb c5]" bar=1
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 5
```

See also: [`phrase.move`](cmd-pattern.md#phrase-move), [`phrase.fugue`](cmd-pattern.md#phrase-fugue), [`note.add`](cmd-pattern.md#note-add), [The command line](../repl.md).

## rhythm.density

```text
rhythm.density [from=TEXT] [to=TEXT] by=WHOLE [steps=WHOLE] [pad=WHOLE]
```

Adds one hit to a pad or key, or takes one away. The other hits stay where the rhythm cube allows.

Table: Arguments of rhythm.density

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | No |  |  | The step where the span starts, counted from 0. It is used in place of `bar`. |
| `to` | string | No |  |  | The rhythm at the end of the syncopation axis, written as `a` is. Without it, `"SYNC"`. |
| `by` | whole number | Yes | -1 or 1 |  | A negative number takes a hit away. Any other number adds one. The size does not matter: each call changes one hit. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |
| `pad` | whole number | No |  |  | The pad of a drum track, counted from 0. Without it, the command acts on the selected pad. |

Errors: `THE ROW HAS NO HITS` when there is none to take away. `EVERY STEP OF THE ROW HITS` when there is no room for another.

```spl alone
rhythm.make x=32 pad=0
rhythm.density by=1 pad=0
```

```result
song.tracks[0].patterns[0].notes length: was 4, now 5
```

See also: [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.feel`](cmd-pattern.md#rhythm-feel).

## rhythm.feel

```text
rhythm.feel from=TEXT [to=TEXT] [amount=WHOLE]
```

Sets the timing and velocity of every note in the pattern from a feel, or from a mix of two feels.

Table: Arguments of rhythm.feel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes | STRAIGHT, SWING, PUSH, LAID BACK, ACCENT |  | The feel: `"STRAIGHT"`, `"SWING"` with late and softer off-steps, `"PUSH"` with early ones, `"LAID BACK"` behind the beat, or `"ACCENT"` with louder strong steps. |
| `to` | string | No | STRAIGHT, SWING, PUSH, LAID BACK, ACCENT |  | A second feel to mix with the first. Without it, only `a` is used. |
| `amount` | whole number | No | 0 to 100% |  | How much of `b` is in the mix. Without it, 0. |

Changes: the fields `o` and `v` of each note. The velocities that were there are lost.

Errors: `THE PATTERN HAS NO NOTES` when the pattern is empty.

> **Note:** The swing of the song is added to the feel.

```spl alone
rhythm.make x=127 pad=3
rhythm.feel from="SWING"
```

```result
song.tracks[0].patterns[0].notes[1].v: was 100, now 71
song.tracks[0].patterns[0].notes[1].o: was 0, now 33
song.tracks[0].patterns[0].notes[3].v: was 100, now 71
song.tracks[0].patterns[0].notes[3].o: was 0, now 33
and 12 more changes
```

See also: [`rhythm.make`](cmd-pattern.md#rhythm-make), [`song.swing`](cmd-song.md#song-swing).

## rhythm.make

```text
rhythm.make [from=TEXT] [to=TEXT] [steps=WHOLE] [pad=WHOLE] x=NUMBER [y=NUMBER] [z=NUMBER]
```

Writes the hits of one pad, or of one key, from a place in the rhythm cube. The hits that were there are replaced.

Table: Arguments of rhythm.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | No |  |  | The step where the span starts, counted from 0. It is used in place of `bar`. |
| `to` | string | No |  |  | The rhythm at the end of the syncopation axis, written as `a` is. Without it, `"SYNC"`. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |
| `pad` | whole number | No |  |  | The pad of a drum track, counted from 0. Without it, the command acts on the selected pad. |
| `x` | number | Yes | 0 to 127 |  | The density: 0 is no hits, 32 is 4 hits in 16 steps, and 127 is a hit on every step. |
| `y` | number | No | 0 to 127 |  | The syncopation, from the rhythm `a` at 0 to the rhythm `b` at 127. Without it, 0. |
| `z` | number | No | 0 to 127 |  | The turn: how far the rhythm is moved later, where 8 is one step of 16. Without it, 0. |

Errors: A message that starts `A CORNER IS METRIC, SYNC, EUCLID K (TURN)` when `a` or `b` is not a rhythm.

```spl alone
rhythm.make x=32 pad=0
rhythm.make x=24 y=127 pad=2
```

```result
song.tracks[0].patterns[0].notes length: was 4, now 7
```

See also: [`rhythm.density`](cmd-pattern.md#rhythm-density), [`rhythm.path`](cmd-pattern.md#rhythm-path), [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [Wave cubes](../cubes.md).

## rhythm.path

```text
rhythm.path [places=LIST] [sweep=TRUE] [steps=WHOLE] [pad=WHOLE]
```

Writes the hits of one pad, or of one key, with a different place in the rhythm cube for each bar. A pad shorter than two bars is made four bars long.

Table: Arguments of rhythm.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | No |  |  | Two or more places, each a map with `x`, `y` and `z` from 0 to 127, and `time`, the milliseconds since the place before. They are spread over the bars. |
| `sweep` | true or false | No |  |  | `true` moves from the density now to the far end, one place for each bar, and `places` is not used. |
| `steps` | whole number | No |  |  | The length of the span in steps. It is used in place of `bars`. |
| `pad` | whole number | No |  |  | The pad of a drum track, counted from 0. Without it, the command acts on the selected pad. |

Needs: on a melodic track, a pattern of two bars or more.

```spl alone
rhythm.make x=32 pad=3
rhythm.path pad=3 sweep=true
```

```result
song.tracks[0].patterns[0].notes length: was 4, now 40
song.tracks[0].patterns[0].padSteps: added [0,0,0,64,0,0,0,0]
```

See also: [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.density`](cmd-pattern.md#rhythm-density).

## roll.brush

```text
roll.brush
```

Chooses the brush in the note editor: it paints notes along the grid as the pointer moves.

Changes: the tool of the note editor, not the song.

```spl alone
roll.brush
```

The song does not change.

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.eraser`](cmd-pattern.md#roll-eraser).

## roll.chord

```text
roll.chord value=WHOLE
```

Chooses what the drawing tool of the note editor adds at each click: one note or a chord. It also selects the drawing tool.

Table: Arguments of roll.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 6 |  | 0 is one note, 1 a triad, 2 a seventh, 3 a suspended fourth, 4 an open triad, 5 an octave and 6 a power chord. |

> **Note:** A track in MONO draws one note, and the other choices do nothing there.

```spl alone
track.select track=2
roll.chord value=1
```

The song does not change.

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`chords`](lib-classics.md#chords).

## roll.draw

```text
roll.draw
```

Selects the drawing tool of the note editor. A click then adds a note, or removes the note under it.

```spl alone
roll.draw
```

The song does not change.

See also: [`roll.select`](cmd-pattern.md#roll-select), [`roll.chord`](cmd-pattern.md#roll-chord).

## roll.eraser

```text
roll.eraser
```

Chooses the eraser in the note editor: dragging over notes removes them.

Changes: the tool of the note editor, not the song.

```spl alone
roll.eraser
```

The song does not change.

See also: [`roll.brush`](cmd-pattern.md#roll-brush), [`note.remove`](cmd-pattern.md#note-remove).

## roll.fold

```text
roll.fold value=WHOLE
```

Chooses which rows the note editor shows.

Table: Arguments of roll.fold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 3 |  | 0 is every row, 1 the notes of the scale, 2 the notes of the chord track and 3 the rows that have notes. |

```spl alone
track.select track=2
roll.fold value=1
```

The song does not change.

See also: [`roll.zoom`](cmd-pattern.md#roll-zoom).

## roll.glue

```text
roll.glue
```

Chooses the glue in the note editor: clicking a note joins it to the next one at its pitch.

Changes: the tool of the note editor, not the song.

```spl alone
roll.glue
```

The song does not change.

See also: [`note.join`](cmd-pattern.md#note-join), [`roll.scissors`](cmd-pattern.md#roll-scissors).

## roll.line

```text
roll.line
```

Draw a run in one stroke. Over notes, they keep their rhythm and take the line.

See also: [`roll.fold`](cmd-pattern.md#roll-fold), [`roll.glue`](cmd-pattern.md#roll-glue), [`roll.loudness`](cmd-pattern.md#roll-loudness), [`roll.scissors`](cmd-pattern.md#roll-scissors).

## roll.loudness

```text
roll.loudness
```

Chooses the loudness tool in the note editor: dragging a note up or down changes its velocity.

Changes: the tool of the note editor, not the song.

```spl alone
roll.loudness
```

The song does not change.

See also: [`sel.velocity`](cmd-select.md#sel-velocity), [`roll.draw`](cmd-pattern.md#roll-draw).

## roll.scissors

```text
roll.scissors
```

Chooses the scissors in the note editor: clicking inside a note cuts it there.

Changes: the tool of the note editor, not the song.

```spl alone
roll.scissors
```

The song does not change.

See also: [`note.split`](cmd-pattern.md#note-split), [`roll.glue`](cmd-pattern.md#roll-glue).

## roll.select

```text
roll.select
```

Selects the selection tool of the note editor. A drag then draws a box, and the notes in it are selected.

```spl alone
roll.select
```

The song does not change.

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`sel.all`](cmd-select.md#sel-all).

## roll.snap

```text
roll.snap value=NUMBER
```

Sets the grid that drawing and moving keep to, in steps.

Table: Arguments of roll.snap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 64 |  | The grid in steps. 0 turns it off. |

Changes: the note editor, not the song.

Errors: `roll.snap REFUSED` when the value is under 0 or over 64.

```spl alone
roll.snap value=4
```

The song does not change.

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`sel.move`](cmd-select.md#sel-move).

## roll.under

```text
roll.under value=TEXT
```

What the lane under the notes shows, and a drag in it sets: v, velocity; p, chance; r, repeats.

Table: Arguments of roll.under

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The value to set. |

See also: [`roll.select`](cmd-pattern.md#roll-select), [`roll.snap`](cmd-pattern.md#roll-snap), [`roll.zoom`](cmd-pattern.md#roll-zoom).

## roll.zoom

```text
roll.zoom axis=TEXT [by=WHOLE] [to=NUMBER]
```

Makes the steps of the note editor wider or narrower, or its rows taller or shorter. Notes and drums each keep their own size.

Table: Arguments of roll.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | string | Yes | x, y, both |  | `"x"` for the steps, `"y"` for the rows, or `"both"`. |
| `by` | whole number | No | -1 or 1 |  | 1 zooms in and -1 zooms out, by about a third each time. |
| `to` | number | No | 0, or 3 to 240 for a step and 7 to 90 for a row |  | The size to have, in pixels. 0 is as large as fits. Without it, `d` says which way to go. |

Errors: `roll.zoom REFUSED` at the largest or the smallest size.

```spl alone
roll.zoom axis="x" by=1
roll.zoom axis="both" to=0
# Steps and rows are as large as fits again.
```

The song does not change.

See also: [`roll.fold`](cmd-pattern.md#roll-fold).

## step.accent

```text
step.accent step=WHOLE
```

Turns the accent of a step on or off. An accent plays the step louder, with a sharper attack. An empty step gets a note with an accent, on the root of the key.

Table: Arguments of step.accent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |

Needs: a track in MONO. Changes: the field `a` of the note.

```spl alone
track.select track=1
step.pitch step=0 pitch=36
step.accent step=0
```

```result
song.tracks[1].patterns[0].notes[0].a: was 0, now 1
```

See also: [`step.slide`](cmd-pattern.md#step-slide), [`step.velocity`](cmd-pattern.md#step-velocity), [`step.gate`](cmd-pattern.md#step-gate).

## step.gate

```text
step.gate step=WHOLE
```

Adds a note to an empty step, or removes the note of a step that has one. The new note takes the key of the note before it, or the root of the song's key when there is none.

Table: Arguments of step.gate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |

Needs: a track in MONO.

```spl alone
track.select track=1
step.pitch step=0 pitch=43
step.gate step=4
```

```result
song.tracks[1].patterns[0].notes length: was 1, now 2
```

See also: [`step.pitch`](cmd-pattern.md#step-pitch), [`step.tie`](cmd-pattern.md#step-tie), [`step.accent`](cmd-pattern.md#step-accent).

## step.pitch

```text
step.pitch pitch=WHOLE step=WHOLE
```

Sets the key of a step, and adds a note if the step is empty.

Table: Arguments of step.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pitch` | whole number | Yes | 24 to 84 |  | The key. 36 is C2, and a key out of range becomes the nearest end of the range. |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |

Needs: a track in MONO.

```spl alone
track.select track=1
step.pitch step=0 pitch=36
step.pitch step=6 pitch=48
```

```result
song.tracks[1].patterns[0].notes length: was 1, now 2
```

See also: [`step.gate`](cmd-pattern.md#step-gate), [`step.slide`](cmd-pattern.md#step-slide), [`note.edit`](cmd-pattern.md#note-edit).

## step.slide

```text
step.slide step=WHOLE
```

Turns the slide of a step on or off. A slide glides into the note from the one before. An empty step gets a note with a slide, on the root of the key.

Table: Arguments of step.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |

Needs: a track in MONO. Changes: the field `g` of the note.

```spl alone
track.select track=1
step.pitch step=0 pitch=36
step.pitch step=1 pitch=48
step.slide step=1
```

```result
song.tracks[1].patterns[0].notes[1].g: was 0, now 1
```

See also: [`step.tie`](cmd-pattern.md#step-tie), [`step.accent`](cmd-pattern.md#step-accent), [`acid`](lib-classics.md#acid).

## step.tie

```text
step.tie step=WHOLE
```

Ties a step into the next one, so that its note is 2 steps long. A note that is longer than 1 step is made 1 step long again.

Table: Arguments of step.tie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |

Needs: a track in MONO. Changes: the length of the note.

```spl alone
track.select track=1
step.pitch step=0 pitch=36
step.tie step=0
```

```result
song.tracks[1].patterns[0].notes[0].l: was 1, now 2
```

See also: [`step.gate`](cmd-pattern.md#step-gate), [`step.slide`](cmd-pattern.md#step-slide).

## step.velocity

```text
step.velocity step=WHOLE velocity=WHOLE
```

Sets the velocity of the note on a step: how hard it is played.

Table: Arguments of step.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It is inside the pattern. |
| `velocity` | whole number | Yes | 1 to 127 |  | The velocity. |

Needs: a track in MONO, and a note on the step.

Errors: `A MONO STEP WITH A NOTE` when the step is empty or the track is not in MONO.

```spl alone
track.select track=1
step.pitch step=0 pitch=36
step.velocity step=0 velocity=70
```

```result
song.tracks[1].patterns[0].notes[0].v: was 100, now 70
```

See also: [`step.accent`](cmd-pattern.md#step-accent), [`note.add`](cmd-pattern.md#note-add).

## Related topics

- [Notes and the note editor](../notes.md)
- [Rhythm from numbers](../rhythm.md)
- [Arranging a song](../timeline.md)
- [Counterpoint](../counterpoint.md)
