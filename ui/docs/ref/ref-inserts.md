# Insert effects

<!-- reference -->

## TRANCE GATE

A 16-step gate, synced.

Table: Controls of TRANCE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 1/16, 1/8, 1/32 | 1/16 |  |
| **DEPTH** | 0 to 100 | 100 |  |
| **SMOOTH** | 0 to 100 | 20 |  |
| **SWING** | 0 to 100 | 0 |  |

```spl alone
track.select t=2
insert.add t=2 type="TRANCE GATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CHOPPER

Repeats, reverses and drops synced slices of the track at random.

Table: Controls of CHOPPER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SLICE** | 1/32, 1/16, 1/8, 1/4 | 1/16 |  |
| **CHANCE** | 0 to 100 | 40 |  |
| **REVERSE** | 0 to 100 | 25 |  |
| **PITCH DOWN** | 0 to 100 | 15 |  |

```spl alone
track.select t=2
insert.add t=2 type="CHOPPER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FILTER

A resonant filter swept by a synced lfo.

Modes: LOW, BAND, HIGH.

Table: Controls of FILTER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CUTOFF** | 0 to 100 | 55 |  |
| **RESONANCE** | 0 to 100 | 50 |  |
| **SWEEP** | 0 to 100 | 40 |  |
| **RATE** | 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | 1 BAR |  |

```spl alone
track.select t=2
insert.add t=2 type="FILTER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DRIVE

Overdrive.

Table: Controls of DRIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 40 |  |
| **TONE** | 0 to 100 | 60 |  |
| **BITE** | 0 to 100 | 20 |  |
| **LEVEL** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="DRIVE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CRUSHER

Bit and rate crusher.

Table: Controls of CRUSHER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BITS** | 0 to 100 | 50 |  |
| **RATE** | 0 to 100 | 30 |  |
| **DRIVE** | 0 to 100 | 20 |  |
| **TONE** | 0 to 100 | 70 |  |

```spl alone
track.select t=2
insert.add t=2 type="CRUSHER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## AUTOPAN

Autopan in time with the song.

Table: Controls of AUTOPAN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | 1/4 |  |
| **DEPTH** | 0 to 100 | 70 |  |
| **SHAPE** | 0 to 100 | 0 |  |
| **PHASE** | 0 to 100 | 0 |  |

```spl alone
track.select t=2
insert.add t=2 type="AUTOPAN"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## COMPRESSOR

Squeezes the loud parts: threshold, ratio, attack, release; mix for parallel.

Table: Controls of COMPRESSOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 60 |  |
| **RATIO** | 0 to 100 | 46 |  |
| **ATTACK** | 0 to 100 | 50 |  |
| **RELEASE** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="COMPRESSOR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## TRANSIENT

Shapes the hits: more or less attack, more or less sustain.

Table: Controls of TRANSIENT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ATTACK** | 0 to 100 | 70 |  |
| **SUSTAIN** | 0 to 100 | 50 |  |
| **SPEED** | 0 to 100 | 50 |  |
| **OUTPUT** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="TRANSIENT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FUZZ

A wall of fuzz: two clipping stages and a tone stack.

Table: Controls of FUZZ

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SUSTAIN** | 0 to 100 | 70 |  |
| **TONE** | 0 to 100 | 50 |  |
| **MIDS** | 0 to 100 | 30 |  |
| **LEVEL** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="FUZZ"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DOUBLER

Double-tracks the part: a second take, a little late and out of tune, on the other side.

Table: Controls of DOUBLER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 40 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **SPREAD** | 0 to 100 | 80 |  |
| **TONE** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="DOUBLER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## NOISE GATE

Closes below the threshold, as far as its range (a little is an expander). a key can open it.

Table: Controls of NOISE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 50 |  |
| **RANGE** | 0 to 100 | 100 |  |
| **ATTACK** | 0 to 100 | 30 |  |
| **RELEASE** | 0 to 100 | 45 |  |

```spl alone
track.select t=2
insert.add t=2 type="NOISE GATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## HARMONIZER

A pitch shifter: an interval, a harmony in the key, or a detuned pair.

Table: Controls of HARMONIZER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INTERVAL** | 25 choices: -12 OCTAVE, -11, -10, -9 6TH, -8 and on to +12 OCTAVE | +7 5TH |  |
| **MODE** | SHIFT, HARMONY, DETUNE | SHIFT |  |
| **DETUNE** | 0 to 100 | 0 |  |
| **SPREAD** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="HARMONIZER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## VOCODER

Sixteen bands: the track speaks with its key track's voice.

It listens to a second track, its key track.

