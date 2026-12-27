# The euro-effects library

<!-- reference -->

The euro-effects library makes a module of any effect: the effects of the machine, the microcode effects that come with it, and your own.

```text
use "euro-effects"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

An effect runs once for the track, and not once for each note, so an echo rings on from note to note. A rack holds four heavy effects. The table at the end says which are heavy.

A cord with a sound goes to IN L and IN R. IN R is the same as IN L until a cord is in it. A setting with a jack can be moved by a voltage, and a voltage of 1 is the whole reach of the knob.

Table: Functions of euro-effects

| Function | What it does |
| --- | --- |
| [`effect`](#effect) | Makes a module that is an effect. |
| [`turned`](#turned) | Sets a knob of an effect. |
| [`cv`](#cv) | Returns the jack of a setting, for a cord with a voltage. |
| [`mode`](#mode) | Chooses a mode of an effect that has modes, such as FILTER, MULTIMODE or CONVOLVER. |

## effect

```text
effect(r, name, kind)
```

Makes a module that is an effect. Its knobs, their ranges and where they start are those of the effect.

Table: Parameters of effect

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `kind` | string | The name of the effect, such as "HALL", "TAPE ECHO" or "FLOAT DELAY", or of an effect of your own in the song. |

Returns: (map) The jacks `in_l`, `in_r`, `key`, `out_l` and `out_r`. `key` is there for an effect that listens to a second sound.

Errors: Refused when the rack has four heavy effects and this is a fifth, and when there is no effect of that name.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "HALL", "HALL")
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

See also: [`turned`](lib-euro-effects.md#turned), [`cv`](lib-euro-effects.md#cv), [`rack.module`](cmd-sound.md#rack-module).

## turned

```text
turned(e, setting, value)
```

Sets a knob of an effect.

Table: Parameters of turned

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel in small letters, with an underscore for a space or a hyphen, such as "pre_delay". |
| `value` | number | 0 to 100, or for a list the number of the choice, counted from 0. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "HALL", "HALL")
turned(e, "size", 80)
turned(e, "mix", 40)
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

See also: [`effect`](lib-euro-effects.md#effect), [`mode`](lib-euro-effects.md#mode).

## cv

```text
cv(e, setting)
```

Returns the jack of a setting, for a cord with a voltage.

Table: Parameters of cv

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel, as `turned` takes it. |

Returns: (map) The jack.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let e = effect(r, "FILTER", "FILTER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
patch(slow.sine, cv(e, "cutoff"))
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`turned`](lib-euro-effects.md#turned), [`patch`](lib-racks.md#patch).

## mode

```text
mode(e, number)
```

Chooses a mode of an effect that has modes, such as FILTER, MULTIMODE or CONVOLVER.

Table: Parameters of mode

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `number` | whole number | The mode, counted from 0. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "ROOM", "CONVOLVER")
mode(e, 2)
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

See also: [`effect`](lib-euro-effects.md#effect), [`turned`](lib-euro-effects.md#turned).

## The effects

### Space

Table: Space effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `SPRING` | TANKS, LENGTH, DRIP, BOING, MIX | Yes |
| `HALL` | SIZE, PRE-DELAY, DAMPING, WIDTH, MIX | No |
| `PLATE` | DECAY, DAMPING, PRE-DELAY, WIDTH, MIX | No |
| `ROOM` | SIZE, DAMPING, EARLY, WIDTH, MIX | Yes |
| `GATED` | GATE TIME, DENSITY, DAMPING, WIDTH, MIX | No |
| `SHIMMER` | SIZE, SHIMMER, DAMPING, WIDTH, MIX | Yes |
| `REVERSE` | TIME, DENSITY, DAMPING, WIDTH, MIX | Yes |
| `SHOEBOX` | SIZE, SWELL, RISE, DAMPING, MIX | Yes |
| `CONVOLVER` | MODE, PRE-DELAY, DECAY, LOW CUT, HIGH CUT, MIX | Yes |
| `HALL 16` | SIZE, TIME, LOW, HIGH, MIX | Yes |
| `TANK` | DECAY, DAMPING, SIZE, PRE-DELAY, MIX | No |
| `CLOUD` | TIME, FEEDBACK, DIFFUSE, MOD, MIX | No |
| `POST OFFICE` | ROUND, SORTING, AGAIN, STAMP, WEAR, MISTAKES, SAW, RETURN, SNAIL, LAST ROUND, LOST, MIX | No |
| `WEATHER` | Wind, Rain, Fog, Thunder, Distance, Drops, MIX | Yes |
| `AQUARIUM` | Sink, Bubbles, Hunger, Water, MIX | Yes |
| `DIFFUSER` | SIZE, DIFFUSE, RING, MIX | Yes |
| `MID SIDE` | MID, SIDE, MIDCUT, SIDECUT, MIDTOP, SIDETOP, TURN | No |

### Echo

Table: Echo effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `ECHO` | TIME, FEEDBACK, TONE, WOW, MIX | No |
| `PING-PONG` | TIME, FEEDBACK, TONE, SPREAD, MIX | No |
| `TAPE ECHO` | TIME, FEEDBACK, TONE, WOW, MIX | No |
| `PING-PONG II` | BALL, TIME, DECAY, SPREAD, MIX | No |
| `MAIL ECHO` | TIME, FEEDBACK, LOST, TONE, MIX | No |
| `FIR ECHO` | MODE, DELAY, FEEDBACK, LEVEL, INVERT, MIX | No |
| `BBD` | MODE, TIME, DEPTH, RATE, REGEN, MIX | No |
| `FLOAT DELAY` | TIME, SPEED, FEEDBACK, CUTOFF, RES, RATE, BEND, SWEEP, WIDTH, LOW, MIX | Yes |

### Modulation

Table: Modulation effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `AUTOPAN` | RATE, DEPTH, SHAPE, PHASE, MIX | No |
| `DOUBLER` | TIME, DEPTH, SPREAD, TONE, MIX | No |
| `ROTARY` | SPEED, DRIVE, SPREAD, BALANCE, MIX | Yes |
| `TREMOLO` | MODE, RATE, DEPTH, SYNC, MIX | No |
| `SPACE` | MODE, WIDTH, TONE, MIX | No |
| `ENSEMBLE` | RATE, DEPTH, WIDTH, TONE, MIX | No |
| `FLANGER` | RATE, DEPTH, FEEDBACK, MANUAL, MIX | No |
| `PHASER` | RATE, DEPTH, FEEDBACK, STAGES, MIX | No |
| `WIDER` | WIDTH, TIME, MONO, TONE, MIX | No |
| `PITCH RING` | PITCH, RING, GATE, SPEED, FOCUS, WIDTH, MIX | Yes |

### Drive

Table: Drive effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `DRIVE` | DRIVE, TONE, BITE, LEVEL, MIX | Yes |
| `FUZZ` | SUSTAIN, TONE, MIDS, LEVEL, MIX | Yes |
| `DIODE CLIP` | DRIVE, TONE, ASYM, LEVEL, MIX | Yes |
| `AMP` | GAIN, BASS, MIDDLE, TREBLE, MASTER, CABINET, MIX | Yes |
| `FURNACE` | DRIVE, TONE, PIVOT, TILT BACK, JOINED, ORDER, BALANCE, LOW ENDS, HIGH STARTS, STAGE 1, CURVE 1, AMOUNT 1, LEAN 1, LEVEL 1, FILTER 1, PLACE 1, FREQUENCY 1, RESONANCE 1, MORPH 1, BELL 1, STAGE 2, CURVE 2, AMOUNT 2, LEAN 2, LEVEL 2, FILTER 2, PLACE 2, FREQUENCY 2, RESONANCE 2, MORPH 2, BELL 2, STAGE 3, CURVE 3, AMOUNT 3, LEAN 3, LEVEL 3, FILTER 3, PLACE 3, FREQUENCY 3, RESONANCE 3, MORPH 3, BELL 3, FEEDBACK, LOOP TIME, TIME, LENGTH, NOTE, LOOP FROM, LOOP TO, TURNED OVER, DIES AWAY, CLOSES UNDER, DIES IN, HELD AT, FOLLOW AMOUNT, FOLLOW FILTER, FOLLOW ATTACK, FOLLOW RELEASE, LISTEN FROM, LISTEN TO, THRESHOLD, RATIO, ATTACK, RELEASE, IGNORE BELOW, OUTPUT, SAFE CLIP, EVEN LOUDNESS, MIX | Yes |
| `FUZZ 2X` | FUZZ, TONE, BIAS, LEVEL | No |
| `FOLDER` | FOLD, BIAS, TONE, LEVEL | No |
| `HALF SQUASH` | THRESHOLD, RATIO, FLIP, LEVEL, MIX | No |
| `MAGNETIC TAPE` | DRIVE, SATURATION, BIAS, SPEED, WEAR, WOW, MIX | Yes |
| `THICK BASS` | BOOST, CORNER, GROWL, DRIVE, TYPE, BIAS, NOISE, DULL, MIX | Yes |
| `ONE CELL` | DRIVE, SQUASH, STAB, LEAN, OPEN, TUNE, RING, RATE, SWAY, WIDTH, MIX | Yes |

### Dynamics

Table: Dynamics effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `COMPRESSOR` | THRESHOLD, RATIO, ATTACK, RELEASE, MIX | No |
| `TRANSIENT` | ATTACK, SUSTAIN, SPEED, OUTPUT, MIX | No |
| `NOISE GATE` | THRESHOLD, RANGE, ATTACK, RELEASE, MIX | No |
| `DE-ESSER` | FREQ, THRESHOLD, RANGE, LISTEN, MIX | No |
| `SPONSOR DUCK` | EVERY, DEPTH, LENGTH, FADE, MIX | No |
| `MULTIBAND` | THRESHOLD, RATIO, SPEED, SPLIT, MIX | No |
| `LIMITER` | INPUT, CEILING, RELEASE, LOOK, MIX | Yes |
| `MORTAR` | KIND, DRIVE, ATTACK, SUSTAIN, CRUNCH, DAMP, UNDER, NOTE, KEY, RING, GLUE, THRESHOLD, OUTPUT, MIX | Yes |
| `SMOOTHER` | BASE, SENSE, MIX, LEVEL | No |
| `LOOK COMP` | THRESH, RATIO, RELEASE, LOOK | No |
| `PUMP` | DEPTH, LENGTH, EVERY, ON, LOWS, BEND, HOLD, AHEAD, PATTERN, BELOW, HEAR, KEYTOP, SOLO | Yes |

### Filter

Table: Filter effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `FILTER` | MODE, CUTOFF, RESONANCE, SWEEP, RATE, MIX | No |
| `WAH` | MODE, POSITION, RANGE, Q, MIX | No |
| `EXCITER` | FREQ, DRIVE, AMOUNT, COLOUR, MIX | Yes |
| `FORMANT` | VOWEL, RESONANCE, SIZE, MOVE, MIX | No |
| `RESONATOR` | MODE, NOTE, FEEDBACK, DAMPING, MIX | No |
| `MULTIMODE` | MODE, CUTOFF, RESONANCE, SHAPE, DRIVE, MIX | No |
| `MOTH` | Flutter, Appetite, Fray, Mending, MIX | Yes |
| `SURGICAL EQ` | FREQUENCY 1, GAIN 1, WIDTH 1, SHAPE 1, CHANNEL 1, THRESHOLD 1, RANGE 1, ATTACK 1, RELEASE 1, TRIGGER 1, FREQUENCY 2, GAIN 2, WIDTH 2, SHAPE 2, CHANNEL 2, THRESHOLD 2, RANGE 2, ATTACK 2, RELEASE 2, TRIGGER 2, FREQUENCY 3, GAIN 3, WIDTH 3, SHAPE 3, CHANNEL 3, THRESHOLD 3, RANGE 3, ATTACK 3, RELEASE 3, TRIGGER 3, FREQUENCY 4, GAIN 4, WIDTH 4, SHAPE 4, CHANNEL 4, THRESHOLD 4, RANGE 4, ATTACK 4, RELEASE 4, TRIGGER 4, FREQUENCY 5, GAIN 5, WIDTH 5, SHAPE 5, CHANNEL 5, THRESHOLD 5, RANGE 5, ATTACK 5, RELEASE 5, TRIGGER 5, FREQUENCY 6, GAIN 6, WIDTH 6, SHAPE 6, CHANNEL 6, THRESHOLD 6, RANGE 6, ATTACK 6, RELEASE 6, TRIGGER 6, FREQUENCY 7, GAIN 7, WIDTH 7, SHAPE 7, CHANNEL 7, THRESHOLD 7, RANGE 7, ATTACK 7, RELEASE 7, TRIGGER 7, FREQUENCY 8, GAIN 8, WIDTH 8, SHAPE 8, CHANNEL 8, THRESHOLD 8, RANGE 8, ATTACK 8, RELEASE 8, TRIGGER 8, BYPASS 1, BYPASS 2, BYPASS 3, BYPASS 4, BYPASS 5, BYPASS 6, BYPASS 7, BYPASS 8, OUTPUT TRIM, FREEZE, PEAK HOLD, GAIN SCALE, SLOPE 1, SLOPE 2, SLOPE 3, SLOPE 4, SLOPE 5, SLOPE 6, SLOPE 7, SLOPE 8, MIX | Yes |
| `ZDF FILTER` | CUTOFF, RES, MODE, DRIVE | No |
| `OTA FILTER` | CUTOFF, RES, DRIVE, BASS | Yes |
| `ZDF LADDER` | CUTOFF, RES, DRIVE, POLES | Yes |
| `DIODE WDF` | DRIVE, TONE, LEVEL, MIX | Yes |
| `LINE ENHANCER` | SPEED, MODE, MIX, LEVEL | No |

### Pitch

Table: Pitch effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `HARMONIZER` | INTERVAL, MODE, DETUNE, SPREAD, MIX | No |
| `VOCODER` | RELEASE, SIBILANCE, UNVOICED, FORMANT, MIX | Yes |
| `RING MOD` | MODE, FREQ, DRIFT, SHAPE, MIX | No |
| `AUTO-TALENT` | KEY, SCALE, RETUNE, AMOUNT, MIX | No |
| `FREQ SHIFT` | SHIFT, FEEDBACK, SPREAD, CARRIER, MIX | No |
| `PITCH FIX` | KEY, SCALE, SPEED, STRENGTH, EASE, FORMANT, MIX | Yes |

### Rhythm

Table: Rhythm effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `TRANCE GATE` | RATE, DEPTH, SMOOTH, SWING, MIX | No |
| `CHOPPER` | SLICE, CHANCE, REVERSE, PITCH DOWN, MIX | No |
| `LAUGH TRACK` | ON, CROWD, CHANCE, LEVEL, MIX | No |
| `GRANULAR` | POSITION, SIZE, DENSITY, PITCH, SPREAD, FEEDBACK, FREEZE, MIX | Yes |
| `SAWMILL` | PLAYS, REPEAT NOW, PIECE, CHANGES, AFTER, UNTIL, EVERY, BEATS IN, LASTS, CHANCE, OTHER SIZES, DICE, PITCH, FILTER, FALLS, TAPE STOP, SIDE TO SIDE, GATE, PLAYS IT, HEARD, LEVEL, SEAM, FIND THE HIT, LETS GO, CUTS ON, SLICES, OTHER SLICES, SLICE 1, PITCH 1, LEVEL 1, GATE 1, SLICE 2, PITCH 2, LEVEL 2, GATE 2, SLICE 3, PITCH 3, LEVEL 3, GATE 3, SLICE 4, PITCH 4, LEVEL 4, GATE 4, SLICE 5, PITCH 5, LEVEL 5, GATE 5, SLICE 6, PITCH 6, LEVEL 6, GATE 6, SLICE 7, PITCH 7, LEVEL 7, GATE 7, SLICE 8, PITCH 8, LEVEL 8, GATE 8, SLICE 9, PITCH 9, LEVEL 9, GATE 9, SLICE 10, PITCH 10, LEVEL 10, GATE 10, SLICE 11, PITCH 11, LEVEL 11, GATE 11, SLICE 12, PITCH 12, LEVEL 12, GATE 12, SLICE 13, PITCH 13, LEVEL 13, GATE 13, SLICE 14, PITCH 14, LEVEL 14, GATE 14, SLICE 15, PITCH 15, LEVEL 15, GATE 15, SLICE 16, PITCH 16, LEVEL 16, GATE 16, SLICE 17, PITCH 17, LEVEL 17, GATE 17, SLICE 18, PITCH 18, LEVEL 18, GATE 18, SLICE 19, PITCH 19, LEVEL 19, GATE 19, SLICE 20, PITCH 20, LEVEL 20, GATE 20, SLICE 21, PITCH 21, LEVEL 21, GATE 21, SLICE 22, PITCH 22, LEVEL 22, GATE 22, SLICE 23, PITCH 23, LEVEL 23, GATE 23, SLICE 24, PITCH 24, LEVEL 24, GATE 24, SLICE 25, PITCH 25, LEVEL 25, GATE 25, SLICE 26, PITCH 26, LEVEL 26, GATE 26, SLICE 27, PITCH 27, LEVEL 27, GATE 27, SLICE 28, PITCH 28, LEVEL 28, GATE 28, SLICE 29, PITCH 29, LEVEL 29, GATE 29, SLICE 30, PITCH 30, LEVEL 30, GATE 30, SLICE 31, PITCH 31, LEVEL 31, GATE 31, SLICE 32, PITCH 32, LEVEL 32, GATE 32, MIX | No |
| `CAMSHAFT` | GRID, SWING, DICE, AGAIN, LEVEL, LEVEL STEPS, LEVEL AMOUNT, FILTER, FILTER STEPS, FILTER AMOUNT, CRUSH, CRUSH STEPS, CRUSH AMOUNT, PITCH, PITCH STEPS, PITCH AMOUNT, PAN, PAN STEPS, PAN AMOUNT, ECHO, ECHO STEPS, ECHO AMOUNT, ROOM, ROOM STEPS, ROOM AMOUNT, LONG, RISE, FALL, KIND, CUTOFF, EDGE, SLIDE, RATE, BITS, TUNE, TIME, BACK, TONE, WIDE, SIZE, DAMP, OUTPUT, MIX | Yes |

### Wear

Table: Wear effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `CRUSHER` | BITS, RATE, DRIVE, TONE, MIX | No |
| `TAPE` | DRIVE, WOW, HISS, STOP, MIX | No |
| `LO-FI` | MODE, DRIVE, NOISE, TONE, MIX | No |
| `VINYL` | SPEED, WEAR, WARP, STOP, MIX | No |
| `VHS` | TRACKING, TICKS, DROPOUTS, TONE, MIX | No |

### Spectral

Table: Spectral effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `CHAOS VOCODER` | CHAOS, EVERY, SNAP, MIX | Yes |
| `BAND SHUFFLE` | EVERY, RELEASE, SPREAD, MIX | Yes |

### String

Table: String effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `PLUCKED STRING` | PITCH, DECAY, TONE, FOLLOW | No |
| `STIFF STRING` | PITCH, DECAY, STIFF, TONE | No |
| `THREE COMBS` | CENTRE, SECOND, THIRD, FEEDBACK, TONE, NOISE, SPREAD, MIX | Yes |
| `EIGHT STRINGS` | TUNE, DETUNE, RING, TONE, WIDTH, DRIVE, MIX | Yes |

## Related topics

- [Modular racks](../racks.md)
- [The effect block](../effects.md)
