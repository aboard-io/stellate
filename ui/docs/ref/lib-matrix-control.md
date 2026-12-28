# The matrix-control library

<!-- reference -->

The matrix-control library holds the modules of the matrix cabinet that move the others, and its keyboard, its mixer and its way out.

```text
use "matrix-control"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

`use "matrix-systems"` brings this library with the others, and the examples here do that.

Table: Functions of matrix-control

| Function | What it does |
| --- | --- |
| [`envelopes1003`](#envelopes1003) | The 1003: two envelopes, each with its attack, decay, sustain and release. |
| [`envelopes1033`](#envelopes1033) | The 1033: the 1003 with a wait before each envelope starts, DELAY 1 and DELAY 2 (a key let go sooner starts none). |
| [`envelopes1046`](#envelopes1046) | The 1046: four envelopes on one panel, the last two with a wait before they start. |
| [`envelopes`](#envelopes) | Makes a module with as many envelopes as you ask for. |
| [`shape`](#shape) | Sets the four stages of one envelope at once. |
| [`hold1036`](#hold1036) | The 1036: two sample and holds. |
| [`sequencer1027`](#sequencer1027) | The 1027: ten steps, with three rows of a knob each. |
| [`steps`](#steps) | Sets one row of a `sequencer1027` from a list, and plays as many steps as the list has. |
| [`mixsequencer1050`](#mixsequencer1050) | The 1050: eight inputs in two mixers of four, and a sequencer that opens one input at a time. |
| [`voice1045`](#voice1045) | The 1045: a whole voice behind one panel. |
| [`keyboard`](#keyboard) | The keyboard's own jacks. |
| [`stereomix`](#stereomix) | Four sounds, each with a LEVEL and a PAN from left (-100) to right (100), as loud all the way across, and one MASTER. |
| [`output`](#output) | The way out, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each, and a soft ceiling. |

## envelopes1003

```text
envelopes1003(r, name)
```

Adds the module 1003 ENVELOPES. The 1003: two envelopes, each with its attack, decay, sustain and release. The key fires both until something stands at GATE 1 or GATE 2. Out: ENV 1, ENV 2.

Table: Parameters of envelopes1003

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of envelopes1003

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate1` | GATE 1 | In, on the lines for control |
| `env1` | ENV 1 | Out, on both sets of lines |
| `gate2` | GATE 2 | In, on the lines for control |
| `env2` | ENV 2 | Out, on both sets of lines |

Table: Knobs of envelopes1003

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| ATTACK 1 | `e1a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY 1 | `e1d` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| SUSTAIN 1 | `e1s` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| RELEASE 1 | `e1r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| ATTACK 2 | `e2a` `v` | 1 to 10000 | 2 | 1 to 10000 ms |
| DECAY 2 | `e2d` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| SUSTAIN 2 | `e2s` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| RELEASE 2 | `e2r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let e = envelopes1003(r, "ENVELOPES")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.amp, way.in1])
control(1, [e.env1, f.acv1])
control(2, [e.env2, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## envelopes1033

```text
envelopes1033(r, name)
```

Adds the module 1033 DELAYED. The 1033: the 1003 with a wait before each envelope starts, DELAY 1 and DELAY 2 (a key let go sooner starts none).

Table: Parameters of envelopes1033

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of envelopes1033

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate1` | GATE 1 | In, on the lines for control |
| `env1` | ENV 1 | Out, on both sets of lines |
| `gate2` | GATE 2 | In, on the lines for control |
| `env2` | ENV 2 | Out, on both sets of lines |