Table: Controls of VOCODER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RELEASE** | 0 to 100 | 30 |  |
| **SIBILANCE** | 0 to 100 | 40 |  |
| **UNVOICED** | 0 to 100 | 40 |  |
| **FORMANT** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="VOCODER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## SPRING

A spring tank: the drip and the boing of dub and surf.

Table: Controls of SPRING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TANKS** | 1, 2, 3 | 2 |  |
| **LENGTH** | 0 to 100 | 50 |  |
| **DRIP** | 0 to 100 | 60 |  |
| **BOING** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="SPRING"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## ROTARY

A rotary speaker: horn and drum, slow or fast.

Table: Controls of ROTARY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | BRAKE, SLOW, FAST | SLOW |  |
| **DRIVE** | 0 to 100 | 20 |  |
| **SPREAD** | 0 to 100 | 60 |  |
| **BALANCE** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="ROTARY"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## WAH

A wah pedal, or an envelope filter that follows the playing.

Table: Controls of WAH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | PEDAL, ENV UP, ENV DOWN | ENV UP |  |
| **POSITION** | 0 to 100 | 20 |  |
| **RANGE** | 0 to 100 | 70 |  |
| **Q** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="WAH"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## TREMOLO

Tremolo, harmonic tremolo or vibrato, free or in time.

Table: Controls of TREMOLO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | TREMOLO, HARMONIC, VIBRATO | TREMOLO |  |
| **RATE** | 0 to 100 | 45 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **SYNC** | FREE, 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | FREE |  |

```spl alone
track.select t=2
insert.add t=2 type="TREMOLO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## EXCITER

Harmonics made from the highs and added back: brighter.

Table: Controls of EXCITER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **FREQ** | 0 to 100 | 40 |  |
| **DRIVE** | 0 to 100 | 40 |  |
| **AMOUNT** | 0 to 100 | 40 |  |
| **COLOUR** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="EXCITER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FORMANT

A vowel filter: the singing voice's vowels on any sound.

Table: Controls of FORMANT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **VOWEL** | 0 to 100 | 50 |  |
| **RESONANCE** | 0 to 100 | 50 |  |
| **SIZE** | 0 to 100 | 50 |  |
| **MOVE** | 0 to 100 | 0 |  |

```spl alone
track.select t=2
insert.add t=2 type="FORMANT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DE-ESSER

Turns the esses down and leaves the rest.

Table: Controls of DE-ESSER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **FREQ** | 0 to 100 | 40 |  |
| **THRESHOLD** | 0 to 100 | 45 |  |
| **RANGE** | 0 to 100 | 50 |  |
| **LISTEN** | OFF, ON | OFF |  |

```spl alone
track.select t=2
insert.add t=2 type="DE-ESSER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## RING MOD

The track times a tone: fixed, on the note, or on the key.

Table: Controls of RING MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | FIXED, NOTE, KEY | FIXED |  |
| **FREQ** | 0 to 100 | 40 |  |
| **DRIFT** | 0 to 100 | 0 |  |
| **SHAPE** | 0 to 100 | 0 |  |

```spl alone
track.select t=2
insert.add t=2 type="RING MOD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## SPACE

A chorus that widens and stays in mono: four buttons.

Table: Controls of SPACE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | 1, 2, 3, 4 | 2 |  |
| **WIDTH** | 0 to 100 | 100 |  |
| **TONE** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="SPACE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## TAPE

A tape machine: saturation, wow, hiss, and a tape stop.

Table: Controls of TAPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 40 |  |
| **WOW** | 0 to 100 | 20 |  |
| **HISS** | 0 to 100 | 0 |  |
| **STOP** | PLAY, STOP | PLAY |  |

```spl alone
track.select t=2
insert.add t=2 type="TAPE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## RESONATOR

Tuned combs: the song's key, a note or the chord playing.

Table: Controls of RESONATOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | KEY, NOTE, CHORD | KEY |  |
| **NOTE** | C, C#, D, D#, E, F, F#, G, G#, A, A#, B | C |  |
| **FEEDBACK** | 0 to 100 | 70 |  |
| **DAMPING** | 0 to 100 | 40 |  |

```spl alone
track.select t=2
insert.add t=2 type="RESONATOR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## LO-FI

A telephone, a radio or a megaphone.

Table: Controls of LO-FI

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | PHONE, RADIO, MEGAPHONE | PHONE |  |
| **DRIVE** | 0 to 100 | 30 |  |
| **NOISE** | 0 to 100 | 10 |  |
| **TONE** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="LO-FI"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## VINYL

A record on a turntable: crackle, warp, and the power off.

