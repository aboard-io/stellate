# Drum and pad commands

<!-- reference -->

A drum track plays a kit of eight pads. These commands write the hits of its pattern, step by step, and mix each pad on a strip of its own.

The commands that start with `drum` act on the selected track, which has to be in DRUMS, and on its current pattern. Steps are counted from 0, and a step is a sixteenth note while the track's division is 1/16. The commands that start with `pad` take a track and a pad, and they work in every section.

Pads are counted from 0: 0 is PAD 1. A new pad strip changes nothing. It has a level of 100, the center of the stereo field, no sends and an EQ that is off.

The commands that start with `dnb` belong to the DRUM AND BASS lesson. They need its room, which `studio.open` opens.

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
| [`drum.beat`](#drum-beat) | A whole beat in the place of this pattern’s: each hit its pad, its step and what else it has. |
| [`drum.clear`](#drum-clear) | Removes every hit of a pad from the pattern. |
| [`drum.euclid`](#drum-euclid) | Spreads a number of hits as evenly as it can along the row of a pad, in place of the hits it had. |
| [`drum.fill`](#drum-fill) | Puts a hit every few steps along the row of a pad, in place of the hits it had. |
| [`drum.fillIn`](#drum-fillin) | A drum takes the last beats of the pattern, louder and louder, in place of all that was hit there. |
| [`drum.hit`](#drum-hit) | Adds a hit on a step of the pattern, or removes the hit that is there. |
| [`drum.length`](#drum-length) | Gives one pad a loop of its own length inside the pattern, so that it moves against the other pads. |
| [`drum.other`](#drum-other) | The same drum from the next kit. What it plays and how loud it is stays. |
| [`drum.pad`](#drum-pad) | Selects a pad and plays it. |
| [`drum.pulse`](#drum-pulse) | Its hits on the beat stay as loud as the loudest, and those between them are soft. |
| [`drum.shift`](#drum-shift) | Moves every hit of a pad along the row. |
| [`drum.sound`](#drum-sound) | Selects a pad, so that the commands for sounds act on it. |
| [`drum.step`](#drum-step) | How likely a hit is, 0 to 100 (p), and how often it is struck in its step, 1 to 8 (r). |
| [`drum.tune`](#drum-tune) | A tune for one step of a drum, 24 semitones either way, kept in the lane of its pad. |
| [`drum.velocity`](#drum-velocity) | Sets how hard a hit is played. |
| [`pad.eq`](#pad-eq) | Sets one value of the EQ of a pad. |
| [`pad.eqOn`](#pad-eqon) | Turns the EQ of a pad on or off. |
| [`pad.level`](#pad-level) | Sets the level of a pad on its strip. |
| [`pad.mute`](#pad-mute) | Mutes a pad in every section, or lets it play again. |
| [`pad.pan`](#pad-pan) | Moves a pad to the left or the right. |
| [`pad.reset`](#pad-reset) | Resets the strip of a pad: its level, pan, sends and EQ. |
| [`pad.select`](#pad-select) | Selects a track and one of its pads, for the pages and for the commands that act on the selected pad. |
| [`pad.send`](#pad-send) | Sets how much of a pad goes to a bus. |
| [`pad.sendPre`](#pad-sendpre) | Switches a send of a pad between before the level and after it. |
| [`pad.solo`](#pad-solo) | Plays only this pad of the kit, in every section, or ends that. |
| [`pad.whole`](#pad-whole) | Tunes or shortens every operator of the selected pad at once, as far apart as they were. |

## dnb.block

```text
dnb.block block=WHOLE
```

Changes one block of the lesson's arrangement from two bars that roll to two bars in half-time, or back.

Table: Arguments of dnb.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `block` | whole number | Yes | 0 to 7 |  | The block, counted from 0. There are eight. |

Needs: the DRUM AND BASS room, on a step of the lesson that shows the switch.

```spl alone
studio.open name="drum-and-bass"
lesson.step step=15
dnb.block block=0
```

```result
song.tracks[0].patterns[3].name: was "SWITCH RRRRRRRR", now "SWITCH HRRRRRRR"
```

See also: [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.pitch`](cmd-drum.md#dnb-pitch).

## dnb.note

```text
dnb.note step=WHOLE pitch=WHOLE [length=WHOLE]
```

Adds a note to the bass part that the lesson shows, or removes the note that is there.

Table: Arguments of dnb.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, 0 to 31. |
| `pitch` | whole number | Yes |  |  | The key, where 60 is middle C. |
| `length` | whole number | No |  |  | The length in steps. Without it, 2. |

Needs: the DRUM AND BASS room, on a step of the lesson that shows a bass or a stab.

```spl alone
studio.open name="drum-and-bass"
lesson.step step=9
dnb.note step=0 pitch=41 length=4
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
studio.open name="drum-and-bass"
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
dnb.put step=WHOLE
```

Puts the chosen slice on a step of the lesson's grid, or takes it off.

Table: Arguments of dnb.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. |

Needs: the DRUM AND BASS room.

```spl alone
studio.open name="drum-and-bass"
dnb.slice slice=0
dnb.put step=0
```

```result
song.tracks[0].patterns[1].notes length: was 0, now 1
song.tracks[0].patterns[3].notes length: was 0, now 16
```

See also: [`dnb.slice`](cmd-drum.md#dnb-slice), [`drum.hit`](cmd-drum.md#drum-hit).

## dnb.slice

```text
dnb.slice slice=WHOLE
```

Plays a slice of the lesson's break and chooses it for the grid.

Table: Arguments of dnb.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slice` | whole number | Yes |  |  | The slice, counted from 0. |

Needs: the DRUM AND BASS room.

```spl alone
studio.open name="drum-and-bass"
dnb.slice slice=2
```

The song does not change.

See also: [`dnb.put`](cmd-drum.md#dnb-put), [`studio.open`](cmd-studio.md#studio-open), [`sample.chop`](cmd-sample.md#sample-chop).

## drum.accent

```text
drum.accent pad=WHOLE step=WHOLE
```

Accents a hit, or removes its accent.

Table: Arguments of drum.accent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `step` | whole number | Yes |  |  | The step, counted from 0. |

Needs: a hit of the pad on that step.

```spl alone
track.select track=0
drum.hit pad=0 step=0
drum.accent pad=0 step=0
```

```result
song.tracks[0].patterns[0].notes[0].a: was 0, now 1
```

See also: [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.accentStep

```text
drum.accentStep [on=TRUE] step=WHOLE
```

Accents every hit on a step. When all of them have an accent already, it removes the accents.

Table: Arguments of drum.accentStep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | `true` accents, and `false` takes the accent off. Without it, the hits are accented, or, when all are, the accent is taken off. |
| `step` | whole number | Yes |  |  | The step, counted from 0. |

Needs: a hit on that step.

```spl alone
track.select track=0
drum.hit pad=0 step=0
drum.hit pad=3 step=0
drum.accentStep step=0
```

```result
song.tracks[0].patterns[0].notes[0].a: was 0, now 1
song.tracks[0].patterns[0].notes[1].a: was 0, now 1
```

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.beat

```text
drum.beat hits=LIST length=WHOLE [shuffle=WHOLE]
```

A whole beat in the place of this pattern’s: each hit its pad, its step and what else it has.

Table: Arguments of drum.beat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hits` | list | Yes |  |  | How many hits. |
| `length` | whole number | Yes |  |  |  |
| `shuffle` | whole number | No |  |  |  |

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.clear`](cmd-drum.md#drum-clear), [`drum.euclid`](cmd-drum.md#drum-euclid).

## drum.clear

```text
drum.clear pad=WHOLE
```

Removes every hit of a pad from the pattern.

Table: Arguments of drum.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |

Needs: a drum track with a hit on the pad. Changes: the notes of the pattern.

Errors: `drum.clear REFUSED` when the pad has no hits.

```spl alone
track.select track=0
drum.fill pad=0 every=4
drum.clear pad=0
say len(song.tracks[0].patterns[0].notes)
```

```result
0
```

See also: [`drum.fill`](cmd-drum.md#drum-fill), [`drum.shift`](cmd-drum.md#drum-shift).

## drum.euclid

```text
drum.euclid hits=WHOLE pad=WHOLE [turn=WHOLE]
```

Spreads a number of hits as evenly as it can along the row of a pad, in place of the hits it had.

Table: Arguments of drum.euclid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hits` | whole number | Yes | 0 to the steps of the row |  | How many hits. It is no more than the steps of the row. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `turn` | whole number | No |  |  | How many steps to turn the row to the left. The default is 0. |

Needs: a drum track. Changes: the hits of the pad.

Errors: `drum.euclid REFUSED` when `hits` is more than the steps of the row.

> **Note:** Hits on the beat are louder.

```spl alone
track.select track=0
drum.euclid pad=2 hits=5
say len(song.tracks[0].patterns[0].notes)
```

```result
5
```

See also: [`drum.fill`](cmd-drum.md#drum-fill), [`drum.shift`](cmd-drum.md#drum-shift).

## drum.fill

```text
drum.fill pad=WHOLE every=WHOLE [from=WHOLE] [velocity=WHOLE]
```

Puts a hit every few steps along the row of a pad, in place of the hits it had.

Table: Arguments of drum.fill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `every` | whole number | Yes | 1 or more |  | The distance between hits, in steps. |
| `from` | whole number | No |  |  | The step of the first hit. The default is 0. |
| `velocity` | whole number | No |  |  | The velocity of every hit, 1 to 127. Without it, the hits on the beat are the loudest. |

Needs: a drum track. Changes: the hits of the pad.

Errors: `drum.fill REFUSED` on a track that is not DRUMS, or when `every` is under 1.

```spl alone
track.select track=0
drum.fill pad=1 every=8 from=4 velocity=100
say len(song.tracks[0].patterns[0].notes)
```

```result
2
```

See also: [`drum.euclid`](cmd-drum.md#drum-euclid), [`drum.clear`](cmd-drum.md#drum-clear).

## drum.fillIn

```text
drum.fillIn pad=WHOLE [beats=WHOLE]
```

A drum takes the last beats of the pattern, louder and louder, in place of all that was hit there.

Table: Arguments of drum.fillIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `beats` | whole number | No |  |  | How many of the last beats. |

See also: [`drum.euclid`](cmd-drum.md#drum-euclid), [`drum.fill`](cmd-drum.md#drum-fill), [`drum.hit`](cmd-drum.md#drum-hit), [`drum.length`](cmd-drum.md#drum-length).

## drum.hit

```text
drum.hit [accent=WHOLE] [flam=WHOLE] [on=TRUE] pad=WHOLE step=WHOLE [velocity=WHOLE]
```

Adds a hit on a step of the pattern, or removes the hit that is there. A new hit has a velocity of 100.

Table: Arguments of drum.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `accent` | whole number | No | 0 or 1 |  | 1 accents the hit, 0 takes the accent off. |
| `flam` | whole number | No | 0 to 60 |  | A flam: a light stroke on the step, and the hit this many milliseconds after it. 0 is none. |
| `on` | true or false | No |  |  | `true` puts a hit there, `false` takes it away. Without it, the step changes: a hit goes if there is one, and comes if there is none. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `step` | whole number | Yes |  |  | The step, counted from 0. |
| `velocity` | whole number | No |  |  | The velocity, 1 to 127. A new hit has 100. |

Needs: a selected track in DRUMS, and a step inside the pad's length.

```spl alone
track.select track=0
for s in [0, 4, 8, 12]
  drum.hit pad=0 step=s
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
track.select track=0
drum.length pad=3 value=12
```

```result
song.tracks[0].patterns[0].padSteps: added [0,0,0,12,0,0,0,0]
```

See also: [`drum.hit`](cmd-drum.md#drum-hit), [`pattern.length`](cmd-pattern.md#pattern-length), [Drum kits](../drum-kits.md).

## drum.other

```text
drum.other pad=WHOLE [by=WHOLE]
```

The same drum from the next kit. What it plays and how loud it is stays.

Table: Arguments of drum.other

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `by` | whole number | No |  |  | How many kits on; less than 0 is back. |

See also: [`drum.hit`](cmd-drum.md#drum-hit), [`drum.length`](cmd-drum.md#drum-length), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.pulse`](cmd-drum.md#drum-pulse).

## drum.pad

```text
drum.pad pad=WHOLE tap=TRUE [velocity=WHOLE]
```

Selects a pad and plays it.

Table: Arguments of drum.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `tap` | true or false | Yes |  |  | `true` lets the pad go at once. `false` leaves it held, as a finger on the pad does. |
| `velocity` | whole number | No |  |  | How hard the pad is hit, 1 to 127. Without it, a firm hit. |

Needs: a selected track in DRUMS.

```spl alone
track.select track=0
drum.pad pad=0 tap=true
```

The song does not change.

See also: [`sound.pad`](cmd-sound.md#sound-pad), [`drum.sound`](cmd-drum.md#drum-sound).

## drum.pulse

```text
drum.pulse pad=WHOLE
```

Its hits on the beat stay as loud as the loudest, and those between them are soft.

Table: Arguments of drum.pulse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |

See also: [`drum.other`](cmd-drum.md#drum-other), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.shift`](cmd-drum.md#drum-shift), [`drum.sound`](cmd-drum.md#drum-sound).

## drum.shift

```text
drum.shift pad=WHOLE by=WHOLE
```

Moves every hit of a pad along the row. The last one comes round to the start.

Table: Arguments of drum.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `by` | whole number | Yes |  |  | How many steps later. A negative number is earlier. |

Needs: a drum track with a hit on the pad. Changes: the steps of the hits.

Errors: `drum.shift REFUSED` when the pad has no hits.

```spl alone
track.select track=0
drum.fill pad=0 every=4
drum.shift pad=0 by=2
say song.tracks[0].patterns[0].notes[0].s
```

```result
2
```

See also: [`drum.fill`](cmd-drum.md#drum-fill), [`drum.clear`](cmd-drum.md#drum-clear).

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
track.select track=0
drum.sound pad=1
```

The song does not change.

See also: [`sound.pad`](cmd-sound.md#sound-pad), [`drum.pad`](cmd-drum.md#drum-pad), [Drum kits](../drum-kits.md).

## drum.step

```text
drum.step pad=WHOLE step=WHOLE [progression=WHOLE] [r=WHOLE]
```

How likely a hit is, 0 to 100 (p), and how often it is struck in its step, 1 to 8 (r).

Table: Arguments of drum.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `step` | whole number | Yes |  |  | The step, counted from 0. |
| `progression` | whole number | No |  |  |  |
| `r` | whole number | No |  |  |  |

See also: [`drum.shift`](cmd-drum.md#drum-shift), [`drum.sound`](cmd-drum.md#drum-sound), [`drum.tune`](cmd-drum.md#drum-tune), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.tune

```text
drum.tune pad=WHOLE step=WHOLE semis=WHOLE
```

A tune for one step of a drum, 24 semitones either way, kept in the lane of its pad.

Table: Arguments of drum.tune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `step` | whole number | Yes |  |  | The step, counted from 0. |
| `semis` | whole number | Yes |  |  |  |

See also: [`drum.sound`](cmd-drum.md#drum-sound), [`drum.step`](cmd-drum.md#drum-step), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.velocity

```text
drum.velocity note=WHOLE velocity=WHOLE
```

Sets how hard a hit is played.

Table: Arguments of drum.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The hit, counted from 0 in the pattern's list of notes. |
| `velocity` | whole number | Yes | 1 to 127 |  | The velocity. A new hit has 100. |

Needs: a selected track in DRUMS, with a hit in the pattern.

```spl alone
track.select track=0
drum.hit pad=0 step=0
drum.velocity note=0 velocity=70
```

```result
song.tracks[0].patterns[0].notes[0].v: was 100, now 70
```

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.hit`](cmd-drum.md#drum-hit), [`note.edit`](cmd-pattern.md#note-edit).

## pad.eq

```text
pad.eq band=TEXT pad=WHOLE track=WHOLE value=WHOLE
```

Sets one value of the EQ of a pad.

Table: Arguments of pad.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  | `"low"`, `"mid"` or `"high"` for the gain of a band, `"midF"` for the frequency of the middle one, or `"cut"` for the low cut. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | The new value. For a gain, 64 changes nothing, 0 is -15 dB and 127 is 15 dB. A `"cut"` of 0 is off. |

Needs: a track in DRUMS.

```spl alone
pad.eq track=0 pad=1 band="low" value=40
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.reset`](cmd-drum.md#pad-reset).

## pad.eqOn

```text
pad.eqOn pad=WHOLE track=WHOLE
```

Turns the EQ of a pad on or off.

Table: Arguments of pad.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.eq track=0 pad=1 band="low" value=40
pad.eqOn track=0 pad=1
```

```result
song.tracks[0].kit[1].strip.eq.on: was 1, now 0
```

See also: [`pad.eq`](cmd-drum.md#pad-eq).

## pad.level

```text
pad.level pad=WHOLE track=WHOLE value=WHOLE
```

Sets the level of a pad on its strip.

Table: Arguments of pad.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | The level. 100 plays the pad as it is. |

Needs: a track in DRUMS.

```spl alone
pad.level track=0 pad=1 value=80
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.pan`](cmd-drum.md#pad-pan), [`pad.mute`](cmd-drum.md#pad-mute), [Drum kits](../drum-kits.md).

## pad.mute

```text
pad.mute pad=WHOLE track=WHOLE
```

Mutes a pad in every section, or lets it play again.

Table: Arguments of pad.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.mute track=0 pad=3
```

```result
song.tracks[0].padMute: added 8
```

See also: [`pad.solo`](cmd-drum.md#pad-solo), [`cell.pad`](cmd-pattern.md#cell-pad), [`track.mute`](cmd-track.md#track-mute).

## pad.pan

```text
pad.pan pad=WHOLE track=WHOLE value=WHOLE
```

Moves a pad to the left or the right.

Table: Arguments of pad.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | -100 to 100 |  | -100 is left, 0 is the center and 100 is right. |

Needs: a track in DRUMS.

```spl alone
pad.pan track=0 pad=3 value=-30
```

```result
song.tracks[0].kit[3].strip: added a map
```

See also: [`pad.level`](cmd-drum.md#pad-level).

## pad.reset

```text
pad.reset pad=WHOLE track=WHOLE
```

Resets the strip of a pad: its level, pan, sends and EQ.

Table: Arguments of pad.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a pad whose strip has a change.

```spl alone
pad.level track=0 pad=1 value=80
pad.reset track=0 pad=1
```

```result
song.tracks[0].kit[1].strip: removed
```

See also: [`pad.level`](cmd-drum.md#pad-level), [`pad.eq`](cmd-drum.md#pad-eq).

## pad.select

```text
pad.select pad=WHOLE track=WHOLE
```

Selects a track and one of its pads, for the pages and for the commands that act on the selected pad.

Table: Arguments of pad.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.select track=0 pad=1
```

The song does not change.

See also: [`drum.pad`](cmd-drum.md#drum-pad), [`sound.pad`](cmd-sound.md#sound-pad), [`track.select`](cmd-track.md#track-select).

## pad.send

```text
pad.send send=WHOLE pad=WHOLE track=WHOLE value=WHOLE
```

Sets how much of a pad goes to a bus.

Table: Arguments of pad.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `send` | whole number | Yes |  |  | The bus, counted from 0. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |
| `value` | whole number | Yes | 0 to 100 |  | The amount. |

Needs: a track in DRUMS, and a bus.

```spl alone
bus.add type="VERBLAB"
pad.send track=0 pad=1 send=0 value=40
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.sendPre`](cmd-drum.md#pad-sendpre), [`bus.add`](cmd-track.md#bus-add), [`track.send`](cmd-track.md#track-send).

## pad.sendPre

```text
pad.sendPre send=WHOLE pad=WHOLE track=WHOLE
```

Switches a send of a pad between before the level and after it. Before the level, the bus gets as much when you turn the pad down.

Table: Arguments of pad.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `send` | whole number | Yes |  |  | The bus, counted from 0. |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS, and a bus.

```spl alone
bus.add type="VERBLAB"
pad.sendPre track=0 pad=1 send=0
```

```result
song.tracks[0].kit[1].strip: added a map
```

See also: [`pad.send`](cmd-drum.md#pad-send), [`pad.level`](cmd-drum.md#pad-level).

## pad.solo

```text
pad.solo pad=WHOLE track=WHOLE
```

Plays only this pad of the kit, in every section, or ends that. More than one pad can be solo.

Table: Arguments of pad.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |

Needs: a track in DRUMS.

```spl alone
pad.solo track=0 pad=0
```

```result
song.tracks[0].solo: was 0, now 1
song.tracks[0].padSolo: added 1
```

See also: [`pad.mute`](cmd-drum.md#pad-mute), [`track.solo`](cmd-track.md#track-solo).

## pad.whole

```text
pad.whole what=TEXT value=NUMBER
```

Tunes or shortens every operator of the selected pad at once, as far apart as they were.

Table: Arguments of pad.whole

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes | tune, decay |  | `"tune"` sets the coarse tuning of the first operator, and moves the others by as much. `"decay"` sets the decay time of the first operator, and the others change in the same proportion. |
| `value` | number | Yes |  |  | For `"tune"`, the tuning in semitones, from -48 to 48. For `"decay"`, the decay time in milliseconds. |

Needs: a drum pad that is selected. Changes: the operators of the pad.

Errors: `pad.whole REFUSED` when the track is not DRUMS, or `what` is not tune or decay.

```spl alone
track.select track=0
pad.whole what="tune" value=3
```

```result
song.tracks[0].kit[0].ops[0].coarse: added 3
```

See also: [`pad.level`](cmd-drum.md#pad-level), [`drum.sound`](cmd-drum.md#drum-sound).

## Related topics

- [Drum kits](../drum-kits.md)
- [Rhythm from numbers](../rhythm.md)
- [Mixing](../mixing.md)
