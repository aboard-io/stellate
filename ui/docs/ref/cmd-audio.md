# Audio track commands

<!-- reference -->

An AUDIO track plays recordings in place of notes. Each recording is a take, and a clip plays a take, or a part of it, at a place in the song. These commands record, place, cut and edit them.

The commands that start with `audio` act on the selected track, which has to be in AUDIO: `track.mode v=3` makes it one. They act on the chosen clip. `audio.clip` chooses one, and a new clip is chosen at once.

Clips are counted from 0. A place in the song is in steps of a sixteenth note, counted from 0, so 16 is the second bar in 4/4. A place inside a take is in frames, and there are 44100 frames in a second. Bars of the recorder are counted from 1.

An edit never changes a take. It makes a new one and gives it to the clip, so undo brings the old one back. The commands that start with `aud` play the selected track over and over while you work on its sound.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`aud.kind`](#aud-kind) | Chooses what `aud.loop` plays. |
| [`aud.loop`](#aud-loop) | Plays the selected track over and over while you work on its sound, or stops that. |
| [`aud.stop`](#aud-stop) | Stops the loop of `aud.loop` and every note that you are listening to, as the Escape key does. |
| [`audio.angle`](#audio-angle) | Sets how long the crossfade of `audio.join` is. |
| [`audio.clip`](#audio-clip) | Chooses a clip. |
| [`audio.cube`](#audio-cube) | Makes a cube from the selection, or from the clip, for a TABLE operator to play. |
| [`audio.edit`](#audio-edit) | Edits the selected part of the take, or the whole take when nothing is selected. |
| [`audio.effect`](#audio-effect) | Writes the chosen effect into the selected part of the take, or into the whole take. |
| [`audio.fx`](#audio-fx) | Chooses the effect that `audio.effect` writes into a take. |
| [`audio.gain`](#audio-gain) | Sets how much the edit GAIN changes the level. |
| [`audio.import`](#audio-import) | Opens the computer's file window to choose a WAV, AIFF or FLAC file, and puts it on the next free bar as a clip. |
| [`audio.join`](#audio-join) | Moves the next clip against the chosen one, with a short crossfade between them. |
| [`audio.move`](#audio-move) | Moves a clip to another place in the song. |
| [`audio.place`](#audio-place) | Puts a take that the song has already on the track again, as a new clip. |
| [`audio.recCount`](#audio-reccount) | Sets how many bars of clicks play before a recording starts. |
| [`audio.recIn`](#audio-recin) | Sets the bar where a recording starts. |
| [`audio.recOut`](#audio-recout) | Sets the bar where a recording stops. |
| [`audio.recStop`](#audio-recstop) | Stops the recording and the song, and puts the take on the track. |
| [`audio.record`](#audio-record) | Records the audio input onto the track, from the bar of `audio.recIn` to the bar of `audio.recOut`. |
| [`audio.remove`](#audio-remove) | Removes the chosen clip from the track. |
| [`audio.sample`](#audio-sample) | Puts a recording from the library on the track as a take, with a clip on the next free bar. |
| [`audio.select`](#audio-select) | Selects a part of the take that the chosen clip plays. |
| [`audio.selectAll`](#audio-selectall) | Selects the whole take of the chosen clip. |
| [`audio.selectNone`](#audio-selectnone) | Clears the selection. |
| [`audio.split`](#audio-split) | Cuts a clip in two. |
| [`audio.stretchBy`](#audio-stretchby) | Sets how many times longer the edit STRETCH makes a sound. |
| [`audio.trim`](#audio-trim) | Makes the clip play only the selected part. |
| [`audio.untrim`](#audio-untrim) | Makes the clip play its whole take again. |
| [`audio.value`](#audio-value) | Sets one value of the chosen clip. |
| [`audio.window`](#audio-window) | Sets how smooth the edit STRETCH is. |

## aud.kind

```text
aud.kind [value=WHOLE]
```

Chooses what `aud.loop` plays.

Table: Arguments of aud.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No | 0 to 2 |  | 0 a held note, 1 an arpeggio, 2 the pattern. Without it, the next one of the three. |

```spl alone
track.select t=2
aud.kind value=2
```

The song does not change.

See also: [`aud.loop`](cmd-audio.md#aud-loop), [`aud.stop`](cmd-audio.md#aud-stop).

## aud.loop

```text
aud.loop [on=TRUE] [kind=WHOLE]
```

Plays the selected track over and over while you work on its sound, or stops that.

Table: Arguments of aud.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | `true` starts and `false` stops. Without it, the command switches between the two. |
| `kind` | whole number | No | 0 to 2 |  | What plays: 0 a held note, 1 an arpeggio, 2 the pattern. Without it, the last choice. |

```spl alone
track.select t=2
aud.loop on=true kind=1
```

The song does not change.

See also: [`aud.kind`](cmd-audio.md#aud-kind), [`aud.stop`](cmd-audio.md#aud-stop), [`sound.audition`](cmd-sound.md#sound-audition).

## aud.stop

```text
aud.stop
```

Stops the loop of `aud.loop` and every note that you are listening to, as the Escape key does.

Needs: a loop or a note that sounds.

```spl alone
track.select t=2
aud.loop on=true
aud.stop
```

The song does not change.

See also: [`aud.loop`](cmd-audio.md#aud-loop), [`transport.stop`](cmd-transport.md#transport-stop).

## audio.angle

```text
audio.angle value=NUMBER
```

Sets how long the crossfade of `audio.join` is.

Table: Arguments of audio.angle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 500 |  | The length. It starts at 20, and 0 is a hard cut. |

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.angle value=50
audio.join k=0 j=1
say song.tracks[7].clips[1].fadeIn
```

```result
2205
```

See also: [`audio.join`](cmd-audio.md#audio-join).

## audio.clip

```text
audio.clip k=WHOLE
```

Chooses a clip. The other commands act on it.

Table: Arguments of audio.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The clip, counted from 0. |

Needs: an AUDIO track with a clip.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.clip k=0
audio.value key="gain" value=-6
say song.tracks[7].clips[0].gain
```

```result
-6
```

See also: [`audio.value`](cmd-audio.md#audio-value), [`audio.select`](cmd-audio.md#audio-select).

## audio.cube

```text
audio.cube
```

Makes a cube from the selection, or from the clip, for a TABLE operator to play. The cube goes from the start of the sound to its end, and from loud to soft.

Needs: an AUDIO track with a clip, and fewer than 16 recorded cubes in the song. The sound needs a pitch. Changes: the song's list `cubes`.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.cube
say song.cubes[0].dims
```

```result
[8, 4, 8]
```

See also: [`table.cube`](cmd-table.md#table-cube), [A sound with three directions](../cubes.md), [`cube.try`](cmd-op.md#cube-try).

## audio.edit

```text
audio.edit op=TEXT
```

Edits the selected part of the take, or the whole take when nothing is selected.

Table: Arguments of audio.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `op` | string | Yes |  |  | `"CUT"`, `"COPY"`, `"PASTE"`, `"SILENCE"`, `"REVERSE"`, `"NORMALISE"`, `"FADE IN"`, `"FADE OUT"`, `"GAIN"`, `"CROP"` or `"STRETCH"`. |

Needs: an AUDIO track with a clip. `"CUT"` and `"CROP"` need a selection.

> **Note:** `"NORMALISE"` makes the loudest moment as loud as it can be. `"CROP"` keeps only the selection.

> **Note:** `"GAIN"` uses the value of `audio.gain`. `"STRETCH"` uses `audio.stretchBy` and `audio.window`.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.select from=0 to=22050
audio.edit op="REVERSE"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.select`](cmd-audio.md#audio-select), [`audio.gain`](cmd-audio.md#audio-gain), [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.effect`](cmd-audio.md#audio-effect).

## audio.effect

```text
audio.effect
```

Writes the chosen effect into the selected part of the take, or into the whole take.

Needs: an AUDIO track with a clip. For an insert, the insert has to hold an effect.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.fx value=3
audio.effect
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.fx`](cmd-audio.md#audio-fx), [`audio.edit`](cmd-audio.md#audio-edit).

## audio.fx

```text
audio.fx value=WHOLE
```

Chooses the effect that `audio.effect` writes into a take.

Table: Arguments of audio.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 3 |  | 0, 1 or 2 for INSERT 1, 2 or 3 of the track, as it is set, or 3 for the EQ of the track. |

```spl alone
track.select t=7
track.mode v=3
audio.fx value=3
```

The song does not change.

See also: [`audio.effect`](cmd-audio.md#audio-effect), [The effect block](../effects.md).

## audio.gain

```text
audio.gain value=NUMBER
```

Sets how much the edit GAIN changes the level. It changes no sound by itself.

Table: Arguments of audio.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -48 to 24 |  | The change. It starts at -6. |

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.gain value=-3
audio.edit op="GAIN"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.edit`](cmd-audio.md#audio-edit), [`audio.value`](cmd-audio.md#audio-value).

## audio.import

```text
audio.import
```

Opens the computer's file window to choose a WAV, AIFF or FLAC file, and puts it on the next free bar as a clip.

Needs: an AUDIO track, and a person to choose the file. A script cannot name it.

This command has no example here. It opens the computer's file window, and a script cannot choose the file.

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.record`](cmd-audio.md#audio-record), [Files, sharing and exports](../files.md).

## audio.join

```text
audio.join [k=WHOLE] [j=WHOLE] [back=WHOLE]
```

Moves the next clip against the chosen one, with a short crossfade between them.

Table: Arguments of audio.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The earlier clip, counted from 0. Without it, the chosen one. |
| `j` | whole number | No |  |  | The later clip, counted from 0. Without it, the next one in the song. |
| `back` | whole number | No |  |  | 1 moves the earlier clip toward the later one. Without it, the later clip moves. |

Needs: two clips on the track.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.join k=0 j=1
say song.tracks[7].clips[1].fadeIn
```

```result
2205
```

See also: [`audio.angle`](cmd-audio.md#audio-angle), [`audio.split`](cmd-audio.md#audio-split).

## audio.move

```text
audio.move k=WHOLE at=NUMBER
```

Moves a clip to another place in the song.

Table: Arguments of audio.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The clip, counted from 0. |
| `at` | number | Yes |  |  | The step where the clip starts, counted from 0. |

Needs: an AUDIO track with a clip.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.move k=0 at=16
say song.tracks[7].clips[0].at
```

```result
16
```

See also: [`audio.value`](cmd-audio.md#audio-value), [`audio.place`](cmd-audio.md#audio-place).

## audio.place

```text
audio.place id=WHOLE [at=NUMBER]
```

Puts a take that the song has already on the track again, as a new clip.

Table: Arguments of audio.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | whole number | Yes |  |  | The number of the take, which a clip has as `media`. |
| `at` | number | No |  |  | The step where the clip starts, counted from 0. Without it, the next free bar. |

Needs: an AUDIO track with fewer than 256 clips.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
let take = song.tracks[7].clips[0].media
audio.place id=take at=32
say song.tracks[7].clips[1].at
```

```result
32
```

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.move`](cmd-audio.md#audio-move).

## audio.recCount

```text
audio.recCount value=WHOLE
```

Sets how many bars of clicks play before a recording starts.

Table: Arguments of audio.recCount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 4 |  | The number of bars. It starts at 1, and 0 is no count. |

```spl alone
track.select t=7
track.mode v=3
audio.recCount value=2
```

The song does not change.

See also: [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.record`](cmd-audio.md#audio-record).

## audio.recIn

```text
audio.recIn value=WHOLE
```

Sets the bar where a recording starts.

Table: Arguments of audio.recIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 999 |  | The bar, counted from 1. It starts at 2. |

```spl alone
track.select t=7
track.mode v=3
audio.recIn value=5
```

The song does not change.

See also: [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.record`](cmd-audio.md#audio-record).

## audio.recOut

```text
audio.recOut value=WHOLE
```

Sets the bar where a recording stops.

Table: Arguments of audio.recOut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0, or up to 999 |  | The bar, counted from 1. 0 records until `audio.recStop`. |

> **Note:** A bar that is not after the start becomes the bar after it.

```spl alone
track.select t=7
track.mode v=3
audio.recIn value=5
audio.recOut value=9
```

The song does not change.

See also: [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.record`](cmd-audio.md#audio-record).

## audio.recStop

```text
audio.recStop
```

Stops the recording and the song, and puts the take on the track.

Needs: a recording that runs.

This command has no example here. It needs a recording that runs, and the machine that makes this page has no audio input.

See also: [`audio.record`](cmd-audio.md#audio-record), [`audio.recOut`](cmd-audio.md#audio-recout).

## audio.record

```text
audio.record
```

Records the audio input onto the track, from the bar of `audio.recIn` to the bar of `audio.recOut`. The song plays while it records.

Needs: an AUDIO track, an audio input, and the browser's permission to use it.

```spl alone
track.select t=7
track.mode v=3
audio.recIn value=1
audio.recOut value=5
audio.record
```

The song does not change.

See also: [`audio.recStop`](cmd-audio.md#audio-recstop), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.import`](cmd-audio.md#audio-import).

## audio.remove

```text
audio.remove
```

Removes the chosen clip from the track. The take stays in the song for undo.

Needs: an AUDIO track with a clip.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.remove
say len(song.tracks[7].clips)
```

```result
0
```

See also: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.place`](cmd-audio.md#audio-place).

## audio.sample

```text
audio.sample [group=TEXT]
```

Puts a recording from the library on the track as a take, with a clip on the next free bar.

Table: Arguments of audio.sample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  | The name of the instrument, such as `"GRAND PIANO"`. Without it, the one chosen on the SAMPLE page. |

Needs: an AUDIO track with fewer than 256 clips.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
say len(song.tracks[7].clips)
```

```result
1
```

See also: [`audio.import`](cmd-audio.md#audio-import), [`audio.place`](cmd-audio.md#audio-place), [`sample.audition`](cmd-sample.md#sample-audition).

## audio.select

```text
audio.select from=WHOLE to=WHOLE
```

Selects a part of the take that the chosen clip plays. `audio.edit` then works on that part only.

Table: Arguments of audio.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The first frame of the part. |
| `to` | whole number | Yes |  |  | The frame after its end. |

Needs: an AUDIO track with a clip.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.select from=0 to=22050
audio.trim
say song.tracks[7].clips[0].len
```

```result
22050
```

See also: [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.selectNone`](cmd-audio.md#audio-selectnone), [`audio.edit`](cmd-audio.md#audio-edit), [`audio.trim`](cmd-audio.md#audio-trim).

## audio.selectAll

```text
audio.selectAll
```

Selects the whole take of the chosen clip.

Needs: an AUDIO track with a clip.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.selectAll
audio.edit op="REVERSE"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.select`](cmd-audio.md#audio-select), [`audio.selectNone`](cmd-audio.md#audio-selectnone).

## audio.selectNone

```text
audio.selectNone
```

Clears the selection. An edit then works on the whole take.

Needs: a selection.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.selectAll
audio.selectNone
audio.edit op="REVERSE"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.select`](cmd-audio.md#audio-select), [`audio.selectAll`](cmd-audio.md#audio-selectall).

## audio.split

```text
audio.split [k=WHOLE] [at=WHOLE]
```

Cuts a clip in two. Nothing moves, so it sounds the same until you change one of the parts.

Table: Arguments of audio.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `at` | whole number | No |  |  | The frame of the take where the cut goes. Without it, the start of the selection. |

Needs: an AUDIO track with a clip that plays once.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.split k=0 at=22050
say len(song.tracks[7].clips)
```

```result
2
```

See also: [`audio.join`](cmd-audio.md#audio-join), [`audio.trim`](cmd-audio.md#audio-trim).

## audio.stretchBy

```text
audio.stretchBy value=NUMBER
```

Sets how many times longer the edit STRETCH makes a sound. The pitch stays the same.

Table: Arguments of audio.stretchBy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1.5 to 1000 |  | The factor. It starts at 8, and the result can last 5 minutes at most. |

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.stretchBy value=4
audio.edit op="STRETCH"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.window`](cmd-audio.md#audio-window), [`audio.edit`](cmd-audio.md#audio-edit).

## audio.trim

```text
audio.trim
```

Makes the clip play only the selected part. The take stays whole.

Needs: a selection.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.select from=0 to=22050
audio.trim
say song.tracks[7].clips[0].len
```

```result
22050
```

See also: [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.select`](cmd-audio.md#audio-select), [`audio.split`](cmd-audio.md#audio-split).

## audio.untrim

```text
audio.untrim
```

Makes the clip play its whole take again.

Needs: a clip that plays a part of its take.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.select from=0 to=22050
audio.trim
audio.untrim
say song.tracks[7].clips[0].len
```

```result
0
```

See also: [`audio.trim`](cmd-audio.md#audio-trim).

## audio.value

```text
audio.value key=TEXT value=NUMBER
```

Sets one value of the chosen clip.

Table: Arguments of audio.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | `"at"` for the place, `"loops"` for how many times it plays, `"gain"` for the level, `"fadeIn"` or `"fadeOut"` for a fade, or `"lock"`. |
| `value` | number | Yes | 1 to 64 for `"loops"`, -60 to 24 for `"gain"`, 0 to 1323000 for a fade, 0 or 1 for `"lock"` |  | The new value: steps for `"at"`, dB for `"gain"`, and frames for a fade. |

Needs: an AUDIO track with a clip.

> **Note:** With `"lock"` at 1, the clip keeps its length in bars at every tempo. At 0 it plays at its own speed.

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.value key="loops" value=4
say song.tracks[7].clips[0].loops
```

```result
4
```

See also: [`audio.move`](cmd-audio.md#audio-move), [`audio.edit`](cmd-audio.md#audio-edit), [`audio.clip`](cmd-audio.md#audio-clip).

## audio.window

```text
audio.window value=WHOLE
```

Sets how smooth the edit STRETCH is.

Table: Arguments of audio.window

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 2 |  | 0 SHORT keeps some of the movement. 1 MEDIUM. 2 LONG blurs the sound into one held cloud. |

```spl alone
track.select t=7
track.mode v=3
audio.sample group="GRAND PIANO"
audio.window value=2
audio.edit op="STRETCH"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.edit`](cmd-audio.md#audio-edit).

## Related topics

- [Samples and slices](../samples.md)
