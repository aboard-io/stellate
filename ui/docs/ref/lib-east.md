# The east library

<!-- reference -->

The east library adds modules for a rack in the East Coast manner. Bright waves are carved by a filter, shaped by envelopes and opened by an amplifier.

```text
use "east"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Every module takes the rack and a name, and returns a map of its jacks. `rack`, `patch` and `play` come with this library from [racks](lib-racks.md). Call `style(r, "east")` first for the black panels.

The usual path is an oscillator, a mixer, a filter and an amplifier, with one envelope on the filter and one on the amplifier. A pitch is a multiple of the note, and a pitch input counts in octaves. A cutoff is a harmonic of the note, so the tone stays even up the keyboard. Times are in milliseconds unless the page says seconds.

Table: Functions of east

| Function | What it does |
| --- | --- |
| [`oscillator`](#oscillator) | Adds an oscillator that wanders by a few cents, with four waves at once. |
| [`ladder`](#ladder) | Adds a low-pass filter of 24 dB an octave, with three control inputs. |
| [`highpass`](#highpass) | Adds a high-pass filter, which thins the bottom of a sound. |
| [`filterbank`](#filterbank) | Adds four fixed bands with a level for each. |
| [`diode`](#diode) | Adds a diode ladder filter, thin and squelchy, for acid bass lines. |
| [`velocity`](#velocity) | Adds a jack that says how hard the key was struck. |
| [`adsr`](#adsr) | Adds an envelope that follows the key: up, down to a held level, and down to nothing when the key lifts. |
| [`amp`](#amp) | Adds an amplifier: the signal multiplied by a control. |
| [`mixer4`](#mixer4) | Adds a mixer of four signals, each with its own level. |
| [`noisesource`](#noisesource) | Adds white noise and a darker noise beside it. |
| [`lfo2`](#lfo2) | Adds a slow oscillator at a speed in hertz, the same on every key. |
| [`ringmod`](#ringmod) | Multiplies two signals, so that only the sums and differences of their pitches are heard. |
| [`samplehold`](#samplehold) | Adds a random control that takes a new value eight times a second. |
| [`lag`](#lag) | Slows the changes of a control, so that a jump becomes a slide. |
| [`attenuator`](#attenuator) | Adds a level between the two ends of a cable. |

## oscillator

```text
oscillator(r, name, tune)
```

Adds an oscillator that wanders by a few cents, with four waves at once.

Table: Parameters of oscillator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Its pitch as a multiple of the note: 1 is the note, 2 an octave up, 0.5 an octave down. |

Returns: (map) A map of jacks: inputs `pitch` in octaves, `fm`, `sync` and `pwm`, and outputs `saw`, `pulse`, `tri` and `sine`.

> **Note:** Knobs: TUNE, FINE in octaves, WIDTH for the pulse, and FM AMT.

```spl alone
use "east"
track.select t=2
let r = rack("VIBRATO SAW")
let osc = oscillator(r, "OSC", 1)
let vib = lfo2(r, "LFO", 5.5, 0.01)
patch(vib.tri, osc.pitch)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "VIBRATO SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`vco`](lib-racks.md#vco), [`vco921`](lib-cabinet.md#vco921), [`lfo2`](lib-east.md#lfo2).

## ladder

```text
ladder(r, name)
```

Adds a low-pass filter of 24 dB an octave, with three control inputs.

Table: Parameters of ladder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `cv1`, `cv2` and `cv3`, and the output `out`. The entry `cut` is the id of the node that holds the cutoff, for `set`.

> **Note:** CUTOFF starts at harmonic 8. `cv1` adds up to 24 harmonics and `cv2` up to 6, each with its own knob, and `cv3` adds what it is given. REGEN past 1 makes the filter sing.