Table: Knobs of envelopes1033

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DELAY 1 | `w1` `up` | 0.001 to 10 | 0.2 | 1 to 10000 ms |
| ATTACK 1 | `e1a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY 1 | `e1d` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| SUSTAIN 1 | `e1s` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| RELEASE 1 | `e1r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| DELAY 2 | `w2` `up` | 0.001 to 10 | 0.2 | 1 to 10000 ms |
| ATTACK 2 | `e2a` `v` | 1 to 10000 | 2 | 1 to 10000 ms |
| DECAY 2 | `e2d` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| SUSTAIN 2 | `e2s` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| RELEASE 2 | `e2r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let e = envelopes1033(r, "DELAYED")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
control(1, [e.env1, f.fcv1])
set("delayed.w1", "up", 0.3)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## envelopes1046

```text
envelopes1046(r, name)
```

Adds the module 1046 FOUR ENVS. The 1046: four envelopes on one panel, the last two with a wait before they start.

Table: Parameters of envelopes1046

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of envelopes1046

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate1` | GATE 1 | In, on the lines for control |
| `env1` | ENV 1 | Out, on both sets of lines |
| `gate2` | GATE 2 | In, on the lines for control |
| `env2` | ENV 2 | Out, on both sets of lines |
| `gate3` | GATE 3 | In, on the lines for control |
| `env3` | ENV 3 | Out, on both sets of lines |
| `gate4` | GATE 4 | In, on the lines for control |
| `env4` | ENV 4 | Out, on both sets of lines |

Table: Knobs of envelopes1046

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| ATTACK 1 | `e1a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY 1 | `e1d` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| SUSTAIN 1 | `e1s` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| RELEASE 1 | `e1r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| ATTACK 2 | `e2a` `v` | 1 to 10000 | 2 | 1 to 10000 ms |
| DECAY 2 | `e2d` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| SUSTAIN 2 | `e2s` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| RELEASE 2 | `e2r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| DELAY 3 | `w3` `up` | 0.001 to 10 | 0.2 | 1 to 10000 ms |
| ATTACK 3 | `e3a` `v` | 1 to 10000 | 300 | 1 to 10000 ms |
| DECAY 3 | `e3d` `v` | 1 to 10000 | 800 | 1 to 10000 ms |
| SUSTAIN 3 | `e3s` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| RELEASE 3 | `e3r` `v` | 1 to 10000 | 600 | 1 to 10000 ms |
| DELAY 4 | `w4` `up` | 0.001 to 10 | 0.2 | 1 to 10000 ms |
| ATTACK 4 | `e4a` `v` | 1 to 10000 | 2 | 1 to 10000 ms |
| DECAY 4 | `e4d` `v` | 1 to 10000 | 120 | 1 to 10000 ms |
| SUSTAIN 4 | `e4s` `v` | 0 to 1 | 0 | 0 to 100 % |
| RELEASE 4 | `e4r` `v` | 1 to 10000 | 120 | 1 to 10000 ms |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let e = envelopes1046(r, "FOUR ENVS")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.amp, way.in1])
control(1, [e.env1, f.acv1])
control(2, [e.env3, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## envelopes

```text
envelopes(r, name, many, late)
```

Makes a module with as many envelopes as you ask for. `envelopes1003`, `envelopes1033` and `envelopes1046` are made with it.

Table: Parameters of envelopes

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `many` | whole number | How many envelopes, 1 to 4. |
| `late` | whole number | How many of them, counted from the last, wait before they start. |

Returns: (map) The jacks `gate1`, `env1` and so on.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let e = envelopes(r, "THREE", 3, 1)
say keys(e)
```

```result
["gate1", "env1", "gate2", "env2", "gate3", "env3"]
```

