# Sample commands

<!-- reference -->

A sample is a recorded sound. These commands look through the library of recorded instruments, put one on a sound, cut it into slices, find its loop, and set how it is played back.

The library is a list of instruments, such as CELLO, and each has one or more recordings. `sample.audition` chooses an instrument. The commands that chop and loop act on it.

The commands that put a sample on a sound act on the selected operator of the selected track, or on the selected pad when the track is in DRUMS. Use `track.select` first. The search, the category and the slices belong to the page. They do not change the song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sample.audition`](#sample-audition) | Plays an instrument and chooses it for the other commands. |
| [`sample.cat`](#sample-cat) | Shows the instruments of one category, and clears the search. |
| [`sample.chop`](#sample-chop) | Cuts the chosen recording into slices. |
| [`sample.chopBy`](#sample-chopby) | Sets how `sample.chop` finds its slices. |
| [`sample.clearSearch`](#sample-clearsearch) | Clears the search, so that the list shows every instrument again. |
| [`sample.codec`](#sample-codec) | Plays a recording as if it was stored in fewer bits, with the noise that this adds. |
| [`sample.era`](#sample-era) | Sets the interpolation, the codec, the bits and the rate together, to sound like one kind of machine. |
| [`sample.import`](#sample-import) | Opens the computer's file window to choose recordings, an SFZ instrument or a SoundFont, and adds them to the song's samples. |
| [`sample.importEra`](#sample-importera) | Chooses the era that the song gives to every sample you import from now on. |
| [`sample.interp`](#sample-interp) | Chooses how a recording is read between its frames when it plays at another pitch. |
| [`sample.loopFind`](#sample-loopfind) | Looks for loop points in the chosen recording where the wave joins without a click, and sets the best pair. |
| [`sample.loopNext`](#sample-loopnext) | Sets the next pair of loop points that `sample.loopFind` found. |
| [`sample.next`](#sample-next) | Plays the next instrument in the list and chooses it. |
| [`sample.play`](#sample-play) | Puts the chosen instrument on the selected operator or pad, and plays a note. |
| [`sample.prev`](#sample-prev) | Plays the previous instrument in the list and chooses it. |
| [`sample.resample`](#sample-resample) | Records two bars of the song's output into a new sample, from the start of the next bar. |
| [`sample.search`](#sample-search) | Shows only the instruments whose name contains a text. |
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

See also: [`sample.use`](cmd-sample.md#sample-use), [`sample.next`](cmd-sample.md#sample-next), [`sample.chop`](cmd-sample.md#sample-chop).

## sample.cat

```text
sample.cat cat=TEXT
```

Shows the instruments of one category, and clears the search.

Table: Arguments of sample.cat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cat` | string | Yes |  |  | `"PIANO"`, `"KEYS"`, `"GUITAR"`, `"BASS"`, `"STRINGS"`, `"BRASS"`, `"WIND"`, `"VOX"`, `"SYNTH"`, `"FOUND"`, `"DRUM"` or `"PERC"`. |

```spl alone
go.sample
sample.cat cat="STRINGS"
```

The song does not change.

