# The west200-control library

<!-- reference -->

The west200-control library holds what makes voltages and time in the West Coast system: function generators, envelopes, a pulser, sequencers and voltage mixers.

```text
use "west200-control"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

`use "west200"` brings this library with the others, and the examples here do that. Times are in seconds. A pulse input is fired by the key until a cable goes into it, except on the sequencers, which wait for a pulse.

A sequencer has no clock of its own. Patch a pulser or a cycling function into its `pulsein`. `cvleave`, `channel` and `stepper` are for building modules of your own.

Table: Functions of west200-control

| Function | What it does |
| --- | --- |
| [`cvleave`](#cvleave) | Adds an output to a module of your own that carries a control, read from the first output of a node. |
| [`channel`](#channel) | Adds one function generator to a module of your own. |
| [`functions281`](#functions281) | Adds four function generators, each a rise and a fall, fired by the key or by its own pulse. |
| [`envelope208`](#envelope208) | Adds one function generator: a rise and a fall, fired by the key or by a pulse. |
| [`envelope280`](#envelope280) | Adds an envelope that rises, stays at the top for a set time, and falls. |
| [`pulser208`](#pulser208) | Adds a clock: one pulse in every period. |
| [`stepper`](#stepper) | Puts a step sequencer into a module of your own. |
| [`seq245`](#seq245) | Adds a sequencer of five steps and three rows. |
| [`seq246`](#seq246) | Adds a sequencer of sixteen steps and two rows. |
| [`seq208`](#seq208) | Adds the sequencer of the suitcase, five steps and two rows. |
| [`processor257`](#processor257) | Adds two voltage processors. |
| [`cvmixer256`](#cvmixer256) | Adds four controls together, each with its own level, and an offset. |

## cvleave

```text
cvleave(m, part, src, name)
```

Adds an output to a module of your own that carries a control, read from the first output of a node.

Table: Parameters of cvleave

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the new node inside the module. |
| `src` | string | The id of the node to read. |
| `name` | string | The name on the jack. |

Returns: (string) The id of the new node.

```spl alone
use "west200"
let r = rack("TOUCH")
let m = module(r, "TOUCH")
let v = node(m, "v", "VELOCITY", {}, {}, {})
say cvleave(m, "out", v, "TOUCH")
```

```result
touch.out
```

See also: [`cvout`](lib-west200.md#cvout), [`node`](lib-racks.md#node).

## channel

```text
channel(m, c, key, mode, attack, decay, lead)
```

Adds one function generator to a module of your own.

Table: Parameters of channel

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `c` | string | The number of the channel, such as "1". It ends the names of the nodes, jacks and knobs. |
| `key` | string | The id of the node that fires it, such as a GATE. |
| `mode` | whole number | 0 runs once for each pulse, 1 repeats, 2 holds at the top while the pulse is on. |
| `attack` | number | The time up, in seconds. |
| `decay` | number | The time down, in seconds. |
| `lead` | string | The id of the FUNC node of another channel, which a QUAD knob can follow by half its rise. "" leaves it out. |

Returns: (map) `f`, the id of its FUNC node, and the jacks `trig`, `out` and `peak`.

```spl alone
use "west200"
let r = rack("TWO SLOPES")
let m = module(r, "TWO SLOPES")
let key = node(m, "key", "GATE", {}, {}, {})
let a = channel(m, "1", key, 0, 0.01, 0.4, "")
let b = channel(m, "2", key, 0, 0.5, 1, a.f)
say keys(b)
```

```result
["f", "trig", "out", "peak"]
```

See also: [`functions281`](lib-west200-control.md#functions281), [`envelope208`](lib-west200-control.md#envelope208).

## functions281

```text
functions281(r, name)
```

Adds four function generators, each a rise and a fall, fired by the key or by its own pulse.

Table: Parameters of functions281

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `trig1` to `trig4`, and outputs `out1` to `out4`, 0 to 1, and `peak1` to `peak4`, a pulse at each top.

> **Note:** MODE 0 runs once, 1 repeats and 2 holds while the pulse is on. QUAD 2 and QUAD 4 at 1 start the second of a pair when the first is half way up.

```spl alone
use "west200"
track.select t=2
let r = rack("SELF PLAYING")
let osc = complex259(r, "COMPLEX")
let fn = functions281(r, "FUNCS")
let lp = gates292(r, "GATES")
set("funcs.f1", "mode", 1)
set("funcs.f1", "fall", 0.3)
patch(osc.out, lp.in1)
patch(fn.peak1, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SELF PLAYING"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`function`](lib-west.md#function), [`envelope208`](lib-west200-control.md#envelope208), [`channel`](lib-west200-control.md#channel).

## envelope208

```text
envelope208(r, name, attack, decay)
```

Adds one function generator: a rise and a fall, fired by the key or by a pulse.

Table: Parameters of envelope208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `attack` | number | The time up, in seconds. |
| `decay` | number | The time down, in seconds. |

Returns: (map) A map of jacks: the input `trig`, and outputs `out`, 0 to 1, and `peak`, a pulse at the top.

> **Note:** MODE 1 at 1 makes it repeat, and at 2 it holds while the pulse is on.

```spl alone
use "west200"
track.select t=2
let r = rack("DROP")
let osc = complex208(r, "OSC")
let env = envelope208(r, "ENV", 0.001, 0.15)
patch(env.out, osc.pitch)
patch(osc.sine, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "DROP"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`functions281`](lib-west200-control.md#functions281), [`envelope280`](lib-west200-control.md#envelope280), [`envelope911`](lib-cabinet.md#envelope911).

## envelope280

```text
envelope280(r, name, attack, sustain, decay)
```

Adds an envelope that rises, stays at the top for a set time, and falls.

Table: Parameters of envelope280

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `attack` | number | The time up, in seconds. |
| `sustain` | number | How long it stays at the top after the pulse ends, in seconds. |
| `decay` | number | The time down, in seconds. |

Returns: (map) A map of jacks: the input `trig` and the output `out`, 0 to 1.

```spl alone
use "west200"
track.select t=2
let r = rack("LONG NOTE")
let osc = complex259(r, "COMPLEX")
let env = envelope280(r, "ENV", 0.05, 0.4, 1)
let lp = gates292(r, "GATES")
patch(osc.out, lp.in1)
patch(env.out, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "LONG NOTE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`envelope208`](lib-west200-control.md#envelope208), [`env`](lib-racks.md#env).

## pulser208

```text
pulser208(r, name, period)
```

Adds a clock: one pulse in every period.

Table: Parameters of pulser208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `period` | number | The time from pulse to pulse, in seconds. |

Returns: (map) A map of jacks: the input `trig`, and outputs `pulse` and `ramp`, which falls from 1 to 0 across each period.

> **Note:** MODE at 0 stops the clock and gives one pulse each time it is fired. The pulse is the last tenth of the period.

```spl alone
use "west200"
track.select t=2
let r = rack("RATTLE")
let osc = complex208(r, "OSC")
let clock = pulser208(r, "PULSER", 0.12)
let lp = gates208(r, "GATES")
patch(osc.out, lp.in1)
patch(clock.pulse, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "RATTLE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`seq208`](lib-west200-control.md#seq208), [`functions281`](lib-west200-control.md#functions281).

## stepper

```text
stepper(m, stages, rows)
```

Puts a step sequencer into a module of your own. The three sequencers here are made with it.

Table: Parameters of stepper

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `stages` | whole number | How many steps, 2 or more. |
| `rows` | whole number | How many rows of knobs, 1 to 3. |

Returns: (map) A map of jacks: inputs `pulsein` and `reset`, and outputs `pulse`, the list `stages`, and `rowa` up to `rowc`.

> **Note:** The knob for step 2 of row A is the setting `amt` of the node "a2".

```spl alone
use "west200"
let r = rack("THREE STEPS")
let m = module(r, "THREE STEPS")
let seq = stepper(m, 3, 1)
say keys(seq)
```

```result
["pulsein", "reset", "pulse", "stages", "rowa"]
```

See also: [`seq245`](lib-west200-control.md#seq245), [`stagegates`](lib-cabinet-sequence.md#stagegates).

## seq245

```text
seq245(r, name)
```

Adds a sequencer of five steps and three rows. Each pulse moves it on by one step.

Table: Parameters of seq245

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pulsein` and `reset`, and outputs `rowa`, `rowb`, `rowc`, `pulse` and the list `stages`, one gate for each step.

> **Note:** A value is 0 to 1 for a level, or octaves into a pitch input. STAGES sets how many steps it goes round.

```spl alone
use "west200"
track.select t=2
let r = rack("FIVE STEPS")
let osc = complex259(r, "COMPLEX")
let clock = pulser208(r, "PULSER", 0.2)
let seq = seq245(r, "SEQ")
for v in [0, 0.25, 0.583, 1, 0.833] as k
  set("seq.a" + str(k + 1), "amt", v)
end
patch(clock.pulse, seq.pulsein)
patch(seq.rowa, osc.pitch)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FIVE STEPS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`seq246`](lib-west200-control.md#seq246), [`pulser208`](lib-west200-control.md#pulser208), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## seq246

```text
seq246(r, name)
```

Adds a sequencer of sixteen steps and two rows. Each pulse moves it on by one step.

Table: Parameters of seq246

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pulsein` and `reset`, and outputs `rowa`, `rowb`, `pulse` and the list `stages`.

```spl alone
use "west200"
track.select t=2
let r = rack("SIXTEEN STEPS")
let osc = complex259(r, "COMPLEX")
let clock = pulser208(r, "PULSER", 0.125)
let seq = seq246(r, "SEQ")
for k in range(16)
  set("seq.a" + str(k + 1), "amt", (k * 5 % 12) / 12)
end
patch(clock.pulse, seq.pulsein)
patch(seq.rowa, osc.pitch)
patch(osc.sine, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SIXTEEN STEPS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`seq245`](lib-west200-control.md#seq245), [`seq208`](lib-west200-control.md#seq208).

## seq208

```text
seq208(r, name)
```

Adds the sequencer of the suitcase, five steps and two rows. Each pulse moves it on by one step.

Table: Parameters of seq208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pulsein` and `reset`, and outputs `rowa`, `rowb`, `pulse` and the list `stages`.

```spl alone
use "west200"
track.select t=2
let r = rack("ACCENTS")
let osc = complex208(r, "OSC")
let clock = pulser208(r, "PULSER", 0.15)
let seq = seq208(r, "SEQ")
set("seq.b1", "amt", 0.8)
patch(clock.pulse, seq.pulsein)
patch(seq.rowb, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ACCENTS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`seq245`](lib-west200-control.md#seq245), [`pulser208`](lib-west200-control.md#pulser208).

## processor257

```text
processor257(r, name)
```

Adds two voltage processors. Each scales two controls, adds an offset, and slows the changes.

Table: Parameters of processor257

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1a`, `in1b`, `in2a` and `in2b`, and outputs `out1`, `inv1`, `out2` and `inv2`. An `inv` output is 1 less the other.

> **Note:** A SCALE below 0 turns its input upside down. RISE and FALL are seconds for each unit of change.

```spl alone
use "west200"
track.select t=2
let r = rack("OPPOSITES")
let osc = complex259(r, "COMPLEX")
let env = envelope208(r, "ENV", 0.2, 1)
let volts = processor257(r, "VOLTS")
patch(env.out, volts.in1a)
patch(volts.out1, osc.timbre)
patch(volts.inv1, osc.fm)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "OPPOSITES"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`cvmixer256`](lib-west200-control.md#cvmixer256), [`lag`](lib-east.md#lag), [`attenuator`](lib-east.md#attenuator).

## cvmixer256

```text
cvmixer256(r, name)
```

Adds four controls together, each with its own level, and an offset.

Table: Parameters of cvmixer256

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4`, and the output `out`.

```spl alone
use "west200"
track.select t=2
let r = rack("TWO MOVES")
let osc = complex259(r, "COMPLEX")
let fn = functions281(r, "FUNCS")
let sum = cvmixer256(r, "SUM")
patch(fn.out1, sum.in1)
patch(fn.out3, sum.in2)
patch(sum.out, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TWO MOVES"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`processor257`](lib-west200-control.md#processor257), [`matrix984`](lib-cabinet-control.md#matrix984).

## Related topics

- [Modular racks](../racks.md)
- [Rhythm from numbers](../rhythm.md)