Table: Controls of VINYL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | 33, 45, 78 | 33 |  |
| **WEAR** | 0 to 100 | 30 |  |
| **WARP** | 0 to 100 | 20 |  |
| **STOP** | PLAY, STOP | PLAY |  |

```spl alone
track.select t=2
insert.add t=2 type="VINYL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## HALL

The hall on this track alone.

Table: Controls of HALL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 60 |  |
| **PRE-DELAY** | 0 to 100 | 20 |  |
| **DAMPING** | 0 to 100 | 50 |  |
| **WIDTH** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="HALL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PLATE

The plate on this track alone.

Table: Controls of PLATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DECAY** | 0 to 100 | 50 |  |
| **DAMPING** | 0 to 100 | 40 |  |
| **PRE-DELAY** | 0 to 100 | 20 |  |
| **WIDTH** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="PLATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## ROOM

The room on this track alone.

Table: Controls of ROOM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 40 |  |
| **DAMPING** | 0 to 100 | 50 |  |
| **EARLY** | 0 to 100 | 40 |  |
| **WIDTH** | 0 to 100 | 70 |  |

```spl alone
track.select t=2
insert.add t=2 type="ROOM"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## GATED

A gated room on this track alone.

Table: Controls of GATED

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GATE TIME** | 0 to 100 | 40 |  |
| **DENSITY** | 0 to 100 | 60 |  |
| **DAMPING** | 0 to 100 | 40 |  |
| **WIDTH** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="GATED"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## SHIMMER

The shimmer on this track alone.

Table: Controls of SHIMMER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 70 |  |
| **SHIMMER** | 0 to 100 | 50 |  |
| **DAMPING** | 0 to 100 | 40 |  |
| **WIDTH** | 0 to 100 | 90 |  |

```spl alone
track.select t=2
insert.add t=2 type="SHIMMER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## REVERSE

The reverse reverb on this track alone.

Table: Controls of REVERSE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 40 |  |
| **DENSITY** | 0 to 100 | 60 |  |
| **DAMPING** | 0 to 100 | 40 |  |
| **WIDTH** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="REVERSE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## ECHO

An echo in time on this track alone.

Table: Controls of ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 |  |
| **FEEDBACK** | 0 to 100 | 35 |  |
| **TONE** | 0 to 100 | 60 |  |
| **WOW** | 0 to 100 | 10 |  |

```spl alone
track.select t=2
insert.add t=2 type="ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PING-PONG

A ping-pong echo in time on this track alone.

Table: Controls of PING-PONG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 |  |
| **FEEDBACK** | 0 to 100 | 35 |  |
| **TONE** | 0 to 100 | 60 |  |
| **SPREAD** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="PING-PONG"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## TAPE ECHO

A tape echo in time on this track alone.

Table: Controls of TAPE ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 |  |
| **FEEDBACK** | 0 to 100 | 40 |  |
| **TONE** | 0 to 100 | 40 |  |
| **WOW** | 0 to 100 | 40 |  |

```spl alone
track.select t=2
insert.add t=2 type="TAPE ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## ENSEMBLE

The ensemble on this track alone.

Table: Controls of ENSEMBLE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **WIDTH** | 0 to 100 | 80 |  |
| **TONE** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="ENSEMBLE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FLANGER

The flanger on this track alone.

Table: Controls of FLANGER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **FEEDBACK** | 0 to 100 | 40 |  |
| **MANUAL** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="FLANGER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PHASER

The phaser on this track alone.

Table: Controls of PHASER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **FEEDBACK** | 0 to 100 | 40 |  |
| **STAGES** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="PHASER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## PING-PONG II

The ping-pong, improved: the ball bounces to a stop, clicks, or misses the table.

Table: Controls of PING-PONG II

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BALL** | BOUNCE, CLICK, TABLE TENNIS | BOUNCE |  |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 DOT |  |
| **DECAY** | 0 to 100 | 60 |  |
| **SPREAD** | 0 to 100 | 80 |  |

```spl alone
track.select t=2
insert.add t=2 type="PING-PONG II"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## MAIL ECHO

An echo lost in the mail: the repeats come back in the wrong order.

Table: Controls of MAIL ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 |  |
| **FEEDBACK** | 0 to 100 | 60 |  |
| **LOST** | 0 to 100 | 80 |  |
| **TONE** | 0 to 100 | 60 |  |

