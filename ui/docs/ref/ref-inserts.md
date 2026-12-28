# Insert effects

<!-- reference -->

An insert effect is an effect on one track, one drum pad, one group or the master. The whole sound passes through it before the fader and the sends. There can be as many in a chain as the engine has memory for, and each one works on what the one before it gives out.

Every insert has a **MIX** from 0 to 100 besides the controls below. At 0 the original sound passes unchanged, and at 100 only the effect is heard. Reverbs and echoes start with a low **MIX**, and most other effects start at 100.

A control without a list runs from 0 to 100. Its description gives what the ends stand for. A control with a list, such as a note length, stores the number of the choice, counted from 0. `insert.param setting=0` sets the first control, `k=1` the second, and so on.

The effects processor has a fixed budget, and each effect takes a share of it. An insert that does not fit in what is left is bypassed.

## TRANCE GATE

Opens and closes the track in a pattern of 16 steps, in time with the song. A step that is on lets the sound through for about three quarters of its length.

Table: Controls of TRANCE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 1/16, 1/8, 1/32 | 1/16 | Sets the length of one step of the pattern. |
| **DEPTH** | 0 to 100 | 100 | Sets how far the sound drops on a closed step. At 100 it drops to silence. |
| **SMOOTH** | 0 to 100 | 20 | Rounds the edges of each step. At 0 the cuts are hard, and at 100 a step takes about 12 ms to open and 40 ms to close. |
| **SWING** | 0 to 100 | 0 | Delays every second step, by up to a third of a step. |

```spl alone
track.select track=2
insert.add track=2 type="TRANCE GATE"
insert.mix track=2 slot=0 value=80
```

```result
song.tracks[2].inserts[0].mix: was 100, now 80
```

