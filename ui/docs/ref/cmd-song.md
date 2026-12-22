# Song and file commands

<!-- reference -->

These commands set what every track shares: the tempo, the key, the scale and the tuning. They also start, save, open and export songs, and take back changes.

A song starts at 120 beats per minute in C minor. `song.key` and `song.scale` change what the chords and the scale tools follow. The notes in the patterns stay where they are. `song.modulate` and `song.mode` move the notes and the chords too.

Each command in a script is one step of **UNDO**. `song.init`, `song.put` and `disk.open` replace the whole song, and `edit.undo` brings the old one back.

The commands that start with `file`, `files` and `disk` belong to the full machine. The disk box holds the songs you saved, and the demos.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`disk.delete`](#disk-delete) | Deletes a saved song from the disk box. |
| [`disk.open`](#disk-open) | Opens a song from the disk box in place of the one that is open. |
| [`edit.redo`](#edit-redo) | Makes the last change again after `edit.undo` took it back. |
| [`edit.undo`](#edit-undo) | Takes back the last change to the song. |
| [`file.export`](#file-export) | Saves the song as a file: a picture of a floppy disk, in PNG format, with the whole song inside it. |
| [`file.import`](#file-import) | Asks for a file and opens the song in it: a floppy PNG, or a song in JSON format. |
| [`file.new`](#file-new) | Opens the FILES page at the disk box, where the first disk is an empty song. |
| [`file.open`](#file-open) | Opens the FILES page at the disk box, with your songs and the demos. |
| [`file.rename`](#file-rename) | Changes the name of the song. |
| [`file.save`](#file-save) | Saves the song in the disk box under its own name, in place of an older copy with that name. |
| [`file.saveAs`](#file-saveas) | Saves the song in the disk box under a new name. |
| [`files.tab`](#files-tab) | Chooses a tab of the FILES page. |
| [`init.part`](#init-part) | Puts one part of the song back to its empty state: a track, a pattern, a sound, the effects or the arrangement. |
| [`limits.converter`](#limits-converter) | Sets the converter for every track that has none of its own. |
| [`limits.preset`](#limits-preset) | Replaces all the limits of the song with a named set. |
| [`limits.set`](#limits-set) | Sets one limit on what the song may use of the engine, or removes it. |
| [`memory.view`](#memory-view) | Chooses what the MEMORY page shows. |
| [`song.bpm`](#song-bpm) | Sets the tempo in beats per minute. |
| [`song.init`](#song-init) | Replaces the song with an empty one: eight tracks with no notes, at 120 beats per minute in C minor. |
| [`song.key`](#song-key) | Sets the note that the scale and the chords start from. |
| [`song.master`](#song-master) | Sets the level of the whole song. |
| [`song.mode`](#song-mode) | Moves the song into another scale on the same key, with its chords and its notes. |
| [`song.modulate`](#song-modulate) | Moves the song to another key or scale, with its chords and its notes. |
| [`song.name`](#song-name) | Sets the name of the song. |
| [`song.put`](#song-put) | Replaces the song with one written as a map: its tempo, tracks, scenes and sounds. |
| [`song.scale`](#song-scale) | Sets the scale of the song. |
| [`song.swing`](#song-swing) | Plays every second step late, for a rhythm that swings. |
| [`song.tuning`](#song-tuning) | Chooses the tuning of the whole song from the list that comes with STELLATE. |

## disk.delete

```text
disk.delete name=TEXT
```

Deletes a saved song from the disk box. The song that is open stays open.

Table: Arguments of disk.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the saved song. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** `edit.undo` does not bring the disk back.

```spl alone
file.saveAs value="SKETCH"
disk.delete name="SKETCH"
```

The song does not change.

See also: [`file.saveAs`](cmd-song.md#file-saveas), [`disk.open`](cmd-song.md#disk-open).

## disk.open

```text
disk.open [file=TEXT] kind=TEXT name=TEXT
```

Opens a song from the disk box in place of the one that is open.

Table: Arguments of disk.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `file` | string | No |  |  | The file of a demo, such as `"river.json"`. A song you saved does not need it. |
| `kind` | string | Yes | demo, song |  | `"demo"` for a song that comes with STELLATE, or `"song"` for one you saved. |
| `name` | string | Yes |  |  | The name of the song. |

Changes: the whole song, as one step of undo.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
disk.open kind="demo" file="river.json" name="RIVER"
```

```result
song.name: was "UNTITLED", now "RIVER"
song.bpm: was 120, now 104
song.swing: was 50, now 56
song.key: was 0, now 2
and 197 more changes
```

See also: [`file.save`](cmd-song.md#file-save), [`file.open`](cmd-song.md#file-open), [`song.put`](cmd-song.md#song-put).

## edit.redo

```text
edit.redo
```

Makes the last change again after `edit.undo` took it back.

Needs: a change that was undone, and no new change since.

```spl alone
song.bpm value=96
edit.undo
edit.redo
```

```result
song.bpm: was 120, now 96
```

See also: [`edit.undo`](cmd-song.md#edit-undo).

## edit.undo

```text
edit.undo
```

Takes back the last change to the song. Use it again to go further back.

```spl alone
song.bpm value=96
edit.undo
```

```result
song.bpm: was 96, now 120
```

See also: [`edit.redo`](cmd-song.md#edit-redo), [How these documents work](../documents.md).

## file.export

```text
file.export
```

Saves the song as a file: a picture of a floppy disk, in PNG format, with the whole song inside it.

```spl alone
song.name value="NIGHT TRAIN"
file.export
```

The song does not change.

See also: [`file.import`](cmd-song.md#file-import), [`file.save`](cmd-song.md#file-save), [Songs and files](../files.md).

## file.import

```text
file.import
```

Asks for a file and opens the song in it: a floppy PNG, or a song in JSON format.

```spl alone
file.import
```

The song does not change.

See also: [`file.export`](cmd-song.md#file-export), [`disk.open`](cmd-song.md#disk-open).

## file.new

```text
file.new
```

Opens the FILES page at the disk box, where the first disk is an empty song. The song does not change until you choose one.

```spl alone
file.new
```

The song does not change.

See also: [`song.init`](cmd-song.md#song-init), [`file.open`](cmd-song.md#file-open).

## file.open

```text
file.open
```

Opens the FILES page at the disk box, with your songs and the demos.

```spl alone
file.open
```

The song does not change.

See also: [`disk.open`](cmd-song.md#disk-open), [`file.import`](cmd-song.md#file-import).

## file.rename

```text
file.rename value=TEXT
```

Changes the name of the song. A saved copy under the old name stays in the disk box.

Table: Arguments of file.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The new name, up to 24 characters. A longer name changes nothing. |

```spl alone
file.rename value="NIGHT TRAIN"
```

```result
song.name: was "UNTITLED", now "NIGHT TRAIN"
```

See also: [`song.name`](cmd-song.md#song-name), [`file.saveAs`](cmd-song.md#file-saveas).

## file.save

```text
file.save
```

Saves the song in the disk box under its own name, in place of an older copy with that name.

```spl alone
song.name value="NIGHT TRAIN"
file.save
```

The song does not change.

See also: [`file.saveAs`](cmd-song.md#file-saveas), [`file.export`](cmd-song.md#file-export), [Songs and files](../files.md).

## file.saveAs

```text
file.saveAs [checkName=TRUE] value=TEXT
```

Saves the song in the disk box under a new name. The open song takes that name.

Table: Arguments of file.saveAs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `checkName` | true or false | No |  |  | `true` asks before it replaces a saved song with the same name. Without it, the old copy is replaced. |
| `value` | string | Yes |  |  | The new name, up to 24 characters. |

```spl alone
file.saveAs value="NIGHT TRAIN SLOW"
```

```result
song.name: was "UNTITLED", now "NIGHT TRAIN SLOW"
```

See also: [`file.save`](cmd-song.md#file-save), [`file.rename`](cmd-song.md#file-rename).

## files.tab

```text
files.tab v=WHOLE
```

Chooses a tab of the FILES page.

Table: Arguments of files.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 1 to 3 |  | 1 is the disk box, 2 the presets, and 3 the parts of a song that can be started again. |

```spl alone
go.files
files.tab v=2
```

The song does not change.

See also: [`file.open`](cmd-song.md#file-open), [`init.part`](cmd-song.md#init-part), [`preset.load`](cmd-sound.md#preset-load).

## init.part

```text
init.part i=WHOLE
```

Puts one part of the song back to its empty state: a track, a pattern, a sound, the effects or the arrangement.

Table: Arguments of init.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes | 0 to 13 |  | The part. 0 is the song, 1 the selected track, 2 its pattern, 3 all its patterns, 4 its sound or the selected pad, and 5 a kit of 8 plain pads. 6 is the operator, 7 the send effects, 8 the inserts of the track, 9 its mangles, 10 the arrangement and 11 the scenes. 12 is the levels, places and sends of every track, and 13 the drawn wavetables. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** Part 9 leaves the mangles of a pattern in place. Use `mangle.remove` for those.

```spl alone
track.select t=1
phrase.put text="c2 eb g c3"
init.part i=2
```

```result
song.tracks[1].patterns[0].notes length: was 4, now 0
```

See also: [`song.init`](cmd-song.md#song-init), [`pattern.clear`](cmd-pattern.md#pattern-clear).

## limits.converter

```text
limits.converter value=TEXT
```

Sets the converter for every track that has none of its own.

Table: Arguments of limits.converter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | SONG, CLEAN, LADDER, 8-BIT |  | `"SONG"` leaves the choice to the song. `"CLEAN"` adds nothing, `"LADDER"` is 16 bits at 39 kHz, and `"8-BIT"` is 8 bits at 32 kHz. |

Changes: the field `limits.converter` of the song.

Errors: `A CONVERTER IS ONE OF SONG, CLEAN, LADDER, 8-BIT` for any other name.

```spl alone
limits.converter value="LADDER"
```

```result
song.limits.converter: added "LADDER"
```

See also: [`limits.set`](cmd-song.md#limits-set), [`track.dac`](cmd-track.md#track-dac), [Limits](../limits.md).

## limits.preset

```text
limits.preset name=TEXT
```

Replaces all the limits of the song with a named set.

Table: Arguments of limits.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The set: `"FREE"`, `"16 BIT 44 KHZ"`, `"256 OPERATORS"`, `"32 OPERATORS"`, `"12 BIT 26 KHZ"`, `"8 BIT 22 KHZ"` or `"3 VOICES"`. |

Changes: the field `limits` of the song.

Errors: `LIMITS START FROM` and the list of names, for any other name.

> **Note:** [Limits](../limits.md#named-sets-of-limits) has a table of what each set holds. `"FREE"` removes every limit.

```spl alone
limits.preset name="3 VOICES"
say song.limits
```

```result
{tracks: 3, voices: 3}
```

See also: [`limits.set`](cmd-song.md#limits-set), [`limits.converter`](cmd-song.md#limits-converter), [Limits](../limits.md).

## limits.set

```text
limits.set key=TEXT value=NUMBER
```

Sets one limit on what the song may use of the engine, or removes it.

Table: Arguments of limits.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The limit: `tracks`, `voices`, `operators`, `slots`, `effects`, `rate`, `bits` or `memory`. |
| `value` | number | Yes |  |  | The number. 0 removes the limit. A number out of the range goes to the nearest end of it. |

Changes: the field `limits` of the song.

Errors: `A LIMIT IS ONE OF` and the list of names, for any other key.

> **Note:** [Limits](../limits.md#what-a-song-may-use) has the range of each limit. A song without `limits` starts from the rules that it plays under, so the other limits do not change.

```spl alone
limits.set key="voices" value=8
limits.set key="bits" value=12
say song.limits
```

```result
{voices: 8, bits: 12}
```

See also: [`limits.preset`](cmd-song.md#limits-preset), [`limits.converter`](cmd-song.md#limits-converter), [Limits](../limits.md).

## memory.view

```text
memory.view value=WHOLE
```

Chooses what the MEMORY page shows.

Table: Arguments of memory.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 2 |  | 0 is the memory, 1 the work of the processor, and 2 the whole system. |

```spl alone
go.memory
memory.view value=1
```

The song does not change.

See also: [`go.memory`](cmd-view.md#go-memory), [`limits.set`](cmd-song.md#limits-set), [Memory and the budget](../memory.md).

## song.bpm

```text
song.bpm value=NUMBER
```

Sets the tempo in beats per minute.

Table: Arguments of song.bpm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 20 to 300 | 120 | The tempo. The control on the screen stops at 40 and 240, and a script can go from 20 to 300. Parts of a beat work, such as 92.5. |

```spl alone
song.bpm value=92
```

```result
song.bpm: was 120, now 92
```

See also: [`song.swing`](cmd-song.md#song-swing), [`track.div`](cmd-track.md#track-div), [The clock shop](../clocks.md).

## song.init

```text
song.init
```

Replaces the song with an empty one: eight tracks with no notes, at 120 beats per minute in C minor.

Changes: the whole song, as one step of undo.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
song.init
say len(song.tracks)
```

```result
8
```

See also: [`song.put`](cmd-song.md#song-put), [`init.part`](cmd-song.md#init-part), [`edit.undo`](cmd-song.md#edit-undo).

## song.key

```text
song.key value=NUMBER
```

Sets the note that the scale and the chords start from. The notes of the patterns stay where they are.

Table: Arguments of song.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 11, or C to B | 0 | The key, by name or by number: 0 is C, 1 is C#, and 11 is B. |

```spl alone
song.key value="D"
song.scale value="DORIAN"
```

```result
song.scale: was "MINOR", now "DORIAN"
```

See also: [`song.modulate`](cmd-song.md#song-modulate), [`song.scale`](cmd-song.md#song-scale), [Chords and voices](../chords.md).

## song.master

```text
song.master value=NUMBER
```

Sets the level of the whole song.

Table: Arguments of song.master

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 85 | The level. 0 is silence. |

```spl alone
song.master value=70
```

```result
song.master: was 85, now 70
```

See also: [`track.level`](cmd-track.md#track-level), [Mixing](../mixing.md).

## song.mode

```text
song.mode value=WHOLE
```

Moves the song into another scale on the same key, with its chords and its notes.

Table: Arguments of song.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 15 |  | The scale, by its place in the list of `song.scale`: 0 is MAJOR, 1 MINOR and 2 DORIAN. |

Changes: the scale, the chords, and the notes of every melodic track.

```spl alone
track.select t=2
phrase.put text="c4 eb g bb"
song.mode value=0
```

```result
song.scale: was "MINOR", now "MAJOR"
song.tracks[2].patterns[0].notes[1].n: was 63, now 64
song.tracks[2].patterns[0].notes[3].n: was 70, now 71
song.prog.text: was "i VI III VII", now "I vi iii viio"
and 4 more changes
```

See also: [`song.modulate`](cmd-song.md#song-modulate), [`song.scale`](cmd-song.md#song-scale).

## song.modulate

```text
song.modulate [key=WHOLE] [move=TEXT] [scale=TEXT]
```

Moves the song to another key or scale, with its chords and its notes. Drum and audio tracks stay as they are.

Table: Arguments of song.modulate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | whole number | No | 0 to 11 |  | The new key: 0 is C and 11 is B. Without it, the key stays. |
| `move` | string | No | UP, DOWN, RELATIVE, PARALLEL |  | A move in place of `key` and `scale`. `"UP"` and `"DOWN"` go a fifth up or down. `"RELATIVE"` goes to the relative major or minor, and `"PARALLEL"` changes between major and minor on the same key. |
| `scale` | string | No |  |  | The name of the new scale. Without it, the scale stays. |

Changes: the key, the scale, the chords, and the notes of every melodic track.

```spl alone
track.select t=2
phrase.put text="c4 eb g bb"
song.modulate key=2 scale="MINOR"
```

```result
song.key: was 0, now 2
song.tracks[2].patterns[0].notes[0].n: was 60, now 62
song.tracks[2].patterns[0].notes[1].n: was 63, now 65
song.tracks[2].patterns[0].notes[2].n: was 67, now 69
and 1 more changes
```

See also: [`song.key`](cmd-song.md#song-key), [`song.mode`](cmd-song.md#song-mode), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## song.name

```text
song.name value=NUMBER
```

Sets the name of the song.

Table: Arguments of song.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 24 characters | UNTITLED | The name, in double quotes, up to 24 characters. A longer name changes nothing. |

```spl alone
song.name value="NIGHT TRAIN"
```

```result
song.name: was "UNTITLED", now "NIGHT TRAIN"
```

See also: [`file.rename`](cmd-song.md#file-rename), [`file.save`](cmd-song.md#file-save).

## song.put

```text
song.put value=MAP
```

Replaces the song with one written as a map: its tempo, tracks, scenes and sounds. A field that is left out takes its starting value.

Table: Arguments of song.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The song: a map with a list of `tracks`, which is the one field it needs. |

Changes: the whole song, as one step of undo.

Errors: `song.put REFUSED` with the reason, such as `A SONG NEEDS A LIST OF TRACKS`.

```spl alone
song.put value={name: "SKETCH", bpm: 90, tracks: [{name: "BASS", mode: "MONO"}, {name: "KEYS"}]}
say song.tracks[0].name
```

```result
BASS
```

See also: [`song.init`](cmd-song.md#song-init), [Songs and files](../files.md), [`track.add`](cmd-track.md#track-add).

## song.scale

```text
song.scale value=NUMBER
```

Sets the scale of the song. The notes of the patterns stay where they are.

Table: Arguments of song.scale

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | MAJOR, MINOR, DORIAN, PHRYGIAN, LYDIAN, MIXOLYDIAN, HARMONIC MIN, PENTA MAJOR, PENTA MINOR, BLUES, HIJAZ, SHUR, HOMAYUN, CHAHARGAH, PELOG, CHROMATIC | MINOR | The scale, by name or by its place in this list, counted from 0. |

```spl alone
song.key value="A"
song.scale value="PENTA MINOR"
```

```result
song.scale: was "MINOR", now "PENTA MINOR"
```

See also: [`song.mode`](cmd-song.md#song-mode), [`song.modulate`](cmd-song.md#song-modulate), [`track.snap`](cmd-track.md#track-snap), [Tunings and scales](../tunings.md).

## song.swing

```text
song.swing value=NUMBER
```

Plays every second step late, for a rhythm that swings.

Table: Arguments of song.swing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 50 to 75 | 50 | The part of each pair of steps that the first step takes, in percent. 50 is straight, and 66 is the feel of a triplet. |

```spl alone
song.bpm value=94
song.swing value=58
```

```result
song.swing: was 50, now 58
```

See also: [`song.bpm`](cmd-song.md#song-bpm), [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`track.human`](cmd-track.md#track-human).

## song.tuning

```text
song.tuning value=WHOLE
```

Chooses the tuning of the whole song from the list that comes with STELLATE.

Table: Arguments of song.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 12 |  | The tuning: 0 is twelve equal steps, 1 pure intervals, 2 Pythagorean, 3 meantone. 4 and 5 are 19 and 24 equal steps. 6 is Rast, 7 Bayati, 8 Shur, 9 Homayun, 10 Chahargah, 11 slendro and 12 pelog. |

```spl alone
song.tuning value=1
```

```result
song.tuning: added a map
```

See also: [`tuning.set`](cmd-track.md#tuning-set), [`tuning.import`](cmd-track.md#tuning-import), [Tunings and scales](../tunings.md).

## Related topics

- [A first song](../first-song.md)
- [Chords and voices](../chords.md)
- [Tunings and scales](../tunings.md)
- [Songs and files](../files.md)
- [How these documents work](../documents.md)
