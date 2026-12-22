# Send effects

<!-- reference -->

## HALL

The hall on this track alone.

Table: Controls of HALL

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 |  |
| **PRE-DELAY** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=1
```

```result
song.fx[0].type: was "ECHO", now "HALL"
```

## PLATE

The plate on this track alone.

Table: Controls of PLATE

| Control | Range | Function |
| --- | --- | --- |
| **DECAY** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **PRE-DELAY** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=2
```

```result
song.fx[0].type: was "ECHO", now "PLATE"
```

## ROOM

The room on this track alone.

Table: Controls of ROOM

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **EARLY** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=3
```

```result
song.fx[0].type: was "ECHO", now "ROOM"
```

## GATED

A gated room on this track alone.

Table: Controls of GATED

| Control | Range | Function |
| --- | --- | --- |
| **GATE TIME** | 0 to 100 |  |
| **DENSITY** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=4
```

```result
song.fx[0].type: was "ECHO", now "GATED"
```

## ECHO

An echo in time on this track alone.

Table: Controls of ECHO

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 |  |
| **FEEDBACK** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |
| **WOW** | 0 to 100 |  |

```spl alone
fx.type k=0 value=5
```

The song does not change.

## PING-PONG

A ping-pong echo in time on this track alone.

Table: Controls of PING-PONG

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 |  |
| **FEEDBACK** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |
| **SPREAD** | 0 to 100 |  |

```spl alone
fx.type k=0 value=6
```

```result
song.fx[0].type: was "ECHO", now "PING-PONG"
```

## ENSEMBLE

The ensemble on this track alone.

Table: Controls of ENSEMBLE

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 |  |
| **DEPTH** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |

```spl alone
fx.type k=0 value=7
```

```result
song.fx[0].type: was "ECHO", now "ENSEMBLE"
```

## FLANGER

The flanger on this track alone.

Table: Controls of FLANGER

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 |  |
| **DEPTH** | 0 to 100 |  |
| **FEEDBACK** | 0 to 100 |  |
| **MANUAL** | 0 to 100 |  |

```spl alone
fx.type k=0 value=8
```

```result
song.fx[0].type: was "ECHO", now "FLANGER"
```

## PHASER

The phaser on this track alone.

Table: Controls of PHASER

| Control | Range | Function |
| --- | --- | --- |
| **RATE** | 0 to 100 |  |
| **DEPTH** | 0 to 100 |  |
| **FEEDBACK** | 0 to 100 |  |
| **STAGES** | 0 to 100 |  |

```spl alone
fx.type k=0 value=9
```

```result
song.fx[0].type: was "ECHO", now "PHASER"
```

## CRUSHER

Bit and rate crusher.

Table: Controls of CRUSHER

| Control | Range | Function |
| --- | --- | --- |
| **BITS** | 0 to 100 |  |
| **RATE** | 0 to 100 |  |
| **DRIVE** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |

```spl alone
fx.type k=0 value=10
```

```result
song.fx[0].type: was "ECHO", now "CRUSHER"
```

## DRIVE

Overdrive.

Table: Controls of DRIVE

| Control | Range | Function |
| --- | --- | --- |
| **GAIN** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |
| **BITE** | 0 to 100 |  |
| **LEVEL** | 0 to 100 |  |

```spl alone
fx.type k=0 value=11
```

```result
song.fx[0].type: was "ECHO", now "DRIVE"
```

## TAPE ECHO

A tape echo in time on this track alone.

Table: Controls of TAPE ECHO

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 |  |
| **FEEDBACK** | 0 to 100 |  |
| **TONE** | 0 to 100 |  |
| **WOW** | 0 to 100 |  |

```spl alone
fx.type k=0 value=12
```

```result
song.fx[0].type: was "ECHO", now "TAPE ECHO"
```

## SHIMMER

The shimmer on this track alone.

Table: Controls of SHIMMER

| Control | Range | Function |
| --- | --- | --- |
| **SIZE** | 0 to 100 |  |
| **SHIMMER** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=13
```

```result
song.fx[0].type: was "ECHO", now "SHIMMER"
```

## REVERSE

The reverse reverb on this track alone.

Table: Controls of REVERSE

| Control | Range | Function |
| --- | --- | --- |
| **TIME** | 0 to 100 |  |
| **DENSITY** | 0 to 100 |  |
| **DAMPING** | 0 to 100 |  |
| **WIDTH** | 0 to 100 |  |

```spl alone
fx.type k=0 value=14
```

```result
song.fx[0].type: was "ECHO", now "REVERSE"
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
fx.type k=0 value=15
```

```result
song.fx[0].type: was "ECHO", now "SPRING"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 50
song.fx[0].p[2]: was 50, now 60
and 1 more changes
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
fx.type k=0 value=16
```

```result
song.fx[0].type: was "ECHO", now "HARMONIZER"
song.fx[0].p[0]: was 50, now 19
song.fx[0].p[1]: was 40, now 0
song.fx[0].p[2]: was 50, now 0
and 1 more changes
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
fx.type k=0 value=17
```

```result
song.fx[0].type: was "ECHO", now "ROTARY"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 20
song.fx[0].p[2]: was 50, now 60
and 1 more changes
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
fx.type k=0 value=18
```

```result
song.fx[0].type: was "ECHO", now "SPACE"
song.fx[0].p[0]: was 50, now 1
song.fx[0].p[1]: was 40, now 100
song.fx[0].p[2]: was 50, now 60
and 1 more changes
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
fx.type k=0 value=19
```

```result
song.fx[0].type: was "ECHO", now "RESONATOR"
song.fx[0].p[0]: was 50, now 0
song.fx[0].p[1]: was 40, now 0
song.fx[0].p[2]: was 50, now 70
and 1 more changes
```
