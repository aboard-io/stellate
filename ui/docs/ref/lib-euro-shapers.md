# The euro-shapers library

<!-- reference -->

The euro-shapers library holds what a sound in a case goes through: filters, amplifiers, mixers, distortion, modulation, and the way out.

```text
use "euro-shapers"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-shapers

| Function | What it does |
| --- | --- |
| [`ladder`](#ladder) | The four-pole ladder. |
| [`statefilter`](#statefilter) | One cutoff, three filters at it: LOW, BAND and HIGH out at once, 12 dB an octave. |
| [`diodefilter`](#diodefilter) | The diode ladder, the rubbery one. |
| [`lowpassgate`](#lowpassgate) | Two gates that open a filter and a level together and let go slowly, as a lamp cools: wood, water, plucked strings. |
| [`amplifiers`](#amplifiers) | Two amplifiers. |
| [`wavefolder`](#wavefolder) | The wavefolder: past the top the wave turns back, and again. |
| [`ring`](#ring) | Two signals multiplied. |
| [`mixer4`](#mixer4) | Four in, each a slider, and MASTER. |
| [`stereomixer`](#stereomixer) | Four sounds, each with a LEVEL and a PAN, and one MASTER. |
| [`driver`](#driver) | Pushed into a soft clip, then its highs taken down by TONE. |
| [`crusher`](#crusher) | Fewer samples and coarser ones: the sound caught RATE times a second and held, and rounded to BITS. |
| [`phaser`](#phaser) | Four to twelve all-pass stages swept together by a slow sine: notches that move. |
| [`threebands`](#threebands) | LOW, MID and HIGH, each from nothing to twice as loud, split at 250 Hz and 2.5 kHz. |
| [`echo`](#echo) | An echo. |
| [`springs`](#springs) | A spring tank. |
| [`scope`](#scope) | Draws what is at IN, as this patch plays it when a key is struck. |
| [`output2`](#output2) | The way out of the case, to the track, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. |
| [`auxout`](#auxout) | Four more ways out of the case, 1 to 4, each in stereo with a LEVEL. |

## ladder

```text
ladder(r, name)
```

Adds the module LADDER. The four-pole ladder. CUTOFF is times the key; CV 1 and CV 2 move it in octaves. RES sings on its own past 100.

Table: Parameters of ladder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of ladder

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` | CV 1 | In |
| `cv2` | CV 2 | In |
| `out` | OUT | Out |

