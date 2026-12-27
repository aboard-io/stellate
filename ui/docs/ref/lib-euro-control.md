# The euro-control library

<!-- reference -->

The euro-control library holds the modules that move the others: envelopes, slow waves, random voltages, a quantiser and gates.

```text
use "euro-control"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-control

| Function | What it does |
| --- | --- |
| [`envelope`](#envelope) | Attack, decay, sustain, release. |
| [`shape_env`](#shape-env) | Sets the four stages of an `envelope` module at once. |
| [`slopes`](#slopes) | Two rises and falls. |
| [`lfo4`](#lfo4) | A slow wave in four shapes at once, -1 to 1, SQUARE 0 to 1. |
| [`randoms`](#randoms) | STEPS: a new value RATE times a second, or at each TRIG. |
| [`samplehold`](#samplehold) | Two: what is at IN when TRIG rises, kept until it rises again. |
| [`quantiser`](#quantiser) | A pitch moved to the nearest note of the song's key and scale. |
| [`offsets`](#offsets) | Three times: AMOUNT turns a signal up, off or upside down, OFFSET adds a steady voltage. |
| [`glide`](#glide) | A voltage that takes its time: UP and DOWN are how long it needs to move by 1, an octave of pitch. |
| [`logic`](#logic) | Two gates. |
| [`follower`](#follower) | A sound's loudness as a voltage, and a gate while it is over LEVEL. |

## envelope

```text
envelope(r, name)
```

Adds the module ENVELOPE. Attack, decay, sustain, release. The key holds it until something is patched to GATE. INV is the same upside down, 1 to 0.

Table: Parameters of envelope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of envelope

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate` | GATE | In |
| `out` | OUT | Out |
| `inv` | INV | Out |

