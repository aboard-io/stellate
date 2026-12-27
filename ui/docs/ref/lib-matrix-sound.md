# The matrix-sound library

<!-- reference -->

The matrix-sound library holds the modules of the matrix cabinet that make a sound and shape it: two oscillators, noise, two filters and a modulator.

```text
use "matrix-sound"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

`use "matrix-systems"` brings this library with the others, and the examples here do that.

Table: Functions of matrix-sound

| Function | What it does |
| --- | --- |
| [`osc1004`](#osc1004) | The 1004: one oscillator, five waves at once, and a mix of them made in the module, each level from full to full upside down. |
| [`osc1023`](#osc1023) | The 1023: two oscillators on one panel, plain ones, with no pulse to move. |
| [`noise1016`](#noise1016) | The 1016: two noises that share nothing, white and pink from each, and two slow random controls that wander (SPEED how fast). |
| [`filtamp1006`](#filtamp1006) | The 1006: a mixer of two, the four-pole ladder and an amplifier, a voice's end on one panel. |
| [`filter1047`](#filter1047) | The 1047: one resonant filter with its low, band, high and notch out at once. |
| [`modamp1005`](#modamp1005) | The 1005: a balanced modulator and an amplifier. |

## osc1004

```text
osc1004(r, name, tune)
```

Adds the module 1004 OSCILLATOR. The 1004: one oscillator, five waves at once, and a mix of them made in the module, each level from full to full upside down. TUNE is times the key; KEYS off runs it at RATE cycles a second instead, slow enough to move a filter. In: FM 1, FM 2 (octaves, an amount each), PWM, SYNC. Out: SINE, TRI, SQUARE, SAW, PULSE, MIX, each above and below.

Table: Parameters of osc1004

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Where TUNE stands at first, times the key. |

Returns: a map of its jacks.

Table: Jacks of osc1004

| In the map | On the panel | Direction |
| --- | --- | --- |
| `fm1` | FM 1 | In, on the lines for control |
| `fm2` | FM 2 | In, on the lines for control |
| `pwm` | PWM | In, on the lines for control |
| `sync` | SYNC | In, on both sets of lines |
| `sine` | SINE | Out, on both sets of lines |
| `tri` | TRI | Out, on both sets of lines |
| `square` | SQUARE | Out, on both sets of lines |
| `saw` | SAW | Out, on both sets of lines |
| `pulse` | PULSE | Out, on both sets of lines |
| `mix` | MIX | Out, on both sets of lines |

Table: Knobs of osc1004

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.03 to 100 | 5 | 0.03 to 100 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| FINE | `fine` `v` | -1 to 1 | 0 | -12 to 12 st |
| FM 1 AMT | `f1` `amt` | 0 to 4 | 0.1 | 0 to 4 oct |
| FM 2 AMT | `f2` `amt` | 0 to 4 | 1 | 0 to 4 oct |
| WIDTH | `w` `v` | 0 to 1 | 0.25 | 0 to 100 % |
| PWM AMT | `wg` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| SINE LVL | `m0` `amt` | -1 to 1 | 0 | -100 to 100 % |
| TRI LVL | `m1` `amt` | -1 to 1 | 0 | -100 to 100 % |
| SQUARE LVL | `m2` `amt` | -1 to 1 | 0 | -100 to 100 % |
| SAW LVL | `m3` `amt` | -1 to 1 | 0.7 | -100 to 100 % |
| PULSE LVL | `m4` `amt` | -1 to 1 | 0 | -100 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let way = output(r, "OUTPUT")
sound(1, [osc.pulse, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 3 more changes
```

## osc1023

```text
osc1023(r, name, tune1, tune2)
```

Adds the module 1023 TWO OSC. The 1023: two oscillators on one panel, plain ones, with no pulse to move. Each has a frequency input of octaves, and saw, square, triangle and sine out; MIX is the two saws together. TUNE is times the key; KEYS off, RATE Hz.

