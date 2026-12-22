# Song and file commands

<!-- reference -->

Song and file commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`disk.delete`](#disk-delete) | Throw this disk away. |
| [`disk.open`](#disk-open) | Open a disk. |
| [`edit.redo`](#edit-redo) | Redo (⌘⇧Z). |
| [`edit.undo`](#edit-undo) | Undo (⌘Z). |
| [`file.export`](#file-export) | Export the song as a floppy PNG. |
| [`file.import`](#file-import) | Open a floppy PNG or a song file. |
| [`file.new`](#file-new) | Start a song: the EMPTY SONG disk, first in the disk box. |
| [`file.open`](#file-open) | Open a song you saved, or a demo. |
| [`file.rename`](#file-rename) | Rename the song. |
| [`file.save`](#file-save) | Save the song to the disk box. |
| [`file.saveAs`](#file-saveas) | Save the song under a new name. |
| [`files.tab`](#files-tab) | Files tab. |
| [`init.part`](#init-part) | Init. |
| [`memory.view`](#memory-view) | The memory, the CPU, or the whole machine reviewed. |
| [`song.bpm`](#song-bpm) | Tempo in beats per minute. |
| [`song.init`](#song-init) | Start an empty song at 120 BPM. |
| [`song.key`](#song-key) | The song key. |
| [`song.master`](#song-master) | Master level. |
| [`song.mode`](#song-mode) | The song in D , its chords and notes moved into it. |
| [`song.modulate`](#song-modulate) | Move the song to D DORIAN, every chord and note with it. |
| [`song.name`](#song-name) | Song name. |
| [`song.put`](#song-put) | The whole song from a script: its tempo, tracks, scenes and sounds (os/doc/song-spl.js). |
| [`song.scale`](#song-scale) | The song scale. |
| [`song.swing`](#song-swing) | Swing. 50% is straight, 66% a triplet shuffle. |
| [`song.tuning`](#song-tuning) | The song's tuning: equal, just, meantone, maqam, gamelan or a Scala file. |

## disk.delete

```text
disk.delete name=TEXT
```

Throw this disk away.

Table: Arguments of disk.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`disk.open`](cmd-song.md#disk-open).

## disk.open

```text
disk.open [file=TEXT] kind=TEXT name=TEXT
```

Open a disk.

Table: Arguments of disk.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `file` | string | No |  |  |  |
| `kind` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`disk.delete`](cmd-song.md#disk-delete).

## edit.redo

```text
edit.redo
```

Redo (⌘⇧Z).

See also: [`edit.undo`](cmd-song.md#edit-undo).

## edit.undo

```text
edit.undo
```

Undo (⌘Z).

See also: [`edit.redo`](cmd-song.md#edit-redo).

## file.export

```text
file.export
```

Export the song as a floppy PNG.

See also: [`file.import`](cmd-song.md#file-import), [`file.new`](cmd-song.md#file-new).

## file.import

```text
file.import
```

Open a floppy PNG or a song file.

See also: [`file.export`](cmd-song.md#file-export), [`file.new`](cmd-song.md#file-new), [`file.open`](cmd-song.md#file-open).

## file.new

```text
file.new
```

Start a song: the EMPTY SONG disk, first in the disk box.

See also: [`file.export`](cmd-song.md#file-export), [`file.import`](cmd-song.md#file-import), [`file.open`](cmd-song.md#file-open), [`file.rename`](cmd-song.md#file-rename).

## file.open

```text
file.open
```

Open a song you saved, or a demo.

See also: [`file.import`](cmd-song.md#file-import), [`file.new`](cmd-song.md#file-new), [`file.rename`](cmd-song.md#file-rename), [`file.save`](cmd-song.md#file-save).

## file.rename

```text
file.rename value=TEXT
```

Rename the song.

Table: Arguments of file.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`file.new`](cmd-song.md#file-new), [`file.open`](cmd-song.md#file-open), [`file.save`](cmd-song.md#file-save), [`file.saveAs`](cmd-song.md#file-saveas).

## file.save

```text
file.save
```

Save the song to the disk box.

See also: [`file.open`](cmd-song.md#file-open), [`file.rename`](cmd-song.md#file-rename), [`file.saveAs`](cmd-song.md#file-saveas).

## file.saveAs

```text
file.saveAs [checkName=TRUE] value=TEXT
```

Save the song under a new name.

Table: Arguments of file.saveAs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `checkName` | true or false | No |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`file.rename`](cmd-song.md#file-rename), [`file.save`](cmd-song.md#file-save).

## files.tab

```text
files.tab v=WHOLE
```

Files tab.

Table: Arguments of files.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

## init.part

```text
init.part i=WHOLE
```

Init.

Table: Arguments of init.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

## memory.view

```text
memory.view value=WHOLE
```

The memory, the CPU, or the whole machine reviewed.

Table: Arguments of memory.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

## song.bpm

```text
song.bpm value=NUMBER
```

Tempo in beats per minute.

Table: Arguments of song.bpm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 40 to 240 | 120 |  |

```spl alone
song.bpm value=207
```

```result
song.bpm: was 120, now 207
```

See also: [`song.init`](cmd-song.md#song-init), [`song.key`](cmd-song.md#song-key).

## song.init

```text
song.init
```

Start an empty song at 120 BPM.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
track.select t=1
note.add notes=[{s: 0, n: 48, l: 4, v: 100}, {s: 8, n: 55, l: 4, v: 90}]
song.init
```

```result
song.tracks[1].patterns[0].notes length: was 2, now 0
```

See also: [`song.bpm`](cmd-song.md#song-bpm), [`song.key`](cmd-song.md#song-key), [`song.master`](cmd-song.md#song-master).

## song.key

```text
song.key value=NUMBER
```

The song key.

Table: Arguments of song.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 11 | 0 |  |

```spl alone
song.key value=10
```

```result
song.key: was 0, now 10
```

See also: [`song.bpm`](cmd-song.md#song-bpm), [`song.init`](cmd-song.md#song-init), [`song.master`](cmd-song.md#song-master), [`song.mode`](cmd-song.md#song-mode).

## song.master

```text
song.master value=NUMBER
```

Master level.

Table: Arguments of song.master

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 85 |  |

```spl alone
song.master value=84
```

```result
song.master: was 85, now 84
```

See also: [`song.init`](cmd-song.md#song-init), [`song.key`](cmd-song.md#song-key), [`song.mode`](cmd-song.md#song-mode), [`song.modulate`](cmd-song.md#song-modulate).

## song.mode

```text
song.mode value=WHOLE
```

The song in D , its chords and notes moved into it.

Table: Arguments of song.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

```spl alone
song.mode value=13
```

```result
song.scale: was "MINOR", now "CHAHARGAH"
song.prog.text: was "i VI III VII", now "I VI+ iii viio"
song.progs[0].chords[0].q: was "MIN", now "MAJ"
song.progs[0].chords[1].q: was "MAJ", now "AUG"
and 2 more changes
```

See also: [`song.key`](cmd-song.md#song-key), [`song.master`](cmd-song.md#song-master), [`song.modulate`](cmd-song.md#song-modulate), [`song.name`](cmd-song.md#song-name).

## song.modulate

```text
song.modulate [key=WHOLE] [move=TEXT] [scale=TEXT]
```

Move the song to D DORIAN, every chord and note with it.

Table: Arguments of song.modulate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | whole number | No |  |  |  |
| `move` | string | No |  |  |  |
| `scale` | string | No |  |  |  |

```spl alone
song.modulate move="PARALLEL"
```

```result
song.scale: was "MINOR", now "MAJOR"
song.prog.text: was "i VI III VII", now "I vi iii viio"
song.progs[0].chords[0].q: was "MIN", now "MAJ"
song.progs[0].chords[1].q: was "MAJ", now "MIN"
and 2 more changes
```

See also: [`song.master`](cmd-song.md#song-master), [`song.mode`](cmd-song.md#song-mode), [`song.name`](cmd-song.md#song-name), [`song.put`](cmd-song.md#song-put).

## song.name

```text
song.name value=NUMBER
```

Song name.

Table: Arguments of song.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | UNTITLED |  |

```spl alone
song.name value="SONG 82"
```

```result
song.name: was "UNTITLED", now "SONG 82"
```

See also: [`song.mode`](cmd-song.md#song-mode), [`song.modulate`](cmd-song.md#song-modulate), [`song.put`](cmd-song.md#song-put), [`song.scale`](cmd-song.md#song-scale).

## song.put

```text
song.put value=MAP
```

The whole song from a script: its tempo, tracks, scenes and sounds (os/doc/song-spl.js).

Table: Arguments of song.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  |  |

```spl alone
song.put value={name: "MINE", tracks: [{name: "BASS"}]}
```

```result
song.name: was "UNTITLED", now "MINE"
song.sections length: was 1, now 0
song.tracks length: was 8, now 1
song.scenes[0].pats length: was 8, now 1
and 18 more changes
```

See also: [`song.modulate`](cmd-song.md#song-modulate), [`song.name`](cmd-song.md#song-name), [`song.scale`](cmd-song.md#song-scale), [`song.swing`](cmd-song.md#song-swing).

## song.scale

```text
song.scale value=NUMBER
```

The song scale.

Table: Arguments of song.scale

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | MINOR |  |

```spl alone
song.scale value="CHAHARGAH"
```

```result
song.scale: was "MINOR", now "CHAHARGAH"
```

See also: [`song.name`](cmd-song.md#song-name), [`song.put`](cmd-song.md#song-put), [`song.swing`](cmd-song.md#song-swing), [`song.tuning`](cmd-song.md#song-tuning).

## song.swing

```text
song.swing value=NUMBER
```

Swing. 50% is straight, 66% a triplet shuffle.

Table: Arguments of song.swing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 50 to 75 | 50 |  |

```spl alone
song.swing value=71
```

```result
song.swing: was 50, now 71
```

See also: [`song.put`](cmd-song.md#song-put), [`song.scale`](cmd-song.md#song-scale), [`song.tuning`](cmd-song.md#song-tuning).

## song.tuning

```text
song.tuning value=WHOLE
```

The song's tuning: equal, just, meantone, maqam, gamelan or a Scala file.

Table: Arguments of song.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

```spl alone
song.tuning value=10
```

```result
song.tuning: added a map
```

See also: [`song.scale`](cmd-song.md#song-scale), [`song.swing`](cmd-song.md#song-swing).
