# Send effects

<!-- reference -->

The send effects are three effect slots, A, B and C, that all tracks share. Each track has a send for each slot, which sets how much of the track goes into the effect. The original sound stays, and the effect is added to it.

A slot has a **RETURN** besides the controls below. It sets how much of the effect reaches the mix. The slots form a chain: a slot can feed part of its output into the next one with **FEED**.

All controls run from 0 to 100. A control that is a list, such as **MODE**, stores the number of the choice, counted from 0. **ECHO**, **PING-PONG** and **TAPE ECHO** take their time from a note length while **SYNC** is on, and **ENSEMBLE**, **FLANGER** and **PHASER** can take their speed from it.

In a script a slot is `k`, counted from 0. Slot A is 0. `fx.type` takes the number of the effect in the list on this page, counted from 1. The number 0 turns the slot off.

## HALL

Adds the reverb of a hall, the longest of the plain reverbs.

Table: Controls of HALL

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 | Sets the size of the hall and the length of its tail, from about 0.5 to 3.2 seconds. |
| **PRE-DELAY** | 0 to 100 | Sets the time before the reverb starts, from 0 to 200 ms. A longer one keeps the start of a note clear. |
| **DAMPING** | 0 to 100 | Makes the highs die away sooner than the lows. High values are darker. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=1
```

```result
song.fx[0].type: was "ECHO", now "HALL"
song.fx[0].sync: was 1, now 0
```

See also: [`PLATE`](ref-effects.md#plate), [`ROOM`](ref-effects.md#room), [`SHIMMER`](ref-effects.md#shimmer), [`HALL 16`](ref-inserts.md#hall-16).

## PLATE

Adds the dense, bright reverb of a metal plate, with no separate first reflections.

Table: Controls of PLATE

| Control | Range | Function |
| --- | --- | --- |
| **DECAY** | 0 to 100 | Sets the length of the tail, from about 0.3 to 2.1 seconds. |
| **DAMPING** | 0 to 100 | Makes the highs die away sooner than the lows. High values are darker. |
| **PRE-DELAY** | 0 to 100 | Sets the time before the reverb starts, from 0 to 100 ms. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=2
```

```result
song.fx[0].type: was "ECHO", now "PLATE"
song.fx[0].sync: was 1, now 0
```

