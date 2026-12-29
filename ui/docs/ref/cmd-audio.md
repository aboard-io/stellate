# Audio track commands

<!-- reference -->

An AUDIO track plays recordings in place of notes. Each recording is a take, and a clip plays a take, or a part of it, at a place in the song. These commands record, place, cut and edit them.

The commands that start with `audio` act on the selected track, which has to be in AUDIO: `track.mode mode=3` makes it one. They act on the chosen clip. `audio.clip` chooses one, and a new clip is chosen at once.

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
| [`audio.input`](#audio-input) | Turns the audio input on or off: the microphone, or what is plugged in. |
| [`audio.join`](#audio-join) | Moves the next clip against the chosen one, with a short crossfade between them. |
| [`audio.place`](#audio-place) | Puts a take that the song has already on the track again, as a new clip. |
| [`audio.recCount`](#audio-reccount) | Sets how many bars of clicks play before a recording starts. |
| [`audio.recIn`](#audio-recin) | Sets the bar where a recording starts. |
| [`audio.recOut`](#audio-recout) | Sets the bar where a recording stops. |
| [`audio.recStop`](#audio-recstop) | Stops the recording and the song, and puts the take on the track. |
| [`audio.record`](#audio-record) | Records the audio input onto the track, from the bar of `audio.recIn` to the bar of `audio.recOut`. |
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
| [`bounce.run`](#bounce-run) | Record a clip, selection, track, group or song. |
| [`bounce.unbounce`](#bounce-unbounce) | Restore the source of an in-place print or freeze. |
| [`clip.add`](#clip-add) | Puts a clip of a recording on the track. |
| [`clip.consolidate`](#clip-consolidate) | Print a selection as one clip before effects. |
| [`clip.crossfade`](#clip-crossfade) | Fades a clip into the one it meets or overlaps. |
| [`clip.detect`](#clip-detect) | Find attacks and estimate a steady tempo. |
| [`clip.duplicate`](#clip-duplicate) | Puts the same clip again after this one. |
| [`clip.fit`](#clip-fit) | Says what tempo a recording is at and where its first downbeat is, so that it plays at the song's tempo. |
| [`clip.mark`](#clip-mark) | Pins a moment of the recording to its place on the song. |
| [`clip.markMove`](#clip-markmove) | Drags a marker to another place on the song. |
| [`clip.move`](#clip-move) | Moves a clip to another place in the song. |
| [`clip.mute`](#clip-mute) | Silences one clip. |
| [`clip.remove`](#clip-remove) | Removes the chosen clip from the track. |
| [`clip.reverse`](#clip-reverse) | Plays a clip backwards. |
| [`clip.set`](#clip-set) | Sets what a clip is: its name, gain, pitch, loops, fades, tempo and the rest. |
| [`clip.slip`](#clip-slip) | Moves the recording under a clip that stays where it is. |
| [`clip.speed`](#clip-speed) | Change the speed and pitch together as on tape. |
| [`clip.split`](#clip-split) | Cuts a clip in two at a place on the song. |
| [`clip.straighten`](#clip-straighten) | Moves the attacks of a recording to a grid. |
| [`clip.trim`](#clip-trim) | Moves the start or the end of a clip to a place on the song. |
| [`clip.unmark`](#clip-unmark) | Takes a marker away, or all of them. |
| [`comp.audition`](#comp-audition) | Plays one lane of a comp alone. |
| [`comp.choose`](#comp-choose) | Plays a part of the comp from one lane. |
| [`comp.flatten`](#comp-flatten) | Renders the comp with its crossfades as one recording. |
| [`comp.make`](#comp-make) | Lays the passes of a recording made round a loop one under another, to choose the best of each. |
| [`comp.remove`](#comp-remove) | Takes a comp, and the clips it plays, off the track. |
| [`comp.set`](#comp-set) | Sets the name of a comp and how long one take fades into the next, or the name and colour of one of its lanes. |
| [`free.clipAdd`](#free-clipadd) | Adds a clip to a free track. |
| [`free.clipMove`](#free-clipmove) | Moves a clip of a free track to another time. |
| [`free.clipRemove`](#free-clipremove) | Removes a clip from a free track. |
| [`free.clipResize`](#free-clipresize) | Changes the length of a clip, or trims its start. |
| [`free.clipSet`](#free-clipset) | Changes the settings of a clip, such as its level and its fades. |
| [`free.clipSplit`](#free-clipsplit) | Cuts a clip in two at a time. |
| [`free.clipWarp`](#free-clipwarp) | Stretches parts of a clip in time. |
| [`free.noteAdd`](#free-noteadd) | Adds a note to a clip of a free track, at any time in the clip. |
| [`free.noteEdit`](#free-noteedit) | Changes a note of a clip. |
| [`free.noteRemove`](#free-noteremove) | Removes a note from a clip of a free track. |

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
track.select track=2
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
track.select track=2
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
track.select track=2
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.angle value=50
audio.join clip=0 next=1
say song.tracks[7].clips[1].fadeIn
```

```result
1600
```

See also: [`audio.join`](cmd-audio.md#audio-join).

## audio.clip

```text
audio.clip clip=WHOLE
```

Chooses a clip. The other commands act on it.

Table: Arguments of audio.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | Yes |  |  | The clip, counted from 0. |

Needs: an AUDIO track with a clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.clip clip=0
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.cube
say song.cubes[0].dims
```

```result
[8, 4, 8]
```

See also: [`cube.capture`](cmd-table.md#cube-capture), [Wave cubes](../cubes.md), [`cube.try`](cmd-table.md#cube-try).

## audio.edit

```text
audio.edit what=TEXT
```

Edits the selected part of the take, or the whole take when nothing is selected.

Table: Arguments of audio.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  | `"CUT"`, `"COPY"`, `"PASTE"`, `"SILENCE"`, `"REVERSE"`, `"NORMALISE"`, `"FADE IN"`, `"FADE OUT"`, `"GAIN"`, `"CROP"` or `"STRETCH"`. |

Needs: an AUDIO track with a clip. `"CUT"` and `"CROP"` need a selection.

> **Note:** `"NORMALISE"` makes the loudest moment as loud as it can be. `"CROP"` keeps only the selection.

> **Note:** `"GAIN"` uses the value of `audio.gain`. `"STRETCH"` uses `audio.stretchBy` and `audio.window`.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.select from=0 to=22050
audio.edit what="REVERSE"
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
insert.add track=7 type="DELAYLAB"
audio.fx value=0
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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.gain value=-3
audio.edit what="GAIN"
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

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.record`](cmd-audio.md#audio-record), [Songs and files](../files.md).

## audio.input

```text
audio.input on=TRUE
```

Turns the audio input on or off: the microphone, or what is plugged in.

Table: Arguments of audio.input

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | Yes |  |  | `true` lets the input in, and asks the browser for its permission. `false` closes it. |

Errors: `audio.input` says there is no microphone when there is none, or it is refused.

This command has no example here. It asks the browser for a microphone, and a script with no page has none to give.

See also: [`audio.record`](cmd-audio.md#audio-record), [`audio.recStop`](cmd-audio.md#audio-recstop).

## audio.join

```text
audio.join [clip=WHOLE] [next=WHOLE] [back=WHOLE]
```

Moves the next clip against the chosen one, with a short crossfade between them.

Table: Arguments of audio.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The earlier clip, counted from 0. Without it, the chosen one. |
| `next` | whole number | No |  |  | The later clip, counted from 0. Without it, the next one in the song. |
| `back` | whole number | No |  |  | 1 moves the earlier clip toward the later one. Without it, the later clip moves. |

Needs: two clips on the track.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.sample group="FLUTE"
audio.join clip=0 next=1
say song.tracks[7].clips[1].fadeIn
```

```result
1600
```

See also: [`audio.angle`](cmd-audio.md#audio-angle), [`audio.split`](cmd-audio.md#audio-split).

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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
let take = song.tracks[7].clips[0].media
audio.place id=take at=32
say song.tracks[7].clips[1].at
```

```result
32
```

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`clip.move`](cmd-audio.md#clip-move).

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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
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
audio.record [from=NUMBER] [to=NUMBER] [count=WHOLE]
```

Records the audio input onto the track, from the bar of `audio.recIn` to the bar of `audio.recOut`. The song plays while it records.

Table: Arguments of audio.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | number | No |  |  | The bar to start at, counted from 0. Without it, the bar of `audio.recIn`. |
| `to` | number | No |  |  | The bar to stop at, counted from 0. Without it, the recording goes on until STOP. |
| `count` | whole number | No |  |  | How many bars are counted in first. Without it, the count of `audio.recCount`. |

Needs: an AUDIO track, an audio input, and the browser's permission to use it.

```spl alone
track.select track=7
track.mode mode=3
audio.recIn value=1
audio.recOut value=5
audio.record
```

The song does not change.

See also: [`audio.recStop`](cmd-audio.md#audio-recstop), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.import`](cmd-audio.md#audio-import).

## audio.sample

```text
audio.sample [group=TEXT]
```

Puts a recording from the library on the track as a take, with a clip on the next free bar.

Table: Arguments of audio.sample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  | The name of the instrument, such as `"GRAND PIANO"`. Without it, the one that `sample.audition` chose. |

Needs: an AUDIO track with fewer than 256 clips.

```spl alone
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.selectAll
audio.edit what="REVERSE"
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.selectAll
audio.selectNone
audio.edit what="REVERSE"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.select`](cmd-audio.md#audio-select), [`audio.selectAll`](cmd-audio.md#audio-selectall).

## audio.split

```text
audio.split [clip=WHOLE] [at=WHOLE]
```

Cuts a clip in two. Nothing moves, so it sounds the same until you change one of the parts.

Table: Arguments of audio.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `at` | whole number | No |  |  | The frame of the take where the cut goes. Without it, the start of the selection. |

Needs: an AUDIO track with a clip that plays once.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.split clip=0 at=22050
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.stretchBy value=4
audio.edit what="STRETCH"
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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.value key="loops" value=4
say song.tracks[7].clips[0].loops
```

```result
4
```

See also: [`clip.move`](cmd-audio.md#clip-move), [`audio.edit`](cmd-audio.md#audio-edit), [`audio.clip`](cmd-audio.md#audio-clip).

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
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
audio.window value=2
audio.edit what="STRETCH"
```

```result
song.tracks[7].clips[0].media: changed
```

See also: [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.edit`](cmd-audio.md#audio-edit).

## bounce.run

```text
bounce.run [track=WHOLE] [clip=WHOLE] [bus=WHOLE] [what=TEXT] [tap=TEXT] [sends=TRUE] [tail=TEXT] [maxTail=NUMBER] [seconds=NUMBER] [bars=NUMBER] [to=TEXT] [from=NUMBER] [end=NUMBER] [mute=TRUE] [name=TEXT] [format=TEXT] [rate=WHOLE] [stems=TRUE]
```

Record a clip, selection, track, group or song. The recording includes the sound of edits and warping.

Table: Arguments of bounce.run

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `bus` | whole number | No |  |  | Bus number from 0 for a group. |
| `what` | string | No |  |  | Use "clip", "selection", "track", "group" or "song". |
| `tap` | string | No |  |  | Choose "raw", "postFx", "postFader" or "master". |
| `sends` | true or false | No |  |  | Include send returns. |
| `tail` | string | No |  |  | Use "auto", "none", "fixed" or "wrap". |
| `maxTail` | number | No |  |  | Limit an automatic or wrapped tail in seconds. |
| `seconds` | number | No |  |  | Length of a fixed tail in seconds. |
| `bars` | number | No |  |  | Length of a fixed tail in bars. |
| `to` | string | No |  |  | Choose "inPlace", "newTrack", "file", "sampler" or "freeze". |
| `from` | number | No |  |  | First sixteenth from 0. |
| `end` | number | No |  |  | First sixteenth left out. |
| `mute` | true or false | No |  |  | Mute the source when adding a track. |
| `name` | string | No |  |  | Name of the recording. |
| `format` | string | No |  |  | WAV depth of "16", "24" or "32f". |
| `rate` | whole number | No |  |  | Sample rate in Hz. |
| `stems` | true or false | No |  |  | Include stems in a song export. |

```spl alone
bounce.run what="track" track=2 tail="none" to="newTrack"
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`bounce.unbounce`](cmd-audio.md#bounce-unbounce), [`track.freeze`](cmd-track.md#track-freeze), [`sample.resample`](cmd-sample.md#sample-resample).

## bounce.unbounce

```text
bounce.unbounce [track=WHOLE]
```

Restore the source of an in-place print or freeze.

Table: Arguments of bounce.unbounce

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

```spl alone
bounce.run what="track" track=2 tail="none" to="inPlace"
bounce.unbounce track=2
```

```result
song.tracks length: was 9, now 8
song.scenes[0].pats length: was 9, now 8
```

See also: [`bounce.run`](cmd-audio.md#bounce-run).

## clip.add

```text
clip.add clip=MAP [track=WHOLE]
```

Puts a clip of a recording on the track.

Table: Arguments of clip.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | map | Yes |  |  | The clip: a map with `media`, the recording by its id, and `at`, where it starts in sixteenths. It may also have `from`, `len`, `gain`, `bpm`, `lock` and the other settings of `clip.set`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: an AUDIO track with fewer than 256 clips. Changes: the clips of the track.

Errors: `clip.add REFUSED` when the track is not AUDIO, or holds 256 clips.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32}
say len(song.tracks[7].clips)
```

```result
2
```

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`clip.duplicate`](cmd-audio.md#clip-duplicate).

## clip.consolidate

```text
clip.consolidate [track=WHOLE] from=NUMBER end=NUMBER [name=TEXT]
```

Print a selection as one clip before effects.

Table: Arguments of clip.consolidate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `from` | number | Yes |  |  | First sixteenth from 0. |
| `end` | number | Yes |  |  | First sixteenth left out. |
| `name` | string | No |  |  | Name of the recording. |

Needs: an audio track.

This command has no example here. Choose an audio track with a recording first.

See also: [`bounce.unbounce`](cmd-audio.md#bounce-unbounce).

## clip.crossfade

```text
clip.crossfade [clip=WHOLE] [length=NUMBER] [track=WHOLE]
```

Fades a clip into the one it meets or overlaps. The fade covers the join.

Table: Arguments of clip.crossfade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `length` | number | No | 1 to 5000 |  | How long the fade is, in milliseconds. The default is 20. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: two clips that meet or overlap, with more sound past the join. Changes: the fades of the two clips.

> **Note:** With nothing to join, the command says so and changes nothing.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.duplicate
clip.move clip=1 at=1
clip.crossfade clip=0 length=10
```

```result
song.tracks[7].clips[0].media: changed
song.tracks[7].clips[0].fadeOut: changed
song.tracks[7].clips[0].curve: changed
song.tracks[7].clips[1].media: changed
and 2 more changes
```

See also: [`clip.set`](cmd-audio.md#clip-set), [`clip.trim`](cmd-audio.md#clip-trim).

## clip.detect

```text
clip.detect [clip=WHOLE] [what=TEXT] [track=WHOLE]
```

Find attacks and estimate a steady tempo. Read `here.detected.bpm` and `here.detected.down` to fit the clip.

Table: Arguments of clip.detect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `what` | string | No |  |  | Use "transients", "beats" or "all". |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a recording with attacks.

This command has no example here. Choose a recording with attacks first.

See also: [`clip.fit`](cmd-audio.md#clip-fit), [`clip.straighten`](cmd-audio.md#clip-straighten).

## clip.duplicate

```text
clip.duplicate [clip=WHOLE] [grid=NUMBER] [track=WHOLE]
```

Puts the same clip again after this one. With a grid, the copy starts on the next line of the grid.

Table: Arguments of clip.duplicate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `grid` | number | No | 0 to 64 |  | The grid in sixteenths: the copy starts on the next line of it after the clip ends. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip. Changes: the clips of the track.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.duplicate grid=16
say len(song.tracks[7].clips)
```

```result
2
```

See also: [`clip.split`](cmd-audio.md#clip-split), [`clip.remove`](cmd-audio.md#clip-remove).

## clip.fit

```text
clip.fit [clip=WHOLE] bpm=NUMBER [down=NUMBER] [hits=LIST] [track=WHOLE]
```

Says what tempo a recording is at and where its first downbeat is, so that it plays at the song's tempo.

Table: Arguments of clip.fit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `bpm` | number | Yes | 1 to 1000 |  | The tempo of the recording, in beats per minute. |
| `down` | number | No |  |  | The frame of its first downbeat. Without it, the clip is locked to the song at that tempo and has no markers. |
| `hits` | list | No |  |  | The attacks of the recording, as frames. They are kept for `clip.straighten`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip whose recording is here. Changes: the clip.

Errors: `clip.fit REFUSED` when the clip is a part of a comp, or its recording is not here.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.fit bpm=100 down=0
say song.tracks[7].clips[0].bpm
```

```result
100
```

See also: [`clip.straighten`](cmd-audio.md#clip-straighten), [`clip.set`](cmd-audio.md#clip-set).

## clip.mark

```text
clip.mark [clip=WHOLE] [frame=NUMBER] [at=NUMBER] [track=WHOLE]
```

Pins a moment of the recording to its place on the song. The recording is stretched to keep it there.

Table: Arguments of clip.mark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `frame` | number | No |  |  | The frame of the recording to pin. |
| `at` | number | No |  |  | Where it is heard, in sixteenths from the start of the song. It is inside the clip. Use it in place of `frame`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip that plays forwards, whose recording is here. Changes: the markers of the clip.

Errors: `clip.mark REFUSED` when the clip is reversed, or `at` is not inside the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.mark at=2
say song.tracks[7].clips[0].marks
```

```result
[[8000, 2]]
```

See also: [`clip.markMove`](cmd-audio.md#clip-markmove), [`clip.unmark`](cmd-audio.md#clip-unmark).

## clip.markMove

```text
clip.markMove [clip=WHOLE] marker=WHOLE at=NUMBER [was=MAP] [track=WHOLE]
```

Drags a marker to another place on the song. The recording stretches to meet it.

Table: Arguments of clip.markMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `marker` | whole number | Yes |  |  | The marker, counted from 0. |
| `at` | number | Yes |  |  | Where it goes, in sixteenths from the start of the song. |
| `was` | map | No |  |  | The clip as it was when a drag began, so that going in and out again loses nothing. A script leaves it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip with a marker. Changes: the markers of the clip, and how the recording is stretched.

Errors: `clip.markMove REFUSED` when the clip has no marker `i`.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.mark at=2
clip.markMove marker=0 at=3
say song.tracks[7].clips[0].marks
```

```result
[[8000, 3]]
```

See also: [`clip.mark`](cmd-audio.md#clip-mark), [`clip.unmark`](cmd-audio.md#clip-unmark).

## clip.move

```text
clip.move [clip=WHOLE] at=NUMBER [was=MAP] [track=WHOLE]
```

Moves a clip to another place in the song.

Table: Arguments of clip.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. |
| `at` | number | Yes |  |  | The step where the clip starts, counted from 0. |
| `was` | map | No |  |  | The clip as it was when a drag began. A script leaves it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: an AUDIO track with a clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.move clip=0 at=16
say song.tracks[7].clips[0].at
```

```result
16
```

See also: [`audio.value`](cmd-audio.md#audio-value), [`audio.place`](cmd-audio.md#audio-place).

## clip.mute

```text
clip.mute [clip=WHOLE] [track=WHOLE]
```

Silences one clip. Used again, it brings the sound back.

Table: Arguments of clip.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip. Changes: the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.mute
say song.tracks[7].clips[0].mute
```

```result
1
```

See also: [`clip.reverse`](cmd-audio.md#clip-reverse), [`clip.remove`](cmd-audio.md#clip-remove).

## clip.remove

```text
clip.remove [clip=WHOLE] [track=WHOLE]
```

Removes the chosen clip from the track. The take stays in the song for undo.

Table: Arguments of clip.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: an AUDIO track with a clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.remove clip=0
say len(song.tracks[7].clips)
```

```result
0
```

See also: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.place`](cmd-audio.md#audio-place).

## clip.reverse

```text
clip.reverse [clip=WHOLE] [track=WHOLE]
```

Plays a clip backwards. The recording is not changed. Used again, it plays forwards.

Table: Arguments of clip.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip. Changes: the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.reverse
say song.tracks[7].clips[0].rev
```

```result
1
```

See also: [`clip.mute`](cmd-audio.md#clip-mute).

## clip.set

```text
clip.set [clip=WHOLE] set=MAP [track=WHOLE]
```

Sets what a clip is: its name, gain, pitch, loops, fades, tempo and the rest. What it does not give stays.

Table: Arguments of clip.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `set` | map | Yes | gain -60 to 24, pitch -48 to 48, loops 1 to 64, curve 0 to 2, grain 10 to 500, flux 0 to 100, bpm 1 to 1000, col 0 to 7 |  | Choose `name`, `gain` in dB, `pitch` in semitones, `formantKeep` and `formant` in FULL, `loops`, `loopXfade`, `fadeIn` and `fadeOut` in frames, `curve`, `mode`, `grain`, `flux`, `lock`, `bpm`, `mute`, `rev`, `col` or `hits`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip that is not a part of a comp. Changes: the clip.

Errors: `clip.set REFUSED` when a setting has no such name, or the clip is a part of a comp. A value out of range is brought into it.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.set set={gain: -6, pitch: 2}
say song.tracks[7].clips[0].gain
```

```result
-6
```

See also: [`clip.fit`](cmd-audio.md#clip-fit), [`clip.trim`](cmd-audio.md#clip-trim).

## clip.slip

```text
clip.slip [clip=WHOLE] by=NUMBER [was=MAP] [track=WHOLE]
```

Moves the recording under a clip that stays where it is.

Table: Arguments of clip.slip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `by` | number | Yes |  |  | How far the recording moves, in frames. A negative number moves it the other way. |
| `was` | map | No |  |  | The clip as it was when a drag began. A script leaves it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip whose recording is here. Changes: the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.slip by=1000
say song.tracks[7].clips[0].len
```

```result
32000
```

See also: [`clip.trim`](cmd-audio.md#clip-trim), [`clip.move`](cmd-audio.md#clip-move).

## clip.speed

```text
clip.speed [clip=WHOLE] value=NUMBER [track=WHOLE]
```

Change the speed and pitch together as on tape. Twice the speed halves the length.

Table: Arguments of clip.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `value` | number | Yes |  |  | Use 1 for the recorded speed, 0.5 for half speed or 2 for double. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

This command has no example here. Choose a recording first.

See also: [`clip.set`](cmd-audio.md#clip-set).

## clip.split

```text
clip.split [clip=WHOLE] at=NUMBER [track=WHOLE]
```

Cuts a clip in two at a place on the song.

Table: Arguments of clip.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `at` | number | Yes |  |  | The place, in sixteenths from the start of the song. It is inside the clip. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip whose recording is here. Changes: the clips of the track.

Errors: `clip.split` says to cut inside the clip when `at` is outside it.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.split at=2
say len(song.tracks[7].clips)
```

```result
2
```

See also: [`clip.duplicate`](cmd-audio.md#clip-duplicate), [`clip.trim`](cmd-audio.md#clip-trim).

## clip.straighten

```text
clip.straighten [clip=WHOLE] [grid=NUMBER] [amount=NUMBER] [hits=LIST] [track=WHOLE]
```

Moves the attacks of a recording to a grid. The recording is stretched to keep them there.

Table: Arguments of clip.straighten

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `grid` | number | No | 0 to 64 |  | The grid in sixteenths. The default is 2. |
| `amount` | number | No | 0 to 100 |  | How much of the way to the grid each attack goes, in percent. The default is 100. |
| `hits` | list | No |  |  | The attacks of the recording, as frames. Without it, the ones the clip has. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip that plays forwards, whose recording is here. Changes: the clip.

Errors: `clip.straighten REFUSED` when the clip is reversed. It says there is nothing to straighten when it has no attacks.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.straighten grid=2 amount=100 hits=[100, 9000, 20000]
say song.tracks[7].clips[0].hits
```

```result
[100, 9000, 20000]
```

See also: [`clip.fit`](cmd-audio.md#clip-fit), [`clip.mark`](cmd-audio.md#clip-mark).

## clip.trim

```text
clip.trim [clip=WHOLE] [start=NUMBER] [end=NUMBER] [was=MAP] [track=WHOLE]
```

Moves the start or the end of a clip to a place on the song. What it plays stays where it is.

Table: Arguments of clip.trim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `start` | number | No |  |  | Where the clip starts, in sixteenths from the start of the song. |
| `end` | number | No |  |  | Where the clip ends, in sixteenths. |
| `was` | map | No |  |  | The clip as it was when a drag began. A script leaves it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip whose recording is here. Changes: the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.trim start=2
say song.tracks[7].clips[0].at
```

```result
2
```

See also: [`clip.slip`](cmd-audio.md#clip-slip), [`clip.split`](cmd-audio.md#clip-split).

## clip.unmark

```text
clip.unmark [clip=WHOLE] [marker=WHOLE] [track=WHOLE]
```

Takes a marker away, or all of them.

Table: Arguments of clip.unmark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `marker` | whole number | No |  |  | The marker, counted from 0. Without it, every marker goes. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip with a marker. Changes: the markers of the clip.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.mark at=2
clip.unmark
say song.tracks[7].clips[0].marks
```

```result
none
```

See also: [`clip.mark`](cmd-audio.md#clip-mark).

## comp.audition

```text
comp.audition id=TEXT [lane=WHOLE] [track=WHOLE]
```

Plays one lane of a comp alone. With no lane, it plays the comp.

Table: Arguments of comp.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The comp, by its id. A comp keeps it in `song.tracks[t].comps[k].id`. |
| `lane` | whole number | No |  |  | The lane, counted from 0. Each lane is a take. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a comp. Changes: what the track plays, without a step of undo.

> **Note:** Nothing is kept. Run it with no history.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
comp.audition id=song.tracks[7].comps[0].id lane=1
say song.tracks[7].clips[1].from
```

```result
12000
```

See also: [`comp.choose`](cmd-audio.md#comp-choose).

## comp.choose

```text
comp.choose id=TEXT lane=WHOLE [from=NUMBER] [to=NUMBER] [track=WHOLE]
```

Plays a part of the comp from one lane. Without a part, it plays all of the comp from that lane.

Table: Arguments of comp.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The comp, by its id. A comp keeps it in `song.tracks[t].comps[k].id`. |
| `lane` | whole number | Yes |  |  | The lane, counted from 0. |
| `from` | number | No |  |  | Where the part starts, in sixteenths from the start of the comp. |
| `to` | number | No |  |  | Where it ends. Without it, the end of the comp. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a comp. Changes: the parts of the comp, and the clips it plays.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
comp.choose id=song.tracks[7].comps[0].id lane=1 from=0 to=1
say len(song.tracks[7].comps[0].parts)
```

```result
2
```

See also: [`comp.audition`](cmd-audio.md#comp-audition), [`comp.set`](cmd-audio.md#comp-set).

## comp.flatten

```text
comp.flatten [track=WHOLE] id=TEXT
```

Renders the comp with its crossfades as one recording. Use `bounce.unbounce` to restore the lanes.

Table: Arguments of comp.flatten

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `id` | string | Yes |  |  | The comp, by its id. A comp keeps it in `song.tracks[t].comps[k].id`. |

Needs: a comp with its recordings available. Changes: the clips and the comps of the track.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
comp.flatten id=song.tracks[7].comps[0].id
say len(song.tracks[7].comps)
```

```result
0
```

See also: [`comp.remove`](cmd-audio.md#comp-remove), [`comp.make`](cmd-audio.md#comp-make).

## comp.make

```text
comp.make [clip=WHOLE] [length=NUMBER] [name=TEXT] [track=WHOLE]
```

Lays the passes of a recording made round a loop one under another, to choose the best of each.

Table: Arguments of comp.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `clip` | whole number | No |  |  | The clip, counted from 0. Without it, the chosen clip. |
| `length` | number | No |  |  | How long the comp is, in sixteenths. Without it, the length of the loop. |
| `name` | string | No |  |  | Its name. Without it, Comp and a number. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a clip with the passes of a loop. Changes: the clips and the comps of the track.

Errors: `comp.make REFUSED` when the clip has no passes, or its recording is not here.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
say len(song.tracks[7].comps[0].lanes)
```

```result
3
```

See also: [`comp.choose`](cmd-audio.md#comp-choose), [`comp.flatten`](cmd-audio.md#comp-flatten).

## comp.remove

```text
comp.remove id=TEXT [track=WHOLE]
```

Takes a comp, and the clips it plays, off the track.

Table: Arguments of comp.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The comp, by its id. A comp keeps it in `song.tracks[t].comps[k].id`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a comp. Changes: the clips and the comps of the track.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
comp.remove id=song.tracks[7].comps[0].id
say len(song.tracks[7].comps)
```

```result
0
```

See also: [`comp.flatten`](cmd-audio.md#comp-flatten).

## comp.set

```text
comp.set id=TEXT [name=TEXT] [fade=NUMBER] [lane=WHOLE] [laneName=TEXT] [laneColour=WHOLE] [track=WHOLE]
```

Sets the name of a comp and how long one take fades into the next, or the name and colour of one of its lanes.

Table: Arguments of comp.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The comp, by its id. A comp keeps it in `song.tracks[t].comps[k].id`. |
| `name` | string | No |  |  | The name of the comp. |
| `fade` | number | No | 0 to 500 |  | How long one take fades into the next, in milliseconds. |
| `lane` | whole number | No |  |  | The lane to rename or colour, counted from 0. |
| `laneName` | string | No |  |  | What to call the lane. |
| `laneColour` | whole number | No | 0 to 7 |  | The colour of the lane. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a comp. Changes: the comp, and the clips it plays.

```spl alone
track.select track=7
track.mode mode=3
audio.sample group="GRAND PIANO"
clip.add clip={media: song.tracks[7].clips[0].media, at: 32, passes: [12000, 24000]}
comp.make clip=1 length=2 name="RIFF"
comp.set id=song.tracks[7].comps[0].id name="LEAD" fade=20 lane=1 laneName="BEST" laneColour=3
say song.tracks[7].comps[0].name
```

```result
LEAD
```

See also: [`comp.choose`](cmd-audio.md#comp-choose).

## free.clipAdd

```text
free.clipAdd [track=WHOLE] clip=MAP
```

Adds a clip to a free track. A clip holds notes or a recording, and starts at any time.

Table: Arguments of free.clipAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | map | Yes |  |  | The clip. `start` and `dur` are its place and length, in the time of the track. `notes` holds its notes, and `media` a recording. |

Needs: a free track, from `track.addFree`.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
say song.tracks[song.tracks.length - 1].freeClips[0].start
```

```result
2
```

See also: [`track.addFree`](cmd-track.md#track-addfree), [`free.noteAdd`](cmd-audio.md#free-noteadd).

## free.clipMove

```text
free.clipMove [track=WHOLE] [clip=WHOLE] [id=TEXT] start=NUMBER [was=MAP]
```

Moves a clip of a free track to another time.

Table: Arguments of free.clipMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `start` | number | Yes |  |  | The new start, in the time of the track. |
| `was` | map | No |  |  | The clip as it was when a drag began. A script leaves it out. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipMove clip=0 start=3.5
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].start: changed
```

See also: [`free.clipResize`](cmd-audio.md#free-clipresize).

## free.clipRemove

```text
free.clipRemove [track=WHOLE] [clip=WHOLE] [id=TEXT]
```

Removes a clip from a free track.

Table: Arguments of free.clipRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipRemove clip=0
```

```result
song.tracks[8].freeClips length: was 1, now 0
```

See also: [`free.clipAdd`](cmd-audio.md#free-clipadd).

## free.clipResize

```text
free.clipResize [track=WHOLE] [clip=WHOLE] [id=TEXT] [start=NUMBER] [length=NUMBER] [offset=NUMBER] [was=MAP]
```

Changes the length of a clip, or trims its start.

Table: Arguments of free.clipResize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `start` | number | No |  |  | The new start. |
| `length` | number | No |  |  | The new length. |
| `offset` | number | No |  |  | How far into its sound or notes the clip begins. |
| `was` | map | No |  |  | The clip as it was when a drag began. A script leaves it out. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipResize clip=0 length=2.5
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].dur: changed
```

See also: [`free.clipMove`](cmd-audio.md#free-clipmove), [`free.clipSplit`](cmd-audio.md#free-clipsplit).

## free.clipSet

```text
free.clipSet [track=WHOLE] [clip=WHOLE] [id=TEXT] set=MAP
```

Changes the settings of a clip, such as its level and its fades.

Table: Arguments of free.clipSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `set` | map | Yes |  |  | The settings to change: `gainDb`, `fadeIn`, `fadeOut`, `fadeCurve`, `rate`, `pitchSemi`, `loop`, `mute`, `name`, `color` and `media`. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipSet clip=0 set={gainDb: -6, fadeIn: 0.5}
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].gainDb: changed
song.tracks[8].freeClips[0].fadeIn: changed
```

See also: [`free.clipWarp`](cmd-audio.md#free-clipwarp).

## free.clipSplit

```text
free.clipSplit [track=WHOLE] [clip=WHOLE] [id=TEXT] at=NUMBER
```

Cuts a clip in two at a time. A note under the cut is divided between the two.

Table: Arguments of free.clipSplit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `at` | number | Yes |  |  | The time of the cut. It is inside the clip. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipSplit clip=0 at=3
```

```result
song.tracks[8].freeClips length: was 1, now 2
```

See also: [`free.clipResize`](cmd-audio.md#free-clipresize).

## free.clipWarp

```text
free.clipWarp [track=WHOLE] [clip=WHOLE] [id=TEXT] warpPoints=LIST
```

Stretches parts of a clip in time. Each pin ties a place in the sound to a place in the clip.

Table: Arguments of free.clipWarp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `warpPoints` | list | Yes |  |  | The pins, in order. Each is a pair: the place in the sound, then the place in the clip. An empty list takes them all off. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.clipWarp clip=0 warpPoints=[[0, 0], [2, 1], [4, 4]]
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].warpPts length: changed
```

See also: [`free.clipSet`](cmd-audio.md#free-clipset).

## free.noteAdd

```text
free.noteAdd [track=WHOLE] [clip=WHOLE] [id=TEXT] note=MAP
```

Adds a note to a clip of a free track, at any time in the clip.

Table: Arguments of free.noteAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `note` | map | Yes |  |  | The note. `t` is its time from the start of the clip, `dur` its length, `pitch` its MIDI note and `vel` its velocity. `chan` and `bend` are its channel and pitch bend. |

Needs: a free track with a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.noteAdd clip=0 note={t: 0.3, dur: 1, pitch: 60, vel: 100}
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].notes length: changed
```

See also: [`free.noteEdit`](cmd-audio.md#free-noteedit), [`free.noteRemove`](cmd-audio.md#free-noteremove).

## free.noteEdit

```text
free.noteEdit [track=WHOLE] [clip=WHOLE] [id=TEXT] note=WHOLE settings=MAP
```

Changes a note of a clip. What is left out stays as it is.

Table: Arguments of free.noteEdit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `note` | whole number | Yes |  |  | What to change, as in `free.noteAdd`. |
| `settings` | map | Yes |  |  | What to change, as in `free.noteAdd`. |

Needs: a free track with a note in a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.noteAdd clip=0 note={t: 0.3, dur: 1, pitch: 60, vel: 100}
free.noteEdit clip=0 note=0 settings={pitch: 67}
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].notes[0].pitch: changed
```

See also: [`free.noteAdd`](cmd-audio.md#free-noteadd).

## free.noteRemove

```text
free.noteRemove [track=WHOLE] [clip=WHOLE] [id=TEXT] note=WHOLE
```

Removes a note from a clip of a free track.

Table: Arguments of free.noteRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `clip` | whole number | No |  |  | The clip, counted from 0 in the order they start. Left out, it is the clip chosen last. |
| `id` | string | No |  |  | The clip by its id, in place of `k`. |
| `note` | whole number | Yes |  |  | The note, counted from 0. |

Needs: a free track with a note in a clip.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
free.noteAdd clip=0 note={t: 0.3, dur: 1, pitch: 60, vel: 100}
free.noteRemove clip=0 note=0
```

```result
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].notes length: changed
```

See also: [`free.noteAdd`](cmd-audio.md#free-noteadd).

## Related topics

- [Samples](../samples.md)
