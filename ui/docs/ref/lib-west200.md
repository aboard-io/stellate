# The west200 library

<!-- reference -->

The west200 library adds the numbered modules of a large West Coast system. This page holds its oscillators, its source of random voltages and its touch keyboard.

```text
use "west200"
```

It brings in [`west`](lib-west.md), [`west200-shapers`](lib-west200-shapers.md), [`west200-control`](lib-west200-control.md), [`west200-generators`](lib-west200-generators.md), and their functions work too.

The library brings the rest of the system with it: [gates, filters and mixers](lib-west200-shapers.md), [envelopes and sequencers](lib-west200-control.md) and [more generators](lib-west200-generators.md). It brings [west](lib-west.md) and [racks](lib-racks.md) too, so one `use "west200"` is enough. To get a whole system at once, use [west200-cabinet](lib-west200-cabinet.md).

A cable carries one of three things: a sound from -1 to 1, a control from 0 to 1, or a pulse that is 0 or 1. A pitch input counts in octaves. Times are in seconds here, where the other racks use milliseconds.

Table: Functions of west200

| Function | What it does |
| --- | --- |
| [`cvout`](#cvout) | Adds an output to a module of your own that carries a control. |
| [`cvknob`](#cvknob) | Adds a knob to a module of your own, with an input that adds to it. |
| [`osc258`](#osc258) | Adds two oscillators on one panel. |
| [`complexbody`](#complexbody) | Puts the complex oscillator into a module of your own. |
| [`complex259`](#complex259) | Adds a complex oscillator. |
| [`complex208`](#complex208) | Adds the complex oscillator under the name it has in the suitcase. |
| [`uncertainty266`](#uncertainty266) | Adds a panel of random voltages: noise, two that wander, and three that change at each pulse. |
| [`keys218`](#keys218) | Adds the touch keyboard as four controls. |

## cvout

```text
cvout(m, part, src, port, name)
```

Adds an output to a module of your own that carries a control.

Table: Parameters of cvout

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the new node inside the module. |
| `src` | string | The id of the node to read. |
| `port` | whole number | Which of its outputs, counted from 0. |
| `name` | string | The name on the jack. |

Returns: (string) The id of the new node.

```spl alone
use "west200"
let r = rack("WOBBLE")
let m = module(r, "WOBBLE")
let osc = node(m, "osc", "VCO", {}, {}, {hz: "RATE"})
let out = cvout(m, "out", osc, 2, "WOBBLE")
say out
```

```result
wobble.out
```

See also: [`cvknob`](lib-west200.md#cvknob), [`cvleave`](lib-west200-control.md#cvleave), [`node`](lib-racks.md#node).

## cvknob

```text
cvknob(m, part, name, knob, value)
```

Adds a knob to a module of your own, with an input that adds to it.

Table: Parameters of cvknob

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the new node inside the module. |
| `name` | string | The name on the jack. |
| `knob` | string | The name on the knob. |
| `value` | number | Where the knob starts. |

Returns: (map) `cv`, the id of the node with the jack, and `sum`, the id of the node that gives the knob and the input together.

```spl alone
use "west200"
let r = rack("DRIVER")
let m = module(r, "DRIVER")
let amount = cvknob(m, "amount", "AMOUNT CV", "AMOUNT", 0.5)
let g = node(m, "g", "GAIN", {in: "IN"}, {out: "OUT"}, {})
wire(amount.sum, g, 1)
say amount
```

```result
{cv: "driver.amountcv", sum: "driver.amount"}
```

See also: [`cvout`](lib-west200.md#cvout), [`wire`](lib-racks.md#wire).

## osc258

```text
osc258(r, name)
```

Adds two oscillators on one panel. The first bends from a sine to a saw, the second from a sine to a square.

Table: Parameters of osc258

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pitcha`, `fma` and `shapea`, the output `outa`, and the same four with a `b`.

> **Note:** FREQ A starts at 1, the note, and FREQ B at 1.5, a fifth above.

```spl alone
use "west200"
track.select t=2
let r = rack("PAIR")
let duo = osc258(r, "DUAL")
let mix = mix3(r, "MIX")
set("dual.shapea", "b", 0.6)
patch(duo.outa, mix.in1)
patch(duo.outb, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PAIR"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complex259`](lib-west200.md#complex259), [`complexosc`](lib-west.md#complexosc).

## complexbody

```text
complexbody(m)
```

Puts the complex oscillator into a module of your own. `complex259` and `complex208` are made with it.

Table: Parameters of complexbody

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |

Returns: (map) A map of jacks: the same as `complex259` returns.

```spl alone
use "west200"
let r = rack("MY COMPLEX")
let m = module(r, "MY COMPLEX")
let osc = complexbody(m)
patch(osc.out, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`complex259`](lib-west200.md#complex259), [`complex208`](lib-west200.md#complex208).

## complex259

```text
complex259(r, name)
```

Adds a complex oscillator. One oscillator pushes the pitch and the level of the other, and a folder turns the result into a bright wave.

Table: Parameters of complex259

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pitch` in octaves, `fm`, `am`, `timbre` and `symmetry`. The outputs are `out`, the folded wave, `sine`, the round one, and `modsaw`, `modsquare` and `modtri` from the pushing oscillator.

> **Note:** Knobs: MOD FREQ, FM INDEX, FREQ, AM INDEX, TIMBRE, SYMMETRY, ORDER, which folds a second time, and DRIFT in cents.

```spl alone
use "west200"
track.select t=2
let r = rack("FOLDING")
let osc = complex259(r, "COMPLEX")
let env = envelope208(r, "ENV", 0.3, 1.5)
patch(env.out, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FOLDING"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complex261`](lib-west200-generators.md#complex261), [`complex208`](lib-west200.md#complex208), [`complexosc`](lib-west.md#complexosc).

## complex208

```text
complex208(r, name)
```

Adds the complex oscillator under the name it has in the suitcase. It works as `complex259` does.

Table: Parameters of complex208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the same as `complex259` returns.

```spl alone
use "west200"
track.select t=2
let r = rack("SUITCASE VOICE")
let osc = complex208(r, "OSC")
let lp = gates208(r, "GATES")
let env = envelope208(r, "ENV", 0.002, 0.2)
patch(osc.out, lp.in1)
patch(env.out, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SUITCASE VOICE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complex259`](lib-west200.md#complex259), [`suitcase208`](lib-west200-cabinet.md#suitcase208).

## uncertainty266

```text
uncertainty266(r, name)
```

Adds a panel of random voltages: noise, two that wander, and three that change at each pulse.

Table: Parameters of uncertainty266

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pulsein` and `sample`. The outputs are `noise`, `fluct1`, `fluct2`, `stored`, `quantised`, `held` and `pulse`.

> **Note:** CLOCK, 4 a second at first, runs the pulses until a cable goes into `pulsein`. SPREAD sets how far `stored` reaches from the middle. STATES is the number of levels of `quantised`. `held` keeps the value of `sample` at each pulse.

```spl alone
use "west200"
track.select t=2
let r = rack("CHANCE")
let osc = complex259(r, "COMPLEX")
let dice = uncertainty266(r, "DICE")
patch(dice.quantised, osc.pitch)
patch(dice.fluct1, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CHANCE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`uncertainty`](lib-west.md#uncertainty), [`random208`](lib-west200-generators.md#random208).

## keys218

```text
keys218(r, name)
```

Adds the touch keyboard as four controls.

Table: Parameters of keys218

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: outputs `pitch`, `pressure`, `pulse` and `gate`. The first carries the TRANSPOSE knob in octaves. The `pressure` is how hard the key was struck. The `pulse` lasts a few milliseconds, and `gate` lasts while the key is held.

> **Note:** The oscillators follow the key without it.

```spl alone
use "west200"
track.select t=2
let r = rack("STRUCK")
let keyb = keys218(r, "KEYS")
let osc = complex259(r, "COMPLEX")
let lp = gates292(r, "GATES")
patch(keyb.pressure, osc.timbre)
patch(keyb.pulse, lp.cv1)
patch(osc.out, lp.in1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "STRUCK"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`gates292`](lib-west200-shapers.md#gates292), [`keyboard951`](lib-cabinet.md#keyboard951).

## Related topics

- [Modular racks](../racks.md)