Table: Parameters of osc1023

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune1` | number | Where TUNE 1 stands at first, times the key. |
| `tune2` | number | Where TUNE 2 stands at first, times the key. |

Returns: a map of its jacks.

Table: Jacks of osc1023

| In the map | On the panel | Direction |
| --- | --- | --- |
| `fm1` | FM 1 | In, on the lines for control |
| `saw1` | SAW 1 | Out, on both sets of lines |
| `square1` | SQUARE 1 | Out, on both sets of lines |
| `tri1` | TRI 1 | Out, on both sets of lines |
| `sine1` | SINE 1 | Out, on both sets of lines |
| `fm2` | FM 2 | In, on the lines for control |
| `saw2` | SAW 2 | Out, on both sets of lines |
| `square2` | SQUARE 2 | Out, on both sets of lines |
| `tri2` | TRI 2 | Out, on both sets of lines |
| `sine2` | SINE 2 | Out, on both sets of lines |
| `mix` | MIX | Out, on both sets of lines |

Table: Knobs of osc1023

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE 1 | `atune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE 1 | `arate` `hz` | 0.03 to 100 | 5 | 0.03 to 100 Hz |
| KEYS 1 | `akeys` `v` | 0 to 1 | 1 | OFF, ON |
| FM AMT 1 | `af` `amt` | 0 to 4 | 0.1 | 0 to 4 oct |
| TUNE 2 | `btune` `v` | 0.0625 to 16 | 1.005 | 0.0625 to 16 x |
| RATE 2 | `brate` `hz` | 0.03 to 100 | 4 | 0.03 to 100 Hz |
| KEYS 2 | `bkeys` `v` | 0 to 1 | 1 | OFF, ON |
| FM AMT 2 | `bf` `amt` | 0 to 4 | 0.1 | 0 to 4 oct |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let pair = osc1023(r, "PAIR", 1, 1.005)
let way = output(r, "OUTPUT")
sound(1, [pair.mix, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 3 more changes
```

## noise1016

```text
noise1016(r, name)
```

Adds the module 1016 NOISE. The 1016: two noises that share nothing, white and pink from each, and two slow random controls that wander (SPEED how fast). Out: WHITE 1, PINK 1, WHITE 2, PINK 2, SLOW 1, SLOW 2.

Table: Parameters of noise1016

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of noise1016

| In the map | On the panel | Direction |
| --- | --- | --- |
| `white1` | WHITE 1 | Out, on both sets of lines |
| `pink1` | PINK 1 | Out, on both sets of lines |
| `slow1` | SLOW 1 | Out, on the lines for control |
| `white2` | WHITE 2 | Out, on both sets of lines |
| `pink2` | PINK 2 | Out, on both sets of lines |
| `slow2` | SLOW 2 | Out, on the lines for control |

Table: Knobs of noise1016

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 | `aw` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| SPEED 1 | `aslow` `rate` | 0.02 to 10 | 0.6 | 0.02 to 10 Hz |
| LEVEL 2 | `bw` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| SPEED 2 | `bslow` `rate` | 0.02 to 10 | 1.1 | 0.02 to 10 Hz |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let n = noise1016(r, "NOISE")
let way = output(r, "OUTPUT")
sound(1, [n.pink1, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 3 more changes
```

## filtamp1006

```text
filtamp1006(r, name)
```

Adds the module 1006 FILTAMP. The 1006: a mixer of two, the four-pole ladder and an amplifier, a voice's end on one panel. CUTOFF is a harmonic of the note; F CV 1 and F CV 2 open it by octaves. RES past 1 and it sings. The amplifier opens by GAIN and by A CV 1 times A CV 2 (2 is full until something stands on its line). Out: FILTER, before the amplifier, and AMP.

Table: Parameters of filtamp1006

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of filtamp1006

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In, on the lines for sound |
| `in2` | IN 2 | In, on the lines for sound |
| `fcv1` | F CV 1 | In, on the lines for control |
| `fcv2` | F CV 2 | In, on the lines for control |
| `acv1` | A CV 1 | In, on both sets of lines |
| `acv2` | A CV 2 | In, on both sets of lines |
| `filter` | FILTER | Out, on both sets of lines |
| `amp` | AMP | Out, on the lines for sound |

Table: Knobs of filtamp1006

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| IN 1 | `i1` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| IN 2 | `i2` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| CUTOFF | `cut` `v` | 0.1 to 60 | 3 | 0.1 to 60 x |
| F CV 1 AMT | `fa1` `b` | -8 to 8 | 4 | -8 to 8 oct |
| F CV 2 AMT | `fa2` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `ladder` `res` | 0 to 1.2 | 0.3 | 0 to 120 % |
| DRIVE | `ladder` `drive` | 0.1 to 8 | 1.4 | 0.1 to 8 x |
| GAIN | `gain` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## filter1047

```text
filter1047(r, name)
```

Adds the module 1047 FILTER. The 1047: one resonant filter with its low, band, high and notch out at once. Its resonance goes on until it rings like a struck bar. FREQ is a harmonic of the note. F CV 1 and 2 move it by octaves, and RES CV moves its ring. PING knocks it with a gate. In: IN 1, IN 2.

Table: Parameters of filter1047

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of filter1047

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In, on the lines for sound |
| `in2` | IN 2 | In, on the lines for sound |
| `ping` | PING | In, on the lines for control |
| `fcv1` | F CV 1 | In, on the lines for control |
| `fcv2` | F CV 2 | In, on the lines for control |
| `rescv` | RES CV | In, on the lines for control |
| `low` | LOW | Out, on both sets of lines |
| `band` | BAND | Out, on both sets of lines |
| `high` | HIGH | Out, on both sets of lines |
| `notch` | NOTCH | Out, on both sets of lines |

Table: Knobs of filter1047

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| IN 1 | `i1` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| IN 2 | `i2` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| PING | `knock` `amt` | 0 to 8 | 2 | 0 to 800 % |
| FREQ | `freq` `v` | 0.1 to 60 | 4 | 0.1 to 60 x |
| F CV 1 AMT | `fa1` `b` | -8 to 8 | 3 | -8 to 8 oct |
| F CV 2 AMT | `fa2` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `res` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| RES CV AMT | `ra` `b` | 0 to 1 | 0.4 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let f = filter1047(r, "FILTER")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.band, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## modamp1005

```text
modamp1005(r, name)
```

Adds the module 1005 MODAMP. The 1005: a balanced modulator and an amplifier. A times B, with neither of them left over, is RING. The amplifier passes A or the ring, as MODULATE stands from 0 to 100, opened by GAIN and CV 1 times CV 2 (2 full until used). Out: RING, AMP.

Table: Parameters of modamp1005

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of modamp1005

| In the map | On the panel | Direction |
| --- | --- | --- |
| `a` | A | In, on the lines for sound |
| `b` | B | In, on the lines for sound |
| `cv1` | CV 1 | In, on both sets of lines |
| `cv2` | CV 2 | In, on both sets of lines |
| `ring` | RING | Out, on both sets of lines |
| `amp` | AMP | Out, on both sets of lines |

Table: Knobs of modamp1005

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| A | `a` `amt` | 0 to 1 | 1 | 0 to 100 % |
| B | `b` `amt` | 0 to 1 | 1 | 0 to 100 % |
| MODULATE | `pick` `x` | 0 to 1 | 1 | 0 to 100 % |
| GAIN | `gain` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let osc2 = osc1004(r, "OSC 2", 1.4)
let x = modamp1005(r, "MODAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.sine, x.a])
sound(2, [osc2.sine, x.b])
sound(3, [x.ring, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 3 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
