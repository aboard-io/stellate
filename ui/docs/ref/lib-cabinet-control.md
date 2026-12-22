# The cabinet-control library

<!-- reference -->

The cabinet-control library holds the mixers, attenuators and trigger tools of the cabinet modules, with an earlier sequencer and its switch.

```text
use "cabinet-control"
```

It brings in [`east`](lib-east.md), and their functions work too.

`use "cabinet"` brings this library with the others, and the examples here do that. For a sequencer in a new rack, take `sequencer960` and `shift962` from [cabinet-sequence](lib-cabinet-sequence.md). They cost much less of the voice than the two on this page.

Table: Functions of cabinet-control

| Function | What it does |
| --- | --- |
| [`seq960`](#seq960) | Adds the earlier sequencer of eight steps and three rows. |
| [`switch962`](#switch962) | Adds the switch for `seq960`. |
| [`interface961`](#interface961) | Turns any signal into a trigger, each time it rises past a level. |
| [`mixercp3`](#mixercp3) | Adds a mixer of four signals with a master level, and a second output upside down. |
| [`attenuators995`](#attenuators995) | Adds three levels, each for one cable. |
| [`multiple`](#multiple) | Adds a panel that sends one signal to four jacks. |
| [`matrix984`](#matrix984) | Adds a mixer of four inputs into four outputs, with a level at each crossing. |

## seq960

```text
seq960(r, name, rate)
```

Adds the earlier sequencer of eight steps and three rows. It stays for scripts that set its nodes by name.

Table: Parameters of seq960

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Steps in a second. |

Returns: (map) A map of jacks: inputs `ratecv` in octaves and `reset`, and outputs `rowa`, `rowb`, `rowc`, `clock` and the list `stages`, one gate for each step. The other entries are the ids that `switch962` uses.

> **Note:** The knobs A1 to C8 are in octaves. PLAY 1 to PLAY 8 at 0 skip a step.

```spl alone
use "cabinet"
track.select t=2
let r = rack("EIGHT STEPS")
let osc = vco921(r, "VCO", 1)
let seq = seq960(r, "SEQ", 6)
set("seq.a3", "b", 0.583)
set("seq.a6", "b", 1)
patch(seq.rowa, osc.freq1)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "EIGHT STEPS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`sequencer960`](lib-cabinet-sequence.md#sequencer960), [`switch962`](lib-cabinet-control.md#switch962).

## switch962

```text
switch962(r, name, seq)
```

Adds the switch for `seq960`. It passes one input at a time and moves on each time the row starts over, so three rows play as one of 24 steps.

Table: Parameters of switch962

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `seq` | map | The sequencer that `seq960` returned. |

Returns: (map) A map of jacks: inputs `in1`, `in2` and `in3`, the output `out`, and the list `stages`, one gate for each input.

```spl alone
use "cabinet"
track.select t=2
let r = rack("24 STEPS")
let osc = vco921(r, "VCO", 1)
let seq = seq960(r, "SEQ", 8)
let sw = switch962(r, "SWITCH", seq)
set("seq.b1", "b", 1)
patch(seq.rowa, sw.in1)
patch(seq.rowb, sw.in2)
patch(sw.out, osc.freq1)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "24 STEPS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`seq960`](lib-cabinet-control.md#seq960), [`shift962`](lib-cabinet-sequence.md#shift962).

## interface961

```text
interface961(r, name, threshold, length)
```

Turns any signal into a trigger, each time it rises past a level.

Table: Parameters of interface961

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `threshold` | number | The level, 0 to 1. |
| `length` | number | How long the trigger lasts, in seconds. |

Returns: (map) A map of jacks: the input `input`, and outputs `gate`, on while the signal is above the level, and `trigger`, a short pulse.

```spl alone
use "cabinet"
track.select t=2
let r = rack("REPEATER")
let osc = vco921(r, "VCO", 1)
let slow = lfo901(r, "LFO", 4)
let trig = interface961(r, "TRIGGER", 0.5, 0.05)
let env1 = envelope911(r, "ENV", 2, 120, 0, 60)
let amp1 = vca902(r, "VCA")
patch(slow.saw, trig.input)
patch(trig.trigger, env1.trigger)
patch(osc.saw, amp1.in1)
patch(env1.out, amp1.cv1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "REPEATER"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`follower912`](lib-cabinet.md#follower912), [`envelope911`](lib-cabinet.md#envelope911).

## mixercp3

```text
mixercp3(r, name)
```

Adds a mixer of four signals with a master level, and a second output upside down.

Table: Parameters of mixercp3

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4`, and outputs `out` and `inverted`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("STACK")
let a = vco921(r, "VCO 1", 1)
let b = vco921(r, "VCO 2", 1.005)
let mix = mixercp3(r, "MIX")
patch(a.saw, mix.in1)
patch(b.saw, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "STACK"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`mixer4`](lib-east.md#mixer4), [`matrix984`](lib-cabinet-control.md#matrix984).

## attenuators995

```text
attenuators995(r, name)
```

Adds three levels, each for one cable. Use one to turn a large control into a small one.

Table: Parameters of attenuators995

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in3`, and outputs `out1` to `out3`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("GENTLE VIBRATO")
let osc = vco921(r, "VCO", 1)
let slow = lfo901(r, "LFO", 5)
let less = attenuators995(r, "LEVELS")
patch(slow.sine, less.in1)
patch(less.out1, osc.freq1)
patch(osc.tri, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "GENTLE VIBRATO"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`attenuator`](lib-east.md#attenuator), [`multiple`](lib-cabinet-control.md#multiple).

## multiple

```text
multiple(r, name)
```

Adds a panel that sends one signal to four jacks.

Table: Parameters of multiple

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input`, and outputs `out1` to `out4`.

> **Note:** An output can feed several inputs without it. The panel keeps a crowded rack tidy.

```spl alone
use "cabinet"
track.select t=2
let r = rack("ONE ENVELOPE")
let osc = vco921(r, "VCO", 1)
let env1 = envelope911(r, "ENV", 5, 300, 0.4, 200)
let many = multiple(r, "MULTIPLE")
let lp = lowpass904a(r, "LOW PASS")
let amp1 = vca902(r, "VCA")
patch(env1.out, many.input)
patch(many.out1, lp.cv1)
patch(many.out2, amp1.cv1)
patch(osc.saw, lp.input)
patch(lp.out, amp1.in1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ONE ENVELOPE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`multiples994`](lib-cabinet-sequence.md#multiples994), [`patch`](lib-racks.md#patch).

## matrix984

```text
matrix984(r, name)
```

Adds a mixer of four inputs into four outputs, with a level at each crossing.

Table: Parameters of matrix984

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `ina` to `ind`, and outputs `out1` to `out4`.

> **Note:** Each input goes to its own output at first: A to 1, B to 2, C to 3 and D to 4. The knob B1 adds input B to output 1.

```spl alone
use "cabinet"
track.select t=2
let r = rack("MATRIX")
let a = vco921(r, "VCO 1", 1)
let b = vco921(r, "VCO 2", 2)
let mx = matrix984(r, "MATRIX")
patch(a.saw, mx.ina)
patch(b.tri, mx.inb)
patch(mx.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "MATRIX"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`mixercp3`](lib-cabinet-control.md#mixercp3), [`cvmixer256`](lib-west200-control.md#cvmixer256).

## Related topics

- [Modular racks](../racks.md)