See also: [`sample.search`](cmd-sample.md#sample-search), [`sample.audition`](cmd-sample.md#sample-audition).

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

See also: [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit), [`sample.chopBy`](cmd-sample.md#sample-chopby), [Samples and slices](../samples.md#cut-it-up).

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

## sample.clearSearch

```text
sample.clearSearch
```

Clears the search, so that the list shows every instrument again.

Needs: a search.

```spl alone
sample.search value="cello"
sample.clearSearch
```

The song does not change.

See also: [`sample.search`](cmd-sample.md#sample-search).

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
track.select t=2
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
track.select t=2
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

## sample.import

```text
sample.import
```

Opens the computer's file window to choose recordings, an SFZ instrument or a SoundFont, and adds them to the song's samples.

Needs: a person to choose the files. A script cannot name them.

> **Note:** Files whose names hold a note become one instrument over the keyboard.

This command has no example here. It opens the computer's file window, and a script cannot choose the file.

See also: [`sample.importEra`](cmd-sample.md#sample-importera), [`sample.use`](cmd-sample.md#sample-use), [Files, sharing and exports](../files.md).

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

See also: [`sample.era`](cmd-sample.md#sample-era), [`sample.import`](cmd-sample.md#sample-import).

## sample.interp

```text
sample.interp value=WHOLE
```

Chooses how a recording is read between its frames when it plays at another pitch.

Table: Arguments of sample.interp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 3 |  | 0 NONE holds each frame, which sounds rough. 1 LINEAR draws straight lines. 2 CUBIC draws a smooth curve. 3 GAUSS is softer, with less treble. |

Needs: a SAMPLE operator.

```spl alone
track.select t=2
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
song.sampleLoops: added {"CELLO":[5835,19094]}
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
song.sampleLoops.CELLO[0]: was 5835, now 5506
```

See also: [`sample.loopFind`](cmd-sample.md#sample-loopfind).

## sample.next

```text
sample.next
```

Plays the next instrument in the list and chooses it. The song does not change.

```spl alone
go.sample
sample.next
```

The song does not change.

See also: [`sample.prev`](cmd-sample.md#sample-prev), [`sample.audition`](cmd-sample.md#sample-audition).

## sample.play

```text
sample.play
```

Puts the chosen instrument on the selected operator or pad, and plays a note.

Needs: a chosen instrument.

```spl alone
track.select t=2
sample.audition group="CELLO"
sample.play
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now "CELLO"
```

See also: [`sample.use`](cmd-sample.md#sample-use), [`sample.audition`](cmd-sample.md#sample-audition).

## sample.prev

```text
sample.prev
```

Plays the previous instrument in the list and chooses it. The song does not change.

```spl alone
go.sample
sample.next
sample.prev
```

The song does not change.

See also: [`sample.next`](cmd-sample.md#sample-next), [`sample.audition`](cmd-sample.md#sample-audition).

## sample.resample

```text
sample.resample
```

Records two bars of the song's output into a new sample, from the start of the next bar.

```spl alone
sample.resample
```

The song does not change.

See also: [`table.cube`](cmd-table.md#table-cube), [`audio.record`](cmd-audio.md#audio-record), [Samples and slices](../samples.md#your-own).

## sample.search

```text
sample.search value=TEXT
```

Shows only the instruments whose name contains a text.

Table: Arguments of sample.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The text to look for. An empty text shows all. |

```spl alone
go.sample
sample.search value="cello"
```

The song does not change.

See also: [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.cat`](cmd-sample.md#sample-cat).

## sample.toKeys

```text
sample.toKeys
```

Puts the slices on the selected operator, one on each key from C4 up.

Needs: slices from `sample.chop`, and a track that is not in DRUMS.

```spl alone
track.select t=2
sample.audition group="CELLO"
sample.chop how="8 PARTS"
sample.toKeys
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now 128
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

See also: [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.chop`](cmd-sample.md#sample-chop), [Drum kits and pads](../drum-kits.md).

## sample.use

```text
sample.use [group=TEXT]
```

Puts an instrument on the selected operator, which becomes a SAMPLE operator, or on the selected pad.

Table: Arguments of sample.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  | The name of the instrument, such as `"CELLO"`. Without it, the chosen one. |

```spl alone
track.select t=2
sample.use group="CELLO"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
song.tracks[2].patch.ops[0].sample: was "", now "CELLO"
```

See also: [`sample.play`](cmd-sample.md#sample-play), [`op.sample`](cmd-op.md#op-sample), [`op.kind`](cmd-op.md#op-kind), [Samples and slices](../samples.md#play-one).

## Related topics

- [Samples and slices](../samples.md)
- [Samples and slices](../samples.md#a-break-from-anything)
- [Drum kits and pads](../drum-kits.md)