```spl alone
use "east"
track.select t=2
let r = rack("BASS")
let osc = oscillator(r, "OSC", 1)
let filter = ladder(r, "LADDER")
let shape = adsr(r, "ENV", 2, 250, 0.1)
set(filter.cut, "b", 3)
patch(osc.saw, filter.input)
patch(shape.out, filter.cv1)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BASS 2"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`diode`](lib-east.md#diode), [`highpass`](lib-east.md#highpass), [`lowpass904a`](lib-cabinet-filters.md#lowpass904a).

## highpass

```text
highpass(r, name)
```

Adds a high-pass filter, which thins the bottom of a sound.

Table: Parameters of highpass

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** CUTOFF starts at 1, the note itself. PEAK lifts the sound around it.

```spl alone
use "east"
track.select t=2
let r = rack("THIN SAW")
let osc = oscillator(r, "OSC", 1)
let thin = highpass(r, "HIGH PASS")
set("highpass.hp", "hz", 6)
patch(osc.saw, thin.input)
patch(thin.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "THIN SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`ladder`](lib-east.md#ladder), [`highpass904b`](lib-cabinet-filters.md#highpass904b).

## filterbank

```text
filterbank(r, name)
```

Adds four fixed bands with a level for each. Raise one to give a plain wave a vowel.

Table: Parameters of filterbank

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** Its knobs are LOW, MID, HIGH and AIR. The bands are harmonics of the note, so they move with the key.

```spl alone
use "east"
track.select t=2
let r = rack("NASAL")
let osc = oscillator(r, "OSC", 1)
let bank = filterbank(r, "BANK")
patch(osc.pulse, bank.input)
patch(bank.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "NASAL"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`filterbank914`](lib-cabinet-filters.md#filterbank914), [`fixedfilter907`](lib-cabinet-filters.md#fixedfilter907).

## diode

```text
diode(r, name)
```

Adds a diode ladder filter, thin and squelchy, for acid bass lines.

Table: Parameters of diode

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `cv` for the envelope and `accent` for the velocity, and the output `out`.

> **Note:** CUTOFF starts at harmonic 3, REGEN at 0.55, ENV MOD at 16 harmonics and ACCENT at 10.

```spl alone
use "east"
track.select t=2
let r = rack("ACID")
let osc = oscillator(r, "OSC", 1)
let filter = diode(r, "DIODE")
let shape = adsr(r, "ENV", 1, 200, 0)
let hard = velocity(r, "ACCENT")
patch(osc.saw, filter.input)
patch(shape.out, filter.cv)
patch(hard.out, filter.accent)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ACID"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`ladder`](lib-east.md#ladder), [`velocity`](lib-east.md#velocity).

## velocity

```text
velocity(r, name)
```

Adds a jack that says how hard the key was struck.

Table: Parameters of velocity

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the output `out`, 0 to 1.

```spl alone
use "east"
track.select t=2
let r = rack("TOUCH")
let osc = oscillator(r, "OSC", 1)
let hard = velocity(r, "VELOCITY")
let loud = amp(r, "VCA")
patch(osc.tri, loud.input)
patch(hard.out, loud.cv)
patch(loud.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TOUCH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`diode`](lib-east.md#diode), [`amp`](lib-east.md#amp).

## adsr

```text
adsr(r, name, attack, decay, sustain)
```

Adds an envelope that follows the key: up, down to a held level, and down to nothing when the key lifts.

Table: Parameters of adsr

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `attack` | number | The time to the top, in milliseconds. |
| `decay` | number | The time down to the held level, in milliseconds. The release starts at the same length. |
| `sustain` | number | The held level, 0 to 1. |

Returns: (map) A map of jacks: the output `out`, 0 to 1.

```spl alone
use "east"
track.select t=2
let r = rack("ORGAN SWELL")
let osc = oscillator(r, "OSC", 1)
let shape = adsr(r, "ENV", 60, 200, 0.8)
let loud = amp(r, "VCA")
patch(osc.pulse, loud.input)
patch(shape.out, loud.cv)
patch(loud.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ORGAN SWELL"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`env`](lib-racks.md#env), [`envelope911`](lib-cabinet.md#envelope911), [`amp`](lib-east.md#amp).

## amp

```text
amp(r, name)
```

Adds an amplifier: the signal multiplied by a control. With nothing in the control it is silent.

Table: Parameters of amp

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

```spl alone
use "east"
track.select t=2
let r = rack("STAB")
let osc = oscillator(r, "OSC", 1)
let shape = adsr(r, "ENV", 1, 120, 0)
let loud = amp(r, "VCA")
patch(osc.saw, loud.input)
patch(shape.out, loud.cv)
patch(loud.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "STAB"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`vca`](lib-racks.md#vca), [`adsr`](lib-east.md#adsr), [`vca902`](lib-cabinet-filters.md#vca902).

## mixer4

```text
mixer4(r, name)
```

Adds a mixer of four signals, each with its own level.

Table: Parameters of mixer4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4`, and the output `out`.

> **Note:** To set a level from a script, name its node: `set("mixer.g3", "amt", 0.35)` turns the third input of MIXER down.

```spl alone
use "east"
track.select t=2
let r = rack("TWO OSCS")
let a = oscillator(r, "OSC 1", 1)
let b = oscillator(r, "OSC 2", 1.004)
let mix = mixer4(r, "MIXER")
patch(a.saw, mix.in1)
patch(b.saw, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TWO OSCS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`mixer`](lib-racks.md#mixer), [`mixercp3`](lib-cabinet-control.md#mixercp3), [`set`](lib-racks.md#set).

## noisesource

```text
noisesource(r, name)
```

Adds white noise and a darker noise beside it.

Table: Parameters of noisesource

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: outputs `white` and `color`.

> **Note:** COLOR sets how dark `color` is, as a harmonic of the note. LEVEL starts at 0.5.

```spl alone
use "east"
track.select t=2
let r = rack("WIND")
let hiss = noisesource(r, "NOISE")
let shape = adsr(r, "ENV", 500, 800, 0.4)
let loud = amp(r, "VCA")
patch(hiss.color, loud.input)
patch(shape.out, loud.cv)
patch(loud.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "WIND"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`noise`](lib-racks.md#noise), [`noise903a`](lib-cabinet.md#noise903a).

## lfo2

```text
lfo2(r, name, rate, depth)
```

Adds a slow oscillator at a speed in hertz, the same on every key.

Table: Parameters of lfo2

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Cycles in a second. |
| `depth` | number | How far it swings to each side of 0. Into a pitch input, 0.01 is a gentle vibrato. |

Returns: (map) A map of jacks: outputs `tri` and `square`.

```spl alone
use "east"
track.select t=2
let r = rack("SWEEP")
let osc = oscillator(r, "OSC", 1)
let filter = ladder(r, "LADDER")
let slow = lfo2(r, "LFO", 2, 1)
patch(osc.saw, filter.input)
patch(slow.tri, filter.cv2)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SWEEP"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`lfo`](lib-racks.md#lfo), [`lfo901`](lib-cabinet.md#lfo901).

## ringmod

```text
ringmod(r, name)
```

Multiplies two signals, so that only the sums and differences of their pitches are heard.

Table: Parameters of ringmod

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `x` and `y`, and the output `out`.

```spl alone
use "east"
track.select t=2
let r = rack("METAL")
let a = oscillator(r, "OSC 1", 1)
let b = oscillator(r, "OSC 2", 2.76)
let ring = ringmod(r, "RING")
patch(a.sine, ring.x)
patch(b.sine, ring.y)
patch(ring.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "METAL"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`balanced`](lib-west.md#balanced), [`shifter1630`](lib-cabinet-filters.md#shifter1630).

## samplehold

```text
samplehold(r, name, slew, depth)
```

Adds a random control that takes a new value eight times a second.

Table: Parameters of samplehold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `slew` | number | How long it slides to each new value, in milliseconds. 0 jumps. |
| `depth` | number | How far the values reach to each side of 0. |

Returns: (map) A map of jacks: the output `out`.

```spl alone
use "east"
track.select t=2
let r = rack("BURBLE")
let osc = oscillator(r, "OSC", 1)
let filter = ladder(r, "LADDER")
let dice = samplehold(r, "S AND H", 15, 2)
patch(osc.saw, filter.input)
patch(dice.out, filter.cv2)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BURBLE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`random`](lib-racks.md#random), [`lag`](lib-east.md#lag), [`uncertainty`](lib-west.md#uncertainty).

## lag

```text
lag(r, name)
```

Slows the changes of a control, so that a jump becomes a slide.

Table: Parameters of lag

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** RISE and FALL are in seconds, and both start at 0.08.

```spl alone
use "east"
track.select t=2
let r = rack("SLIDING DICE")
let osc = oscillator(r, "OSC", 1)
let dice = samplehold(r, "DICE", 0, 1)
let slide = lag(r, "LAG")
patch(dice.out, slide.input)
patch(slide.out, osc.pitch)
patch(osc.tri, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SLIDING DICE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`samplehold`](lib-east.md#samplehold), [`attenuator`](lib-east.md#attenuator).

## attenuator

```text
attenuator(r, name)
```

Adds a level between the two ends of a cable. Below 0 it turns the signal upside down.

Table: Parameters of attenuator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** AMOUNT starts at 0.5.

```spl alone
use "east"
track.select t=2
let r = rack("SMALLER STEPS")
let osc = oscillator(r, "OSC", 1)
let dice = samplehold(r, "DICE", 0, 1)
let less = attenuator(r, "LESS")
set("less.g", "amt", 0.2)
patch(dice.out, less.input)
patch(less.out, osc.pitch)
patch(osc.pulse, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SMALLER STEPS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`attenuators995`](lib-cabinet-control.md#attenuators995), [`set`](lib-racks.md#set).

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
