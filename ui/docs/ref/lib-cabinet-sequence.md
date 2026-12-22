# The cabinet-sequence library

<!-- reference -->

The cabinet-sequence library holds the step sequencer of the cabinet modules, its switch, and the panels that send triggers around.

```text
use "cabinet-sequence"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

`use "cabinet"` brings this library with the others, and the examples here do that. A row of the sequencer counts in octaves: into the FREQ input of an oscillator it plays a tune from the key you hold. A semitone is 0.083, a fifth is 0.583 and an octave is 1.

`rowknobs`, `stagegates` and `paced` are for building a sequencer of your own.

Table: Functions of cabinet-sequence

| Function | What it does |
| --- | --- |
| [`rowknobs`](#rowknobs) | Names the knobs of a row of steps, for the `knobs` of a node. |
| [`stagegates`](#stagegates) | Adds a gate for each step of a sequencer, on while that step plays. |
| [`paced`](#paced) | Adds the clock of a sequencer, with an input that speeds it up or slows it down. |
| [`sequencer960`](#sequencer960) | Adds a sequencer of eight steps with three rows of knobs. |
| [`shift962`](#shift962) | Adds a switch that passes one of three inputs at a time and moves on at each pulse. |
| [`chained`](#chained) | Moves the switch on each time the sequencer starts over, so that its rows play one after another. |
| [`triggers993`](#triggers993) | Adds a panel of switches that sends two triggers and three envelopes to where they are wanted. |
| [`multiples994`](#multiples994) | Adds two splitters: each input goes to three jacks. |

## rowknobs

```text
rowknobs(letter, stages)
```

Names the knobs of a row of steps, for the `knobs` of a node.

Table: Parameters of rowknobs

| Parameter | Type | Description |
| --- | --- | --- |
| `letter` | string | The letter of the row, such as "A". |
| `stages` | whole number | How many steps, 1 to 8. |

Returns: (map) A name for each setting, such as `{v1: "A1", v2: "A2"}`.

```spl alone
use "cabinet"
say rowknobs("A", 4)
```

```result
{v1: "A1", v2: "A2", v3: "A3", v4: "A4"}
```

See also: [`node`](lib-racks.md#node), [`stagegates`](lib-cabinet-sequence.md#stagegates).

## stagegates

```text
stagegates(m, seq, stages)
```

Adds a gate for each step of a sequencer, on while that step plays.

Table: Parameters of stagegates

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `seq` | string | The id of the STEPS node. |
| `stages` | whole number | How many steps, 1 to 8. |

Returns: (list) One output jack for each step.

```spl alone
use "cabinet"
let r = rack("FOUR GATES")
let m = module(r, "GATES")
let pace = paced(m, 4)
let seq = node(m, "seq", "STEPS", {}, {v: "ROW"}, rowknobs("A", 4))
wire(pace.hz, seq, 0)
say stagegates(m, seq, 4)
```

```result
[{id: "gates.stage1", port: 0}, {id: "gates.stage2", port: 0}, {id: "gates.stage3", port: 0}, {id: "gates.stage4", port: 0}]
```

See also: [`paced`](lib-cabinet-sequence.md#paced), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## paced

```text
paced(m, rate)
```

Adds the clock of a sequencer, with an input that speeds it up or slows it down.

Table: Parameters of paced

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `rate` | number | Steps in a second. |

Returns: (map) `hz`, the id of the node that gives the speed, and `cv`, an input jack that counts in octaves.

```spl alone
use "cabinet"
let r = rack("CLOCK")
let m = module(r, "CLOCK")
let pace = paced(m, 4)
say pace
```

```result
{hz: "clock.pace", cv: {id: "clock.ratecv", port: 0}}
```

See also: [`stagegates`](lib-cabinet-sequence.md#stagegates), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## sequencer960

```text
sequencer960(r, name, rate)
```

Adds a sequencer of eight steps with three rows of knobs. It runs while a note sounds.

Table: Parameters of sequencer960

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Steps in a second. |

Returns: (map) A map of jacks: inputs `ratecv` in octaves, `shift` and `reset`. The outputs are `rowa`, `rowb`, `rowc`, `clock` and the list `stages`, one gate for each step. The entry `seq` is the id of its STEPS node.

> **Note:** The knobs are A1 to C8, in octaves. PLAY 1 to PLAY 8 at 0 skip a step. RUN at 0 stops the clock, and each pulse at `shift` then moves one step.

> **Note:** TIMING at 1 turns row C into time: a step plays twice as fast for each octave its C knob is up.

> **Note:** From a script, the settings of rows A and B are on the nodes "a" and "b" of the module, and those of row C on "seq".

```spl alone
use "cabinet"
track.select t=2
let r = rack("ARPEGGIO")
let osc = vco921(r, "VCO", 1)
let seq = sequencer960(r, "SEQ", 8)
for v in [0, 0.25, 0.583, 1, 0, 0.583, 0.25, 1] as k
  set("seq.a", "v" + str(k + 1), v)
