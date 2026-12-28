# Insert effects

<!-- reference -->

An insert effect is an effect on one track, one drum pad, one group or the master. The whole sound passes through it before the fader and the sends. There can be as many in a chain as the engine has memory for, and each one works on what the one before it gives out.

Every insert has a **MIX** from 0 to 100 besides the controls below. At 0 the original sound passes unchanged, and at 100 only the effect is heard. Reverbs and echoes start with a low **MIX**, and most other effects start at 100.

The four main sliders of each lab are listed below. Open the lab to work on its parts and movement.

The effects processor has a fixed budget, and each effect takes a share of it. An insert that does not fit in what is left is bypassed.

## LAUGH TRACK

Adds the laughter of an audience, made by the program, to the track.

Table: Controls of LAUGH TRACK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ON** | EVERY BAR, 4 BARS, DROPS | 4 BARS | Sets when they laugh. **EVERY BAR** and **4 BARS** are on the first beat, while the song plays. **DROPS** is when the track is loud again after a silence. |
| **CROWD** | 0 to 100 | 50 | Sets how many people laugh, from 1 to 16. |
| **CHANCE** | 0 to 100 | 60 | Sets how often they laugh when they could. |
| **LEVEL** | 0 to 100 | 50 | Sets how loud the laughter is. |

```spl alone
track.select track=2
insert.add track=2 type="LAUGH TRACK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## USER

Runs an effect that you designed. The program comes from the song, and its four controls take the names that the program gives them.

It listens to a second track, its key track.

Table: Controls of USER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **P1** | 0 to 100 | 50 | Sets the first control of the program. |
| **P2** | 0 to 100 | 50 | Sets the second control of the program. |
| **P3** | 0 to 100 | 50 | Sets the third control of the program. |
| **P4** | 0 to 100 | 50 | Sets the fourth control of the program. |

> **Note:** Without a design the track passes unchanged.

```spl alone
track.select track=2
insert.add track=2 type="USER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.prog`](cmd-insert.md#insert-prog), [Sound program nodes](words-dsp.md), [Words in an effect block](words-effect.md).

## EXT HW

Holds the place of an effect outside the computer. Nothing is sent out to it yet, so the sound passes unchanged.

Table: Controls of EXT HW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SEND** | 0 to 100 | 50 | The level that goes out. Not used yet. |
| **RETURN** | 0 to 100 | 50 | The level that comes back. Not used yet. |
| **PHASE** | NORM, INV | NORM | Turns the returned sound upside down. Not used yet. |
| **TRIM** | 0 to 100 | 50 | Evens the level out. Not used yet. |

```spl alone
track.select track=2
insert.add track=2 type="EXT HW"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`io.hwInsert.set`](cmd-song.md#io-hwinsert-set).

## WEATHER

Puts the sound out in the weather. What you play decides the wind, the rain, the fog and the thunder. [Weather](#lab:weather) is the same effect with the forecaster in it.

Table: Controls of WEATHER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Wind** | 0 to 100 | 26 | Sets how far louder playing pulls the pitch and the place between left and right. At 0 there is no wind. |
| **Rain** | 0 to 100 | 60 | Sets the level of the short pieces of the last half beat that land in time, left or right. |
| **Fog** | 0 to 100 | 42 | Sets how much of the highs is lost while dark notes play. Bright notes clear it. |
| **Thunder** | 0 to 100 | 48 | Sets the level of a loud hit when it comes back at half speed, an octave down. |
| **Distance** | 1 s, 2 s | 2 s | Chooses how long after the lightning the thunder comes: 1 or 2 seconds. |
| **Drops** | 1/4, 1/8, 1/16 | 1/8 | Chooses the notes that the rain lands on: quarters, eighths or sixteenths. |

```spl alone
track.select track=2
insert.add track=2 type="WEATHER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`BEATLAB`](ref-inserts.md#beatlab), [`DELAYLAB`](ref-inserts.md#delaylab).

## ADVANCE NOTICE