Table: Knobs of envelope

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| ATTACK | `ea` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY | `ed` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| SUSTAIN | `es` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| RELEASE | `er` `v` | 1 to 10000 | 250 | 1 to 10000 ms |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = envelope(r, "ENVELOPE")
let way = output2(r, "OUTPUT")
patch(m.out, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## shape_env

```text
shape_env(name, a, d, s, r)
```

Sets the four stages of an `envelope` module at once.

Table: Parameters of shape_env

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate of the envelope. |
| `a` | number | The attack, in milliseconds. |
| `d` | number | The decay, in milliseconds. |
| `s` | number | The sustain level, 0 to 1. |
| `r` | number | The release, in milliseconds. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let e = envelope(r, "ENV")
let osc = oscillator(r, "OSC", 1)
let v = amplifiers(r, "VCA")
let way = output2(r, "OUTPUT")
cords([[osc.saw, v.in1], [e.out, v.cv1], [v.out1, way.in1]])
shape_env("ENV", 2, 180, 0, 100)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

See also: [`envelope`](lib-euro-control.md#envelope), [`turn`](lib-euro.md#turn).

## slopes

```text
slopes(r, name)
```

Adds the module SLOPES. Two rises and falls. ONCE: fired by TRIG, up over RISE, down over FALL. CYCLE: round and round, a slow wave or a fast one. HOLD: up while TRIG is held. TIME CV makes both longer or shorter, in octaves. The key fires them until something else does.

Table: Parameters of slopes

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of slopes

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig1` | TRIG 1 | In |
| `time1` | TIME CV 1 | In |
| `out1` | OUT 1 | Out |
| `trig2` | TRIG 2 | In |
| `time2` | TIME CV 2 | In |
| `out2` | OUT 2 | Out |

Table: Knobs of slopes

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| MODE 1 | `f1` `mode` | 0 to 2 | 0 | 0 ONCE, 1 CYCLE, 2 HOLD |
| RISE 1 | `rise1` `v` | 1 to 10000 | 5 | 1 to 10000 ms |
| FALL 1 | `fall1` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| MODE 2 | `f2` `mode` | 0 to 2 | 0 | 0 ONCE, 1 CYCLE, 2 HOLD |
| RISE 2 | `rise2` `v` | 1 to 10000 | 80 | 1 to 10000 ms |
| FALL 2 | `fall2` `v` | 1 to 10000 | 900 | 1 to 10000 ms |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = slopes(r, "SLOPES")
let way = output2(r, "OUTPUT")
patch(m.out1, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## lfo4

```text
lfo4(r, name)
```

Adds the module LFO. A slow wave in four shapes at once, -1 to 1, SQUARE 0 to 1. RATE CV moves it in octaves. RATE goes up into the audible.

Table: Parameters of lfo4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of lfo4

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In |
| `sine` | SINE | Out |
| `tri` | TRI | Out |
| `saw` | SAW | Out |
| `square` | SQUARE | Out |

Table: Knobs of lfo4

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.02 to 200 | 2 | 0.02 to 200 Hz |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = lfo4(r, "LFO")
let way = output2(r, "OUTPUT")
patch(m.sine, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## randoms

```text
randoms(r, name)
```

Adds the module RANDOM. STEPS: a new value RATE times a second, or at each TRIG. SMOOTH glides between them. WANDER drifts on its own. COIN is a gate that comes up as often as ODDS says.

Table: Parameters of randoms

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of randoms

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In |
| `trig` | TRIG | In |
| `steps` | STEPS | Out |
| `smooth` | SMOOTH | Out |
| `wander` | WANDER | Out |
| `coin` | COIN | Out |

Table: Knobs of randoms

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.1 to 100 | 6 | 0.1 to 100 Hz |
| AMOUNT | `o` `amt` | 0 to 1 | 1 | 0 to 100 % |
| GLIDE | `s` `ms` | 1 to 2000 | 80 | 1 to 2000 ms |
| ODDS | `odds` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = randoms(r, "RANDOM")
let way = output2(r, "OUTPUT")
patch(m.steps, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## samplehold

```text
samplehold(r, name)
```

Adds the module SAMPLE HOLD. Two: what is at IN when TRIG rises, kept until it rises again.

Table: Parameters of samplehold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of samplehold

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `trig1` | TRIG 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `trig2` | TRIG 2 | In |
| `out2` | OUT 2 | Out |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = samplehold(r, "SAMPLE HOLD")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.in1)
patch(m.out1, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## quantiser

```text
quantiser(r, name)
```

Adds the module QUANTISER. A pitch moved to the nearest note of the song's key and scale. RANGE is how much of what comes in; TRANSPOSE after it.

Table: Parameters of quantiser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of quantiser

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |

Table: Knobs of quantiser

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RANGE | `a` `amt` | -1 to 1 | 1 | -100 to 100 % |
| TRANSPOSE | `t` `v` | -2 to 2 | 0 | -24 to 24 st |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = quantiser(r, "QUANTISER")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.input)
patch(m.out, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## offsets

```text
offsets(r, name)
```

Adds the module OFFSETS. Three times: AMOUNT turns a signal up, off or upside down, OFFSET adds a steady voltage. With nothing in, the offset is what comes out.

Table: Parameters of offsets

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of offsets

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `out2` | OUT 2 | Out |
| `in3` | IN 3 | In |
| `out3` | OUT 3 | Out |

Table: Knobs of offsets

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| AMOUNT 1 | `a1` `amt` | -1 to 1 | 1 | -100 to 100 % |
| OFFSET 1 | `f1` `v` | -1 to 1 | 0 | -100 to 100 % |
| AMOUNT 2 | `a2` `amt` | -1 to 1 | 1 | -100 to 100 % |
| OFFSET 2 | `f2` `v` | -1 to 1 | 0 | -100 to 100 % |
| AMOUNT 3 | `a3` `amt` | -1 to 1 | 1 | -100 to 100 % |
| OFFSET 3 | `f3` `v` | -1 to 1 | 0 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = offsets(r, "OFFSETS")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.in1)
patch(m.out1, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## glide

```text
glide(r, name)
```

Adds the module GLIDE. A voltage that takes its time: UP and DOWN are how long it needs to move by 1, an octave of pitch. Their inputs make each longer or shorter, in octaves. MOVING is a gate while it is on its way. A sound comes through dulled.

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of glide

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |
| `upcv` | UP CV | In |
| `downcv` | DOWN CV | In |
| `moving` | MOVING | Out |

Table: Knobs of glide

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| UP | `up` `v` | 0.001 to 10 | 0.08 | 0.001 to 10 s |
| DOWN | `down` `v` | 0.001 to 10 | 0.08 | 0.001 to 10 s |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = glide(r, "GLIDE")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.input)
patch(m.out, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## logic

```text
logic(r, name)
```

Adds the module LOGIC. Two gates. BOTH, EITHER, ONE of them and not the other, and NOT A. OVER is on while A is more than LEVEL, so any signal can be a gate.

Table: Parameters of logic

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of logic

| In the map | On the panel | Direction |
| --- | --- | --- |
| `a` | A | In |
| `b` | B | In |
| `both` | BOTH | Out |
| `either` | EITHER | Out |
| `one` | ONE | Out |
| `over` | OVER | Out |
| `nota` | NOT A | Out |

Table: Knobs of logic

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL | `l` `v` | -1 to 1 | 0.5 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let c = clocks(r, "CLOCK")
let l = logic(r, "LOGIC")
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
cords([[c.clock, l.a], [c.div4, l.b], [l.one, osc.voct], [osc.saw, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## follower

```text
follower(r, name)
```

Adds the module FOLLOWER. A sound's loudness as a voltage, and a gate while it is over LEVEL.

Table: Parameters of follower

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of follower

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out` | OUT | Out |
| `gate` | GATE | Out |

Table: Knobs of follower

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| GAIN | `g` `amt` | 0 to 16 | 2 | 0 to 16 x |
| SPEED | `f` `ms` | 1 to 1000 | 12 | 1 to 1000 ms |
| LEVEL | `l` `v` | 0 to 1 | 0.2 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let k = kick(r, "KICK")
let f = follower(r, "FOLLOWER")
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
cords([[k.out, f.input], [f.out, osc.voct], [osc.saw, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Modulation](../modulation.md)
