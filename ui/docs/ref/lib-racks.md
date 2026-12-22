# The racks library

<!-- reference -->

The racks library builds a modular synthesizer: modules side by side, joined by cables. A rack is a voice design, so every note runs its own copy of it.

```text
use "racks"
```

Start with `rack`, add modules, join their jacks with `patch`, and end with `play`, which puts the rack on operator A of the selected track. Each module takes the rack and a name, and returns a map of its jacks. A cable goes from an output to an input, so `patch(osc.saw, r.out)` is heard at once.

Pitch is a multiple of the note: 1 is the note, 2 an octave above it. A cutoff is counted in harmonics of the note in the same way, so a sound keeps its colour up the keyboard. Times are in milliseconds.

The modules here are plain. The libraries [east](lib-east.md), [west](lib-west.md), [cabinet](lib-cabinet.md) and [west200](lib-west200.md) add larger ones and bring this library with them. The functions from `module` to `jack` are for writing a module of your own.

Table: Functions of racks

| Function | What it does |
| --- | --- |
| [`rack`](#rack) | Makes a new voice design with nothing in it but the key and the output, and opens it on the DESIGN page. |
| [`row`](#row) | Starts the next row of the cabinet. |
| [`style`](#style) | Sets the look of the faceplates made after it, and gives the rack the colours of that look to choose from. |
| [`colourways`](#colourways) | Lists the colours that a style can wear. |
| [`patch`](#patch) | Plugs a cable from an output into an input. |
| [`play`](#play) | Puts the rack on operator A of the selected track, where it plays live. |
| [`module`](#module) | Begins a module of your own. |
| [`role`](#role) | Sets the job of the next module, which gives the stripe of colour under its name. |
| [`node`](#node) | Adds one node to a module, with the sockets and settings that show on its panel. |
| [`formula`](#formula) | Adds a node that works out a formula at every sample. |
| [`set`](#set) | Sets one setting of a node. |
| [`wire`](#wire) | Plugs the first output of one node into an input of another. |
| [`jack`](#jack) | Names one socket of a node, so that `patch` can use it. |
| [`panel`](#panel) | Adds the four knobs of the voice as jacks, so that a knob on the operator can move anything in the rack. |
| [`vco`](#vco) | Adds an oscillator locked to the key. |
| [`vco_free`](#vco-free) | Adds an oscillator that runs on its own pitch and wanders by a few cents. |
| [`vcf`](#vcf) | Adds a low-pass filter of four poles. |
| [`env`](#env) | Adds an envelope that follows the key: up, down to a held level, and down to nothing when the key lifts. |
| [`vca`](#vca) | Adds an amplifier: the signal multiplied by a control. |
| [`mixer`](#mixer) | Adds a mixer of three signals, each with its own level. |
| [`noise`](#noise) | Adds white noise, at half level to start. |
| [`lfo`](#lfo) | Adds a slow sine wave whose speed follows the key. |
| [`random`](#random) | Adds a random control that takes a new value eight times a second. |
| [`complex`](#complex) | Adds a sine wave whose phase a second oscillator pushes, for bell and clang tones. |
| [`folder`](#folder) | Adds a wavefolder. |
| [`lpg`](#lpg) | Adds a low-pass gate. |
| [`func`](#func) | Adds a function: one rise and one fall when the key goes down, as high as the key was struck. |

## rack

```text
rack(name)
```

Makes a new voice design with nothing in it but the key and the output, and opens it on the DESIGN page.

Table: Parameters of rack

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the design. |

Returns: (map) The rack. `r.keys` is the phase of the note, 0 to 1 in each cycle, and `r.out` is the output.

> **Note:** A song holds up to 64 designs. Several modules may be patched to one input only through a mixer.

```spl alone
use "racks"
track.select t=2
let r = rack("ONE SAW")
let osc = vco(r, "VCO")
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ONE SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`patch`](lib-racks.md#patch), [`play`](lib-racks.md#play), [`vco`](lib-racks.md#vco), [`design.new`](cmd-design.md#design-new).

## row

```text
row(r)
```

Starts the next row of the cabinet. Modules made after it are drawn there.

Table: Parameters of row

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |

> **Note:** A rack that never calls it wraps its modules to the width of the view.

```spl alone
use "racks"
track.select t=2
let r = rack("TWO ROWS")
let osc = vco(r, "VCO")
row(r)
let amp = vca(r, "VCA")
patch(osc.saw, amp.input)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TWO ROWS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`rack`](lib-racks.md#rack), [`style`](lib-racks.md#style).

## style

```text
style(r, name)
```

Sets the look of the faceplates made after it, and gives the rack the colours of that look to choose from.

Table: Parameters of style

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | "east" for black panels with silver knobs, "west" for cream panels with coloured knobs, or "" for plain grey. |

```spl alone
use "racks"
let r = rack("DARK BOX")
style(r, "east")
let osc = vco(r, "VCO")
patch(osc.saw, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`colourways`](lib-racks.md#colourways), [`role`](lib-racks.md#role).

## colourways

```text
colourways(name)
```

Lists the colours that a style can wear.

Table: Parameters of colourways

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The style, "east" or "west". Any other name gives an empty list. |

Returns: (list) For each one, a list of its name and a map of its colours. East has BLACK, WALNUT, SILVER and YELLOW, and west has CREAM, GREY, RED and DARK.

```spl alone
use "racks"
for c in colourways("west")
  say c[0] + " " + c[1].plate
end
```

```result
CREAM #ece3c9
GREY #c7c9c6
RED #a8261f
DARK #202328
```

See also: [`style`](lib-racks.md#style).

## patch

```text
patch(a, b)
```

Plugs a cable from an output into an input.

Table: Parameters of patch

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | map | The output jack, such as `osc.saw`. |
| `b` | map | The input jack, such as `filter.input`, or `r.out`. |

> **Note:** An output can feed many inputs. An input holds one cable, so a second one replaces the first. A cable that would make a loop is refused.

```spl alone
use "racks"
track.select t=2
let r = rack("FILTERED SAW")
let osc = vco(r, "VCO")
let filter = vcf(r, "VCF")
patch(osc.saw, filter.input)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FILTERED SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`rack`](lib-racks.md#rack), [`mixer`](lib-racks.md#mixer), [`wire`](lib-racks.md#wire).

## play

```text
play(r, hold)
```

Puts the rack on operator A of the selected track, where it plays live. The own envelope of the operator is held open, so the envelopes in the rack shape the sound.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `hold` | number | How long the voice runs on after the key lifts, in milliseconds. Make it as long as the release of the rack. |

```spl alone
use "racks"
track.select t=2
let r = rack("PLUCK")
let osc = vco(r, "VCO")
let shape = env(r, "ENV", 2, 250, 0)
let amp = vca(r, "VCA")
patch(osc.pulse, amp.input)
patch(shape.out, amp.cv)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PLUCK"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`rack`](lib-racks.md#rack), [`design.use`](cmd-design.md#design-use), [`op.live`](cmd-op.md#op-live).

## module

```text
module(r, name)
```

Begins a module of your own. The nodes added to it next are drawn as one panel.

Table: Parameters of module

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) The module, which `node` takes.

```spl alone
use "racks"
let r = rack("HOME MADE")
let m = module(r, "BUZZ")
let osc = node(m, "osc", "VCO", {}, {saw: "OUT"}, {hz: "PITCH"})
set(osc, "hz", 2)
patch(jack(osc, 0), r.out)
```

```result
song.micro: added a list of 1
```

See also: [`node`](lib-racks.md#node), [`role`](lib-racks.md#role), [`jack`](lib-racks.md#jack).

## role

```text
role(r, name)
```

Sets the job of the next module, which gives the stripe of colour under its name.

Table: Parameters of role

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | "osc", "filter", "env", "vca", "mix", "mod", "noise" or "util". |

> **Note:** It holds for one module. The modules of the other libraries set their own.

```spl alone
use "racks"
let r = rack("STRIPES")
style(r, "east")
role(r, "osc")
let osc = vco(r, "VCO")
patch(osc.saw, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`style`](lib-racks.md#style), [`module`](lib-racks.md#module).

## node

```text
node(m, part, kind, ins, outs, knobs)
```

Adds one node to a module, with the sockets and settings that show on its panel.

Table: Parameters of node

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the node inside the module. A part "osc" of the module "BUZZ" has the id "buzz.osc". |
| `kind` | string | The kind of node, such as "VCO", "LADDER", "FUNC", "GAIN" or "MULT". |
| `ins` | map | The inputs that show as jacks, each with its name on the panel, such as `{in: "IN"}`. |
| `outs` | map | The outputs that show as jacks, in the same form. |
| `knobs` | map | The settings that show as knobs, in the same form. |

Returns: (string) The id of the node.

```spl alone
use "racks"
let r = rack("DIRT BOX")
let osc = vco(r, "VCO")
let m = module(r, "DIRT")
let d = node(m, "d", "DRIVE", {in: "IN"}, {out: "OUT"}, {drive: "DIRT"})
patch(osc.saw, jack(d, 0))
patch(jack(d, 0), r.out)
```

```result
song.micro: added a list of 1
```

See also: [`module`](lib-racks.md#module), [`formula`](lib-racks.md#formula), [`set`](lib-racks.md#set), [`design.add`](cmd-design.md#design-add).

## formula

```text
formula(m, part, f, outs)
```

Adds a node that works out a formula at every sample.

Table: Parameters of formula

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the node inside the module. |
| `f` | string | The formula. A and B are its two inputs, as in "A * (1 - B)". |
| `outs` | map | The outputs that show as jacks, or an empty map. |

Returns: (string) The id of the node.

```spl alone
use "racks"
let r = rack("SQUARED")
let osc = vco(r, "VCO")
let m = module(r, "SHAPER")
let f = formula(m, "f", "A * A * A", {out: "OUT"})
patch(osc.tri, jack(f, 0))
patch(jack(f, 0), r.out)
```

```result
song.micro: added a list of 1
```

See also: [`node`](lib-racks.md#node), [`design.formula`](cmd-design.md#design-formula).

## set

```text
set(id, name, value)
```

Sets one setting of a node.

Table: Parameters of set

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node, as `node` returns it. |
| `name` | string | The setting, such as "hz", "amt" or "res". |
| `value` | number | The value, in the unit of that setting. |

```spl alone
use "racks"
let r = rack("OCTAVE UP")
let osc = vco(r, "VCO")
set("vco.osc", "hz", 2)
patch(osc.saw, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`node`](lib-racks.md#node), [`design.param`](cmd-design.md#design-param).

## wire

```text
wire(from, to, port)
```

Plugs the first output of one node into an input of another. Use it between the nodes inside a module.

Table: Parameters of wire

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | string | The id of the node that sends. |
| `to` | string | The id of the node that receives. |
| `port` | whole number | Which input, counted from 0. |

```spl alone
use "racks"
let r = rack("SHAKE")
let m = module(r, "SHAKER")
let n = node(m, "n", "NOISE", {}, {}, {})
let g = node(m, "g", "GAIN", {}, {out: "OUT"}, {amt: "LEVEL"})
wire(n, g, 0)
patch(jack(g, 0), r.out)
```

```result
song.micro: added a list of 1
```

See also: [`patch`](lib-racks.md#patch), [`jack`](lib-racks.md#jack), [`design.wire`](cmd-design.md#design-wire).

## jack

```text
jack(id, port)
```

Names one socket of a node, so that `patch` can use it.

Table: Parameters of jack

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `port` | whole number | Which socket, counted from 0. Inputs and outputs are counted apart. |

Returns: (map) The jack, with `id` and `port`.

```spl alone
use "racks"
say jack("vco.osc", 1)
```

```result
{id: "vco.osc", port: 1}
```

See also: [`patch`](lib-racks.md#patch), [`node`](lib-racks.md#node).

## panel

```text
panel(r, names, start)
```

Adds the four knobs of the voice as jacks, so that a knob on the operator can move anything in the rack.

Table: Parameters of panel

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `names` | list of strings | Up to four names. The first is the SHAPE knob of the operator. |
| `start` | list of numbers | Where knobs 2 to 4 stand, 0 to 100. Give one number fewer than the names. |

Returns: (map) A map of jacks: `k1`, `k2`, `k3` and `k4`, one for each name. Each gives 0 to 1.

```spl alone
use "racks"
track.select t=2
let r = rack("KNOBS")
let osc = vco(r, "VCO")
let filter = vcf(r, "VCF")
let p = panel(r, ["OPEN", "WIDTH"], [30])
patch(p.k1, filter.cv)
patch(p.k2, osc.pwm)
patch(osc.pulse, filter.input)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "KNOBS"
and 3 more changes
```

See also: [`design.knob`](cmd-design.md#design-knob), [`design.setting`](cmd-design.md#design-setting), [`rack`](lib-racks.md#rack).

## vco

```text
vco(r, name)
```

Adds an oscillator locked to the key. It gives a saw, a pulse, a triangle and a sine at the pitch of the note.

Table: Parameters of vco

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `key` and `pwm`, which moves the width of the pulse, and outputs `saw`, `pulse`, `tri` and `sine`.

> **Note:** Its one knob is WIDTH, 0.5 at first, which is a square wave.

```spl alone
use "racks"
track.select t=2
let r = rack("PULSE")
let osc = vco(r, "VCO")
let wob = lfo(r, "LFO", 0.01, 0.3)
patch(wob.out, osc.pwm)
patch(osc.pulse, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PULSE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`vco_free`](lib-racks.md#vco-free), [`complex`](lib-racks.md#complex), [`oscillator`](lib-east.md#oscillator).

## vco_free

```text
vco_free(r, name, tune)
```

Adds an oscillator that runs on its own pitch and wanders by a few cents. Mix it with a locked one for a thick sound.

Table: Parameters of vco_free

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Its pitch as a multiple of the note: 1.005 beats slowly, 2 is an octave up, 0.5 an octave down. |

Returns: (map) A map of jacks: outputs `saw`, `pulse` and `sine`.

> **Note:** Knobs: TUNE, and EDGE, which is how square the pulse is.

```spl alone
use "racks"
track.select t=2
let r = rack("FAT")
let a = vco(r, "VCO 1")
let b = vco_free(r, "VCO 2", 1.005)
let mix = mixer(r, "MIX")
patch(a.saw, mix.in1)
patch(b.saw, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FAT"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`vco`](lib-racks.md#vco), [`mixer`](lib-racks.md#mixer).

## vcf

```text
vcf(r, name)
```

Adds a low-pass filter of four poles.

Table: Parameters of vcf

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `cv` for an envelope, `mod` for a second control and `bright`, and the output `out`.

> **Note:** CUTOFF starts at harmonic 10, ENV adds 30 harmonics at the top of the `cv`, MOD adds 6 for `mod`, and RES starts at 0.4. At RES 1 the filter sings.

```spl alone
use "racks"
track.select t=2
let r = rack("ZAP")
let osc = vco(r, "VCO")
let filter = vcf(r, "VCF")
let shape = env(r, "ENV", 1, 180, 0.1)
patch(osc.saw, filter.input)
patch(shape.out, filter.cv)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ZAP"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`lpg`](lib-racks.md#lpg), [`env`](lib-racks.md#env), [`ladder`](lib-east.md#ladder).

## env

```text
env(r, name, attack, decay, sustain)
```

Adds an envelope that follows the key: up, down to a held level, and down to nothing when the key lifts.

Table: Parameters of env

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `attack` | number | The time to the top, in milliseconds. |
| `decay` | number | The time down to the held level, in milliseconds. The release starts at the same length. |
| `sustain` | number | The held level, 0 to 1. |

Returns: (map) A map of jacks: the output `out`, 0 to 1.

> **Note:** Its knobs are ATTACK, DECAY, SUSTAIN and RELEASE.

```spl alone
use "racks"
track.select t=2
let r = rack("SWELL")
let osc = vco(r, "VCO")
let shape = env(r, "ENV", 400, 300, 0.7)
let amp = vca(r, "VCA")
patch(osc.saw, amp.input)
patch(shape.out, amp.cv)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SWELL"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`func`](lib-racks.md#func), [`vca`](lib-racks.md#vca), [`adsr`](lib-east.md#adsr).

## vca

```text
vca(r, name)
```

Adds an amplifier: the signal multiplied by a control. With nothing in the control it is silent.

Table: Parameters of vca

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

```spl alone
use "racks"
track.select t=2
let r = rack("GATED")
let osc = vco(r, "VCO")
let shape = env(r, "ENV", 5, 100, 0.8)
let amp = vca(r, "VCA")
patch(osc.tri, amp.input)
patch(shape.out, amp.cv)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "GATED"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`env`](lib-racks.md#env), [`mixer`](lib-racks.md#mixer), [`amp`](lib-east.md#amp).

## mixer

```text
mixer(r, name)
```

Adds a mixer of three signals, each with its own level. The levels start at 0.5.

Table: Parameters of mixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `in2` and `in3`, and the output `out`.

```spl alone
use "racks"
track.select t=2
let r = rack("SAW AND HISS")
let osc = vco(r, "VCO")
let hiss = noise(r, "NOISE")
let mix = mixer(r, "MIX")
patch(osc.saw, mix.in1)
patch(hiss.out, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SAW AND HISS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`patch`](lib-racks.md#patch), [`mixer4`](lib-east.md#mixer4).

## noise

```text
noise(r, name)
```

Adds white noise, at half level to start.

Table: Parameters of noise

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the output `out`.

```spl alone
use "racks"
track.select t=2
let r = rack("HAT")
let hiss = noise(r, "NOISE")
let shape = env(r, "ENV", 1, 60, 0)
let amp = vca(r, "VCA")
patch(hiss.out, amp.input)
patch(shape.out, amp.cv)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "HAT"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`random`](lib-racks.md#random), [`noisesource`](lib-east.md#noisesource).

## lfo

```text
lfo(r, name, rate, depth)
```

Adds a slow sine wave whose speed follows the key.

Table: Parameters of lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Cycles in each cycle of the note. 0.02 is about two a second at A2, and faster on higher keys. |
| `depth` | number | How far it swings to each side of 0. |

Returns: (map) A map of jacks: the output `out`.

> **Note:** For a speed in hertz that stays the same on every key, use `lfo2` of the east library.

```spl alone
use "racks"
track.select t=2
let r = rack("WAH")
let osc = vco(r, "VCO")
let filter = vcf(r, "VCF")
let slow = lfo(r, "LFO", 0.02, 0.8)
patch(osc.saw, filter.input)
patch(slow.out, filter.mod)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "WAH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`lfo2`](lib-east.md#lfo2), [`random`](lib-racks.md#random).

## random

```text
random(r, name, slew, depth)
```

Adds a random control that takes a new value eight times a second.

Table: Parameters of random

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `slew` | number | How long it slides to each new value, in milliseconds. 0 jumps. |
| `depth` | number | How far the values reach to each side of 0. |

Returns: (map) A map of jacks: the output `out`.

```spl alone
use "racks"
track.select t=2
let r = rack("SAMPLE AND HOLD")
let osc = vco(r, "VCO")
let filter = vcf(r, "VCF")
let dice = random(r, "DICE", 5, 1)
patch(osc.saw, filter.input)
patch(dice.out, filter.mod)
patch(filter.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SAMPLE AND HOLD"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`noise`](lib-racks.md#noise), [`uncertainty`](lib-west.md#uncertainty), [`samplehold`](lib-east.md#samplehold).

## complex

```text
complex(r, name)
```

Adds a sine wave whose phase a second oscillator pushes, for bell and clang tones.

Table: Parameters of complex

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `key` and `fm`, which deepens the push, and outputs `out` and `mod`, the second oscillator alone.

> **Note:** RATIO is the pitch of the second oscillator as a multiple of the note, 2 at first. INDEX is the depth, 0.25 at first.

```spl alone
use "racks"
track.select t=2
let r = rack("BELL")
let osc = complex(r, "COMPLEX")
let hit = func(r, "HIT", 1, 600)
patch(hit.out, osc.fm)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BELL"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complexosc`](lib-west.md#complexosc), [`folder`](lib-racks.md#folder).

## folder

```text
folder(r, name)
```

Adds a wavefolder. As the level rises, the peaks of the wave turn back on themselves and add harmonics.

Table: Parameters of folder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, which folds further, and the output `out`.

> **Note:** FOLD starts at 0.25, where a full wave begins to turn. DEPTH is how much the control adds.

```spl alone
use "racks"
track.select t=2
let r = rack("FOLDED")
let osc = vco(r, "VCO")
let fold = folder(r, "FOLD")
let hit = func(r, "HIT", 5, 400)
patch(osc.sine, fold.input)
patch(hit.out, fold.cv)
patch(fold.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FOLDED"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`wavefolder`](lib-west.md#wavefolder), [`complex`](lib-racks.md#complex).

## lpg

```text
lpg(r, name)
```

Adds a low-pass gate. One control opens the level and the tone together, and both close slowly, as a struck bar fades.

Table: Parameters of lpg

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

> **Note:** LAG is the time it takes to open, 4 ms. RANGE and OFFSET set how far the filter opens, in harmonics. RES starts at 0.3.

```spl alone
use "racks"
track.select t=2
let r = rack("BONGO")
let osc = complex(r, "COMPLEX")
let gate = lpg(r, "GATE")
let hit = func(r, "HIT", 1, 40)
patch(osc.out, gate.input)
patch(hit.out, gate.cv)
patch(gate.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BONGO"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`func`](lib-racks.md#func), [`vcf`](lib-racks.md#vcf), [`gate`](lib-west.md#gate).

## func

```text
func(r, name, rise, fall)
```

Adds a function: one rise and one fall when the key goes down, as high as the key was struck.

Table: Parameters of func

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rise` | number | The time up, in milliseconds. |
| `fall` | number | The time down, in milliseconds. |

Returns: (map) A map of jacks: the output `out`, 0 to the velocity.

> **Note:** It does not hold while the key is down. Use `env` for that.

```spl alone
use "racks"
track.select t=2
let r = rack("BLIP")
let osc = vco(r, "VCO")
let hit = func(r, "HIT", 2, 120)
let amp = vca(r, "VCA")
patch(osc.tri, amp.input)
patch(hit.out, amp.cv)
patch(amp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BLIP"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`env`](lib-racks.md#env), [`function`](lib-west.md#function).

## Related topics

- [Modular racks](../racks.md)
- [The sound of a track](../sound.md)
