# Sample commands

<!-- reference -->

A sample is a recorded sound. These commands look through the library of recorded instruments, put one on a sound, cut it into slices, find its loop, and set how it is played back.

The library is a list of instruments, such as CELLO, and each has one or more recordings. `sample.audition` chooses an instrument. The commands that chop and loop act on it.

The commands that put a sample on a sound act on the selected operator of the selected track, or on the selected pad when the track is in DRUMS. Use `track.select` first. The search, the category and the slices belong to the page. They do not change the song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sample.audition`](#sample-audition) | Plays an instrument and chooses it for the other commands. |
| [`sample.chop`](#sample-chop) | Cuts the chosen recording into slices. |
| [`sample.chopBy`](#sample-chopby) | Sets how `sample.chop` finds its slices. |
| [`sample.codec`](#sample-codec) | Plays a recording as if it was stored in fewer bits, with the noise that this adds. |
| [`sample.era`](#sample-era) | Sets the interpolation, the codec, the bits and the rate together, to sound like one kind of machine. |
| [`sample.importEra`](#sample-importera) | Chooses the era that the song gives to every sample you import from now on. |
| [`sample.interp`](#sample-interp) | Chooses how a recording is read between its frames when it plays at another pitch. |
| [`sample.loopFind`](#sample-loopfind) | Looks for loop points in the chosen recording where the wave joins without a click, and sets the best pair. |
| [`sample.loopNext`](#sample-loopnext) | Sets the next pair of loop points that `sample.loopFind` found. |
| [`sample.map`](#sample-map) | Play the map on this track. |
| [`sample.play`](#sample-play) | Puts the chosen instrument on the selected operator or pad, and plays a note. |
| [`sample.region`](#sample-region) | Set the keys, velocities or sound of one region. |
| [`sample.regionFind`](#sample-regionfind) | Match the wave at rising zero crossings. |
| [`sample.regionLoop`](#sample-regionloop) | Set inclusive loop frames and fade time in seconds. |
| [`sample.resample`](#sample-resample) | Records two bars of the song's output into a new sample, from the start of the next bar. |
| [`sample.sfz`](#sample-sfz) | Save this sound as an SFZ and WAV files in a zip. |
| [`sample.toKeys`](#sample-tokeys) | Puts the slices on the selected operator, one on each key from C4 up. |
| [`sample.toKit`](#sample-tokit) | Makes the slices the drum kit of the selected track, one on each pad. |
| [`sample.use`](#sample-use) | Puts an instrument on the selected operator, which becomes a SAMPLE operator, or on the selected pad. |

## sample.audition

```text
sample.audition group=TEXT
```

Plays an instrument and chooses it for the other commands. The song does not change.

Table: Arguments of sample.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | Yes |  |  | The name of the instrument, as the list shows it, such as `"CELLO"`. |

```spl alone
sample.audition group="CELLO"
```

The song does not change.

See also: [`sample.use`](cmd-sample.md#sample-use), [`sample.chop`](cmd-sample.md#sample-chop).

## sample.chop

```text
sample.chop [how=TEXT]
```

Cuts the chosen recording into slices. `sample.toKeys` or `sample.toKit` then plays them.

Table: Arguments of sample.chop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | No |  |  | `"TRANSIENTS"`, `"GRID 1/8"`, `"8 PARTS"` or another name from `sample.chopBy`. Without it, the choice that `sample.chopBy` made. |

Needs: a chosen instrument.

```spl alone
sample.audition group="CELLO"
sample.chop how="8 PARTS"
```

The song does not change.

See also: [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit), [`sample.chopBy`](cmd-sample.md#sample-chopby), [Samples](../samples.md).

## sample.chopBy

```text
sample.chopBy value=WHOLE
```

Sets how `sample.chop` finds its slices.

Table: Arguments of sample.chopBy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 7 |  | 0 TRANSIENTS, where each hit starts. 1, 2 and 3 are GRID 1/4, 1/8 and 1/16. 4, 5, 6 and 7 are 4, 8, 16 and 32 PARTS of the same length. |

```spl alone
sample.chopBy value=5
```

The song does not change.

See also: [`sample.chop`](cmd-sample.md#sample-chop).

## sample.codec

```text
sample.codec value=WHOLE
```

Plays a recording as if it was stored in fewer bits, with the noise that this adds.

Table: Arguments of sample.codec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 4 |  | 0 NONE, 1 BLOCK 4, 2 ADPCM 4, 3 MU-LAW 8, 4 LINEAR 8. The number in a name is the bits for each frame. |

Needs: a SAMPLE operator.

```spl alone
track.select track=2
sample.use group="CELLO"
sample.codec value=2
```

```result
song.tracks[2].patch.ops[0].codec: added 2
```

See also: [`sample.era`](cmd-sample.md#sample-era), [`sample.interp`](cmd-sample.md#sample-interp).

## sample.era

```text
sample.era value=WHOLE
```

Sets the interpolation, the codec, the bits and the rate together, to sound like one kind of machine.

Table: Arguments of sample.era

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 3 |  | 0 CLEAN, 1 8-BIT COMPUTER, 2 16-BIT CONSOLE, 3 12-BIT SAMPLER. |

Needs: a SAMPLE operator. Changes: the operator, and the bits and the rate of the whole sound.

```spl alone
track.select track=2
sample.use group="CELLO"
sample.era value=3
```

```result
song.tracks[2].patch.bits: was 16, now 12
song.tracks[2].patch.rate: was 0, now 2
song.tracks[2].patch.ops[0].interp: added 0
song.tracks[2].patch.ops[0].codec: added 0
```

See also: [`sample.importEra`](cmd-sample.md#sample-importera), [`sample.interp`](cmd-sample.md#sample-interp), [`sample.codec`](cmd-sample.md#sample-codec).

## sample.importEra

```text
sample.importEra value=WHOLE
```

Chooses the era that the song gives to every sample you import from now on.

Table: Arguments of sample.importEra

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 4 |  | 0 NONE, 1 CLEAN, 2 8-BIT COMPUTER, 3 16-BIT CONSOLE, 4 12-BIT SAMPLER. |

```spl alone
sample.importEra value=4
```

```result
song.importEra: added 4
```

See also: [`sample.era`](cmd-sample.md#sample-era).

## sample.interp

```text
sample.interp value=WHOLE
```

Chooses how a recording is read between its frames when it plays at another pitch.

Table: Arguments of sample.interp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 4 |  | 0 NONE holds each frame, which sounds rough. 1 LINEAR draws straight lines. 2 CUBIC draws a smooth curve. 3 GAUSS is softer, with less treble. 4 SINC is the cleanest and keeps all the treble. |

Needs: a SAMPLE operator.

```spl alone
track.select track=2
sample.use group="CELLO"
sample.interp value=0
```

```result
song.tracks[2].patch.ops[0].interp: added 0
```

See also: [`sample.era`](cmd-sample.md#sample-era), [`sample.codec`](cmd-sample.md#sample-codec).

## sample.loopFind

```text
sample.loopFind
```

Looks for loop points in the chosen recording where the wave joins without a click, and sets the best pair.

Needs: a chosen instrument. Changes: the song's loop points for that recording, `sampleLoops`.

```spl alone
sample.audition group="CELLO"
sample.loopFind
```

```result
song.sampleLoops: added {"CELLO":[5485,19088]}
```

See also: [`sample.loopNext`](cmd-sample.md#sample-loopnext), [`op.value`](cmd-op.md#op-value).

## sample.loopNext

```text
sample.loopNext
```

Sets the next pair of loop points that `sample.loopFind` found.

Needs: more than one pair from `sample.loopFind`.

```spl alone
sample.audition group="CELLO"
sample.loopFind
sample.loopNext
```

```result
song.sampleLoops.CELLO[1]: was 19088, now 19157
```

See also: [`sample.loopFind`](cmd-sample.md#sample-loopfind).

## sample.map

```text
sample.map [track=WHOLE] map=MAP [name=TEXT]
```

Play the map on this track.

Table: Arguments of sample.map

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, from 0. |
| `map` | map | Yes |  |  |  |
| `name` | string | No |  |  | Its name. |

See also: [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.loopNext`](cmd-sample.md#sample-loopnext), [`sample.play`](cmd-sample.md#sample-play), [`sample.region`](cmd-sample.md#sample-region).

## sample.play

```text
sample.play
```

Puts the chosen instrument on the selected operator or pad, and plays a note.

Needs: a chosen instrument.

```spl alone
track.select track=2
sample.audition group="CELLO"
sample.play
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now "CELLO"
```

See also: [`sample.use`](cmd-sample.md#sample-use), [`sample.audition`](cmd-sample.md#sample-audition).

## sample.region

```text
sample.region [track=WHOLE] i=WHOLE values=MAP
```

Set the keys, velocities or sound of one region.

Table: Arguments of sample.region

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, from 0. |
| `i` | whole number | Yes |  |  |  |
| `values` | map | Yes |  |  |  |

See also: [`sample.map`](cmd-sample.md#sample-map), [`sample.play`](cmd-sample.md#sample-play), [`sample.regionFind`](cmd-sample.md#sample-regionfind), [`sample.regionLoop`](cmd-sample.md#sample-regionloop).

## sample.regionFind

```text
sample.regionFind [track=WHOLE] i=WHOLE
```

Match the wave at rising zero crossings.

Table: Arguments of sample.regionFind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, from 0. |
| `i` | whole number | Yes |  |  |  |

See also: [`sample.play`](cmd-sample.md#sample-play), [`sample.region`](cmd-sample.md#sample-region), [`sample.regionLoop`](cmd-sample.md#sample-regionloop), [`sample.resample`](cmd-sample.md#sample-resample).

## sample.regionLoop

```text
sample.regionLoop [track=WHOLE] i=WHOLE start=WHOLE end=WHOLE [fade=NUMBER] [mode=TEXT]
```

Set inclusive loop frames and fade time in seconds.

Table: Arguments of sample.regionLoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, from 0. |
| `i` | whole number | Yes |  |  |  |
| `start` | whole number | Yes |  |  |  |
| `end` | whole number | Yes |  |  |  |
| `fade` | number | No |  |  |  |
| `mode` | string | No |  |  |  |

See also: [`sample.region`](cmd-sample.md#sample-region), [`sample.regionFind`](cmd-sample.md#sample-regionfind), [`sample.resample`](cmd-sample.md#sample-resample), [`sample.sfz`](cmd-sample.md#sample-sfz).

## sample.resample

```text
sample.resample
```

Records two bars of the song's output into a new sample, from the start of the next bar.

```spl alone
sample.resample
```

The song does not change.

See also: [`cube.capture`](cmd-table.md#cube-capture), [`audio.record`](cmd-audio.md#audio-record), [Samples](../samples.md).

## sample.sfz

```text
sample.sfz [track=WHOLE] [keys=LIST] [velocities=LIST] [render=WHOLE]
```

Save this sound as an SFZ and WAV files in a zip.

Table: Arguments of sample.sfz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, from 0. |
| `keys` | list | No |  |  |  |
| `velocities` | list | No |  |  |  |
| `render` | whole number | No |  |  |  |

See also: [`sample.regionLoop`](cmd-sample.md#sample-regionloop), [`sample.resample`](cmd-sample.md#sample-resample), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit).

## sample.toKeys

```text
sample.toKeys
```

Puts the slices on the selected operator, one on each key from C4 up.

Needs: slices from `sample.chop`, and a track that is not in DRUMS.

```spl alone
track.select track=2
sample.audition group="CELLO"
sample.chop how="8 PARTS"
sample.toKeys
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now 129
song.tracks[2].patch.ops[0].rrMode: was 1, now 0
song.tracks[2].patch.ops[0].slice: was -1, now -2
and 3 more changes
```

See also: [`sample.toKit`](cmd-sample.md#sample-tokit), [`op.slice`](cmd-op.md#op-slice), [`sample.chop`](cmd-sample.md#sample-chop).

## sample.toKit

```text
sample.toKit
```

Makes the slices the drum kit of the selected track, one on each pad.

Needs: slices from `sample.chop`.

This command has no example here. The sound engine writes the kit, and the machine that makes this page has no engine.

See also: [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.chop`](cmd-sample.md#sample-chop), [Drum kits](../drum-kits.md).

## sample.use

```text
sample.use [group=TEXT] [track=WHOLE] [pad=WHOLE] [operator=WHOLE]
```

Puts an instrument on the selected operator, which becomes a SAMPLE operator, or on the selected pad.

Table: Arguments of sample.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  | The name of the instrument, such as `"CELLO"`. Without it, the chosen one. |
| `track` | whole number | No |  |  | The track, from 0. Without it, the selected one. |
| `pad` | whole number | No |  |  | The pad of a drum track, from 0. Without it, the selected one. |
| `operator` | whole number | No |  |  | The operator, from 0. Without it, the selected one. |

```spl alone
track.select track=2
sample.use group="CELLO"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now "CELLO"
```

See also: [`sample.play`](cmd-sample.md#sample-play), [`op.sample`](cmd-op.md#op-sample), [`op.kind`](cmd-op.md#op-kind), [Samples](../samples.md).

## Related topics

- [Samples](../samples.md)
- [Drum kits](../drum-kits.md)