```spl alone
track.select t=2
insert.add t=2 type="MAIL ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## WIDER

Wider than the room. on a mono cable feed it vanishes: press mono to hear.

Table: Controls of WIDER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **WIDTH** | 0 to 100 | 70 |  |
| **TIME** | 0 to 100 | 40 |  |
| **MONO** | OFF, ON | OFF |  |
| **TONE** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="WIDER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## SPONSOR DUCK

The music ducks every few bars for an announcement that never comes.

Table: Controls of SPONSOR DUCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **EVERY** | 1 BAR, 2 BARS, 4 BARS, 8 BARS | 4 BARS |  |
| **DEPTH** | 0 to 100 | 60 |  |
| **LENGTH** | 1/4, 1/2, 1 BAR | 1/2 |  |
| **FADE** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="SPONSOR DUCK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## LAUGH TRACK

A studio audience: on the downbeats, or on the drops.

Table: Controls of LAUGH TRACK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ON** | EVERY BAR, 4 BARS, DROPS | 4 BARS |  |
| **CROWD** | 0 to 100 | 50 |  |
| **CHANCE** | 0 to 100 | 60 |  |
| **LEVEL** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="LAUGH TRACK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## VHS

A video cassette's sound: tracking wobble, head-switch ticks and dropouts.

Table: Controls of VHS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TRACKING** | 0 to 100 | 40 |  |
| **TICKS** | 0 to 100 | 30 |  |
| **DROPOUTS** | 0 to 100 | 20 |  |
| **TONE** | 0 to 100 | 40 |  |

```spl alone
track.select t=2
insert.add t=2 type="VHS"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## AUTO-TALENT

Pitch correction to the station's key, not the song's.

Table: Controls of AUTO-TALENT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KEY** | C, C#, D, D#, E, F, F#, G, G#, A, A#, B | C |  |
| **SCALE** | MAJOR, MINOR, PENTATONIC | MAJOR |  |
| **RETUNE** | 0 to 100 | 5 |  |
| **AMOUNT** | 0 to 100 | 100 |  |

```spl alone
track.select t=2
insert.add t=2 type="AUTO-TALENT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## SHOEBOX

A cathedral in a shoebox: a hall whose tail swells louder than the note.

Table: Controls of SHOEBOX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 60 |  |
| **SWELL** | 0 to 100 | 30 |  |
| **RISE** | 0 to 100 | 60 |  |
| **DAMPING** | 0 to 100 | 40 |  |

```spl alone
track.select t=2
insert.add t=2 type="SHOEBOX"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## USER

Your own effect: a program in the dsp-88's microcode, made on design.

It listens to a second track, its key track.

Table: Controls of USER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **P1** | 0 to 100 | 50 |  |
| **P2** | 0 to 100 | 50 |  |
| **P3** | 0 to 100 | 50 |  |
| **P4** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="USER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## MULTIMODE

Any filter of the library, on the whole track.

Modes: LOW 12, LOW 24, BAND, HIGH, NOTCH, ACID 24, LOW 6, HIGH 24, BAND 24, PEAK, TILT, LADDER 24, DIODE 24, OTA 24, POLE MIX, SVF MORPH, SVF 24, MULTI 12, CLIP 12, DUAL 12, LPG, PHASER, SLOPE, VOWEL, THROAT, COMB +, COMB -, FLANGE, RESONATOR, FOLD 24, RING 24, CHAOS, FM CUT, CRUSH 24, CHIP 12, LED 12, BUTTER, RIPPLE, ELLIPTIC, SCREAM 12.

Table: Controls of MULTIMODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CUTOFF** | 0 to 100 | 60 |  |
| **RESONANCE** | 0 to 100 | 30 |  |
| **SHAPE** | 0 to 100 | 50 |  |
| **DRIVE** | 0 to 100 | 0 |  |

```spl alone
track.select t=2
insert.add t=2 type="MULTIMODE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CONVOLVER

The track through an impulse: a room, a plate, a spring, a speaker, or a sample.

Modes: HOLLOW ROOM, SHEET, COIL, BOX 1X12, BOX 4X12.

Table: Controls of CONVOLVER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PRE-DELAY** | 0 to 100 | 0 |  |
| **DECAY** | 0 to 100 | 100 |  |
| **LOW CUT** | 0 to 100 | 0 |  |
| **HIGH CUT** | 0 to 100 | 100 |  |

```spl alone
track.select t=2
insert.add t=2 type="CONVOLVER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FIR ECHO

A console chip's echo: eight taps of filter in its feedback.

Modes: CLEAR, DARK, WARM, THIN, HOLLOW, OWN.

Table: Controls of FIR ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DELAY** | 15 choices: 16 MS, 32 MS, 48 MS, 64 MS, 80 MS and on to 240 MS | 96 MS |  |
| **FEEDBACK** | 0 to 100 | 50 |  |
| **LEVEL** | 0 to 100 | 60 |  |
| **INVERT** | OFF, RIGHT | OFF |  |

