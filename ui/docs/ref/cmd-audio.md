# Audio track commands

<!-- reference -->

Audio track commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`aud.kind`](#aud-kind) | What the loop plays: a held note, an arpeggio, or the pattern. |
| [`aud.loop`](#aud-loop) | Play a held note over and over while you edit. |
| [`aud.stop`](#aud-stop) | Stop the loop and every note heard (ESC). |
| [`audio.angle`](#audio-angle) | How long a splice takes to cross from one clip to the next, in ms. |
| [`audio.clip`](#audio-clip) | A clip. |
| [`audio.cube`](#audio-cube) | The selection (or the clip) as a cube: one note, its moments and softer ones. |
| [`audio.edit`](#audio-edit) | Edit. |
| [`audio.effect`](#audio-effect) | Render INSERT 1 into the selection (or the take), as it sounds. |
| [`audio.fx`](#audio-fx) | What APPLY renders in: one of the track's inserts as it is set, or its EQ. |
| [`audio.gain`](#audio-gain) | What GAIN changes the selection by, in dB. |
| [`audio.import`](#audio-import) | Import a WAV, AIFF or FLAC as a take, a clip on the next bar. |
| [`audio.join`](#audio-join) | Butt the next clip against this one, overlapped by the ANGLE, 20 ms. |
| [`audio.move`](#audio-move) | Drag a clip along the bars (by the beat). |
| [`audio.place`](#audio-place) | Put the take on the track. |
| [`audio.recCount`](#audio-reccount) | Bars of click before the punch in. |
| [`audio.recIn`](#audio-recin) | The bar the recording starts on. |
| [`audio.recOut`](#audio-recout) | The bar it stops on (OFF: when you press STOP). |
| [`audio.recStop`](#audio-recstop) | Stop: the take goes on the track from the punch in. |
| [`audio.record`](#audio-record) | Count in 1 bar, then record from bar 2 until STOP. |
| [`audio.remove`](#audio-remove) | Take the chosen clip off the track (its take stays, for UNDO). |
| [`audio.sample`](#audio-sample) | A recording from the library, as a take on the track. |
| [`audio.select`](#audio-select) | Drag across the waveform to select. |
| [`audio.selectAll`](#audio-selectall) | Select the whole take. |
| [`audio.selectNone`](#audio-selectnone) | Clear the selection. |
| [`audio.split`](#audio-split) | Cut the clip in two where the selection starts. Nothing moves. |
| [`audio.stretchBy`](#audio-stretchby) | How many times longer STRETCH makes the selection, 1.5 to 1000. |
| [`audio.trim`](#audio-trim) | The clip plays the selection only (the take is kept whole). |
| [`audio.untrim`](#audio-untrim) | The clip plays its whole take again. |
| [`audio.value`](#audio-value) | A clip setting. |
| [`audio.window`](#audio-window) | How smooth STRETCH is. SHORT keeps some of the movement; LONG melts it into one wash. |

## aud.kind

```text
aud.kind [value=WHOLE]
```

What the loop plays: a held note, an arpeggio, or the pattern.

Table: Arguments of aud.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  |  |

See also: [`aud.loop`](cmd-audio.md#aud-loop), [`aud.stop`](cmd-audio.md#aud-stop).

## aud.loop

```text
aud.loop [on=TRUE] [kind=WHOLE]
```

Play a held note over and over while you edit.

Table: Arguments of aud.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  |  |
| `kind` | whole number | No |  |  |  |

See also: [`aud.kind`](cmd-audio.md#aud-kind), [`aud.stop`](cmd-audio.md#aud-stop).

## aud.stop

```text
aud.stop
```

Stop the loop and every note heard (ESC).

See also: [`aud.kind`](cmd-audio.md#aud-kind), [`aud.loop`](cmd-audio.md#aud-loop).

## audio.angle

```text
audio.angle value=NUMBER
```

How long a splice takes to cross from one clip to the next, in ms.

Table: Arguments of audio.angle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.cube`](cmd-audio.md#audio-cube).

## audio.clip

```text
audio.clip k=WHOLE
```

A clip.

Table: Arguments of audio.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`audio.angle`](cmd-audio.md#audio-angle), [`audio.cube`](cmd-audio.md#audio-cube), [`audio.edit`](cmd-audio.md#audio-edit).

## audio.cube

```text
audio.cube
```

The selection (or the clip) as a cube: one note, its moments and softer ones.

See also: [`audio.angle`](cmd-audio.md#audio-angle), [`audio.clip`](cmd-audio.md#audio-clip), [`audio.edit`](cmd-audio.md#audio-edit), [`audio.effect`](cmd-audio.md#audio-effect).

## audio.edit

```text
audio.edit op=TEXT
```

Edit.

Table: Arguments of audio.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `op` | string | Yes |  |  |  |

See also: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.cube`](cmd-audio.md#audio-cube), [`audio.effect`](cmd-audio.md#audio-effect), [`audio.fx`](cmd-audio.md#audio-fx).

## audio.effect

```text
audio.effect
```

Render INSERT 1 into the selection (or the take), as it sounds.

See also: [`audio.cube`](cmd-audio.md#audio-cube), [`audio.edit`](cmd-audio.md#audio-edit), [`audio.fx`](cmd-audio.md#audio-fx), [`audio.gain`](cmd-audio.md#audio-gain).

## audio.fx

```text
audio.fx value=WHOLE
```

What APPLY renders in: one of the track's inserts as it is set, or its EQ.

Table: Arguments of audio.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`audio.edit`](cmd-audio.md#audio-edit), [`audio.effect`](cmd-audio.md#audio-effect), [`audio.gain`](cmd-audio.md#audio-gain), [`audio.import`](cmd-audio.md#audio-import).

## audio.gain

```text
audio.gain value=NUMBER
```

What GAIN changes the selection by, in dB.

Table: Arguments of audio.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`audio.effect`](cmd-audio.md#audio-effect), [`audio.fx`](cmd-audio.md#audio-fx), [`audio.import`](cmd-audio.md#audio-import), [`audio.join`](cmd-audio.md#audio-join).

## audio.import

```text
audio.import
```

Import a WAV, AIFF or FLAC as a take, a clip on the next bar.

See also: [`audio.fx`](cmd-audio.md#audio-fx), [`audio.gain`](cmd-audio.md#audio-gain), [`audio.join`](cmd-audio.md#audio-join), [`audio.move`](cmd-audio.md#audio-move).

## audio.join

```text
audio.join [k=WHOLE] [j=WHOLE] [back=WHOLE]
```

Butt the next clip against this one, overlapped by the ANGLE, 20 ms.

Table: Arguments of audio.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `j` | whole number | No |  |  |  |
| `back` | whole number | No |  |  |  |

See also: [`audio.gain`](cmd-audio.md#audio-gain), [`audio.import`](cmd-audio.md#audio-import), [`audio.move`](cmd-audio.md#audio-move), [`audio.place`](cmd-audio.md#audio-place).

## audio.move

```text
audio.move k=WHOLE at=NUMBER
```

Drag a clip along the bars (by the beat).

Table: Arguments of audio.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `at` | number | Yes |  |  |  |

See also: [`audio.import`](cmd-audio.md#audio-import), [`audio.join`](cmd-audio.md#audio-join), [`audio.place`](cmd-audio.md#audio-place), [`audio.recCount`](cmd-audio.md#audio-reccount).

## audio.place

```text
audio.place id=WHOLE [at=NUMBER]
```

Put the take on the track.

Table: Arguments of audio.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | whole number | Yes |  |  |  |
| `at` | number | No |  |  |  |

See also: [`audio.join`](cmd-audio.md#audio-join), [`audio.move`](cmd-audio.md#audio-move), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.recIn`](cmd-audio.md#audio-recin).

## audio.recCount

```text
audio.recCount value=WHOLE
```

Bars of click before the punch in.

Table: Arguments of audio.recCount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`audio.move`](cmd-audio.md#audio-move), [`audio.place`](cmd-audio.md#audio-place), [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.recOut`](cmd-audio.md#audio-recout).

## audio.recIn

```text
audio.recIn value=WHOLE
```

The bar the recording starts on.

Table: Arguments of audio.recIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`audio.place`](cmd-audio.md#audio-place), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.recStop`](cmd-audio.md#audio-recstop).

## audio.recOut

```text
audio.recOut value=WHOLE
```

The bar it stops on (OFF: when you press STOP).

Table: Arguments of audio.recOut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.recStop`](cmd-audio.md#audio-recstop), [`audio.record`](cmd-audio.md#audio-record).

## audio.recStop

```text
audio.recStop
```

Stop: the take goes on the track from the punch in.

See also: [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.record`](cmd-audio.md#audio-record), [`audio.remove`](cmd-audio.md#audio-remove).

## audio.record

```text
audio.record
```

Count in 1 bar, then record from bar 2 until STOP.

See also: [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.recStop`](cmd-audio.md#audio-recstop), [`audio.remove`](cmd-audio.md#audio-remove), [`audio.sample`](cmd-audio.md#audio-sample).

## audio.remove

```text
audio.remove
```

Take the chosen clip off the track (its take stays, for UNDO).

See also: [`audio.recStop`](cmd-audio.md#audio-recstop), [`audio.record`](cmd-audio.md#audio-record), [`audio.sample`](cmd-audio.md#audio-sample), [`audio.select`](cmd-audio.md#audio-select).

## audio.sample

```text
audio.sample [group=TEXT]
```

A recording from the library, as a take on the track.

Table: Arguments of audio.sample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  |  |

See also: [`audio.record`](cmd-audio.md#audio-record), [`audio.remove`](cmd-audio.md#audio-remove), [`audio.select`](cmd-audio.md#audio-select), [`audio.selectAll`](cmd-audio.md#audio-selectall).

## audio.select

```text
audio.select from=WHOLE to=WHOLE
```

Drag across the waveform to select.

Table: Arguments of audio.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

See also: [`audio.remove`](cmd-audio.md#audio-remove), [`audio.sample`](cmd-audio.md#audio-sample), [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.selectNone`](cmd-audio.md#audio-selectnone).

## audio.selectAll

```text
audio.selectAll
```

Select the whole take.

See also: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.select`](cmd-audio.md#audio-select), [`audio.selectNone`](cmd-audio.md#audio-selectnone), [`audio.split`](cmd-audio.md#audio-split).

## audio.selectNone

```text
audio.selectNone
```

Clear the selection.

See also: [`audio.select`](cmd-audio.md#audio-select), [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.split`](cmd-audio.md#audio-split), [`audio.stretchBy`](cmd-audio.md#audio-stretchby).

## audio.split

```text
audio.split [k=WHOLE] [at=WHOLE]
```

Cut the clip in two where the selection starts. Nothing moves.

Table: Arguments of audio.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `at` | whole number | No |  |  |  |

See also: [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.selectNone`](cmd-audio.md#audio-selectnone), [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.trim`](cmd-audio.md#audio-trim).

## audio.stretchBy

```text
audio.stretchBy value=NUMBER
```

How many times longer STRETCH makes the selection, 1.5 to 1000.

Table: Arguments of audio.stretchBy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`audio.selectNone`](cmd-audio.md#audio-selectnone), [`audio.split`](cmd-audio.md#audio-split), [`audio.trim`](cmd-audio.md#audio-trim), [`audio.untrim`](cmd-audio.md#audio-untrim).

## audio.trim

```text
audio.trim
```

The clip plays the selection only (the take is kept whole).

See also: [`audio.split`](cmd-audio.md#audio-split), [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.value`](cmd-audio.md#audio-value).

## audio.untrim

```text
audio.untrim
```

The clip plays its whole take again.

See also: [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.trim`](cmd-audio.md#audio-trim), [`audio.value`](cmd-audio.md#audio-value), [`audio.window`](cmd-audio.md#audio-window).

## audio.value

```text
audio.value key=TEXT value=NUMBER
```

A clip setting.

Table: Arguments of audio.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`audio.trim`](cmd-audio.md#audio-trim), [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.window`](cmd-audio.md#audio-window).

## audio.window

```text
audio.window value=WHOLE
```

How smooth STRETCH is. SHORT keeps some of the movement; LONG melts it into one wash.

Table: Arguments of audio.window

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.value`](cmd-audio.md#audio-value).