Table: Knobs of ladder

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CUTOFF | `cut` `v` | 0.1 to 60 | 4 | 0.1 to 60 x |
| CV 1 AMT | `c1a` `b` | -8 to 8 | 3 | -8 to 8 oct |
| CV 2 AMT | `c2a` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `f` `res` | 0 to 1.2 | 0.3 | 0 to 120 % |
| DRIVE | `f` `drive` | 0.1 to 8 | 1.4 | 0.1 to 8 x |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = ladder(r, "LADDER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## statefilter

```text
statefilter(r, name)
```

Adds the module STATE FILTER. One cutoff, three filters at it: LOW, BAND and HIGH out at once, 12 dB an octave.

Table: Parameters of statefilter

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of statefilter

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` | CV 1 | In |
| `cv2` | CV 2 | In |
| `low` | LOW | Out |
| `band` | BAND | Out |
| `high` | HIGH | Out |

Table: Knobs of statefilter

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CUTOFF | `cut` `v` | 0.1 to 60 | 6 | 0.1 to 60 x |
| CV 1 AMT | `c1a` `b` | -8 to 8 | 3 | -8 to 8 oct |
| CV 2 AMT | `c2a` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `res` `v` | 0 to 1 | 0.3 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = statefilter(r, "STATE FILTER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.low, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## diodefilter

```text
diodefilter(r, name)
```

Adds the module DIODE FILTER. The diode ladder, the rubbery one. THIN takes the bass out as RES comes up; ACCENT opens it and turns it up together.

Table: Parameters of diodefilter

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of diodefilter

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` | CV 1 | In |
| `cv2` | CV 2 | In |
| `accent` | ACCENT | In |
| `out` | OUT | Out |

Table: Knobs of diodefilter

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CUTOFF | `cut` `v` | 0.1 to 60 | 3 | 0.1 to 60 x |
| CV 1 AMT | `c1a` `b` | -8 to 8 | 3 | -8 to 8 oct |
| CV 2 AMT | `c2a` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `f` `res` | 0 to 1 | 0.6 | 0 to 100 % |
| DRIVE | `f` `drive` | 0.1 to 8 | 1.5 | 0.1 to 8 x |
| THIN | `f` `thin` | 0 to 1 | 0.3 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = diodefilter(r, "DIODE FILTER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## lowpassgate

```text
lowpassgate(r, name)
```

Adds the module LOW PASS GATE. Two gates that open a filter and a level together and let go slowly, as a lamp cools: wood, water, plucked strings. A short trigger at CV is enough. FALL is how long the lamp takes.

Table: Parameters of lowpassgate

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of lowpassgate

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `cv1` | CV 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `cv2` | CV 2 | In |
| `out2` | OUT 2 | Out |

Table: Knobs of lowpassgate

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| OPEN 1 | `c1` `amt` | -1 to 1 | 1 | -100 to 100 % |
| MODE 1 | `g1` `mode` | 0 to 2 | 0 | 0 BOTH, 1 LEVEL, 2 TONE |
| FALL 1 | `g1` `fall` | 5 to 5000 | 300 | 5 to 5000 ms |
| OPEN 2 | `c2` `amt` | -1 to 1 | 1 | -100 to 100 % |
| MODE 2 | `g2` `mode` | 0 to 2 | 0 | 0 BOTH, 1 LEVEL, 2 TONE |
| FALL 2 | `g2` `fall` | 5 to 5000 | 300 | 5 to 5000 ms |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let c = clocks(r, "CLOCK")
let osc = oscillator(r, "OSC", 1)
let g = lowpassgate(r, "GATE")
let way = output2(r, "OUTPUT")
cords([[osc.saw, g.in1], [c.clock, g.cv1], [g.out1, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## amplifiers

```text
amplifiers(r, name)
```

Adds the module VCA. Two amplifiers. CV turns each up, by CV AMT; BIAS holds it open. SUM is the two together.

Table: Parameters of amplifiers

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of amplifiers

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `cv1` | CV 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `cv2` | CV 2 | In |
| `out2` | OUT 2 | Out |
| `sum` | SUM | Out |

Table: Knobs of amplifiers

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BIAS 1 | `b1` `v` | 0 to 1 | 0 | 0 to 100 % |
| CV AMT 1 | `c1` `amt` | -1 to 1 | 1 | -100 to 100 % |
| BIAS 2 | `b2` `v` | 0 to 1 | 0 | 0 to 100 % |
| CV AMT 2 | `c2` `amt` | -1 to 1 | 1 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let k = keyed(r, "KEYS")
let e = envelope(r, "ENV")
let osc = oscillator(r, "OSC", 1)
let v = amplifiers(r, "VCA")
let way = output2(r, "OUTPUT")
cords([[osc.saw, v.in1], [e.out, v.cv1], [v.out1, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## wavefolder

```text
wavefolder(r, name)
```

Adds the module FOLDER. The wavefolder: past the top the wave turns back, and again. LEAN folds one side sooner. CV adds folds.

Table: Parameters of wavefolder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of wavefolder

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv` | CV | In |
| `out` | OUT | Out |

Table: Knobs of wavefolder

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| FOLD | `fold` `v` | 0 to 12 | 1.5 | 0 to 12 x |
| LEAN | `lean` `v` | -1 to 1 | 0 | -100 to 100 % |
| CV AMT | `cv` `amt` | -1 to 1 | 0.5 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = wavefolder(r, "FOLDER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## ring

```text
ring(r, name)
```

Adds the module RING. Two signals multiplied. CARRIER lets A through beside them.

Table: Parameters of ring

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of ring

| In the map | On the panel | Direction |
| --- | --- | --- |
| `a` | A | In |
| `b` | B | In |
| `out` | OUT | Out |

Table: Knobs of ring

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CARRIER | `c` `amt` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let osc2 = oscillator(r, "OSC 2", 1.4)
let x = ring(r, "RING")
let way = output2(r, "OUTPUT")
cords([[osc.sine, x.a], [osc2.sine, x.b], [x.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## mixer4

```text
mixer4(r, name)
```

Adds the module MIXER. Four in, each a slider, and MASTER. Sounds or voltages.

Table: Parameters of mixer4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of mixer4

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` to `in4` | IN 1 to IN 4 | In |
| `out` | OUT | Out |

Table: Knobs of mixer4

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 to LEVEL 4 | `g1` `amt` to `g4` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| MASTER | `o` `amt` | 0 to 2 | 1 | 0 to 200 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let low = oscillator(r, "LOW OSC", 0.5)
let x = mixer4(r, "MIXER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, x.in1], [low.pulse, x.in2], [x.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## stereomixer

```text
stereomixer(r, name)
```

Adds the module STEREO MIX. Four sounds, each with a LEVEL and a PAN, and one MASTER. A cord in PAN CV moves a sound from where its PAN stands: 1 is from the middle to the right, -1 to the left. Out: LEFT and RIGHT, for the OUTPUT's IN 1 and IN 2 or anywhere else.

Table: Parameters of stereomixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of stereomixer

| In the map | On the panel | Direction |
| --- | --- | --- |
| `left` | LEFT | Out |
| `right` | RIGHT | Out |
| `in1` | IN 1 | In |
| `pan1` | PAN CV 1 | In |
| `in2` | IN 2 | In |
| `pan2` | PAN CV 2 | In |
| `in3` | IN 3 | In |
| `pan3` | PAN CV 3 | In |
| `in4` | IN 4 | In |
| `pan4` | PAN CV 4 | In |

Table: Knobs of stereomixer

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 | `g1` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| PAN 1 | `p1` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 2 | `g2` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| PAN 2 | `p2` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 3 | `g3` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| PAN 3 | `p3` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 4 | `g4` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| PAN 4 | `p4` `pan` | -1 to 1 | 0 | -100 to 100 % |
| MASTER | `all` `v` | 0 to 2 | 1 | 0 to 200 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let high = oscillator(r, "HIGH OSC", 1.5)
let x = stereomixer(r, "MIXER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, x.in1], [high.saw, x.in2], [x.left, way.in1], [x.right, way.in2]])
turn("MIXER", "p1", "pan", -0.7)
turn("MIXER", "p2", "pan", 0.7)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## driver

```text
driver(r, name)
```

Adds the module DRIVE. Pushed into a soft clip, then its highs taken down by TONE. BLEND keeps some of it clean.

Table: Parameters of driver

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of driver

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |

Table: Knobs of driver

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DRIVE | `d` `drive` | 0.5 to 60 | 4 | 0.5 to 60 x |
| TONE | `hz` `hz` | 200 to 16000 | 5000 | 200 to 16000 Hz |
| BLEND | `mix` `x` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = driver(r, "DRIVE")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## crusher

```text
crusher(r, name)
```

Adds the module CRUSHER. Fewer samples and coarser ones: the sound caught RATE times a second and held, and rounded to BITS. CV moves the rate in octaves; BITS CV takes away or adds eight.

Table: Parameters of crusher

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of crusher

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `ratecv` | RATE CV | In |
| `bitscv` | BITS CV | In |
| `out` | OUT | Out |

Table: Knobs of crusher

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 100 to 16000 | 6000 | 100 to 16000 Hz |
| BITS | `bits` `v` | 1 to 16 | 16 | 1 to 16 |
| BLEND | `mix` `x` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = crusher(r, "CRUSHER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## phaser

```text
phaser(r, name)
```

Adds the module PHASER. Four to twelve all-pass stages swept together by a slow sine: notches that move. FREQ is the middle of the sweep, DEPTH its reach in octaves; CV moves it too. FEEDBACK makes the notches ring, below nothing the other ones. SPREAD parts the stages.

Table: Parameters of phaser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of phaser

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv` | CV | In |
| `fbcv` | FB CV | In |
| `wet` | WET | Out |
| `out` | OUT | Out |

Table: Knobs of phaser

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| FREQ | `hz` `hz` | 60 to 8000 | 700 | 60 to 8000 Hz |
| RATE | `rate` `hz` | 0.02 to 10 | 0.3 | 0.02 to 10 Hz |
| DEPTH | `dep` `b` | 0 to 4 | 1.5 | 0 to 4 oct |
| CV AMT | `cva` `b` | -8 to 8 | 1 | -8 to 8 oct |
| FEEDBACK | `fb` `v` | -0.98 to 0.98 | 0.3 | -98 to 98 % |
| FB AMT | `fc` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| STAGES | `p` `stages` | 0 to 3 | 1 | 0 4, 1 6, 2 8, 3 12 |
| SPREAD | `p` `spread` | 0 to 3 | 0 | 0 to 3 oct |
| BLEND | `mix` `x` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = phaser(r, "PHASER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## threebands

```text
threebands(r, name)
```

Adds the module THREE BANDS. LOW, MID and HIGH, each from nothing to twice as loud, split at 250 Hz and 2.5 kHz.

Table: Parameters of threebands

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of threebands

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |

Table: Knobs of threebands

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LOW | `low` `amt` | 0 to 2 | 1 | 0 to 200 % |
| MID | `mid` `amt` | 0 to 2 | 1 | 0 to 200 % |
| HIGH | `high` `amt` | 0 to 2 | 1 | 0 to 200 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = threebands(r, "THREE BANDS")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## echo

```text
echo(r, name)
```

Adds the module ECHO. An echo. The repeats are the Studio's BBD insert, which goes on the rack's track after OUTPUT when this is added. Set the time and the feedback on that insert. TONE darkens what goes to it, and SEND turns it up.

Table: Parameters of echo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of echo

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |

Table: Knobs of echo

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TONE | `f` `ms` | 0.02 to 2 | 0.1 | 0.02 to 2 |
| SEND | `g` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = echo(r, "ECHO")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## springs

```text
springs(r, name)
```

Adds the module SPRINGS. A spring tank. The tail is the machine's SPRING insert, put on the rack's track after OUTPUT when this is added; here are the springs' chirp and its amount.

Table: Parameters of springs

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of springs

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |

Table: Knobs of springs

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CHIRP | `mix` `x` | 0 to 1 | 0.4 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = springs(r, "SPRINGS")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## scope

```text
scope(r, name)
```

Adds the module SCOPE. Draws what is at IN, as this patch plays it when a key is struck. TIME is how much of it. THRU passes it on.

Table: Parameters of scope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of scope

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `thru` | THRU | Out |

Table: Knobs of scope

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TIME | `time` `v` | 2 to 1000 | 20 | 2 to 1000 ms |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let s = scope(r, "SCOPE")
let way = output2(r, "OUTPUT")
cords([[osc.tri, s.input], [s.thru, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## output2

```text
output2(r, name)
```

Adds the module OUTPUT. The way out of the case, to the track, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. With a cord in one of them only, it is heard in the middle. DRIVE rounds the top off. LEFT and RIGHT are what goes to the track. One case has one.

Table: Parameters of output2

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of output2

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `in2` | IN 2 | In |
| `left` | LEFT | Out |
| `right` | RIGHT | Out |

Table: Knobs of output2

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 | `i` `amt1` | 0 to 1 | 0.7 | 0 to 100 % |
| LEVEL 2 | `i` `amt2` | 0 to 1 | 0.7 | 0 to 100 % |
| PAN 1 | `p1` `pan` | -1 to 1 | -1 | -100 to 100 % |
| PAN 2 | `p2` `pan` | -1 to 1 | 1 | -100 to 100 % |
| DRIVE | `drive` `v` | 0.5 to 8 | 1 | 0.5 to 8 x |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
patch(osc.saw, way.in1)
turn("OUTPUT", "drive", "v", 3)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## auxout

```text
auxout(r, name)
```

Adds the module AUX OUT. Four more ways out of the case, 1 to 4, each in stereo with a LEVEL. The bar above the rack sends each to a mixer group of its own; until then it is heard with OUTPUT. With a cord in L or R only, it is heard in the middle.

Table: Parameters of auxout

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of auxout

| In the map | On the panel | Direction |
| --- | --- | --- |
| `l1` | 1 L | In |
| `r1` | 1 R | In |
| `l2` | 2 L | In |
| `r2` | 2 R | In |
| `l3` | 3 L | In |
| `r3` | 3 R | In |
| `l4` | 4 L | In |
| `r4` | 4 R | In |

Table: Knobs of auxout

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 to LEVEL 4 | `o1` `amt` to `o4` `amt` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let k = keyed(r, "KEYS")
let d = kick(r, "KICK")
let h = hats(r, "HATS")
let out = auxout(r, "AUX OUT")
patch(k.gate, d.trig)
patch(k.gate, h.shut)
patch(d.out, out.l1)
patch(h.out, out.l2)
play(r, 300)
group.add
track.auxOut track=2 output=1 value=1
```

```result
song.tracks[2].auxOut: added [0,1,0,0]
```

See also: [`track.auxOut`](cmd-track.md#track-auxout), [Modular racks](../racks.md).

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