end
patch(seq.rowa, osc.freq1)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ARPEGGIO"
and 3 more changes
```

See also: [`shift962`](lib-cabinet-sequence.md#shift962), [`seqtune`](lib-cabinet-systems.md#seqtune), [`seq245`](lib-west200-control.md#seq245).

## shift962

```text
shift962(r, name)
```

Adds a switch that passes one of three inputs at a time and moves on at each pulse.

Table: Parameters of shift962

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `in2`, `in3`, `shift`, `reset` and `wrap`, a second pulse input that `chained` uses. The outputs are `out` and the list `stages`, one gate for each input.

> **Note:** STAGES at 2 leaves the third input out.

```spl alone
use "cabinet"
track.select t=2
let r = rack("THREE ROWS")
let osc = vco921(r, "VCO", 1)
let seq = sequencer960(r, "SEQ", 8)
let sw = shift962(r, "SWITCH")
set("seq.b", "v1", 1)
chained(sw, seq)
patch(seq.rowa, sw.in1)
patch(seq.rowb, sw.in2)
patch(sw.out, osc.freq1)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "THREE ROWS"
and 3 more changes
```

See also: [`chained`](lib-cabinet-sequence.md#chained), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## chained

```text
chained(sw, seq)
```

Moves the switch on each time the sequencer starts over, so that its rows play one after another.

Table: Parameters of chained

| Parameter | Type | Description |
| --- | --- | --- |
| `sw` | map | The switch that `shift962` returned. |
| `seq` | map | The sequencer that `sequencer960` returned. |

```spl alone
use "cabinet"
track.select t=2
let r = rack("16 STEPS")
let osc = vco921(r, "VCO", 1)
let seq = sequencer960(r, "SEQ", 8)
let sw = shift962(r, "SWITCH")
set("switch.seq", "stages", 2)
chained(sw, seq)
patch(seq.rowa, sw.in1)
patch(seq.rowb, sw.in2)
patch(sw.out, osc.freq1)
patch(osc.pulse, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "16 STEPS"
and 3 more changes
```

See also: [`shift962`](lib-cabinet-sequence.md#shift962).

## triggers993

```text
triggers993(r, name)
```

Adds a panel of switches that sends two triggers and three envelopes to where they are wanted.

Table: Parameters of triggers993

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `trig1`, `trig2` and `env1` to `env3`, and outputs `tout1` to `tout3`, `cv1` and `cv2`.

> **Note:** The key fires `trig1` until a cable goes in. FROM 1 to FROM 3 pick the trigger for each output, 0 the first and 1 the second. The knobs named E1 TO V1 and so on send each envelope to a control output.

```spl alone
use "cabinet"
track.select t=2
let r = rack("ROUTED")
let osc = vco921(r, "VCO", 1)
let pan = triggers993(r, "TRIGGERS")
let env1 = envelope911(r, "ENV", 5, 200, 0.4, 200)
let amp1 = vca902(r, "VCA")
patch(pan.tout1, env1.trigger)
patch(env1.out, pan.env1)
patch(pan.cv1, amp1.cv1)
patch(osc.saw, amp1.in1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ROUTED"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`trigdelay911a`](lib-cabinet.md#trigdelay911a), [`envelope911`](lib-cabinet.md#envelope911).

## multiples994

```text
multiples994(r, name)
```

Adds two splitters: each input goes to three jacks.

Table: Parameters of multiples994

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `ina` and `inb`, and outputs `a1` to `a3` and `b1` to `b3`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SPLIT")
let osc = vco921(r, "VCO", 1)
let many = multiples994(r, "MULTIPLES")
patch(osc.saw, many.ina)
patch(many.a2, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SPLIT"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`multiple`](lib-cabinet-control.md#multiple).

## Related topics

- [Modular racks](../racks.md)
- [Rhythm from numbers](../rhythm.md)
