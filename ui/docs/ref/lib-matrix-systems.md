# The matrix-systems library

<!-- reference -->

The matrix-systems library builds whole matrix cabinets: a main cabinet and two wings. It brings all the modules with it.

```text
use "matrix-systems"
```

It brings in [`matrix-sound`](lib-matrix-sound.md), [`matrix-control`](lib-matrix-control.md), and their functions work too.

A cabinet starts with every slider off but the one to the way out. Each cabinet is a row of the rack with lines of its own, and `linked` joins a line to the cabinet under it.

Table: Functions of matrix-systems

| Function | What it does |
| --- | --- |
| [`at`](#at) | Gives the id of a node from the name of its module and its part. |
| [`turn`](#turn) | Turns a knob of a module that is in the rack already. |
| [`maincabinet`](#maincabinet) | Builds the main cabinet in a rack: a keyboard, two oscillators, noise, a modulator, two filters, envelopes, sample and hold, a mixer and the way out. |
| [`sequencewing`](#sequencewing) | Adds a second cabinet under the first, with a sequencer, a mixer that is a sequencer too, and two delayed envelopes. |
| [`voicewing`](#voicewing) | Adds a cabinet with a pair of oscillators, two whole voices, a second modulator and a second filter. |
| [`plainvoice`](#plainvoice) | Patches the plain voice that most sounds start from: the oscillators through the ladder filter and its amplifier, with an envelope on each. |

## at

```text
at(name, p)
```

Gives the id of a node from the name of its module and its part.

Table: Parameters of at

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate. |
| `p` | string | The name of the node inside the module. |

Returns: (string) The id of the node.

```spl alone
use "matrix-systems"
say at("1004 OSC 1", "tune")
```

```result
1004osc1.tune
```

See also: [`turn`](lib-matrix-systems.md#turn), [`set`](lib-racks.md#set).

## turn

```text
turn(name, p, param, value)
```

Turns a knob of a module that is in the rack already.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate. |
| `p` | string | The name of the node inside the module. |
| `param` | string | The setting of the node, such as "v", "amt" or "hz". |
| `value` | number | The value, in the numbers of the module. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("MAIN")
let c = maincabinet(r)
plainvoice(c, [c.osc1.saw])
turn("1006 FILTAMP", "cut", "v", 3)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`at`](lib-matrix-systems.md#at), [`set`](lib-racks.md#set).

## maincabinet

```text
maincabinet(r)
```

Builds the main cabinet in a rack: a keyboard, two oscillators, noise, a modulator, two filters, envelopes, sample and hold, a mixer and the way out.

Table: Parameters of maincabinet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |

Returns: (map) The modules by short names: `keys`, `osc1`, `osc2`, `noise`, `ring`, `multi`, `filt`, `env`, `hold`, `mix` and `out`.

> **Note:** Line 10 above the modules goes to the way out from the start.

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("MAIN")
let c = maincabinet(r)
plainvoice(c, [c.osc1.saw, c.osc2.square])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`plainvoice`](lib-matrix-systems.md#plainvoice), [`sequencewing`](lib-matrix-systems.md#sequencewing).

## sequencewing

```text
sequencewing(r, c)
```

Adds a second cabinet under the first, with a sequencer, a mixer that is a sequencer too, and two delayed envelopes.

Table: Parameters of sequencewing

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `c` | map | The cabinet that `maincabinet` returned. It gains `seq`, `mixseq` and `late`. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("MAIN")
let c = maincabinet(r)
sequencewing(r, c)
plainvoice(c, [c.osc1.saw])
linked(0, "below", 3)
control(3, [c.seq.rowa, c.osc1.fm2])
steps("1027 SEQUENCER", "a", [0, 0.25, 0.5, 1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`voicewing`](lib-matrix-systems.md#voicewing), [`linked`](lib-matrix.md#linked).

## voicewing

```text
voicewing(r, c)
```

Adds a cabinet with a pair of oscillators, two whole voices, a second modulator and a second filter.

Table: Parameters of voicewing

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `c` | map | The cabinet that `maincabinet` returned. It gains `pair`, `voice1`, `voice2`, `ring2` and `filt2`. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("MAIN")
let c = maincabinet(r)
voicewing(r, c)
sound(10, [c.voice1.voice])
linked(0, "above", 10)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`sequencewing`](lib-matrix-systems.md#sequencewing), [`linked`](lib-matrix.md#linked).

## plainvoice

```text
plainvoice(c, sources)
```

Patches the plain voice that most sounds start from: the oscillators through the ladder filter and its amplifier, with an envelope on each.

Table: Parameters of plainvoice

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cabinet that `maincabinet` returned. |
| `sources` | list | The outputs of the oscillators to use. |

> **Note:** It uses lines 1 and 10 above the modules, and lines 1 and 2 below.

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("MAIN")
let c = maincabinet(r)
plainvoice(c, [c.osc1.saw, c.osc2.pulse])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`maincabinet`](lib-matrix-systems.md#maincabinet), [`sound`](lib-matrix.md#sound).

## Related topics

- [Modular racks](../racks.md)