See also: [`CHOPPER`](ref-inserts.md#chopper), [`insert.add`](cmd-insert.md#insert-add).

## CHOPPER

Cuts the track into slices in time with the song and replaces some of them, by chance, with a repeat of a slice that was played a moment before. A repeat can play forwards, backwards or at half speed.

Table: Controls of CHOPPER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SLICE** | 1/32, 1/16, 1/8, 1/4 | 1/16 | Sets the length of a slice. |
| **CHANCE** | 0 to 100 | 40 | Sets how many slices are replaced. At 0 the track passes unchanged, and at 100 every slice is a repeat. |
| **REVERSE** | 0 to 100 | 25 | Sets how many of the repeats play backwards. |
| **PITCH DOWN** | 0 to 100 | 15 | Sets how many of the remaining repeats play at half speed, an octave lower. |

> **Note:** The choices follow the position in the song, so the same bar is cut in the same way each time. The effect works only while the song plays.

```spl alone
track.select track=2
insert.add track=2 type="CHOPPER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TRANCE GATE`](ref-inserts.md#trance-gate), [Section transitions](ref-transitions.md).

## NOISE GATE

Closes the track when its level falls below the threshold, which removes noise and spill between notes. It stays open for 15 ms after the level falls.

Table: Controls of NOISE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 68 | Sets the level that opens the gate, from -80 dB at 0 to 0 dB at 100. It closes 3 dB lower. |
| **RANGE** | 0 to 100 | 100 | Sets how far a closed gate turns the track down, from 0 to 80 dB. A small value lowers the quiet parts without cutting them. |
| **ATTACK** | 0 to 100 | 30 | Sets how long the gate takes to open, from 0.05 to 50 ms. |
| **RELEASE** | 0 to 100 | 45 | Sets how long the gate takes to close, from 5 to 2000 ms. |

> **Note:** A key track can open the gate in place of the track itself. A held chord then sounds in the rhythm of the key track.

```spl alone
track.select track=2
insert.add track=2 type="NOISE GATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.key`](cmd-insert.md#insert-key), [`TRANCE GATE`](ref-inserts.md#trance-gate).

## SPONSOR DUCK

Turns the track down for a moment at the end of every few bars, as if for an announcement. No announcement is heard.

Table: Controls of SPONSOR DUCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **EVERY** | 1 BAR, 2 BARS, 4 BARS, 8 BARS | 4 BARS | Sets how many bars there are from one dip to the next. |
| **DEPTH** | 0 to 100 | 60 | Sets how far the track is turned down, from 0 to 30 dB. |
| **LENGTH** | 1/4, 1/2, 1 BAR | 1/2 | Sets how long each dip is. |
| **FADE** | 0 to 100 | 30 | Sets how long the fades take, from 5 to 200 ms. |

> **Note:** It works only while the song plays.

```spl alone
track.select track=2
insert.add track=2 type="SPONSOR DUCK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`LAUGH TRACK`](ref-inserts.md#laugh-track).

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

See also: [`SPONSOR DUCK`](ref-inserts.md#sponsor-duck).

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

## GRANULAR

Plays the last seconds of the track again as many short grains. The track itself is heard only as far as **MIX** lets it through.

Table: Controls of GRANULAR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **POSITION** | 0 to 100 | 30 | Sets how far back the grains are taken from, from 0 to 3 seconds. |
| **SIZE** | 0 to 100 | 55 | Sets how long a grain is, from 10 to 600 ms. |
| **DENSITY** | 0 to 100 | 65 | Sets how many grains start in a second, from 1 to 200. |
| **PITCH** | 0 to 100 | 50 | Sets the pitch of the grains, from 24 semitones down at 0 to 24 up at 100. At 50 it is unchanged. |
| **SPREAD** | 0 to 100 | 30 | Leaves the start, the place and the side of each grain to chance. |
| **FEEDBACK** | 0 to 100 | 0 | Records the grains again, so that they build up. |
| **FREEZE** | OFF, ON | OFF | Stops recording. The grains keep playing the last four seconds for as long as it is on. |

```spl alone
track.select track=2
insert.add track=2 type="GRANULAR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`CHOPPER`](ref-inserts.md#chopper).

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

## SAWMILL

The last bar, cut in time with the song and played again: repeats, or slices in a new order.

Table: Controls of SAWMILL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PLAYS** | 0 to 100 | 0 |  |
| **REPEAT NOW** | 0 to 100 | 0 |  |
| **PIECE** | 0 to 100 | 56 |  |
| **CHANGES** | 0 to 100 | 25 |  |
| **AFTER** | 0 to 100 | 0 |  |
| **UNTIL** | 0 to 100 | 39 |  |
| **EVERY** | 0 to 100 | 67 |  |
| **BEATS IN** | 0 to 100 | 11 |  |
| **LASTS** | 0 to 100 | 14 |  |
| **CHANCE** | 0 to 100 | 100 |  |
| **OTHER SIZES** | 0 to 100 | 0 |  |
| **DICE** | 0 to 100 | 0 |  |
| **PITCH** | 0 to 100 | 50 |  |
| **FILTER** | 0 to 100 | 50 |  |
| **FALLS** | 0 to 100 | 0 |  |
| **TAPE STOP** | 0 to 100 | 0 |  |
| **SIDE TO SIDE** | 0 to 100 | 0 |  |
| **GATE** | 0 to 100 | 100 |  |
| **PLAYS IT** | 0 to 100 | 0 |  |
| **HEARD** | 0 to 100 | 0 |  |
| **LEVEL** | 0 to 100 | 50 |  |
| **SEAM** | 0 to 100 | 32 |  |
| **FIND THE HIT** | 0 to 100 | 100 |  |
| **LETS GO** | 0 to 100 | 0 |  |
| **CUTS ON** | 0 to 100 | 0 |  |
| **SLICES** | 0 to 100 | 50 |  |
| **OTHER SLICES** | 0 to 100 | 0 |  |
| **SLICE 1** | 0 to 100 | 52 |  |
| **PITCH 1** | 0 to 100 | 50 |  |
| **LEVEL 1** | 0 to 100 | 100 |  |
| **GATE 1** | 0 to 100 | 100 |  |
| **SLICE 2** | 0 to 100 | 53 |  |
| **PITCH 2** | 0 to 100 | 50 |  |
| **LEVEL 2** | 0 to 100 | 100 |  |
| **GATE 2** | 0 to 100 | 100 |  |
| **SLICE 3** | 0 to 100 | 55 |  |
| **PITCH 3** | 0 to 100 | 50 |  |
| **LEVEL 3** | 0 to 100 | 100 |  |
| **GATE 3** | 0 to 100 | 100 |  |
| **SLICE 4** | 0 to 100 | 56 |  |
| **PITCH 4** | 0 to 100 | 50 |  |
| **LEVEL 4** | 0 to 100 | 100 |  |
| **GATE 4** | 0 to 100 | 100 |  |
| **SLICE 5** | 0 to 100 | 58 |  |
| **PITCH 5** | 0 to 100 | 50 |  |
| **LEVEL 5** | 0 to 100 | 100 |  |
| **GATE 5** | 0 to 100 | 100 |  |
| **SLICE 6** | 0 to 100 | 59 |  |
| **PITCH 6** | 0 to 100 | 50 |  |
| **LEVEL 6** | 0 to 100 | 100 |  |
| **GATE 6** | 0 to 100 | 100 |  |
| **SLICE 7** | 0 to 100 | 61 |  |
| **PITCH 7** | 0 to 100 | 50 |  |
| **LEVEL 7** | 0 to 100 | 100 |  |
| **GATE 7** | 0 to 100 | 100 |  |
| **SLICE 8** | 0 to 100 | 63 |  |
| **PITCH 8** | 0 to 100 | 50 |  |
| **LEVEL 8** | 0 to 100 | 100 |  |
| **GATE 8** | 0 to 100 | 100 |  |
| **SLICE 9** | 0 to 100 | 64 |  |
| **PITCH 9** | 0 to 100 | 50 |  |
| **LEVEL 9** | 0 to 100 | 100 |  |
| **GATE 9** | 0 to 100 | 100 |  |
| **SLICE 10** | 0 to 100 | 66 |  |
| **PITCH 10** | 0 to 100 | 50 |  |
| **LEVEL 10** | 0 to 100 | 100 |  |
| **GATE 10** | 0 to 100 | 100 |  |
| **SLICE 11** | 0 to 100 | 67 |  |
| **PITCH 11** | 0 to 100 | 50 |  |
| **LEVEL 11** | 0 to 100 | 100 |  |
| **GATE 11** | 0 to 100 | 100 |  |
| **SLICE 12** | 0 to 100 | 69 |  |
| **PITCH 12** | 0 to 100 | 50 |  |
| **LEVEL 12** | 0 to 100 | 100 |  |
| **GATE 12** | 0 to 100 | 100 |  |
| **SLICE 13** | 0 to 100 | 70 |  |
| **PITCH 13** | 0 to 100 | 50 |  |
| **LEVEL 13** | 0 to 100 | 100 |  |
| **GATE 13** | 0 to 100 | 100 |  |
| **SLICE 14** | 0 to 100 | 72 |  |
| **PITCH 14** | 0 to 100 | 50 |  |
| **LEVEL 14** | 0 to 100 | 100 |  |
| **GATE 14** | 0 to 100 | 100 |  |
| **SLICE 15** | 0 to 100 | 73 |  |
| **PITCH 15** | 0 to 100 | 50 |  |
| **LEVEL 15** | 0 to 100 | 100 |  |
| **GATE 15** | 0 to 100 | 100 |  |
| **SLICE 16** | 0 to 100 | 75 |  |
| **PITCH 16** | 0 to 100 | 50 |  |
| **LEVEL 16** | 0 to 100 | 100 |  |
| **GATE 16** | 0 to 100 | 100 |  |
| **SLICE 17** | 0 to 100 | 77 |  |
| **PITCH 17** | 0 to 100 | 50 |  |
| **LEVEL 17** | 0 to 100 | 100 |  |
| **GATE 17** | 0 to 100 | 100 |  |
| **SLICE 18** | 0 to 100 | 78 |  |
| **PITCH 18** | 0 to 100 | 50 |  |
| **LEVEL 18** | 0 to 100 | 100 |  |
| **GATE 18** | 0 to 100 | 100 |  |
| **SLICE 19** | 0 to 100 | 80 |  |
| **PITCH 19** | 0 to 100 | 50 |  |
| **LEVEL 19** | 0 to 100 | 100 |  |
| **GATE 19** | 0 to 100 | 100 |  |
| **SLICE 20** | 0 to 100 | 81 |  |
| **PITCH 20** | 0 to 100 | 50 |  |
| **LEVEL 20** | 0 to 100 | 100 |  |
| **GATE 20** | 0 to 100 | 100 |  |
| **SLICE 21** | 0 to 100 | 83 |  |
| **PITCH 21** | 0 to 100 | 50 |  |
| **LEVEL 21** | 0 to 100 | 100 |  |
| **GATE 21** | 0 to 100 | 100 |  |
| **SLICE 22** | 0 to 100 | 84 |  |
| **PITCH 22** | 0 to 100 | 50 |  |
| **LEVEL 22** | 0 to 100 | 100 |  |
| **GATE 22** | 0 to 100 | 100 |  |
| **SLICE 23** | 0 to 100 | 86 |  |
| **PITCH 23** | 0 to 100 | 50 |  |
| **LEVEL 23** | 0 to 100 | 100 |  |
| **GATE 23** | 0 to 100 | 100 |  |
| **SLICE 24** | 0 to 100 | 88 |  |
| **PITCH 24** | 0 to 100 | 50 |  |
| **LEVEL 24** | 0 to 100 | 100 |  |
| **GATE 24** | 0 to 100 | 100 |  |
| **SLICE 25** | 0 to 100 | 89 |  |
| **PITCH 25** | 0 to 100 | 50 |  |
| **LEVEL 25** | 0 to 100 | 100 |  |
| **GATE 25** | 0 to 100 | 100 |  |
| **SLICE 26** | 0 to 100 | 91 |  |
| **PITCH 26** | 0 to 100 | 50 |  |
| **LEVEL 26** | 0 to 100 | 100 |  |
| **GATE 26** | 0 to 100 | 100 |  |
| **SLICE 27** | 0 to 100 | 92 |  |
| **PITCH 27** | 0 to 100 | 50 |  |
| **LEVEL 27** | 0 to 100 | 100 |  |
| **GATE 27** | 0 to 100 | 100 |  |
| **SLICE 28** | 0 to 100 | 94 |  |
| **PITCH 28** | 0 to 100 | 50 |  |
| **LEVEL 28** | 0 to 100 | 100 |  |
| **GATE 28** | 0 to 100 | 100 |  |
| **SLICE 29** | 0 to 100 | 95 |  |
| **PITCH 29** | 0 to 100 | 50 |  |
| **LEVEL 29** | 0 to 100 | 100 |  |
| **GATE 29** | 0 to 100 | 100 |  |
| **SLICE 30** | 0 to 100 | 97 |  |
| **PITCH 30** | 0 to 100 | 50 |  |
| **LEVEL 30** | 0 to 100 | 100 |  |
| **GATE 30** | 0 to 100 | 100 |  |
| **SLICE 31** | 0 to 100 | 98 |  |
| **PITCH 31** | 0 to 100 | 50 |  |
| **LEVEL 31** | 0 to 100 | 100 |  |
| **GATE 31** | 0 to 100 | 100 |  |
| **SLICE 32** | 0 to 100 | 100 |  |
| **PITCH 32** | 0 to 100 | 50 |  |
| **LEVEL 32** | 0 to 100 | 100 |  |
| **GATE 32** | 0 to 100 | 100 |  |

```spl alone
track.select track=2
insert.add track=2 type="SAWMILL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CAMSHAFT

Seven lanes of steps on one grid: level, filter, crush, pitch, pan, and throws into an echo and a room of its own. Click a lane's name to open it, and drag over its steps to draw them. Chance, Tie and Glide change what the stroke draws: how likely a step is, whether it holds on into the next, or slides to it. Each lane has its own length, so one of 5 steps turns slowly against one of 16. The dice fall the same every time the song plays; another number under Dice throws them again. Take a pattern takes one lane from a preset and leaves the others.

Table: Controls of CAMSHAFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GRID** | 0 to 100 | 40 | How long a step is. 1/8, 1/8T, 1/16, 1/16T, 1/32 or 1/32T at 0, 20, 40, 60, 80 or 100. |
| **SWING** | 0 to 100 | 100 | How much of the song's swing the steps take. |
| **DICE** | 0 to 100 | 7 | Another number, another throw of the dice. The same number always falls the same. |
| **AGAIN** | 0 to 100 | 50 | After how long the dice fall the same again. 1 bar, 2 bars, 4 bars, 8 bars or Never at 0, 25, 50, 75 or 100. |
| **LEVEL** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **LEVEL STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **LEVEL AMOUNT** | 0 to 100 | 80 | How far a rest closes the sound. |
| **FILTER** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **FILTER STEPS** | 0 to 100 | 20 | After how many steps the lane begins again. |
| **FILTER AMOUNT** | 0 to 100 | 50 | How far the steps open the filter. |
| **CRUSH** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **CRUSH STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **CRUSH AMOUNT** | 0 to 100 | 100 | How much of the crush the steps take. |
| **PITCH** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **PITCH STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **PITCH AMOUNT** | 0 to 100 | 100 | How much of each step the pitch takes. |
| **PAN** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **PAN STEPS** | 0 to 100 | 20 | After how many steps the lane begins again. |
| **PAN AMOUNT** | 0 to 100 | 60 | How far to the sides. |
| **ECHO** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **ECHO STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **ECHO AMOUNT** | 0 to 100 | 70 | How much is thrown into the echo. |
| **ROOM** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **ROOM STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **ROOM AMOUNT** | 0 to 100 | 70 | How much is thrown into the room. |
| **LONG** | 0 to 100 | 79 | How much of a step the level stays open. |
| **RISE** | 0 to 100 | 0 | How softly the level opens. |
| **FALL** | 0 to 100 | 40 | How softly the level closes. |
| **KIND** | 0 to 100 | 0 | What the filter lets through. Low 12, Low 24, Band or High at 0, 33, 67 or 100. |
| **CUTOFF** | 0 to 100 | 50 | Where the filter stands on a rest. The steps open it from here. |
| **EDGE** | 0 to 100 | 25 | How sharp the filter sounds at its cutoff. |
| **SLIDE** | 0 to 100 | 30 | How long the filter takes to the next step. |
| **RATE** | 0 to 100 | 40 | How slowly a full step samples the sound. |
| **BITS** | 0 to 100 | 40 | How coarse a full step makes it. |
| **TUNE** | 0 to 100 | 0 | What a step of pitch counts, or a slow bend to it. In key, Semitone or Bend at 0, 50 or 100. |
| **TIME** | 0 to 100 | 38 | The time between the repeats. 1/16, 1/8 T, 1/8, 1/8 dot, 1/4 T, 1/4, 1/4 dot, 1/2 or 1 bar at 0, 13, 25, 38, 50, 63, 75, 88 or 100. |
| **BACK** | 0 to 100 | 45 | How much of each repeat comes back. |
| **TONE** | 0 to 100 | 45 | How bright the repeats stay. |
| **WIDE** | 0 to 100 | 80 | How far the repeats go from side to side. |
| **SIZE** | 0 to 100 | 50 | How large the room is, and how long it rings. |
| **DAMP** | 0 to 100 | 45 | How soon the room loses its top. |
| **OUTPUT** | 0 to 100 | 47 | Volume out. |

```spl alone
track.select track=2
insert.add track=2 type="CAMSHAFT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FUZZLAB

Mix bends and grit across the bands of a sound.

Table: Controls of FUZZLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Drive** | 0 to 100 | 37.5 |  |
| **Tone** | 0 to 100 | 50 |  |
| **Bite** | 0 to 100 | 54 |  |
| **Touch** | 0 to 100 | 56 |  |
| **Path** | 0 to 100 | 0 |  |
| **Split** | 0 to 100 | 39 |  |
| **Balance** | 0 to 100 | 50 |  |
| **Middle** | 0 to 100 | 50 |  |
| **Top** | 0 to 100 | 60 |  |
| **Part 1** | 0 to 100 | 7 |  |
| **Band** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 0 |  |
| **Lean** | 0 to 100 | 50 |  |
| **Drive weight** | 0 to 100 | 100 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Part 2** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 0 |  |
| **Lean** | 0 to 100 | 50 |  |
| **Drive weight** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Part 3** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 0 |  |
| **Lean** | 0 to 100 | 50 |  |
| **Drive weight** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Part 4** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 0 |  |
| **Lean** | 0 to 100 | 50 |  |
| **Drive weight** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 100 |  |
| **Even** | 0 to 100 | 100 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Return** | 0 to 100 | 0 |  |
| **Tune** | 0 to 100 | 78 |  |
| **Polarity** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="FUZZLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FILTERLAB

Sweep two filters together or split a sound between them.

Table: Controls of FILTERLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Cutoff** | 0 to 100 | 65.1414 |  |
| **Resonance** | 0 to 100 | 35 |  |
| **Drive** | 0 to 100 | 0 |  |
| **Follow** | 0 to 100 | 50 |  |
| **Path** | 0 to 100 | 0 |  |
| **Split** | 0 to 100 | 39 |  |
| **Balance** | 0 to 100 | 50 |  |
| **Middle** | 0 to 100 | 50 |  |
| **Top** | 0 to 100 | 60 |  |
| **Filter 1** | 0 to 100 | 2 |  |
| **Band** | 0 to 100 | 0 |  |
| **Offset** | 0 to 100 | 50 |  |
| **Res offset** | 0 to 100 | 50 |  |
| **Shape** | 0 to 100 | 50 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Filter 2** | 0 to 100 | 4 |  |
| **Band** | 0 to 100 | 100 |  |
| **Offset** | 0 to 100 | 18.06843 |  |
| **Res offset** | 0 to 100 | 37.5 |  |
| **Shape** | 0 to 100 | 50 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 100 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="FILTERLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## LIMITLAB

Set the threshold and timing, then shape a band or duck it from another track. Ceiling limits the wet path.

Table: Controls of LIMITLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Threshold** | 0 to 100 | 70 |  |
| **Ratio** | 0 to 100 | 25 |  |
| **Attack** | 0 to 100 | 18 |  |
| **Release** | 0 to 100 | 14 |  |
| **Path** | 0 to 100 | 0 |  |
| **Split** | 0 to 100 | 39 |  |
| **Balance** | 0 to 100 | 50 |  |
| **Middle** | 0 to 100 | 50 |  |
| **Top** | 0 to 100 | 60 |  |
| **Part 1** | 0 to 100 | 29 |  |
| **Band** | 0 to 100 | 0 |  |
| **Threshold offset** | 0 to 100 | 50 |  |
| **Ratio factor** | 0 to 100 | 50 |  |
| **Time factor** | 0 to 100 | 50 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Part 2** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Threshold offset** | 0 to 100 | 50 |  |
| **Ratio factor** | 0 to 100 | 50 |  |
| **Time factor** | 0 to 100 | 50 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Part 3** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Threshold offset** | 0 to 100 | 50 |  |
| **Ratio factor** | 0 to 100 | 50 |  |
| **Time factor** | 0 to 100 | 50 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 50 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Wet ceiling** | 0 to 100 | 0 |  |
| **Ceiling** | 0 to 100 | 90 |  |

```spl alone
track.select track=2
insert.add track=2 type="LIMITLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FREQLAB

Add a point to cut a ring or lift a note. Let a second track move the curve.

Table: Controls of FREQLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Shift** | 0 to 100 | 50 |  |
| **Amount** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 42.857143 |  |
| **Range** | 0 to 100 | 50 |  |
| **Isolator** | 0 to 100 | 0 |  |
| **Low** | 0 to 100 | 50 |  |
| **Middle** | 0 to 100 | 50 |  |
| **High** | 0 to 100 | 50 |  |
| **Split** | 0 to 100 | 33 |  |
| **Section 1** | 0 to 100 | 8 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 38.795 |  |
| **Gain** | 0 to 100 | 40.28 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 2** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 30 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 3** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 40 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 4** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 50 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 5** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 60 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 6** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 70 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 7** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 80 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Section 8** | 0 to 100 | 0 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Frequency** | 0 to 100 | 90 |  |
| **Gain** | 0 to 100 | 50 |  |
| **Width** | 0 to 100 | 21.934 |  |
| **Threshold** | 0 to 100 | 48 |  |
| **Dynamic range** | 0 to 100 | 50 |  |
| **Attack** | 0 to 100 | 45 |  |
| **Release** | 0 to 100 | 54 |  |
| **Detector** | 0 to 100 | 0 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="FREQLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DELAYLAB

Place answers on the beat and choose which one repeats.

Table: Controls of DELAYLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Time** | 0 to 100 | 59.749375 |  |
| **Feedback** | 0 to 100 | 25.263158 |  |
| **Tone** | 0 to 100 | 69.897 |  |
| **Duck** | 0 to 100 | 20 |  |
| **Time change** | 0 to 100 | 0 |  |
| **Colour 1** | 0 to 100 | 0 |  |
| **Colour 2** | 0 to 100 | 0 |  |
| **Colour 3** | 0 to 100 | 0 |  |
| **Colour 4** | 0 to 100 | 0 |  |
| **Tap 1** | 0 to 100 | 100 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 18.75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 2** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 12.5 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 3** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 18.75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 4** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 25 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 5** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 31.25 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 6** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 37.5 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 7** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 43.75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 8** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 50 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 9** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 56.25 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 10** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 62.5 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 11** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 68.75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 12** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 13** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 81.25 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 14** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 87.5 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 15** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 93.75 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Tap 16** | 0 to 100 | 0 |  |
| **Pan** | 0 to 100 | 50 |  |
| **Position** | 0 to 100 | 100 |  |
| **Level** | 0 to 100 | 100 |  |
| **Pitch** | 0 to 100 | 50 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Feedback tap** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="DELAYLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## VERBLAB

Set the first walls and let the high notes fade first.

Table: Controls of VERBLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Decay** | 0 to 100 | 32.175 |  |
| **Size** | 0 to 100 | 35 |  |
| **Pre-delay** | 0 to 100 | 6 |  |
| **Tone** | 0 to 100 | 77.203 |  |
| **Space** | 0 to 100 | 0 |  |
| **Low decay** | 0 to 100 | 50 |  |
| **High decay** | 0 to 100 | 35 |  |
| **Wait** | 0 to 100 | 0 |  |
| **Tail** | 0 to 100 | 96 |  |
| **Part 1** | 0 to 100 | 11 |  |
| **Amount** | 0 to 100 | 64 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 2** | 0 to 100 | 22 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 3** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 4** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 5** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 6** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 7** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 8** | 0 to 100 | 0 |  |
| **Amount** | 0 to 100 | 42 |  |
| **Corner** | 0 to 100 | 42 |  |
| **Time** | 0 to 100 | 47 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Diffusion** | 0 to 100 | 65 |  |
| **Drift** | 0 to 100 | 8 |  |
| **Width** | 0 to 100 | 90 |  |
| **Low cut** | 0 to 100 | 39 |  |
| **Impulse** | 0 to 100 | 0 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="VERBLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## MODLAB

Move copies, notches and spinning voices on one path.

Table: Controls of MODLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Rate** | 0 to 100 | 41.4346016 |  |
| **Depth** | 0 to 100 | 30 |  |
| **Width** | 0 to 100 | 65 |  |
| **Phase** | 0 to 100 | 50 |  |
| **High cut** | 0 to 100 | 100 |  |
| **Low cut** | 0 to 100 | 0 |  |
| **Left** | 0 to 100 | 50 |  |
| **Right** | 0 to 100 | 50 |  |
| **Stereo** | 0 to 100 | 50 |  |
| **Part 1** | 0 to 100 | 8 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 100 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 2** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 3** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 4** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 5** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 6** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 7** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Part 8** | 0 to 100 | 0 |  |
| **Band** | 0 to 100 | 0 |  |
| **Delay** | 0 to 100 | 20 |  |
| **Travel** | 0 to 100 | 50 |  |
| **Feedback** | 0 to 100 | 50 |  |
| **Voices** | 0 to 100 | 33 |  |
| **Corner** | 0 to 100 | 45 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Line** | 0 to 100 | 0 |  |
| **Blend** | 0 to 100 | 100 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Sync** | 0 to 100 | 0 |  |

```spl alone
track.select track=2
insert.add track=2 type="MODLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PITCHLAB

Tune a line, sing in parts or carry words on a chord.

Table: Controls of PITCHLAB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Pitch** | 0 to 100 | 50 |  |
| **Strength** | 0 to 100 | 55 |  |
| **Speed** | 0 to 100 | 65.412 |  |
| **Formant** | 0 to 100 | 50 |  |
| **Notes** | 0 to 100 | 0 |  |
| **Keep slides** | 0 to 100 | 80 |  |
| **Timing** | 0 to 100 | 36 |  |
| **Spread** | 0 to 100 | 55 |  |
| **Breath** | 0 to 100 | 100 |  |
| **Part 1** | 0 to 100 | 11 |  |
| **Interval 1** | 0 to 100 | 50 |  |
| **Throat 1** | 0 to 100 | 50 |  |
| **Fine 1** | 0 to 100 | 50 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Release 1** | 0 to 100 | 35 |  |
| **Air 1** | 0 to 100 | 60 |  |
| **Pan 1** | 0 to 100 | 50 |  |
| **Blend 1** | 0 to 100 | 100 |  |
| **Part 2** | 0 to 100 | 0 |  |
| **Interval 2** | 0 to 100 | 50 |  |
| **Throat 2** | 0 to 100 | 50 |  |
| **Fine 2** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Release 2** | 0 to 100 | 35 |  |
| **Air 2** | 0 to 100 | 60 |  |
| **Pan 2** | 0 to 100 | 50 |  |
| **Blend 2** | 0 to 100 | 100 |  |
| **Part 3** | 0 to 100 | 0 |  |
| **Interval 3** | 0 to 100 | 50 |  |
| **Throat 3** | 0 to 100 | 50 |  |
| **Fine 3** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Release 3** | 0 to 100 | 35 |  |
| **Air 3** | 0 to 100 | 60 |  |
| **Pan 3** | 0 to 100 | 50 |  |
| **Blend 3** | 0 to 100 | 100 |  |
| **Part 4** | 0 to 100 | 0 |  |
| **Interval 4** | 0 to 100 | 50 |  |
| **Throat 4** | 0 to 100 | 50 |  |
| **Fine 4** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Release 4** | 0 to 100 | 35 |  |
| **Air 4** | 0 to 100 | 60 |  |
| **Pan 4** | 0 to 100 | 50 |  |
| **Blend 4** | 0 to 100 | 100 |  |
| **Part 5** | 0 to 100 | 0 |  |
| **Interval 5** | 0 to 100 | 50 |  |
| **Throat 5** | 0 to 100 | 50 |  |
| **Fine 5** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Release 5** | 0 to 100 | 35 |  |
| **Air 5** | 0 to 100 | 60 |  |
| **Pan 5** | 0 to 100 | 50 |  |
| **Blend 5** | 0 to 100 | 100 |  |
| **Part 6** | 0 to 100 | 0 |  |
| **Interval 6** | 0 to 100 | 50 |  |
| **Throat 6** | 0 to 100 | 50 |  |
| **Fine 6** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Release 6** | 0 to 100 | 35 |  |
| **Air 6** | 0 to 100 | 60 |  |
| **Pan 6** | 0 to 100 | 50 |  |
| **Blend 6** | 0 to 100 | 100 |  |
| **Part 7** | 0 to 100 | 0 |  |
| **Interval 7** | 0 to 100 | 50 |  |
| **Throat 7** | 0 to 100 | 50 |  |
| **Fine 7** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Release 7** | 0 to 100 | 35 |  |
| **Air 7** | 0 to 100 | 60 |  |
| **Pan 7** | 0 to 100 | 50 |  |
| **Blend 7** | 0 to 100 | 100 |  |
| **Part 8** | 0 to 100 | 0 |  |
| **Interval 8** | 0 to 100 | 50 |  |
| **Throat 8** | 0 to 100 | 50 |  |
| **Fine 8** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Release 8** | 0 to 100 | 35 |  |
| **Air 8** | 0 to 100 | 60 |  |
| **Pan 8** | 0 to 100 | 50 |  |
| **Blend 8** | 0 to 100 | 100 |  |
| **Rate 1** | 0 to 100 | 46 |  |
| **Wave 1** | 0 to 100 | 0 |  |
| **Phase 1** | 0 to 100 | 0 |  |
| **Rate 2** | 0 to 100 | 46 |  |
| **Wave 2** | 0 to 100 | 0 |  |
| **Phase 2** | 0 to 100 | 0 |  |
| **Rate 3** | 0 to 100 | 46 |  |
| **Wave 3** | 0 to 100 | 0 |  |
| **Phase 3** | 0 to 100 | 0 |  |
| **Rate 4** | 0 to 100 | 46 |  |
| **Wave 4** | 0 to 100 | 0 |  |
| **Phase 4** | 0 to 100 | 0 |  |
| **Rise 1** | 0 to 100 | 24 |  |
| **Fall 1** | 0 to 100 | 58 |  |
| **Rise 2** | 0 to 100 | 24 |  |
| **Fall 2** | 0 to 100 | 58 |  |
| **Rise** | 0 to 100 | 30 |  |
| **Fall** | 0 to 100 | 46 |  |
| **Input** | 0 to 100 | 50 |  |
| **Output** | 0 to 100 | 50 |  |
| **Safe clip** | 0 to 100 | 0 |  |
| **Even** | 0 to 100 | 0 |  |
| **Order** | 0 to 100 | 0 |  |
| **Source 1** | 0 to 100 | 0 |  |
| **Target 1** | 0 to 100 | 0 |  |
| **Depth 1** | 0 to 100 | 50 |  |
| **Source 2** | 0 to 100 | 0 |  |
| **Target 2** | 0 to 100 | 0 |  |
| **Depth 2** | 0 to 100 | 50 |  |
| **Source 3** | 0 to 100 | 0 |  |
| **Target 3** | 0 to 100 | 0 |  |
| **Depth 3** | 0 to 100 | 50 |  |
| **Source 4** | 0 to 100 | 0 |  |
| **Target 4** | 0 to 100 | 0 |  |
| **Depth 4** | 0 to 100 | 50 |  |
| **Source 5** | 0 to 100 | 0 |  |
| **Target 5** | 0 to 100 | 0 |  |
| **Depth 5** | 0 to 100 | 50 |  |
| **Source 6** | 0 to 100 | 0 |  |
| **Target 6** | 0 to 100 | 0 |  |
| **Depth 6** | 0 to 100 | 50 |  |
| **Source 7** | 0 to 100 | 0 |  |
| **Target 7** | 0 to 100 | 0 |  |
| **Depth 7** | 0 to 100 | 50 |  |
| **Source 8** | 0 to 100 | 0 |  |
| **Target 8** | 0 to 100 | 0 |  |
| **Depth 8** | 0 to 100 | 50 |  |
| **Source 9** | 0 to 100 | 0 |  |
| **Target 9** | 0 to 100 | 0 |  |
| **Depth 9** | 0 to 100 | 50 |  |
| **Source 10** | 0 to 100 | 0 |  |
| **Target 10** | 0 to 100 | 0 |  |
| **Depth 10** | 0 to 100 | 50 |  |
| **Source 11** | 0 to 100 | 0 |  |
| **Target 11** | 0 to 100 | 0 |  |
| **Depth 11** | 0 to 100 | 50 |  |
| **Source 12** | 0 to 100 | 0 |  |
| **Target 12** | 0 to 100 | 0 |  |
| **Depth 12** | 0 to 100 | 50 |  |
| **Source 13** | 0 to 100 | 0 |  |
| **Target 13** | 0 to 100 | 0 |  |
| **Depth 13** | 0 to 100 | 50 |  |
| **Source 14** | 0 to 100 | 0 |  |
| **Target 14** | 0 to 100 | 0 |  |
| **Depth 14** | 0 to 100 | 50 |  |
| **Source 15** | 0 to 100 | 0 |  |
| **Target 15** | 0 to 100 | 0 |  |
| **Depth 15** | 0 to 100 | 50 |  |
| **Source 16** | 0 to 100 | 0 |  |
| **Target 16** | 0 to 100 | 0 |  |
| **Depth 16** | 0 to 100 | 50 |  |
| **Source 17** | 0 to 100 | 0 |  |
| **Target 17** | 0 to 100 | 0 |  |
| **Depth 17** | 0 to 100 | 50 |  |
| **Source 18** | 0 to 100 | 0 |  |
| **Target 18** | 0 to 100 | 0 |  |
| **Depth 18** | 0 to 100 | 50 |  |
| **Source 19** | 0 to 100 | 0 |  |
| **Target 19** | 0 to 100 | 0 |  |
| **Depth 19** | 0 to 100 | 50 |  |
| **Source 20** | 0 to 100 | 0 |  |
| **Target 20** | 0 to 100 | 0 |  |
| **Depth 20** | 0 to 100 | 50 |  |
| **Source 21** | 0 to 100 | 0 |  |
| **Target 21** | 0 to 100 | 0 |  |
| **Depth 21** | 0 to 100 | 50 |  |
| **Source 22** | 0 to 100 | 0 |  |
| **Target 22** | 0 to 100 | 0 |  |
| **Depth 22** | 0 to 100 | 50 |  |
| **Source 23** | 0 to 100 | 0 |  |
| **Target 23** | 0 to 100 | 0 |  |
| **Depth 23** | 0 to 100 | 50 |  |
| **Source 24** | 0 to 100 | 0 |  |
| **Target 24** | 0 to 100 | 0 |  |
| **Depth 24** | 0 to 100 | 50 |  |
| **Source 25** | 0 to 100 | 0 |  |
| **Target 25** | 0 to 100 | 0 |  |
| **Depth 25** | 0 to 100 | 50 |  |
| **Source 26** | 0 to 100 | 0 |  |
| **Target 26** | 0 to 100 | 0 |  |
| **Depth 26** | 0 to 100 | 50 |  |
| **Source 27** | 0 to 100 | 0 |  |
| **Target 27** | 0 to 100 | 0 |  |
| **Depth 27** | 0 to 100 | 50 |  |
| **Source 28** | 0 to 100 | 0 |  |
| **Target 28** | 0 to 100 | 0 |  |
| **Depth 28** | 0 to 100 | 50 |  |
| **Source 29** | 0 to 100 | 0 |  |
| **Target 29** | 0 to 100 | 0 |  |
| **Depth 29** | 0 to 100 | 50 |  |
| **Source 30** | 0 to 100 | 0 |  |
| **Target 30** | 0 to 100 | 0 |  |
| **Depth 30** | 0 to 100 | 50 |  |
| **Source 31** | 0 to 100 | 0 |  |
| **Target 31** | 0 to 100 | 0 |  |
| **Depth 31** | 0 to 100 | 50 |  |
| **Source 32** | 0 to 100 | 0 |  |
| **Target 32** | 0 to 100 | 0 |  |
| **Depth 32** | 0 to 100 | 50 |  |
| **Channel** | 0 to 100 | 0 |  |
| **Note 1** | 0 to 100 | 100 |  |
| **Note 2** | 0 to 100 | 100 |  |
| **Note 3** | 0 to 100 | 100 |  |
| **Note 4** | 0 to 100 | 100 |  |
| **Note 5** | 0 to 100 | 100 |  |
| **Note 6** | 0 to 100 | 100 |  |
| **Note 7** | 0 to 100 | 100 |  |
| **Note 8** | 0 to 100 | 100 |  |
| **Note 9** | 0 to 100 | 100 |  |
| **Note 10** | 0 to 100 | 100 |  |
| **Note 11** | 0 to 100 | 100 |  |
| **Note 12** | 0 to 100 | 100 |  |
| **Selected note** | 0 to 100 | 50 |  |
| **Tune this note** | 0 to 100 | 0 |  |
| **Correction** | 0 to 100 | 50 |  |
| **Strength** | 0 to 100 | 55 |  |

```spl alone
track.select track=2
insert.add track=2 type="PITCHLAB"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## Related topics

- [The effects rack](../effects-rack.md)
- [The effect block](../effects.md)
- [Mixing](../mixing.md)