See also: [`HALL`](ref-effects.md#hall), [`SPRING`](ref-effects.md#spring), [`TANK`](ref-inserts.md#tank).

## ROOM

Adds the short reverb of a small room, with its first reflections.

Table: Controls of ROOM

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 | Sets the size of the room and the length of its tail, up to about 0.6 seconds. |
| **DAMPING** | 0 to 100 | Makes the highs die away sooner than the lows. High values are darker. |
| **EARLY** | 0 to 100 | Raises the first reflections from the walls and brings the tail closer to the sound. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=3
```

```result
song.fx[0].type: was "ECHO", now "ROOM"
song.fx[0].sync: was 1, now 0
```

See also: [`HALL`](ref-effects.md#hall), [`GATED`](ref-effects.md#gated), [`CONVOLVER`](ref-inserts.md#convolver).

## GATED

Adds a dense reverb that stops short in place of dying away. On a snare drum it is one loud burst.

Table: Controls of GATED

| Control | Range | Function |
| --- | --- | --- |
| **GATE TIME** | 0 to 100 | Sets how long the reverb sounds before it is cut, from about 120 to 620 ms. |
| **DENSITY** | 0 to 100 | Sets how smooth the burst is. Low values are grainy. |
| **DAMPING** | 0 to 100 | Makes the burst darker. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=4
```

```result
song.fx[0].type: was "ECHO", now "GATED"
song.fx[0].sync: was 1, now 0
```

See also: [`REVERSE`](ref-effects.md#reverse), [`ROOM`](ref-effects.md#room).

## ECHO

Repeats the sound, each repeat quieter and darker.

Table: Controls of ECHO

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 | Sets the time between repeats, from 60 to 960 ms, while **SYNC** is off. With **SYNC** on, the note length replaces it. |
| **FEEDBACK** | 0 to 100 | Sets how much of each repeat comes back, from one repeat at 0 to 85 percent at 100. |
| **TONE** | 0 to 100 | Sets how bright the repeats are, from 1.5 to 15.5 kHz. |
| **WOW** | 0 to 100 | Bends the pitch of the repeats up and down slowly. |

```spl alone
fx.type effect=1 value=5
```

```result
song.fx[1].type: was "ENSEMBLE", now "ECHO"
song.fx[1].sync: was 0, now 1
song.fx[1].div: added 3
```

See also: [`PING-PONG`](ref-effects.md#ping-pong), [`TAPE ECHO`](ref-effects.md#tape-echo), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.div`](cmd-mix.md#fx-div).

## PING-PONG

Repeats the sound on the left and the right in turn.

Table: Controls of PING-PONG

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 | Sets the time between repeats, from 60 to 960 ms, while **SYNC** is off. With **SYNC** on, the note length replaces it. |
| **FEEDBACK** | 0 to 100 | Sets how much of each repeat comes back, up to 85 percent. |
| **TONE** | 0 to 100 | Sets how bright the repeats are, from 1.5 to 15.5 kHz. |
| **SPREAD** | 0 to 100 | Sets how far to the sides the repeats are. At 0 they are all in the middle. |

```spl alone
fx.type effect=0 value=6
```

```result
song.fx[0].type: was "ECHO", now "PING-PONG"
```

See also: [`ECHO`](ref-effects.md#echo), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.div`](cmd-mix.md#fx-div).

## ENSEMBLE

Mixes several copies of the sound, each with a slightly moving pitch, so that one voice sounds like a group.

Table: Controls of ENSEMBLE

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 | Sets how fast the copies move. |
| **DEPTH** | 0 to 100 | Sets how far the pitch of the copies moves. |
| **WIDTH** | 0 to 100 | Sets how far apart the two sides are. At 0 the effect is mono. |
| **TONE** | 0 to 100 | Sets how bright the copies are, from 2 to 18 kHz. |

```spl alone
fx.type effect=0 value=7
```

```result
song.fx[0].type: was "ECHO", now "ENSEMBLE"
song.fx[0].div: was 3, now 2
```

See also: [`SPACE`](ref-effects.md#space), [`FLANGER`](ref-effects.md#flanger), [`DOUBLER`](ref-inserts.md#doubler).

## FLANGER

Adds a copy with a very short delay that moves, so that a series of notches sweeps through the sound.

Table: Controls of FLANGER

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 | Sets the speed of the sweep, from 0.05 to 3 Hz. |
| **DEPTH** | 0 to 100 | Sets how far the delay moves, from 0.5 to 3.5 ms. |
| **FEEDBACK** | 0 to 100 | Sends the output back in, which makes the sweep sharper and more like a tube. |
| **MANUAL** | 0 to 100 | Sets the delay the sweep moves around, from 1 to 7 ms. |

```spl alone
fx.type effect=0 value=8
```

```result
song.fx[0].type: was "ECHO", now "FLANGER"
song.fx[0].div: was 3, now 2
```

See also: [`PHASER`](ref-effects.md#phaser), [`ENSEMBLE`](ref-effects.md#ensemble), [`BBD`](ref-inserts.md#bbd).

## PHASER

Moves a small number of unevenly spaced notches through the sound, which is softer than a flanger.

Table: Controls of PHASER

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 | Sets the speed of the sweep, from 0.05 to 4 Hz. |
| **DEPTH** | 0 to 100 | Sets how far the notches move around 700 Hz. |
| **FEEDBACK** | 0 to 100 | Sends the output back in, which sharpens the peaks between the notches. |
| **STAGES** | 0 to 100 | Sets the number of stages, from 2 to 10 in steps of 2. Two stages make one notch. |

```spl alone
fx.type effect=0 value=9
```

```result
song.fx[0].type: was "ECHO", now "PHASER"
song.fx[0].div: was 3, now 2
```

See also: [`FLANGER`](ref-effects.md#flanger), [Filters](../filters.md).

## CRUSHER

Lowers the resolution and the sample rate of the sound, which adds grit, hiss and false tones.

Table: Controls of CRUSHER

| Control | Range | Function |
| --- | --- | --- |
| **BITS** | 0 to 100 | Takes resolution away, from about 13 bits at 0 to about 3 at 100. |
| **RATE** | 0 to 100 | Holds each sample for longer, from 1 sample at 0 to 25 at 100. High values add tones that are not in tune with the note. |
| **DRIVE** | 0 to 100 | Sets the gain into the crusher, from 1 to 11 times. |
| **TONE** | 0 to 100 | Sets a low-pass filter after the crusher, from 1.2 to 17.2 kHz. |

```spl alone
fx.type effect=0 value=10
```

```result
song.fx[0].type: was "ECHO", now "CRUSHER"
song.fx[0].sync: was 1, now 0
```

See also: [`DRIVE`](ref-effects.md#drive), [`CRUSHER`](ref-inserts.md#crusher).

## DRIVE

Overdrives the sound into a soft limit, which adds harmonics. As a send, it adds the driven sound to the clean one.

Table: Controls of DRIVE

| Control | Range | Function |
| --- | --- | --- |
| **GAIN** | 0 to 100 | Sets the gain into the limit, from 1 to 11 times. |
| **TONE** | 0 to 100 | Sets a low-pass filter after the drive, from 1.5 to 16.5 kHz. |
| **BITE** | 0 to 100 | Lowers the driven sound, by up to 30 percent. |
| **LEVEL** | 0 to 100 | Sets the output level, from silence at 0 to 1.4 times at 100. |

```spl alone
fx.type effect=0 value=11
```

```result
song.fx[0].type: was "ECHO", now "DRIVE"
song.fx[0].sync: was 1, now 0
```

See also: [`CRUSHER`](ref-effects.md#crusher), [`DRIVE`](ref-inserts.md#drive), [`FUZZ`](ref-inserts.md#fuzz).

## TAPE ECHO

Repeats the sound through a model of a tape loop. The repeats are darker, saturate as they build up, and waver in pitch.

Table: Controls of TAPE ECHO

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 | Sets the time between repeats, from 60 to 960 ms, while **SYNC** is off. With **SYNC** on, the note length replaces it. |
| **FEEDBACK** | 0 to 100 | Sets how much of each repeat comes back, up to 95 percent. |
| **TONE** | 0 to 100 | Sets how bright the repeats are, from 1.2 to 8.2 kHz. |
| **WOW** | 0 to 100 | Sets how unsteady the tape is. |

```spl alone
fx.type effect=0 value=12
```

```result
song.fx[0].type: was "ECHO", now "TAPE ECHO"
```

See also: [`ECHO`](ref-effects.md#echo), [`TAPE`](ref-inserts.md#tape), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.div`](cmd-mix.md#fx-div).

## SHIMMER

Adds a hall reverb whose tail is sent back in an octave higher. A held chord grows a high, sustained layer.

Table: Controls of SHIMMER

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 | Sets the size of the hall and the length of its tail. |
| **SHIMMER** | 0 to 100 | Sets how much of the tail returns an octave up. At 0 it is a plain hall. |
| **DAMPING** | 0 to 100 | Makes the highs die away sooner than the lows. High values are darker. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=13
```

```result
song.fx[0].type: was "ECHO", now "SHIMMER"
song.fx[0].sync: was 1, now 0
```

See also: [`HALL`](ref-effects.md#hall), [`SHOEBOX`](ref-inserts.md#shoebox).

## REVERSE

Adds a reverb that swells up after each note and then stops.

Table: Controls of REVERSE

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 | Sets how long the swell takes, from 0.15 to 1 second. |
| **DENSITY** | 0 to 100 | Sets how smooth the swell is. |
| **DAMPING** | 0 to 100 | Makes the swell darker. |
| **WIDTH** | 0 to 100 | Sets how wide the effect is. |

```spl alone
fx.type effect=0 value=14
```

```result
song.fx[0].type: was "ECHO", now "REVERSE"
song.fx[0].sync: was 1, now 0
```

See also: [`GATED`](ref-effects.md#gated), [`HALL`](ref-effects.md#hall).

## SPRING

Models a spring reverb. Each echo runs through the springs again and arrives as a short falling chirp.

Table: Controls of SPRING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TANKS** | 1, 2, 3 | 2 | Sets how many springs there are. Two or more give a different sound on each side. |
| **LENGTH** | 0 to 100 | 50 | Sets how long the springs are. The tail lasts from 1.2 to 4.5 seconds. |
| **DRIP** | 0 to 100 | 60 | Sets how much the highs run ahead of the lows. High values give each hit a liquid chirp. |
| **BOING** | 0 to 100 | 30 | Drives the springs harder and adds a ring at 110 Hz, as when the tank is kicked. |

```spl alone
fx.type effect=0 value=15
```

```result
song.fx[0].type: was "ECHO", now "SPRING"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 50
song.fx[0].p[2]: was 50, now 60
and 2 more changes
```

See also: [`PLATE`](ref-effects.md#plate), [`TAPE ECHO`](ref-effects.md#tape-echo).

## HARMONIZER

Shifts the pitch of the sound. **SHIFT** moves it by a fixed interval. **HARMONY** keeps the interval in the key. **DETUNE** plays two copies, a little sharp and a little flat.

Table: Controls of HARMONIZER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INTERVAL** | 25 choices: -12 OCTAVE, -11, -10, -9 6TH, -8 and on to +12 OCTAVE | +7 5TH | Sets how far the pitch moves, in semitones. In **HARMONY** it is a step count in the scale. In **DETUNE** it has no effect. |
| **MODE** | SHIFT, HARMONY, DETUNE | SHIFT | Chooses a fixed shift, a harmony in the key or a detuned pair. |
| **DETUNE** | 0 to 100 | 0 | Adds up to 30 cents to the shift. In the **DETUNE** mode it sets the pair from 3 to 33 cents apart from the note. |
| **SPREAD** | 0 to 100 | 30 | Moves the shifted voice to the right. In the **DETUNE** mode it moves the two copies apart. |

> **Note:** A slot does not know the notes of the tracks. **HARMONY** measures the interval from the root of the key.

```spl alone
fx.type effect=0 value=16
```

```result
song.fx[0].type: was "ECHO", now "HARMONIZER"
song.fx[0].p[0]: was 50, now 19
song.fx[0].p[1]: was 40, now 0
song.fx[0].p[2]: was 50, now 0
and 2 more changes
```

See also: [`HARMONIZER`](ref-inserts.md#harmonizer), [`ENSEMBLE`](ref-effects.md#ensemble).

## ROTARY

Models a speaker cabinet with a turning horn for the highs and a turning drum for the lows. The pitch, the level and the brightness move as they turn.

Table: Controls of ROTARY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | BRAKE, SLOW, FAST | SLOW | Sets the speed. **SLOW** is a little under one turn a second, **FAST** is six to seven, and **BRAKE** stops both. The horn takes about a second to change speed, and the drum about five. |
| **DRIVE** | 0 to 100 | 20 | Overdrives the amplifier of the cabinet. |
| **SPREAD** | 0 to 100 | 60 | Moves the two microphones apart, which widens the sound. |
| **BALANCE** | 0 to 100 | 50 | Sets the balance between the drum at 0 and the horn at 100. |

```spl alone
fx.type effect=0 value=17
```

```result
song.fx[0].type: was "ECHO", now "ROTARY"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 20
song.fx[0].p[2]: was 50, now 60
and 2 more changes
```

See also: [`ROTARY`](ref-inserts.md#rotary), [`PHASER`](ref-effects.md#phaser).

## SPACE

Widens the sound with a slow chorus that is added to one side and taken from the other. The chorus cancels when the two sides are summed to mono.

Table: Controls of SPACE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | 1, 2, 3, 4 | 2 | Chooses one of four movements, from slow and shallow at 1 to fast and deep at 4. |
| **WIDTH** | 0 to 100 | 100 | Sets how much chorus is on the sides. |
| **TONE** | 0 to 100 | 60 | Sets how bright the chorus is, from 3 to 12 kHz. |

```spl alone
fx.type effect=0 value=18
```

```result
song.fx[0].type: was "ECHO", now "SPACE"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 100
song.fx[0].p[2]: was 50, now 60
and 2 more changes
```

See also: [`ENSEMBLE`](ref-effects.md#ensemble), [`WIDER`](ref-inserts.md#wider).

## RESONATOR

Rings the sound in up to four short delays that are tuned to notes, so drums and noise take on a pitch.

Table: Controls of RESONATOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | KEY, NOTE, CHORD | KEY | Sets the notes. **KEY** uses the root, the fifth and the octave of the key of the song. **NOTE** uses the note of **NOTE** and its octave. **CHORD** follows the chord that is playing. |
| **NOTE** | C, C#, D, D#, E, F, F#, G, G#, A, A#, B | C | Chooses the note for the **NOTE** mode. In the other modes it has no effect. |
| **FEEDBACK** | 0 to 100 | 70 | Sets how long the notes ring. |
| **DAMPING** | 0 to 100 | 40 | Makes the highs of the ring die away sooner, which is darker. |

```spl alone
fx.type effect=0 value=19
```

```result
song.fx[0].type: was "ECHO", now "RESONATOR"
song.fx[0].p[0]: was 50, now 0
song.fx[0].p[1]: was 40, now 0
song.fx[0].p[2]: was 50, now 70
and 2 more changes
```

See also: [`RESONATOR`](ref-inserts.md#resonator), [Filters](../filters.md).

## Related topics

- [The effect block](../effects.md)
- [Mixing](../mixing.md)
- [The effects rack](../effects-rack.md)