See also: [`envelopes1046`](lib-matrix-control.md#envelopes1046), [`shape`](lib-matrix-control.md#shape).

## shape

```text
shape(name, n, a, d, s, r)
```

Sets the four stages of one envelope at once.

Table: Parameters of shape

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate of the module. |
| `n` | whole number | Which envelope of the module, counted from 1. |
| `a` | number | The attack, in milliseconds. |
| `d` | number | The decay, in milliseconds. |
| `s` | number | The sustain level, 0 to 1. |
| `r` | number | The release, in milliseconds. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let e = envelopes1003(r, "ENVELOPES")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.amp, way.in1])
control(1, [e.env1, f.acv1])
shape("ENVELOPES", 1, 2, 160, 0, 100)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`envelopes1003`](lib-matrix-control.md#envelopes1003).

## hold1036

```text
hold1036(r, name)
```

Adds the module 1036 SAMPLE HOLD. The 1036: two sample and holds. Each has its own noise to catch and its own clock, until a cord goes to its SIGNAL or TRIG. RATE is catches a second, and RATE CV moves it in octaves. LAG slides from one to the next. Out: HOLD 1, HOLD 2, CLOCK 1, CLOCK 2.

Table: Parameters of hold1036

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of hold1036

| In the map | On the panel | Direction |
| --- | --- | --- |
| `signal1` | SIGNAL 1 | In, on both sets of lines |
| `trig1` | TRIG 1 | In, on the lines for control |
| `ratecv1` | RATE CV 1 | In, on the lines for control |
| `hold1` | HOLD 1 | Out, on the lines for control |
| `clock1` | CLOCK 1 | Out, on the lines for control |
| `signal2` | SIGNAL 2 | In, on both sets of lines |
| `trig2` | TRIG 2 | In, on the lines for control |
| `ratecv2` | RATE CV 2 | In, on the lines for control |
| `hold2` | HOLD 2 | Out, on the lines for control |
| `clock2` | CLOCK 2 | Out, on the lines for control |

Table: Knobs of hold1036

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE 1 | `ahz` `hz` | 0.03 to 100 | 6 | 0.03 to 100 Hz |
| LAG 1 | `alag` `ms` | 0.1 to 1000 | 0.5 | 0.1 to 1000 ms |
| LEVEL 1 | `aout` `amt` | 0 to 1 | 1 | 0 to 100 % |
| RATE 2 | `bhz` `hz` | 0.03 to 100 | 3 | 0.03 to 100 Hz |
| LAG 2 | `blag` `ms` | 0.1 to 1000 | 0.5 | 0.1 to 1000 ms |
| LEVEL 2 | `bout` `amt` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let h = hold1036(r, "HOLD")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
control(1, [h.hold1, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## sequencer1027

```text
sequencer1027(r, name, rate)
```

Adds the module 1027 SEQUENCER. The 1027: ten steps, with three rows of a knob each. A row sent to a pitch counts in octaves, so 0.25 is three semitones. RATE is steps a second. STEP moves it on from another clock when RUN is off. RESET goes back to step 1, and STEPS is how many it plays. Out: ROW A, ROW B, ROW C, CLOCK (a gate a step), and a gate while each step plays.

Table: Parameters of sequencer1027

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Where RATE stands at first, in steps for each second. |

Returns: a map of its jacks.

Table: Jacks of sequencer1027

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In, on the lines for control |
| `step` | STEP | In, on the lines for control |
| `reset` | RESET | In, on the lines for control |
| `clock` | CLOCK | Out, on the lines for control |
| `rowa` | ROW A | Out, on the lines for control |
| `rowb` | ROW B | Out, on the lines for control |
| `rowc` | ROW C | Out, on the lines for control |
| `gate1` to `gate10` | GATE 1 to GATE 10 | Out, on the lines for control |

Table: Knobs of sequencer1027

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.03 to 100 | 4 | 0.03 to 100 Hz |
| RUN | `run` `b` | 0 to 1 | 1 | OFF, ON |
| STEPS | `seq` `stages` | 1 to 10 | 10 | 1 to 10 |
| A1 to A10 | `a` `v1` to `a` `v10` | -2 to 2 | 0 | -24 to 24 st |
| B1 to B10 | `b` `v1` to `b` `v10` | -2 to 2 | 0 | -24 to 24 st |
| C1 to C10 | `c` `v1` to `c` `v10` | -2 to 2 | 0 | -24 to 24 st |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let s = sequencer1027(r, "SEQ", 6)
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
steps("SEQ", "a", [0, 0.25, 0.5, 1])
control(1, [s.rowa, osc.fm2])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## steps

```text
steps(name, l, values)
```

Sets one row of a `sequencer1027` from a list, and plays as many steps as the list has.

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate of the sequencer. |
| `l` | string | The row: "a", "b" or "c". |
| `values` | list of numbers | Up to 10 values. On a pitch they are octaves. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let s = sequencer1027(r, "SEQ", 8)
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
steps("SEQ", "b", [0, 1, 2, 1])
control(1, [s.rowb, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`sequencer1027`](lib-matrix-control.md#sequencer1027).

## mixsequencer1050

```text
mixsequencer1050(r, name, rate)
```

Adds the module 1050 MIXSEQ. The 1050: eight inputs in two mixers of four, and a sequencer that opens one input at a time. ON holds an input open whatever the sequencer does; ONE ROW runs the eight as one row instead of two of four side by side. RATE steps a second, or a gate at STEP with RUN off. In: CH 1 to CH 8, STEP, RESET. Out: MIX 1, MIX 2, BOTH, CLOCK.

Table: Parameters of mixsequencer1050

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Where RATE stands at first, in steps for each second. |

Returns: a map of its jacks.

Table: Jacks of mixsequencer1050

| In the map | On the panel | Direction |
| --- | --- | --- |
| `step` | STEP | In, on the lines for control |
| `reset` | RESET | In, on the lines for control |
| `clock` | CLOCK | Out, on the lines for control |
| `ch1` to `ch4` | CH 1 to CH 4 | In, on both sets of lines |
| `mix1` | MIX 1 | Out, on both sets of lines |
| `ch5` to `ch8` | CH 5 to CH 8 | In, on both sets of lines |
| `mix2` | MIX 2 | Out, on both sets of lines |
| `both` | BOTH | Out, on both sets of lines |

Table: Knobs of mixsequencer1050

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.03 to 100 | 4 | 0.03 to 100 Hz |
| RUN | `run` `b` | 0 to 1 | 1 | OFF, ON |
| ONE ROW | `one` `v` | 0 to 1 | 1 | OFF, ON |
| ON 1 | `open1` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 1 | `ch1` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 2 | `open2` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 2 | `ch2` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 3 | `open3` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 3 | `ch3` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 4 | `open4` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 4 | `ch4` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 5 | `open5` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 5 | `ch5` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 6 | `open6` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 6 | `ch6` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 7 | `open7` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 7 | `ch7` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| ON 8 | `open8` `b` | 0 to 1 | 0 | OFF, ON |
| LEVEL 8 | `ch8` `amt` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let x = mixsequencer1050(r, "MIXSEQ", 6)
let way = output(r, "OUTPUT")
sound(1, [osc.saw, x.ch1])
sound(2, [osc.tri, x.ch3])
sound(3, [x.mix1, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 4 more changes
```

## voice1045

```text
voice1045(r, name)
```

Adds the module 1045 VOICE. The 1045: a whole voice behind one panel. It has an oscillator with its saw and pulse mixed, a ladder filter, an amplifier and two envelopes. The first envelope is for the amplifier and the second for the cutoff. The key plays it until a cord goes to GATE. PITCH moves it in octaves, and F CV moves the cutoff. Out: VOICE, ENV 1, ENV 2.

Table: Parameters of voice1045

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of voice1045

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pitch` | PITCH | In, on the lines for control |
| `gate` | GATE | In, on the lines for control |
| `fcv` | F CV | In, on the lines for control |
| `voice` | VOICE | Out, on the lines for sound |
| `env1` | ENV 1 | Out, on the lines for control |
| `env2` | ENV 2 | Out, on the lines for control |

Table: Knobs of voice1045

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.03 to 100 | 5 | 0.03 to 100 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| WIDTH | `osc` `width` | 0 to 1 | 0.4 | 0 to 100 % |
| SAW PULSE | `mix` `x` | 0 to 1 | 0.3 | 0 to 100 % |
| ATTACK 1 | `e1a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY 1 | `e1d` `v` | 1 to 10000 | 500 | 1 to 10000 ms |
| SUSTAIN 1 | `e1s` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| RELEASE 1 | `e1r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| ATTACK 2 | `e2a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY 2 | `e2d` `v` | 1 to 10000 | 300 | 1 to 10000 ms |
| SUSTAIN 2 | `e2s` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| RELEASE 2 | `e2r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| CUTOFF | `cut` `v` | 0.1 to 60 | 2 | 0.1 to 60 x |
| ENV 2 AMT | `ea` `b` | -8 to 8 | 3 | -8 to 8 oct |
| F CV AMT | `fa` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `ladder` `res` | 0 to 1.2 | 0.35 | 0 to 120 % |
| LEVEL | `lvl` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let one = voice1045(r, "VOICE")
let way = output(r, "OUTPUT")
sound(1, [one.voice, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## keyboard

```text
keyboard(r, name)
```

Adds the module KEYBOARD. The keyboard's own jacks. The oscillators play the key already, so PITCH is TRANSPOSE alone, in octaves. GATE is held while the key is; VELOCITY how hard it was struck. KNOB 1 to KNOB 3 are the instrument's own knobs as controls.

Table: Parameters of keyboard

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of keyboard

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pitch` | PITCH | Out, on the lines for control |
| `gate` | GATE | Out, on the lines for control |
| `velocity` | VELOCITY | Out, on the lines for control |
| `knob1` to `knob3` | KNOB 1 to KNOB 3 | Out, on the lines for control |

Table: Knobs of keyboard

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TRANSPOSE | `pitch` `v` | -2 to 2 | 0 | -24 to 24 st |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let k = keyboard(r, "KEYBOARD")
let f = filtamp1006(r, "FILTAMP")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, f.in1])
sound(2, [f.filter, way.in1])
control(1, [k.velocity, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## stereomix

```text
stereomix(r, name)
```

Adds the module STEREO MIX. Four sounds, each with a LEVEL and a PAN from left (-100) to right (100), as loud all the way across, and one MASTER. PAN CV moves a sound from where its PAN stands: 1 takes it from the middle to the right, -1 to the left. Out: LEFT and RIGHT, for the OUTPUT's IN 1 and IN 2 or anywhere else a sound goes.

Table: Parameters of stereomix

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of stereomix

| In the map | On the panel | Direction |
| --- | --- | --- |
| `left` | LEFT | Out, on the lines for sound |
| `right` | RIGHT | Out, on the lines for sound |
| `in1` | IN 1 | In, on the lines for sound |
| `pan1` | PAN CV 1 | In, on both sets of lines |
| `in2` | IN 2 | In, on the lines for sound |
| `pan2` | PAN CV 2 | In, on both sets of lines |
| `in3` | IN 3 | In, on the lines for sound |
| `pan3` | PAN CV 3 | In, on both sets of lines |
| `in4` | IN 4 | In, on the lines for sound |
| `pan4` | PAN CV 4 | In, on both sets of lines |

Table: Knobs of stereomix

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
| MASTER | `all` `v` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let osc2 = osc1004(r, "OSC 2", 1.5)
let x = stereomix(r, "MIX")
let way = output(r, "OUTPUT")
sound(1, [osc.saw, x.in1])
sound(2, [osc2.saw, x.in2])
sound(3, [x.left, way.in1])
sound(4, [x.right, way.in2])
set("mix.p1", "pan", -0.7)
set("mix.p2", "pan", 0.7)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 4 more changes
```

## output

```text
output(r, name)
```

Adds the module OUTPUT. The way out, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each, and a soft ceiling. With only one of them in use, it is heard in the middle. A rack has one.

Table: Parameters of output

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of output

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In, on the lines for sound |
| `in2` | IN 2 | In, on the lines for sound |

Table: Knobs of output

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL 1 | `i` `amt1` | 0 to 1 | 0.6 | 0 to 100 % |
| LEVEL 2 | `i` `amt2` | 0 to 1 | 0.6 | 0 to 100 % |
| PAN 1 | `p1` `pan` | -1 to 1 | -1 | -100 to 100 % |
| PAN 2 | `p2` `pan` | -1 to 1 | 1 | -100 to 100 % |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("CABINET")
matrixrack(r)
let osc = osc1004(r, "OSC", 1)
let way = output(r, "OUTPUT")
sound(1, [osc.saw, way.in1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CABINET"
and 4 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Modulation](../modulation.md)
