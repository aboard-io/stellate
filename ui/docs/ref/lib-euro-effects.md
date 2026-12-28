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
| [`mode`](#mode) | Chooses a mode of an effect that has modes, by number. |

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
| `kind` | string | The name of the effect, such as "CHOPPER", "NOISE GATE" or "BAND SHUFFLE", or of an effect of your own in the song. |

Returns: (map) The jacks `in_l`, `in_r`, `key`, `out_l` and `out_r`. `key` is there for an effect that listens to a second sound.

Errors: Refused when the rack has four heavy effects and this is a fifth, and when there is no effect of that name.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "NOISE GATE", "NOISE GATE")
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
let e = effect(r, "NOISE GATE", "NOISE GATE")
turned(e, "threshold", 80)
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
let e = effect(r, "NOISE GATE", "NOISE GATE")
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
patch(slow.sine, cv(e, "threshold"))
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

Chooses a mode of an effect that has modes, by number. Leave it at zero for the standard setting.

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
let e = effect(r, "GATE", "NOISE GATE")
mode(e, 0)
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
| `WEATHER` | Wind, Rain, Fog, Thunder, Distance, Drops, MIX | Yes |
| `VERBLAB` | Decay, Size, Pre-delay, Tone, Space, Low decay, High decay, Wait, Tail, Part 1, Amount, Corner, Time, Blend, Part 2, Amount, Corner, Time, Blend, Part 3, Amount, Corner, Time, Blend, Part 4, Amount, Corner, Time, Blend, Part 5, Amount, Corner, Time, Blend, Part 6, Amount, Corner, Time, Blend, Part 7, Amount, Corner, Time, Blend, Part 8, Amount, Corner, Time, Blend, Diffusion, Drift, Width, Low cut, Impulse, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |

### Echo

Table: Echo effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `DELAYLAB` | Time, Feedback, Tone, Duck, Time change, Colour 1, Colour 2, Colour 3, Colour 4, Tap 1, Pan, Position, Level, Pitch, Tap 2, Pan, Position, Level, Pitch, Tap 3, Pan, Position, Level, Pitch, Tap 4, Pan, Position, Level, Pitch, Tap 5, Pan, Position, Level, Pitch, Tap 6, Pan, Position, Level, Pitch, Tap 7, Pan, Position, Level, Pitch, Tap 8, Pan, Position, Level, Pitch, Tap 9, Pan, Position, Level, Pitch, Tap 10, Pan, Position, Level, Pitch, Tap 11, Pan, Position, Level, Pitch, Tap 12, Pan, Position, Level, Pitch, Tap 13, Pan, Position, Level, Pitch, Tap 14, Pan, Position, Level, Pitch, Tap 15, Pan, Position, Level, Pitch, Tap 16, Pan, Position, Level, Pitch, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Feedback tap, MIX | Yes |

### Modulation

Table: Modulation effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `MODLAB` | Rate, Depth, Width, Phase, High cut, Low cut, Left, Right, Stereo, Part 1, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 2, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 3, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 4, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 5, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 6, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 7, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 8, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Sync, MIX | Yes |

### Drive

Table: Drive effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `FUZZLAB` | Drive, Tone, Bite, Touch, Path, Split, Balance, Middle, Top, Part 1, Band, Amount, Lean, Drive weight, Blend, Level, Part 2, Band, Amount, Lean, Drive weight, Blend, Level, Part 3, Band, Amount, Lean, Drive weight, Blend, Level, Part 4, Band, Amount, Lean, Drive weight, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Return, Tune, Polarity, MIX | Yes |

### Dynamics

Table: Dynamics effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `NOISE GATE` | THRESHOLD, RANGE, ATTACK, RELEASE, MIX | No |
| `SPONSOR DUCK` | EVERY, DEPTH, LENGTH, FADE, MIX | No |
| `LIMITLAB` | Threshold, Ratio, Attack, Release, Path, Split, Balance, Middle, Top, Part 1, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Part 2, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Part 3, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Wet ceiling, Ceiling, MIX | Yes |

### Filter

Table: Filter effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `RESONATOR` | MODE, NOTE, FEEDBACK, DAMPING, MIX | No |
| `FILTERLAB` | Cutoff, Resonance, Drive, Follow, Path, Split, Balance, Middle, Top, Filter 1, Band, Offset, Res offset, Shape, Blend, Level, Filter 2, Band, Offset, Res offset, Shape, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |
| `FREQLAB` | Shift, Amount, Width, Range, Isolator, Low, Middle, High, Split, Section 1, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 2, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 3, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 4, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 5, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 6, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 7, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 8, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |

### Pitch

Table: Pitch effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `HARMONIZER` | INTERVAL, MODE, DETUNE, SPREAD, MIX | No |
| `VOCODER` | RELEASE, SIBILANCE, UNVOICED, FORMANT, MIX | Yes |
| `AUTO-TALENT` | KEY, SCALE, RETUNE, AMOUNT, MIX | No |
| `PITCH FIX` | KEY, SCALE, FOLLOW, SPEED, STRENGTH, EASE, FORMANT, SINGING NOW, MIX | Yes |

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
