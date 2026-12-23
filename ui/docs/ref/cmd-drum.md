# Drum and pad commands

<!-- reference -->

A drum track plays a kit of eight pads. These commands write the hits of its pattern, step by step, and mix each pad on a strip of its own.

The commands that start with `drum` act on the selected track, which has to be in DRUMS, and on its current pattern. Steps are counted from 0, and a step is a sixteenth note while the track's division is 1/16. The commands that start with `pad` take a track and a pad, and they work in every section.

Pads are counted from 0: 0 is PAD 1. A new pad strip changes nothing. It has a level of 100, the center of the stereo field, no sends and an EQ that is off.

The commands that start with `dnb` belong to the DRUM AND BASS lesson. They need its room, which `room.open` opens.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dnb.block`](#dnb-block) | Changes one block of the lesson's arrangement from two bars that roll to two bars in half-time, or back. |
| [`dnb.note`](#dnb-note) | Adds a note to the bass part that the lesson shows, or removes the note that is there. |
| [`dnb.pitch`](#dnb-pitch) | Moves every slice of the lesson's break up or down. |
| [`dnb.put`](#dnb-put) | Puts the chosen slice on a step of the lesson's grid, or takes it off. |
| [`dnb.slice`](#dnb-slice) | Plays a slice of the lesson's break and chooses it for the grid. |
| [`drum.accent`](#drum-accent) | Accents a hit, or removes its accent. |
| [`drum.accentStep`](#drum-accentstep) | Accents every hit on a step. |
| [`drum.clear`](#drum-clear) | Remove every hit on the row. |
| [`drum.fill`](#drum-fill) | A hit every 1 steps along the row, in place of what it had. |
| [`drum.hit`](#drum-hit) | Adds a hit on a step of the pattern, or removes the hit that is there. |
| [`drum.length`](#drum-length) | Gives one pad a loop of its own length inside the pattern, so that it moves against the other pads. |
| [`drum.pad`](#drum-pad) | Selects a pad and plays it. |
| [`drum.shift`](#drum-shift) | Move every hit on the row along. The last comes round to the start. |
| [`drum.sound`](#drum-sound) | Selects a pad, so that the commands for sounds act on it. |
| [`drum.velocity`](#drum-velocity) | Sets how hard a hit is played. |
| [`pad.eq`](#pad-eq) | Sets one value of the EQ of a pad. |
| [`pad.eqOn`](#pad-eqon) | Turns the EQ of a pad on or off. |
| [`pad.level`](#pad-level) | Sets the level of a pad on its strip. |
| [`pad.mute`](#pad-mute) | Mutes a pad in every section, or lets it play again. |
| [`pad.pan`](#pad-pan) | Moves a pad to the left or the right. |
| [`pad.reset`](#pad-reset) | Resets the strip of a pad: its level, pan, sends and EQ. |
| [`pad.select`](#pad-select) | Selects a track and one of its pads, for the pages and for the commands that act on the selected pad. |
| [`pad.send`](#pad-send) | Sets how much of a pad goes to one of the three effects. |
| [`pad.sendPre`](#pad-sendpre) | Switches a send of a pad between before the level and after it. |
| [`pad.solo`](#pad-solo) | Plays only this pad of the kit, in every section, or ends that. |

## dnb.block

```text
dnb.block i=WHOLE
```

Changes one block of the lesson's arrangement from two bars that roll to two bars in half-time, or back.

Table: Arguments of dnb.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes | 0 to 7 |  | The block, counted from 0. There are eight. |

Needs: the DRUM AND BASS room, on a step of the lesson that shows the switch.

```spl alone
room.open name="drum-and-bass"
room.step k=15
dnb.block i=0
```

```result
song.tracks[0].patterns[3].name: was "SWITCH RRRRRRRR", now "SWITCH HRRRRRRR"
```

See also: [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.pitch`](cmd-drum.md#dnb-pitch).

## dnb.note

```text
dnb.note s=WHOLE n=WHOLE [l=WHOLE]
```

Adds a note to the bass part that the lesson shows, or removes the note that is there.

Table: Arguments of dnb.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step, 0 to 31. |
| `n` | whole number | Yes |  |  | The key, where 60 is middle C. |
| `l` | whole number | No |  |  | The length in steps. Without it, 2. |

Needs: the DRUM AND BASS room, on a step of the lesson that shows a bass or a stab.

```spl alone
room.open name="drum-and-bass"
room.step k=9
dnb.note s=0 n=41 l=4
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 1
```

See also: [`dnb.block`](cmd-drum.md#dnb-block), [`note.add`](cmd-pattern.md#note-add).

## dnb.pitch

```text
dnb.pitch value=NUMBER
```

Moves every slice of the lesson's break up or down.

Table: Arguments of dnb.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -12 to 12 |  | The distance from the pitch of the recording. |

Needs: the DRUM AND BASS room.

```spl alone
room.open name="drum-and-bass"
dnb.pitch value=2
```

```result
song.tracks[0].kit[0].ops[0].coarse: added 2
song.tracks[0].kit[0].ops[1].coarse: added 2
song.tracks[0].kit[1].ops[0].coarse: added 2
song.tracks[0].kit[2].ops[0].coarse: added 2
and 8 more changes
```

See also: [`dnb.slice`](cmd-drum.md#dnb-slice), [`op.value`](cmd-op.md#op-value).

## dnb.put

```text
dnb.put s=WHOLE
```

Puts the chosen slice on a step of the lesson's grid, or takes it off.

Table: Arguments of dnb.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step, counted from 0. |

Needs: the DRUM AND BASS room.

```spl alone
room.open name="drum-and-bass"
dnb.slice k=0
dnb.put s=0
```

```result
song.tracks[0].patterns[1].notes length: was 0, now 1
song.tracks[0].patterns[3].notes length: was 0, now 16
```

See also: [`dnb.slice`](cmd-drum.md#dnb-slice), [`drum.hit`](cmd-drum.md#drum-hit).

## dnb.slice

```text
dnb.slice k=WHOLE
```

Plays a slice of the lesson's break and chooses it for the grid.

Table: Arguments of dnb.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The slice, counted from 0. |

Needs: the DRUM AND BASS room.

```spl alone
room.open name="drum-and-bass"
dnb.slice k=2
```

The song does not change.

See also: [`dnb.put`](cmd-drum.md#dnb-put), [`room.open`](cmd-room.md#room-open), [`sample.chop`](cmd-sample.md#sample-chop).

## drum.accent

```text
drum.accent pad=WHOLE s=WHOLE
```

Accents a hit, or removes its accent.

Table: Arguments of drum.accent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `s` | whole number | Yes |  |  | The step, counted from 0. |

Needs: a hit of the pad on that step.

```spl alone
track.select t=0
drum.hit pad=0 s=0
drum.accent pad=0 s=0
```

```result
song.tracks[0].patterns[0].notes[0].a: was 0, now 1
```

See also: [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.accentStep

```text
drum.accentStep s=WHOLE
```

Accents every hit on a step. When all of them have an accent already, it removes the accents.

Table: Arguments of drum.accentStep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step, counted from 0. |

Needs: a hit on that step.

```spl alone
track.select t=0
drum.hit pad=0 s=0
drum.hit pad=3 s=0
drum.accentStep s=0
```

```result
song.tracks[0].patterns[0].notes[0].a: was 0, now 1
song.tracks[0].patterns[0].notes[1].a: was 0, now 1
```

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.clear

```text
drum.clear pad=WHOLE
```

Remove every hit on the row.

Table: Arguments of drum.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.fill`](cmd-drum.md#drum-fill), [`drum.hit`](cmd-drum.md#drum-hit).

## drum.fill

```text
drum.fill pad=WHOLE every=WHOLE [from=WHOLE] [v=WHOLE]
```

A hit every 1 steps along the row, in place of what it had.

Table: Arguments of drum.fill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `every` | whole number | Yes |  |  |  |
| `from` | whole number | No |  |  |  |
| `v` | whole number | No |  |  |  |

See also: [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.clear`](cmd-drum.md#drum-clear), [`drum.hit`](cmd-drum.md#drum-hit), [`drum.length`](cmd-drum.md#drum-length).

## drum.hit

```text
drum.hit pad=WHOLE s=WHOLE
```

Adds a hit on a step of the pattern, or removes the hit that is there. A new hit has a velocity of 100.

Table: Arguments of drum.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `s` | whole number | Yes |  |  | The step, counted from 0. |

Needs: a selected track in DRUMS, and a step inside the pad's length.

```spl alone
track.select t=0
for s in [0, 4, 8, 12]
  drum.hit pad=0 s=s
end
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 4
```

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.velocity`](cmd-drum.md#drum-velocity), [`drum.length`](cmd-drum.md#drum-length), [`note.add`](cmd-pattern.md#note-add).

## drum.length

```text
drum.length pad=WHOLE value=WHOLE
```

Gives one pad a loop of its own length inside the pattern, so that it moves against the other pads.

Table: Arguments of drum.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `value` | whole number | Yes | 0 to 256 |  | The number of steps. 0 follows the length of the pattern again. |

Needs: a selected track in DRUMS.

```spl alone
track.select t=0
drum.length pad=3 value=12
```

```result
song.tracks[0].patterns[0].padSteps: added [0,0,0,12,0,0,0,0]
```

See also: [`drum.hit`](cmd-drum.md#drum-hit), [`pattern.len`](cmd-pattern.md#pattern-len), [Drum kits](../drum-kits.md).

## drum.pad

```text
drum.pad pad=WHOLE tap=TRUE
```

Selects a pad and plays it.

Table: Arguments of drum.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `tap` | true or false | Yes |  |  | `true` lets the pad go at once. `false` leaves it held, as a finger on the pad does. |

Needs: a selected track in DRUMS.

```spl alone
track.select t=0
drum.pad pad=0 tap=true
```

The song does not change.

See also: [`sound.pad`](cmd-sound.md#sound-pad), [`drum.sound`](cmd-drum.md#drum-sound).

## drum.shift

```text
drum.shift pad=WHOLE by=WHOLE
```

Move every hit on the row along. The last comes round to the start.

Table: Arguments of drum.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `by` | whole number | Yes |  |  |  |

See also: [`drum.length`](cmd-drum.md#drum-length), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.sound`](cmd-drum.md#drum-sound), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.sound

```text
drum.sound pad=WHOLE
```

Selects a pad, so that the commands for sounds act on it.

Table: Arguments of drum.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |

Needs: a selected track in DRUMS.

```spl alone
track.select t=0
drum.sound pad=1
```

The song does not change.

See also: [`sound.pad`](cmd-sound.md#sound-pad), [`drum.pad`](cmd-drum.md#drum-pad), [Drum kits](../drum-kits.md).

## drum.velocity

```text
drum.velocity i=WHOLE v=WHOLE
```

Sets how hard a hit is played.

Table: Arguments of drum.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The hit, counted from 0 in the pattern's list of notes. |
| `v` | whole number | Yes | 1 to 127 |  | The velocity. A new hit has 100. |

Needs: a selected track in DRUMS, with a hit in the pattern.

```spl alone
track.select t=0
drum.hit pad=0 s=0
drum.velocity i=0 v=70
```

```result
song.tracks[0].patterns[0].notes[0].v: was 100, now 70
```

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.hit`](cmd-drum.md#drum-hit), [`note.edit`](cmd-pattern.md#note-edit).

## pad.eq

```text
pad.eq band=TEXT pad=WHOLE t=WHOLE value=WHOLE
```

Sets one value of the EQ of a pad.

Table: Arguments of pad.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  | `"low"`, `"mid"` or `"high"` for the gain of a band, `"midF"` for the frequency of the middle one, or `"cut"` for the low cut. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | The new value. For a gain, 64 changes nothing, 0 is -15 dB and 127 is 15 dB. A `"cut"` of 0 is off. |

Needs: a track in DRUMS.

```spl alone
pad.eq t=0 pad=1 band="low" value=40
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.reset`](cmd-drum.md#pad-reset).

## pad.eqOn

```text
pad.eqOn pad=WHOLE t=WHOLE
```

Turns the EQ of a pad on or off.

Table: Arguments of pad.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.eq t=0 pad=1 band="low" value=40
pad.eqOn t=0 pad=1
```

```result
song.tracks[0].kit[1].strip.eq.on: was 1, now 0
```

See also: [`pad.eq`](cmd-drum.md#pad-eq).

## pad.level

```text
pad.level pad=WHOLE t=WHOLE value=WHOLE
```

Sets the level of a pad on its strip.

Table: Arguments of pad.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | The level. 100 plays the pad as it is. |

Needs: a track in DRUMS.

```spl alone
pad.level t=0 pad=1 value=80
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.pan`](cmd-drum.md#pad-pan), [`pad.mute`](cmd-drum.md#pad-mute), [Drum kits](../drum-kits.md).

## pad.mute

```text
pad.mute pad=WHOLE t=WHOLE
```

Mutes a pad in every section, or lets it play again.

Table: Arguments of pad.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.mute t=0 pad=3
```

```result
song.tracks[0].padMute: added 8
```

See also: [`pad.solo`](cmd-drum.md#pad-solo), [`cell.pad`](cmd-pattern.md#cell-pad), [`track.mute`](cmd-track.md#track-mute).

## pad.pan

```text
pad.pan pad=WHOLE t=WHOLE value=WHOLE
```

Moves a pad to the left or the right.

Table: Arguments of pad.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | -100 to 100 |  | -100 is left, 0 is the center and 100 is right. |

Needs: a track in DRUMS.

```spl alone
pad.pan t=0 pad=3 value=-30
```

```result
song.tracks[0].kit[3].strip: added a map
```

See also: [`pad.level`](cmd-drum.md#pad-level).

## pad.reset

```text
pad.reset pad=WHOLE t=WHOLE
```

Resets the strip of a pad: its level, pan, sends and EQ.

Table: Arguments of pad.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a pad whose strip has a change.

```spl alone
pad.level t=0 pad=1 value=80
pad.reset t=0 pad=1
```

```result
song.tracks[0].kit[1].strip: removed
```

See also: [`pad.level`](cmd-drum.md#pad-level), [`pad.eq`](cmd-drum.md#pad-eq).

## pad.select

```text
pad.select pad=WHOLE t=WHOLE
```

Selects a track and one of its pads, for the pages and for the commands that act on the selected pad.

Table: Arguments of pad.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.select t=0 pad=1
```

The song does not change.

See also: [`drum.pad`](cmd-drum.md#drum-pad), [`sound.pad`](cmd-sound.md#sound-pad), [`track.select`](cmd-track.md#track-select).

## pad.send

```text
pad.send k=WHOLE pad=WHOLE t=WHOLE value=WHOLE
```

Sets how much of a pad goes to one of the three effects.

Table: Arguments of pad.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 2 |  | The effect: 0 for A, 1 for B, 2 for C. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 100 |  | The amount. |

Needs: a track in DRUMS.

```spl alone
pad.send t=0 pad=1 k=0 value=40
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.sendPre`](cmd-drum.md#pad-sendpre), [The effect block](../effects.md), [`track.send`](cmd-track.md#track-send).

## pad.sendPre

```text
pad.sendPre k=WHOLE pad=WHOLE t=WHOLE
```

Switches a send of a pad between before the level and after it. Before the level, the effect stays as loud when you turn the pad down.

Table: Arguments of pad.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 2 |  | The effect: 0 for A, 1 for B, 2 for C. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.sendPre t=0 pad=1 k=0
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.send`](cmd-drum.md#pad-send), [`pad.level`](cmd-drum.md#pad-level).

## pad.solo

```text
pad.solo pad=WHOLE t=WHOLE
```

Plays only this pad of the kit, in every section, or ends that. More than one pad can be solo.

Table: Arguments of pad.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `t` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.solo t=0 pad=0
```

```result
song.tracks[0].padSolo: added 1
```

See also: [`pad.mute`](cmd-drum.md#pad-mute), [`track.solo`](cmd-track.md#track-solo).

## Related topics

- [Drum kits](../drum-kits.md)
- [Rhythm from numbers](../rhythm.md)
- [Mixing](../mixing.md)
