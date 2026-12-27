# Song and file commands

<!-- reference -->

These commands set what every track shares: the tempo, the key, the scale and the tuning. They also start, save, open and export songs, and take back changes.

A song starts at 120 beats per minute in C minor. `song.key` and `song.scale` change what the chords and the scale tools follow. The notes in the patterns stay where they are. `song.modulate` and `song.mode` move the notes and the chords too.

Each command in a script is one step of **UNDO**. `song.init`, `song.put` and `disk.open` replace the whole song, and `edit.undo` brings the old one back.

The commands that start with `disk` work on the disk box, which holds the demos and songs that were saved by name.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`disk.open`](#disk-open) | Opens a song from the disk box in place of the one that is open. |
| [`disk.remove`](#disk-remove) | Deletes a saved song from the disk box. |
| [`edit.redo`](#edit-redo) | Makes the last change again after `edit.undo` took it back. |
| [`edit.undo`](#edit-undo) | Takes back the last change to the song. |
| [`file.rename`](#file-rename) | Changes the name of the song. |
| [`init.part`](#init-part) | Puts one part of the song back to its empty state: a track, a pattern, a sound, the effects or the arrangement. |
| [`io.bus.add`](#io-bus-add) | Names a mono or stereo input or output of the sound card. |
| [`io.bus.remove`](#io-bus-remove) | Takes an input or output off the list. |
| [`io.bus.rename`](#io-bus-rename) | Gives an input or output another name. |
| [`io.hwInsert.set`](#io-hwinsert-set) | Keeps the output, the input and the delay of an effect outside the computer. |
| [`io.lowLatency`](#io-lowlatency) | Leaves out the effects that make an armed track late, while you play. |
| [`io.midi.set`](#io-midi-set) | Keeps how a MIDI port is used in this song. |
| [`io.track.arm`](#io-track-arm) | Arms a track, or takes the arm off. |
| [`io.track.cueSend`](#io-track-cuesend) | Sets how much of a track goes to a headphone mix. |
| [`io.track.inputBus`](#io-track-inputbus) | Chooses the input that a track records. |
| [`io.track.monitor`](#io-track-monitor) | Sets when a track lets you hear its input. |
| [`io.track.outputBus`](#io-track-outputbus) | Chooses the output that a track plays to. |
| [`limits.converter`](#limits-converter) | Sets the converter for every track that has none of its own. |
| [`limits.preset`](#limits-preset) | Replaces all the limits of the song with a named set. |
| [`limits.set`](#limits-set) | Sets one limit on what the song may use of the engine, or removes it. |
| [`song.audition`](#song-audition) | Puts a song in the place of the one you have, to hear it before you choose. |
| [`song.auditionEnd`](#song-auditionend) | Ends a listen that `song.audition` began: keeps the song that is heard, or puts the one you had back. |
| [`song.bpm`](#song-bpm) | Sets the tempo in beats per minute. |
| [`song.edit`](#song-edit) | Makes a list of changes to the song in one step. |
| [`song.export`](#song-export) | Makes files of the song: the mix, a file for each track, the notes as MIDI or MusicXML, a floppy picture, a drawn score or a project file. |
| [`song.exportStop`](#song-exportstop) | Gives up the export that is under way. |
| [`song.import`](#song-import) | Opens a MIDI or MusicXML file as a new song, or adds its parts to the song that is open. |
| [`song.init`](#song-init) | Replaces the song with an empty one: eight tracks with no notes, at 120 beats per minute in C minor. |
| [`song.key`](#song-key) | Sets the note that the scale and the chords start from. |
| [`song.line`](#song-line) | Makes a whole song from one line of text, or adds one part to the song that is open. |
| [`song.load`](#song-load) | Puts a whole song in the place of this one. |
| [`song.master`](#song-master) | Sets the level of the whole song. |
| [`song.meter`](#song-meter) | Sets the time signature: how many beats a bar has, and which note is one beat. |
| [`song.mode`](#song-mode) | Moves the song into another scale on the same key, with its chords and its notes. |
| [`song.modulate`](#song-modulate) | Moves the song to another key or scale, with its chords and its notes. |
| [`song.name`](#song-name) | Sets the name of the song. |
| [`song.player`](#song-player) | Sets how much the players shape a song that came from a score. |
| [`song.put`](#song-put) | Replaces the song with one written as a map: its tempo, tracks, scenes and sounds. |
| [`song.ref`](#song-ref) | Sets the pitch that the song is tuned from. |
| [`song.scale`](#song-scale) | Sets the scale of the song. |
| [`song.swell`](#song-swell) | Makes every bar breathe: above 0 its first half goes faster and its second half slower, and below 0 the other way. |
| [`song.swing`](#song-swing) | Plays every second step late, for a rhythm that swings. |
| [`song.tapTempo`](#song-taptempo) | Call once on each beat. |
| [`song.tuning`](#song-tuning) | Chooses the tuning of the whole song from the list that comes with STELLATE. |
| [`song.zoom`](#song-zoom) | Makes the bars of the song wider or narrower. |
| [`tempo.clear`](#tempo-clear) | Makes the tempo one all through: it takes away every point of the curve and the swell. |
| [`tempo.here`](#tempo-here) | The tempo at a bar, or where the song is. A tempo line keeps its shape: all of it is faster or slower by as much. |
| [`tempo.point`](#tempo-point) | Puts a point on the tempo curve: the tempo at a bar. |
| [`tempo.pointRemove`](#tempo-pointremove) | Takes a point out of the tempo curve. |
| [`tempo.points`](#tempo-points) | Draws the whole tempo curve at once, in place of the one there is. |
| [`tempo.shape`](#tempo-shape) | Sets how the tempo goes on from one point of the curve to the next: held, in a line, late or early. |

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
song.limits: removed
song.name: was "UNTITLED", now "RIVER"
song.bpm: was 120, now 104
song.swing: was 50, now 56
and 32 more changes
```

See also: [`song.put`](cmd-song.md#song-put).

## disk.remove

```text
disk.remove name=TEXT
```

Deletes a saved song from the disk box. The song that is open stays open.

Table: Arguments of disk.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the saved song. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** `edit.undo` does not bring the disk back.

```spl alone
disk.remove name="SKETCH"
```

The song does not change.

See also: [`disk.open`](cmd-song.md#disk-open).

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

See also: [`song.name`](cmd-song.md#song-name).

## init.part

```text
init.part part=WHOLE
```

Puts one part of the song back to its empty state: a track, a pattern, a sound, the effects or the arrangement.

Table: Arguments of init.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes | 0 to 13 |  | The part. 0 is the song, 1 the selected track, 2 its pattern, 3 all its patterns, 4 its sound or the selected pad, and 5 a kit of 8 plain pads. 6 is the operator, 7 the send effects, 8 the inserts of the track, 9 its mangles, 10 the arrangement and 11 the scenes. 12 is the levels, places and sends of every track, and 13 the drawn wave cubes. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** Part 9 leaves the mangles of a pattern in place. Use `mangle.remove` for those.

```spl alone
track.select track=1
phrase.put text="c2 eb g c3"
init.part part=2
```

```result
song.tracks[1].patterns[0].notes length: was 4, now 0
```

See also: [`song.init`](cmd-song.md#song-init), [`pattern.clear`](cmd-pattern.md#pattern-clear).

## io.bus.add

```text
io.bus.add way=TEXT name=TEXT [width=WHOLE] [firstChannel=WHOLE]
```

Names a mono or stereo input or output of the sound card. The song keeps this. It does not change the sound yet.

Table: Arguments of io.bus.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `way` | string | Yes |  |  | `"in"` for an input, `"out"` for an output. |
| `name` | string | Yes |  |  | Its name. |
| `width` | whole number | No |  |  | 1 for mono, 2 for stereo. |
| `firstChannel` | whole number | No |  |  | Its first channel, counted from 0. Left out, it is after the last one in use. |

```spl alone
io.bus.add way="in" name="VOICE" width=1
say song.io.inputBuses[1].name
```

```result
VOICE
```

See also: [`io.bus.rename`](cmd-song.md#io-bus-rename), [`io.bus.remove`](cmd-song.md#io-bus-remove).

## io.bus.remove

```text
io.bus.remove way=TEXT index=WHOLE
```

Takes an input or output off the list. The first one stays.

Table: Arguments of io.bus.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `way` | string | Yes |  |  | `"in"` for an input, `"out"` for an output. |
| `index` | whole number | Yes |  |  | Its place in the list, counted from 0. |

```spl alone
io.bus.add way="in" name="VOICE"
io.bus.remove way="in" index=1
```

```result
song.io.inputBuses length: was 2, now 1
```

See also: [`io.bus.add`](cmd-song.md#io-bus-add).

## io.bus.rename

```text
io.bus.rename way=TEXT index=WHOLE name=TEXT
```

Gives an input or output another name.

Table: Arguments of io.bus.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `way` | string | Yes |  |  | `"in"` for an input, `"out"` for an output. |
| `index` | whole number | Yes |  |  | Its place in the list, counted from 0. |
| `name` | string | Yes |  |  | The new name. |

```spl alone
io.bus.rename way="in" index=0 name="DESK"
```

```result
song.io: added a map
```

See also: [`io.bus.add`](cmd-song.md#io-bus-add).

## io.hwInsert.set

```text
io.hwInsert.set sendBus=WHOLE returnBus=WHOLE [latencySamples=WHOLE] [calibrated=TRUE|WHOLE]
```

Keeps the output, the input and the delay of an effect outside the computer. The song keeps this. It does not change the sound yet.

Table: Arguments of io.hwInsert.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sendBus` | whole number | Yes |  |  | The output, counted from 0. -1 is none. |
| `returnBus` | whole number | Yes |  |  | The input, counted from 0. -1 is none. |
| `latencySamples` | whole number | No |  |  | How late the sound comes back, in samples. |
| `calibrated` | true or false or whole number | No |  |  | 1 when the delay was measured. |

```spl alone
io.hwInsert.set sendBus=1 returnBus=0 latencySamples=512
```

```result
song.io: added a map
```

See also: [`io.bus.add`](cmd-song.md#io-bus-add).

## io.lowLatency

```text
io.lowLatency limitMs=NUMBER [active=TRUE|WHOLE]
```

Leaves out the effects that make an armed track late, while you play.

Table: Arguments of io.lowLatency

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `limitMs` | number | Yes |  |  | The longest delay an effect may have, in milliseconds. |
| `active` | true or false or whole number | No |  |  | 1 turns it on and 0 off. Left out, any limit above 0 turns it on. |

```spl alone
io.track.arm track=1 value=1
io.lowLatency limitMs=5
```

```result
song.io: added a map
```

See also: [`io.track.arm`](cmd-song.md#io-track-arm).

## io.midi.set

```text
io.midi.set portId=TEXT [name=TEXT] [isInput=TRUE|WHOLE] [enabled=TRUE|WHOLE] [clock=TRUE|WHOLE] [sync=TRUE|WHOLE] [expression=TRUE|WHOLE] [channel=WHOLE] [offsetMs=WHOLE]
```

Keeps how a MIDI port is used in this song. The song keeps this. It does not change the sound yet.

Table: Arguments of io.midi.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `portId` | string | Yes |  |  | The port, by its id. |
| `name` | string | No |  |  | Its name. |
| `isInput` | true or false or whole number | No |  |  | 1 for an input, 0 for an output. |
| `enabled` | true or false or whole number | No |  |  | 1 when it is in use. |
| `clock` | true or false or whole number | No |  |  | 1 for MIDI clock on it. |
| `sync` | true or false or whole number | No |  |  | 1 for start, stop and place on it. |
| `expression` | true or false or whole number | No |  |  | 1 for MPE on it. |
| `channel` | whole number | No |  |  | The channel. 0 is every one. |
| `offsetMs` | whole number | No |  |  | How early or late it is, in milliseconds. |

```spl alone
io.midi.set portId="in:1" name="KEYS" expression=1
```

```result
song.io: added a map
```

See also: [`io.track.inputBus`](cmd-song.md#io-track-inputbus).

## io.track.arm

```text
io.track.arm track=WHOLE [value=TRUE|WHOLE]
```

Arms a track, or takes the arm off. Low latency mode looks at the tracks that are armed.

Table: Arguments of io.track.arm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | true or false or whole number | No |  |  | 1 arms it and 0 does not. Left out, it changes over. |

```spl alone
io.track.arm track=1 value=1
say song.tracks[1].arm
```

```result
1
```

See also: [`io.lowLatency`](cmd-song.md#io-lowlatency).

## io.track.cueSend

```text
io.track.cueSend track=WHOLE cue=WHOLE value=NUMBER
```

Sets how much of a track goes to a headphone mix. The song keeps this. It does not change the sound yet.

Table: Arguments of io.track.cueSend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `cue` | whole number | Yes |  |  | 0 is Cue A and 1 is Cue B. |
| `value` | number | Yes |  |  | The amount, from 0 to 1. |

```spl alone
io.track.cueSend track=1 cue=0 value=0.5
```

```result
song.tracks[1].cueSend: added [0.5,0]
```

See also: [`io.track.outputBus`](cmd-song.md#io-track-outputbus).

## io.track.inputBus

```text
io.track.inputBus track=WHOLE value=WHOLE
```

Chooses the input that a track records. The song keeps this. It does not change the sound yet.

Table: Arguments of io.track.inputBus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The input in the list, counted from 0. -1 is none. |

```spl alone
io.track.inputBus track=1 value=0
```

```result
song.tracks[1].inputBus: added 0
```

See also: [`io.bus.add`](cmd-song.md#io-bus-add).

## io.track.monitor

```text
io.track.monitor track=WHOLE value=TEXT
```

Sets when a track lets you hear its input. The song keeps this. It does not change the sound yet.

Table: Arguments of io.track.monitor

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | string | Yes |  |  | `"OFF"`, `"AUTO"` or `"IN"`. |

```spl alone
io.track.monitor track=1 value="IN"
```

```result
song.tracks[1].monitor: added "IN"
```

See also: [`io.track.arm`](cmd-song.md#io-track-arm).

## io.track.outputBus

```text
io.track.outputBus track=WHOLE value=WHOLE
```

Chooses the output that a track plays to. The song keeps this. It does not change the sound yet.

Table: Arguments of io.track.outputBus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The output in the list, counted from 0. |

```spl alone
io.track.outputBus track=1 value=0
```

```result
song.tracks[1].outputBus: added 0
```

See also: [`io.bus.add`](cmd-song.md#io-bus-add).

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

## song.audition

```text
song.audition song=MAP
```

Puts a song in the place of the one you have, to hear it before you choose. Your own song is kept aside until you keep the new one or put the old one back.

Table: Arguments of song.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `song` | map | Yes |  |  | The whole song, as its file holds it. A song of a track at least. |

Changes: the whole song; the one you had is kept aside.

Errors: `song.audition REFUSED` when the song has no track.

> **Note:** The listening is not a step of undo. End it with `song.auditionEnd`.

```spl alone
song.bpm value=90
song.audition song=song
song.auditionEnd keep=false
say song.bpm
```

```result
90
```

See also: [`song.auditionEnd`](cmd-song.md#song-auditionend), [`song.load`](cmd-song.md#song-load).

## song.auditionEnd

```text
song.auditionEnd keep=TRUE [song=MAP]
```

Ends a listen that `song.audition` began: keeps the song that is heard, or puts the one you had back.

Table: Arguments of song.auditionEnd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `keep` | true or false | Yes |  |  | `true` keeps the song that is heard, as one step of undo. `false` brings back the one before. |
| `song` | map | No |  |  | A song to keep in place of the one heard, for one made from it. Without it, the one heard. |

Needs: a song put in by `song.audition`. Changes: the whole song, when kept.

Errors: `song.auditionEnd REFUSED` when no song is being tried.

```spl alone
song.audition song=song
song.auditionEnd keep=true
```

The song does not change.

See also: [`song.audition`](cmd-song.md#song-audition).

## song.bpm

```text
song.bpm value=NUMBER
```

Sets the tempo in beats per minute.

Table: Arguments of song.bpm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 1000 | 120 | The tempo, in beats a minute. Decimals work, such as 92.5. |

```spl alone
song.bpm value=92
```

```result
song.bpm: was 120, now 92
```

See also: [`song.swing`](cmd-song.md#song-swing), [`track.div`](cmd-track.md#track-div), [`clocks`](lib-euro-sequence.md#clocks).

## song.edit

```text
song.edit ops=LIST [label=TEXT]
```

Makes a list of changes to the song in one step. Use it for a change that has no command of its own. The changes are checked first, and none is made if one does not fit the song.

Table: Arguments of song.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ops` | list | Yes |  |  | The changes. Each is a map with `op`, `path` and what it needs: `"set"` has a `value`, and `"splice"` has `at`, `n` and `items`. |
| `label` | string | No |  |  | A name for the change. |

```spl alone
song.edit ops=[{op: "set", path: ["bpm"], value: 96}]
```

```result
song.bpm: was 120, now 96
```

See also: [`song.put`](cmd-song.md#song-put), [`song.bpm`](cmd-song.md#song-bpm).

## song.export

```text
song.export [mix=TRUE] [stems=TRUE] [stemsThroughMaster=TRUE] [broadcast=TRUE] [als=TRUE] [abl=TRUE] [dawproject=TRUE] [midi=TEXT] [musicxml=TEXT] [split=TRUE] [disk=TRUE] [project=TRUE] [score=TRUE] [format=TEXT] [rate=WHOLE] [range=TEXT] [from=WHOLE] [to=WHOLE] [tail=NUMBER]
```

Makes files of the song: the mix, a file for each track, the notes as MIDI or MusicXML, a floppy picture, a drawn score or a project file.

Table: Arguments of song.export

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mix` | true or false | No |  |  | Make the mix as one file. It is made when nothing else is asked for. |
| `stems` | true or false | No |  |  | Make a file of each track. |
| `stemsThroughMaster` | true or false | No |  |  | With `stems`, send each track through the effects of the master by itself. The files then sound finished, but together they are not exactly the mix. |
| `broadcast` | true or false | No |  |  | Write Broadcast WAV files, with the name and the date in them. |
| `als` | true or false | No |  |  | Make an Ableton Live 12 set. Tracks of recordings are left out. |
| `abl` | true or false | No |  |  | Make a set for Ableton Move. |
| `dawproject` | true or false | No |  |  | Make a DAWproject, an open format that other programs read. The page opens one as well. |
| `midi` | string | No | played, written |  | `"played"` writes the MIDI as it is heard. `"written"` writes it as the patterns hold it. |
| `musicxml` | string | No | played, written |  | Write the notes as MusicXML, which notation programs open. `"played"` or `"written"`, as for `midi`. |
| `split` | true or false | No |  |  | With `midi`, make a MIDI file for each track as well. |
| `disk` | true or false | No |  |  | Make a floppy: a picture in PNG format with the song inside it. |
| `project` | true or false | No |  |  | Make a file of the song and its sounds. |
| `score` | true or false | No |  |  | Make the open score, a drawing of the song. |
| `format` | string | No | 16, 24, 32f |  | The bits in a sample: `"16"`, `"24"` or `"32f"` for 32-bit floating point. The default is 24. |
| `rate` | whole number | No | 44100, 48000, 96000 |  | The sample rate in Hz: 44100, 48000 or 96000. The default is 48000. |
| `range` | string | No | song, loop, bars |  | How much of the song: `"song"`, the bars of the loop (`"loop"`) or the bars from `from` to `to` (`"bars"`). |
| `from` | whole number | No |  |  | The first bar, counted from 1. Used with `range="bars"`. |
| `to` | whole number | No |  |  | The last bar, counted from 1. Used with `range="bars"`. |
| `tail` | number | No | 0 or more seconds |  | How many seconds the sound may ring on after the end. The default is 10. |

Errors: `song.export REFUSED` when the song has no sections, when `range="loop"` is asked for and there is no loop, or when an export is running already.

> **Note:** The page makes the sound. A script that runs without a page can write only the notes, as they are written. `disk`, `project` and `score` are saved by the page as well.

MIDI has the tempo, the time signature, the key, the section names and the words. Each track has its nearest General MIDI program, and drums are on channel 10. The levels, bends and the lanes that MIDI has a controller for are in it too. MusicXML puts each note on the nearest thirty-second or triplet, and has no bends or moving levels.

```spl alone
song.name value="NIGHT TRAIN"
song.export disk=true
```

The song does not change.

See also: [`song.exportStop`](cmd-song.md#song-exportstop), [Songs and files](../files.md).

## song.exportStop

```text
song.exportStop
```

Gives up the export that is under way.

Needs: an export that is running.

Errors: `song.exportStop REFUSED` when nothing is being exported.

This command has no example here. An export runs beside a page. A script has none to stop.

See also: [`song.export`](cmd-song.md#song-export).

## song.import

```text
song.import [data=TEXT] [text=TEXT] [name=TEXT] [add=TRUE]
```

Opens a MIDI or MusicXML file as a new song, or adds its parts to the song that is open.

Table: Arguments of song.import

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `data` | string | No |  |  | The bytes of the file in base 64. |
| `text` | string | No |  |  | The text of a MusicXML file, in place of `data`. |
| `name` | string | No |  |  | The name of the file. It names the song when the file has no title. |
| `add` | true or false | No |  |  | Add the parts to this song. Its tempo, key and time signature stay. |

Changes: the whole song, as one step of undo.

Errors: `song.import REFUSED` when there is no file, or when `add` is asked for and the song has 32 tracks. A file that is not MIDI or MusicXML stops the script.

> **Note:** Each part gets the library sound nearest its program. A song has one time signature and one key, so the first of each is kept. When a file has more parts than there is room for, parts with the same program are joined, and then the shortest are left out. The command gives back a report: the parts, their sounds, and what was left out.

```spl alone
song.import name="two-notes.mid" data="TVRoZAAAAAYAAAABAGBNVHJrAAAAFACQPGRggDwAAJBAZGCAQAAA/y8A"
```

```result
song.limits: removed
song.name: was "UNTITLED", now "two-notes"
song.scale: was "MINOR", now "MAJOR"
song.sections[0].bars: was 8, now 1
and 19 more changes
```

See also: [`song.export`](cmd-song.md#song-export), [Songs and files](../files.md).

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

See also: [`song.modulate`](cmd-song.md#song-modulate), [`song.scale`](cmd-song.md#song-scale), [`chords`](lib-classics.md#chords).

## song.line

```text
song.line text=TEXT [name=TEXT]
```

Makes a whole song from one line of text, or adds one part to the song that is open. This is the line that the prompt takes.

Table: Arguments of song.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The line. [A song in one line](../one-line.md) tells how it is written. |
| `name` | string | No |  |  | The name of the song. Without it, the names of the first parts are used. |

Changes: the whole song, as one step of undo.

> **Note:** A line that begins with a key or a tempo makes a new song. A part alone joins the open song, or takes the place of its part of that name. While the song plays, the change begins at the next bar.

```spl alone
song.line text="Am 126 AAaA;acid:a a2 a1 c2 a1 e2 b1 xDB;drums:k8 c08 h2"
```

```result
song.name: was "UNTITLED", now "Acid, Drums"
song.bpm: was 120, now 126
song.key: was 0, now 9
song.sections length: was 1, now 4
and 7 more changes
```

See also: [A song in one line](../one-line.md), [`song.bpm`](cmd-song.md#song-bpm).

## song.load

```text
song.load song=MAP [fresh=TRUE]
```

Puts a whole song in the place of this one. `edit.undo` brings the old one back.

Table: Arguments of song.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `song` | map | Yes |  |  | The whole song, as its file holds it. It has a track at least. |
| `fresh` | true or false | No |  |  | `true` starts the undo history again, with nothing to go back to. |

Changes: the whole song, as one step of undo; with `fresh`, with no step.

Errors: `song.load REFUSED` when the song has no track.

```spl alone
song.bpm value=90
song.load song=song fresh=true
say song.bpm
```

```result
90
```

See also: [`song.put`](cmd-song.md#song-put), [`song.audition`](cmd-song.md#song-audition).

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

## song.meter

```text
song.meter [unit=WHOLE] [beats=WHOLE] [groups=LIST] [unmetered=WHOLE] [cycleName=TEXT] [step=WHOLE]
```

Sets the time signature: how many beats a bar has, and which note is one beat.

Table: Arguments of song.meter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `unit` | whole number | No | 1, 2, 4, 8 or 16 |  | The note that is one beat: 1 is a whole note, 4 a quarter and 8 an eighth. |
| `beats` | whole number | No | 1 to 32 |  | The beats in a bar. |
| `groups` | list | No |  |  | How the beats are grouped, as in `[3, 2, 2]`. They must add up to `num`, or give `num` when it is left out. `[]` takes the groups away. Another number of beats takes them away too. |
| `unmetered` | whole number | No |  |  | 1 is no meter: the notes have no strong and weak beats. 0 counts them. |
| `cycleName` | string | No |  |  | A name for the cycle, such as `"Rupak"`, up to 24 characters. |
| `step` | whole number | No |  |  | How many steps of the grid one beat of a cycle has. With 0, a bar is the sixteen steps of the grid. |

Changes: the field `meter` of the song.

Errors: `song.meter REFUSED` when a value is out of range, or when both are left out.

> **Note:** What is left out stays as it was.

```spl alone
song.meter beats=6 unit=8
say song.meter
```

```result
{num: 6, den: 8}
```

See also: [`song.bpm`](cmd-song.md#song-bpm).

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
track.select track=2
phrase.put text="c4 eb g bb"
song.mode value=0
```

```result
song.scale: was "MINOR", now "MAJOR"
song.tracks[2].patterns[0].notes[1].n: was 63, now 64
song.tracks[2].patterns[0].notes[3].n: was 70, now 71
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
track.select track=2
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

See also: [`file.rename`](cmd-song.md#file-rename).

## song.player

```text
song.player value=NUMBER
```

Sets how much the players shape a song that came from a score. They bring the tune forward, let phrases rise and fall, and keep long notes alive. At 0 they play exactly what is written.

Table: Arguments of song.player

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 | How much, in percent. |

Changes: the field `play.amount` of the song.

> **Note:** It works only in a song that came from a score.

See also: [`song.swell`](cmd-song.md#song-swell).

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

## song.ref

```text
song.ref [note=WHOLE] [frequency=NUMBER]
```

Sets the pitch that the song is tuned from.

Table: Arguments of song.ref

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | No |  |  | The note that has the pitch. 69 is the A above middle C. |
| `frequency` | number | No |  |  | Its pitch in hertz. Without it, A is 440 again. |

```spl alone
song.ref note=69 frequency=415
```

```result
song.ref: added {"n":69,"hz":415}
```

See also: [`tuning.write`](cmd-track.md#tuning-write), [`song.tuning`](cmd-song.md#song-tuning), [Tunings and scales](../tunings.md).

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

## song.swell

```text
song.swell value=NUMBER
```

Makes every bar breathe: above 0 its first half goes faster and its second half slower, and below 0 the other way. The bar is as long as it was.

Table: Arguments of song.swell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -50 to 50 | 0 | How far, in percent. |

Changes: the field `swell` of the song.

> **Note:** `tempo.clear` sets it back to 0.

```spl alone
song.swell value=20
say song.swell
```

```result
20
```

See also: [`song.bpm`](cmd-song.md#song-bpm), [`tempo.clear`](cmd-song.md#tempo-clear).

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

## song.tapTempo

```text
song.tapTempo
```

Call once on each beat. The second call sets the tempo and the next calls steady it. Undo takes back the whole run.

This command has no example here. The time between calls sets the tempo.

See also: [`song.bpm`](cmd-song.md#song-bpm), [Arranging a song](../timeline.md).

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

## song.zoom

```text
song.zoom by=NUMBER
```

Makes the bars of the song wider or narrower. The tab Movement of a track goes with it.

Table: Arguments of song.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | number | Yes |  |  | How many times as wide. 2 is twice as wide, 0.5 half, and 0 shows the whole song. |

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.zoom`](cmd-view.md#go-zoom).

## tempo.clear

```text
tempo.clear
```

Makes the tempo one all through: it takes away every point of the curve and the swell.

Needs: a tempo curve or a swell. Changes: the fields `tempo` and `swell` of the song.

Errors: `tempo.clear REFUSED` when the tempo is steady already.

```spl alone
tempo.point bar=0 bpm=100
tempo.point bar=8 bpm=140
tempo.clear
say song.tempo
```

```result
[]
```

See also: [`tempo.points`](cmd-song.md#tempo-points), [`song.swell`](cmd-song.md#song-swell).

## tempo.here

```text
tempo.here value=NUMBER [bar=NUMBER]
```

The tempo at a bar, or where the song is. A tempo line keeps its shape: all of it is faster or slower by as much.

Table: Arguments of tempo.here

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The value to set. |
| `bar` | number | No |  |  | The bar, from 0. |

See also: [`tempo.clear`](cmd-song.md#tempo-clear), [`tempo.point`](cmd-song.md#tempo-point), [`tempo.pointRemove`](cmd-song.md#tempo-pointremove).

## tempo.point

```text
tempo.point bar=NUMBER bpm=NUMBER [index=WHOLE] [to=TEXT]
```

Puts a point on the tempo curve: the tempo at a bar. With `index`, moves a point that is there.

Table: Arguments of tempo.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | number | Yes |  |  | The bar, counted from 0. A point can go no further than the points on its two sides. |
| `bpm` | number | Yes | 1 to 1000 |  | The tempo at the bar, in beats per minute. |
| `index` | whole number | No |  |  | The point to move, counted from 0 along the bars. Without it, a point is added. |
| `to` | string | No | HOLD, LINE, LATE, EARLY |  | How the tempo goes on to the next point: `"HOLD"`, `"LINE"`, `"LATE"` or `"EARLY"`. The default is `"LINE"`. |

Changes: the field `tempo` of the song.

Errors: `tempo.point REFUSED` when `index` is not a point, or when the curve has 256 points.

> **Note:** A point added after bar 0 also starts the curve at bar 0. `LATE` stays near the first tempo and turns late. `EARLY` turns at once.

```spl alone
tempo.point bar=0 bpm=100
tempo.point bar=8 bpm=140
say song.tempo
```

```result
[{bar: 0, bpm: 100, to: "LINE"}, {bar: 8, bpm: 140, to: "LINE"}]
```

See also: [`tempo.points`](cmd-song.md#tempo-points), [`tempo.shape`](cmd-song.md#tempo-shape), [`tempo.pointRemove`](cmd-song.md#tempo-pointremove).

## tempo.pointRemove

```text
tempo.pointRemove index=WHOLE
```

Takes a point out of the tempo curve.

Table: Arguments of tempo.pointRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `index` | whole number | Yes |  |  | The point, counted from 0 along the bars. |

Needs: a point on the curve. Changes: the field `tempo` of the song.

Errors: `tempo.pointDel REFUSED` when there is no such point.

```spl alone
tempo.point bar=0 bpm=100
tempo.point bar=8 bpm=140
tempo.pointRemove index=1
say song.tempo
```

```result
[{bar: 0, bpm: 100, to: "LINE"}]
```

See also: [`tempo.clear`](cmd-song.md#tempo-clear).

## tempo.points

```text
tempo.points points=LIST
```

Draws the whole tempo curve at once, in place of the one there is.

Table: Arguments of tempo.points

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `points` | list | Yes | 0 to 256 points |  | The points: a list of maps with `bar`, `bpm` and, if wanted, `to`. They are put in order of bar. |

Changes: the field `tempo` of the song.

Errors: `tempo.points REFUSED` when a point has a bar under 0, or a tempo out of 1 to 1000, or a `to` that is not HOLD, LINE, LATE or EARLY.

```spl alone
tempo.points points=[{bar: 0, bpm: 100}, {bar: 8, bpm: 140, to: "LATE"}]
say song.tempo
```

```result
[{bar: 0, bpm: 100, to: "LINE"}, {bar: 8, bpm: 140, to: "LATE"}]
```

See also: [`tempo.point`](cmd-song.md#tempo-point), [`tempo.clear`](cmd-song.md#tempo-clear).

## tempo.shape

```text
tempo.shape index=WHOLE [to=TEXT]
```

Sets how the tempo goes on from one point of the curve to the next: held, in a line, late or early.

Table: Arguments of tempo.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `index` | whole number | Yes |  |  | The point, counted from 0 along the bars. |
| `to` | string | No | HOLD, LINE, LATE, EARLY |  | `"HOLD"`, `"LINE"`, `"LATE"` or `"EARLY"`. Without it, the next one of that list. |

Needs: a point on the curve. Changes: the field `tempo` of the song.

Errors: `tempo.shape REFUSED` when there is no such point.

```spl alone
tempo.point bar=0 bpm=100
tempo.point bar=8 bpm=140
tempo.shape index=0 to="LATE"
say song.tempo
```

```result
[{bar: 0, bpm: 100, to: "LATE"}, {bar: 8, bpm: 140, to: "LINE"}]
```

See also: [`tempo.point`](cmd-song.md#tempo-point).

## Related topics

- [A first song](../first-song.md)
- [Chords and voices](../chords.md)
- [Tunings and scales](../tunings.md)
- [Songs and files](../files.md)
- [How these documents work](../documents.md)
