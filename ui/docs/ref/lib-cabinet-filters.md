# The cabinet-filters library

<!-- reference -->

The cabinet-filters library holds the filters, the amplifier, the frequency shifter and the reverb of the cabinet modules.

```text
use "cabinet-filters"
```

It brings in [`east`](lib-east.md), [`sideband`](lib-sideband.md), and their functions work too.

`use "cabinet"` brings this library with the others, and the examples here do that. A cutoff is a harmonic of the note, so the low pass and the high pass follow the key. The bands of the fixed filters are in hertz and stay where they are, as the body of a violin does.

Table: Functions of cabinet-filters

| Function | What it does |
| --- | --- |
| [`lowpass904a`](#lowpass904a) | Adds the low-pass filter of the cabinet, 24 dB an octave. |
| [`highpass904b`](#highpass904b) | Adds a high-pass filter of 24 dB an octave, to thin a sound from below. |
| [`coupler904c`](#coupler904c) | Joins a low pass and a high pass into one filter, a band or a notch, that moves as one. |
| [`fixedbank`](#fixedbank) | Adds a bank of fixed filters of your own design, with a level for each band. |
| [`filterbank914`](#filterbank914) | Adds a fixed filter bank of twelve bands, from 125 Hz to 5.6 kHz. |
| [`fixedfilter907`](#fixedfilter907) | Adds a fixed filter bank of eight bands, from 250 Hz to 2.8 kHz. |
| [`shifter1630`](#shifter1630) | Adds a frequency shifter. |
| [`vca902`](#vca902) | Adds an amplifier with two inputs and two controls, and a second output upside down. |
| [`reverb905`](#reverb905) | Adds a spring reverb. |

## lowpass904a

```text
lowpass904a(r, name)
```

Adds the low-pass filter of the cabinet, 24 dB an octave.

Table: Parameters of lowpass904a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `cv1`, `cv2` and `cv3`, and the output `out`. The entry `cut` is the id of the node that holds the cutoff, for `set`.

> **Note:** It is the `ladder` of the east library under its number. CUTOFF starts at harmonic 8, and REGEN past 1 makes it sing.

```spl alone
use "cabinet"
track.select t=2
let r = rack("DARK SAW")
let osc = vco921(r, "VCO", 1)
let lp = lowpass904a(r, "LOW PASS")
set(lp.cut, "b", 4)
patch(osc.saw, lp.input)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "DARK SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`ladder`](lib-east.md#ladder), [`highpass904b`](lib-cabinet-filters.md#highpass904b), [`coupler904c`](lib-cabinet-filters.md#coupler904c).

## highpass904b

```text
highpass904b(r, name)
```

Adds a high-pass filter of 24 dB an octave, to thin a sound from below.

Table: Parameters of highpass904b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `cv` and `cv2`, and the output `out`. The entry `cut` is the id of the node that holds the cutoff.

> **Note:** CUTOFF starts at 1, the note itself. CV AMT starts at 8 harmonics.

```spl alone
use "cabinet"
track.select t=2
let r = rack("THIN PULSE")
let osc = vco921(r, "VCO", 1)
let hp = highpass904b(r, "HIGH PASS")
set(hp.cut, "b", 5)
patch(osc.pulse, hp.input)
patch(hp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "THIN PULSE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`highpass`](lib-east.md#highpass), [`lowpass904a`](lib-cabinet-filters.md#lowpass904a), [`coupler904c`](lib-cabinet-filters.md#coupler904c).

## coupler904c

```text
coupler904c(r, name, lp, hp, mode)
```

Joins a low pass and a high pass into one filter, a band or a notch, that moves as one.

Table: Parameters of coupler904c

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `lp` | map | The low pass that `lowpass904a` returned. |
| `hp` | map | The high pass that `highpass904b` returned. |
| `mode` | whole number | 0 for a band pass, 1 for a notch. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

> **Note:** It puts in the cables between the three and sets both cutoffs to 0, because its own knobs take over. FREQUENCY is the middle of the band, harmonic 4 at first. WIDTH is the ratio from the middle to each edge, 2 at first, an octave each way.

```spl alone
use "cabinet"
track.select t=2
let r = rack("BAND")
let osc = vco921(r, "VCO", 1)
let lp = lowpass904a(r, "LOW PASS")
let hp = highpass904b(r, "HIGH PASS")
let band = coupler904c(r, "COUPLER", lp, hp, 0)
patch(osc.saw, band.input)
patch(band.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BAND"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`lowpass904a`](lib-cabinet-filters.md#lowpass904a), [`highpass904b`](lib-cabinet-filters.md#highpass904b), [`ladderalone`](lib-cabinet-systems.md#ladderalone).

## fixedbank

```text
fixedbank(r, name, bands)
```

Adds a bank of fixed filters of your own design, with a level for each band.

Table: Parameters of fixedbank

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `bands` | list | One list for each band: a short name for the node, the label of its knob, its frequency in hertz, and its type. The types are 0 low pass, 1 band pass and 2 high pass. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("AH")
let osc = vco921(r, "VCO", 1)
let ah = fixedbank(r, "AH", [["b1", "700", 700, 1], ["b2", "1100", 1100, 1], ["b3", "2600", 2600, 1]])
patch(osc.saw, ah.input)
patch(ah.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "AH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`filterbank914`](lib-cabinet-filters.md#filterbank914), [`fixedfilter907`](lib-cabinet-filters.md#fixedfilter907).

## filterbank914

```text
filterbank914(r, name)
```

Adds a fixed filter bank of twelve bands, from 125 Hz to 5.6 kHz.

Table: Parameters of filterbank914

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** The lowest band is a low pass, the highest a high pass, and the ten between them are half an octave apart.

```spl alone
use "cabinet"
track.select t=2
let r = rack("BODY")
let osc = vco921(r, "VCO", 1)
let bank = filterbank914(r, "BANK")
patch(osc.saw, bank.input)
patch(bank.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BODY"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`fixedfilter907`](lib-cabinet-filters.md#fixedfilter907), [`filterbank`](lib-east.md#filterbank).

## fixedfilter907

```text
fixedfilter907(r, name)
```

Adds a fixed filter bank of eight bands, from 250 Hz to 2.8 kHz.

Table: Parameters of fixedfilter907

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SMALL BODY")
let osc = vco921(r, "VCO", 1)
let bank = fixedfilter907(r, "FIXED")
patch(osc.pulse, bank.input)
patch(bank.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SMALL BODY"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`filterbank914`](lib-cabinet-filters.md#filterbank914), [`fixedbank`](lib-cabinet-filters.md#fixedbank).

## shifter1630

```text
shifter1630(r, name)
```

Adds a frequency shifter. It moves every harmonic by the same number of hertz, so a tuned sound turns into a bell or a clang.

Table: Parameters of shifter1630

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `expcv` in octaves and `lincv` at 100 Hz a unit. The outputs are `a` shifted up, `b` shifted down, `mix` of the two, and `carrier`.

> **Note:** SHIFT is in hertz and RANGE multiplies it, 0.01 to 10. A slow shift sounds like a phaser that climbs without end.

```spl alone
use "cabinet"
track.select t=2
let r = rack("CLANG")
let osc = vco921(r, "VCO", 1)
let shift = shifter1630(r, "SHIFTER")
patch(osc.saw, shift.input)
patch(shift.a, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CLANG"
and 3 more changes
```

See also: [`shifter285`](lib-west200-shapers.md#shifter285), [`ringmod`](lib-east.md#ringmod).

## vca902

```text
vca902(r, name)
```

Adds an amplifier with two inputs and two controls, and a second output upside down.

Table: Parameters of vca902

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `in2`, `cv1` and `cv2`, and outputs `out` and `inverted`.

> **Note:** GAIN adds to the controls and starts at 0, so nothing is heard until a control is patched. RESPONSE goes from an even slope at 0 to a slow start at 1.

```spl alone
use "cabinet"
track.select t=2
let r = rack("OPEN AND SHUT")
let osc = vco921(r, "VCO", 1)
let env1 = envelope911(r, "ENV", 5, 200, 0.5, 200)
let amp1 = vca902(r, "VCA")
patch(osc.saw, amp1.in1)
patch(env1.out, amp1.cv1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "OPEN AND SHUT"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`amp`](lib-east.md#amp), [`envelope911`](lib-cabinet.md#envelope911).

## reverb905

```text
reverb905(r, name)
```

Adds a spring reverb. The module smears the sound as springs do, and the track gains a SPRING insert for the tail.

Table: Parameters of reverb905

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** The insert goes on the selected track at the moment the module is made. CHIRP is how much of the smear is mixed in, 0.5 at first.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SPRINGS")
let osc = vco921(r, "VCO", 1)
let rev = reverb905(r, "REVERB")
patch(osc.tri, rev.input)
patch(rev.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SPRINGS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 3 more changes
```

See also: [`mixer207`](lib-west200-shapers.md#mixer207), [`insert.add`](cmd-insert.md#insert-add).

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