```spl alone
track.select t=2
insert.add t=2 type="FIR ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## BBD

A bucket-brigade chip: dark, noisy, alive.

Modes: CHORUS I, CHORUS II, I+II, ECHO, FLANGE.

Table: Controls of BBD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 50 |  |
| **DEPTH** | 0 to 100 | 50 |  |
| **RATE** | 0 to 100 | 50 |  |
| **REGEN** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="BBD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## HALL 16

A big, smooth hall: sixteen lines, the lows and highs dying at their own rate.

Table: Controls of HALL 16

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 70 |  |
| **TIME** | 0 to 100 | 50 |  |
| **LOW** | 0 to 100 | 45 |  |
| **HIGH** | 0 to 100 | 55 |  |

```spl alone
track.select t=2
insert.add t=2 type="HALL 16"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## TANK

A plate: two halves of a tank feeding each other in a figure eight.

Table: Controls of TANK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DECAY** | 0 to 100 | 55 |  |
| **DAMPING** | 0 to 100 | 40 |  |
| **SIZE** | 0 to 100 | 50 |  |
| **PRE-DELAY** | 0 to 100 | 10 |  |

```spl alone
track.select t=2
insert.add t=2 type="TANK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CLOUD

An echo in time that blurs each repeat into a cloud.

Table: Controls of CLOUD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 |  |
| **FEEDBACK** | 0 to 100 | 50 |  |
| **DIFFUSE** | 0 to 100 | 60 |  |
| **MOD** | 0 to 100 | 30 |  |

```spl alone
track.select t=2
insert.add t=2 type="CLOUD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## MULTIBAND

Three compressors, one a band: lows, mids and highs squeezed apart.

Table: Controls of MULTIBAND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 60 |  |
| **RATIO** | 0 to 100 | 40 |  |
| **SPEED** | 0 to 100 | 50 |  |
| **SPLIT** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="MULTIBAND"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## LIMITER

A brick wall: looks ahead and never lets a peak past the ceiling.

Table: Controls of LIMITER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INPUT** | 0 to 100 | 25 |  |
| **CEILING** | 0 to 100 | 96 |  |
| **RELEASE** | 0 to 100 | 40 |  |
| **LOOK** | 0 to 100 | 50 |  |

```spl alone
track.select t=2
insert.add t=2 type="LIMITER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## FREQ SHIFT

Shifts every partial by the same hertz: bells, drift and barberpoles.

Table: Controls of FREQ SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SHIFT** | 0 to 100 | 60 |  |
| **FEEDBACK** | 0 to 100 | 0 |  |
| **SPREAD** | 0 to 100 | 0 |  |
| **CARRIER** | HZ, NOTE | HZ |  |

```spl alone
track.select t=2
insert.add t=2 type="FREQ SHIFT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## DIODE CLIP

A pair of diodes solved as a circuit: soft, warm clipping.

Table: Controls of DIODE CLIP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 50 |  |
| **TONE** | 0 to 100 | 60 |  |
| **ASYM** | 0 to 100 | 0 |  |
| **LEVEL** | 0 to 100 | 67 |  |

```spl alone
track.select t=2
insert.add t=2 type="DIODE CLIP"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## GRANULAR

The last seconds of the track scattered as grains. freeze keeps them.

Table: Controls of GRANULAR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **POSITION** | 0 to 100 | 30 |  |
| **SIZE** | 0 to 100 | 55 |  |
| **DENSITY** | 0 to 100 | 65 |  |
| **PITCH** | 0 to 100 | 50 |  |
| **SPREAD** | 0 to 100 | 30 |  |
| **FEEDBACK** | 0 to 100 | 0 |  |
| **FREEZE** | OFF, ON | OFF |  |

```spl alone
track.select t=2
insert.add t=2 type="GRANULAR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## AMP

A guitar amplifier and its speaker: valves, a tone stack and a sagging supply.

Table: Controls of AMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GAIN** | 0 to 100 | 40 |  |
| **BASS** | 0 to 100 | 50 |  |
| **MIDDLE** | 0 to 100 | 50 |  |
| **TREBLE** | 0 to 100 | 50 |  |
| **MASTER** | 0 to 100 | 50 |  |
| **CABINET** | OFF, 1X12, 4X12, 1X15 | 1X12 |  |

```spl alone
track.select t=2
insert.add t=2 type="AMP"
```

```result
song.tracks[2].inserts length: was 0, now 1
```