Puts a shadow before each hit of the track, as [Advance Notice](#lab:advance-notice) does. It is what a lossy codec gets wrong, let through ahead of the hit and never after it. It has to wait for each hit, and the mixer holds the rest of the song back by as much, up to 1.3 seconds. For a track that is played by hand, print the shadow instead.

Table: Controls of ADVANCE NOTICE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Early** | 1 to 64 | 8 | How long before a hit its shadow begins, in sixteenths of a beat: 16 is a beat. It stops at the hit before. Where the mixer cannot wait that long, it is halved. |
| **Damage** | 0 to 100 | 55 | How coarsely the sound is written down. At zero there is no shadow. |
| **Water** | 0 to 100 | 35 | The shadow is written down badly a second time, in short pieces. |
| **Tone** | 0 to 100 | 50 | Dark at 0 and bright at 100. |
| **Soft hits** | 0 to 100 | 40 | Which hits have a shadow. At 0 only the loudest so far, at 100 all down to 48 dB under it. |
| **Loud** | 0 to 100 | 50 | How loud the shadow is. |

```spl alone
track.select track=2
insert.add track=2 type="ADVANCE NOTICE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`notice.live`](cmd-insert.md#notice-live), [`notice.print`](cmd-insert.md#notice-print), [`insert.param`](cmd-insert.md#insert-param).

## FUZZLAB

Colour the sound by driving one or more stages.

Table: Controls of FUZZLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Drive** | 0 to 100 | 37.5 | Pushes more sound into the stages. |
| **Tone** | 0 to 100 | 50 | Tilts the sound towards the high notes. |
| **Bite** | 0 to 100 | 54 | Brings out the edge of each note. |
| **Touch** | 0 to 100 | 56 | Lets the strength of a note change the drive. |

```spl alone
track.select track=2
insert.add track=2 type="FUZZLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FILTERLAB

Move a filter by hand or with the strength of the sound.

Table: Controls of FILTERLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Cutoff** | 0 to 100 | 65.1414 | Sets the frequency where the filter turns. |
| **Resonance** | 0 to 100 | 35 | Raises the peak at the turn. |
| **Drive** | 0 to 100 | 0 | Pushes the sound into the filter. |
| **Follow** | 0 to 100 | 50 | Moves the cutoff with the input level. The middle leaves it still. |

```spl alone
track.select track=2
insert.add track=2 type="FILTERLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## LIMITLAB

Control peaks, soften loud sounds or close a gate between notes.

Table: Controls of LIMITLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Threshold** | 0 to 100 | 70 | Sets the level where the part responds. |
| **Ratio** | 0 to 100 | 25 | Sets the strength of compression, or how far the gate closes. |
| **Attack** | 0 to 100 | 18 | Sets how quickly the part reacts. |
| **Release** | 0 to 100 | 14 | Sets how slowly it lets go. |

```spl alone
track.select track=2
insert.add track=2 type="LIMITLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FREQLAB

Balance several parts of the spectrum, together or on their own.

Table: Controls of FREQLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Shift** | 0 to 100 | 50 | Moves the sections up or down in frequency. |
| **Amount** | 0 to 100 | 50 | Scales the cuts and boosts together. |
| **Width** | 0 to 100 | 42.857143 | Changes the width of the sections. |
| **Range** | 0 to 100 | 50 | Sets the range of movement with level. |

```spl alone
track.select track=2
insert.add track=2 type="FREQLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DELAYLAB

Send a note round a line of echoes.

Table: Controls of DELAYLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Time** | 0 to 100 | 59.749375 | Sets the time before the echo. |
| **Feedback** | 0 to 100 | 25.263158 | Returns some of each echo to the line. |
| **Tone** | 0 to 100 | 69.897 | Takes the top off each return. |
| **Duck** | 0 to 100 | 20 | Holds the echo back while the player is sounding. |

```spl alone
track.select track=2
insert.add track=2 type="DELAYLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## VERBLAB

Place the sound in a space.

Table: Controls of VERBLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Decay** | 0 to 100 | 32.175 | Sets how long the tail lasts. |
| **Size** | 0 to 100 | 35 | Changes the size of the space. |
| **Pre-delay** | 0 to 100 | 6 | Leaves a gap before the reflections. |
| **Tone** | 0 to 100 | 77.203 | Changes the balance of dark and bright reflections. |

```spl alone
track.select track=2
insert.add track=2 type="VERBLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## MODLAB

Move copies of the sound in time, pitch or space.

Table: Controls of MODLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Rate** | 0 to 100 | 41.4346016 | Sets how fast the sound moves. |
| **Depth** | 0 to 100 | 30 | Sets how far it travels. |
| **Width** | 0 to 100 | 65 | Spreads the sound between the ears. |
| **Phase** | 0 to 100 | 50 | Sets the difference in timing between the two sides of the movement. |

```spl alone
track.select track=2
insert.add track=2 type="MODLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PITCHLAB

Guide a sung line or add voices beside it.

Table: Controls of PITCHLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Pitch** | 0 to 100 | 50 | Moves the line by a musical interval. |
| **Strength** | 0 to 100 | 55 | Pulls a note towards the chosen pitch. |
| **Speed** | 0 to 100 | 65.412 | Sets how long the correction takes. |
| **Formant** | 0 to 100 | 50 | Changes the colour of the voice independently of its note. |

```spl alone
track.select track=2
insert.add track=2 type="PITCHLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## BEATLAB

Cut the beat into slices and play rhythms across seven lanes.

Table: Controls of BEATLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Grid** | 0 to 100 | 50 | Sets the space between steps in beats. |
| **Length** | 0 to 100 | 33.333333 | Sets how much sound to repeat. |
| **Chance** | 0 to 100 | 100 | Sets the chance of playing each step. |
| **Fade** | 0 to 100 | 10 | Softens the join between slices. |

```spl alone
insert.add track=2 type="BEATLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [Beatlab](../beatlab.md).

## LOOPLAB

All four loops record the audio at this point in the track. Takes are live for this session. The song saves the settings.

Table: Controls of LOOPLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **1 mode** | Clear, Record, Play, Overdub, Stop | Clear |  |
| **1 steps** | 1 to 64 | 16 |  |
| **1 medium** | Clean, Digital, Tape, Room, Film, Disc | Clean |  |
| **1 wear** | 0 to 100 | 40 |  |
| **1 feedback** | 0 to 100 | 100 |  |
| **1 level** | 0 to 150 | 75 |  |
| **1 reverse** | Off, On | Off |  |
| **1 freeze** | Off, On | Off |  |
| **1 restore** | Off, On | Off |  |
| **1 dip** | 0 to 100 | 0 |  |
| **1 period** | 1 to 64 | 16 |  |
| **1 undo** | Off, On | Off |  |
| **2 mode** | Clear, Record, Play, Overdub, Stop | Clear |  |
| **2 steps** | 1 to 64 | 16 |  |
| **2 medium** | Clean, Digital, Tape, Room, Film, Disc | Clean |  |
| **2 wear** | 0 to 100 | 40 |  |
| **2 feedback** | 0 to 100 | 100 |  |
| **2 level** | 0 to 150 | 75 |  |
| **2 reverse** | Off, On | Off |  |
| **2 freeze** | Off, On | Off |  |
| **2 restore** | Off, On | Off |  |
| **2 dip** | 0 to 100 | 0 |  |
| **2 period** | 1 to 64 | 16 |  |
| **2 undo** | Off, On | Off |  |
| **3 mode** | Clear, Record, Play, Overdub, Stop | Clear |  |
| **3 steps** | 1 to 64 | 16 |  |
| **3 medium** | Clean, Digital, Tape, Room, Film, Disc | Clean |  |
| **3 wear** | 0 to 100 | 40 |  |
| **3 feedback** | 0 to 100 | 100 |  |
| **3 level** | 0 to 150 | 75 |  |
| **3 reverse** | Off, On | Off |  |
| **3 freeze** | Off, On | Off |  |
| **3 restore** | Off, On | Off |  |
| **3 dip** | 0 to 100 | 0 |  |
| **3 period** | 1 to 64 | 16 |  |
| **3 undo** | Off, On | Off |  |
| **4 mode** | Clear, Record, Play, Overdub, Stop | Clear |  |
| **4 steps** | 1 to 64 | 16 |  |
| **4 medium** | Clean, Digital, Tape, Room, Film, Disc | Clean |  |
| **4 wear** | 0 to 100 | 40 |  |
| **4 feedback** | 0 to 100 | 100 |  |
| **4 level** | 0 to 150 | 75 |  |
| **4 reverse** | Off, On | Off |  |
| **4 freeze** | Off, On | Off |  |
| **4 restore** | Off, On | Off |  |
| **4 dip** | 0 to 100 | 0 |  |
| **4 period** | 1 to 64 | 16 |  |
| **4 undo** | Off, On | Off |  |

```spl alone
track.select track=2
insert.add track=2 type="LOOPLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## Related topics

- [The effects rack](../effects-rack.md)
- [The effect block](../effects.md)
- [Mixing](../mixing.md)
