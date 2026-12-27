# The matrix library

<!-- reference -->

The matrix library makes a rack that has no cords. Ten lines run above the modules and ten below, and every jack has a slider that stands at a line or is off.

```text
use "matrix"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Jacks whose sliders stand at the same line are joined. Sound runs on the lines above, and control on the lines below. Some jacks have a slider on both sides. When several outputs are on one line, the line carries their average.

The modules are in [matrix-sound](lib-matrix-sound.md) and [matrix-control](lib-matrix-control.md), and [matrix-systems](lib-matrix-systems.md) brings them all. A pitch is in octaves, an envelope runs from 0 to 1, and times are in milliseconds.

Table: Functions of matrix

| Function | What it does |
| --- | --- |
| [`matrixrack`](#matrixrack) | Gives a rack its lines, and five colors of panel to choose from. |
| [`out`](#out) | Names an output of a node as a jack with a slider. |
| [`into`](#into) | Names an input of a node as a jack with a slider. |
| [`sound`](#sound) | Joins jacks by moving their sliders to one line above the modules. |
| [`control`](#control) | Joins jacks by moving their sliders to one line below the modules. |
| [`linked`](#linked) | Joins a line of one cabinet to the same line of the cabinet under it. |
| [`octaves`](#octaves) | Turns a number of octaves into a number to multiply a frequency by. |
| [`twocv`](#twocv) | Adds two inputs for controls, each with an amount, and their sum. |
| [`tuned`](#tuned) | Adds the TUNE, RATE and KEYS knobs of an oscillator. |
| [`adsr`](#adsr) | Adds an envelope of four stages that a gate runs. |
| [`gatein`](#gatein) | Adds a gate input. |
| [`wireout`](#wireout) | Wires any output of a node into an input of another. |
| [`panned`](#panned) | Adds a PAN knob, which places a sound between left and right. |
| [`fourpans`](#fourpans) | Adds four inputs with a level and a pan each, and one MASTER. |
| [`twoways`](#twoways) | Adds the two inputs of an output module, IN 1 on the left and IN 2 on the right, with a level and a pan each. |

## matrixrack

```text
matrixrack(r)
```

Gives a rack its lines, and five colors of panel to choose from.

Table: Parameters of matrixrack

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |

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

See also: [`rack`](lib-racks.md#rack), [`design.matrix`](cmd-design.md#design-matrix), [`sound`](lib-matrix.md#sound).

## out

```text
out(id, port, side)
```

Names an output of a node as a jack with a slider.

Table: Parameters of out

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `port` | whole number | Which output, counted from 0. |
| `side` | string | Where it has its slider: "above" for sound, "below" for control, or "both". |

Returns: (map) The jack, which `sound` and `control` take.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let n = node(m, "n", "NOISE", {}, {out: "NOISE"}, {})
say out(n, 0, "above")
```

```result
{id: "mine.n", port: 0, dir: "out", side: "above"}
```

See also: [`into`](lib-matrix.md#into), [`design.side`](cmd-design.md#design-side).

## into

```text
into(id, port, side)
```

Names an input of a node as a jack with a slider.

Table: Parameters of into

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `port` | whole number | Which input, counted from 0. |
| `side` | string | Where it has its slider: "above" for sound, "below" for control, or "both". |

Returns: (map) The jack, which `sound` and `control` take.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let g = node(m, "g", "GAIN", {in: "IN"}, {}, {})
say into(g, 0, "above")
```

```result
{id: "mine.g", port: 0, dir: "in", side: "above"}
```

See also: [`out`](lib-matrix.md#out), [`design.side`](cmd-design.md#design-side).

## sound

```text
sound(line, jacks)
```

Joins jacks by moving their sliders to one line above the modules.

Table: Parameters of sound

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | whole number | The line, 1 to 10. 0 switches the sliders off. |
| `jacks` | list | The jacks. |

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
and 5 more changes
```

See also: [`control`](lib-matrix.md#control), [`design.slider`](cmd-design.md#design-slider).

## control

```text
control(line, jacks)
```

Joins jacks by moving their sliders to one line below the modules.

Table: Parameters of control

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | whole number | The line, 1 to 10. 0 switches the sliders off. |
| `jacks` | list | The jacks. |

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
sound(2, [f.filter, way.in1])
control(1, [e.env1, f.fcv1])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`sound`](lib-matrix.md#sound), [`design.slider`](cmd-design.md#design-slider).

## linked

```text
linked(row, side, line)
```

Joins a line of one cabinet to the same line of the cabinet under it.

Table: Parameters of linked

| Parameter | Type | Description |
| --- | --- | --- |
| `row` | whole number | The row of the upper cabinet, counted from 0. |
| `side` | string | "above" for the lines that carry sound, "below" for those that carry control. |
| `line` | whole number | The line, 1 to 10. |

```spl alone
use "matrix-systems"
track.select track=2
let r = rack("TWO CABINETS")
let c = maincabinet(r)
sequencewing(r, c)
plainvoice(c, [c.osc1.saw])
linked(0, "below", 3)
control(3, [c.seq.rowa, c.osc1.fm2])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`design.link`](cmd-design.md#design-link), [`sequencewing`](lib-matrix-systems.md#sequencewing).

## octaves

```text
octaves(m, part, from)
```

Turns a number of octaves into a number to multiply a frequency by. 1 becomes 2, and -1 becomes a half.

Table: Parameters of octaves

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `from` | string | The id of the node to read. |

Returns: (string) The id of the node.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let v = node(m, "v", "NUMBER", {}, {}, {v: "OCTAVE"})
say octaves(m, "up", v)
```

```result
mine.up
```

See also: [`twocv`](lib-matrix.md#twocv), [`octin`](lib-euro.md#octin).

## twocv

```text
twocv(m, part, names, amts, start)
```

Adds two inputs for controls, each with an amount, and their sum.

Table: Parameters of twocv

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | What the names of the nodes start with. |
| `names` | list of strings | The names of the two jacks. |
| `amts` | list of strings | The names of the two knobs. |
| `start` | list of numbers | Where the two knobs stand at first. |

Returns: (map) The jacks `in1` and `in2`, and `sum`, the node to wire from.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let c = twocv(m, "f", ["CV 1", "CV 2"], ["AMT 1", "AMT 2"], [1, 0])
say keys(c)
```

```result
["in1", "in2", "sum"]
```

See also: [`octaves`](lib-matrix.md#octaves), [`cutoff`](lib-euro.md#cutoff).

## tuned

```text
tuned(m, p, n, tune, rate)
```

Adds the TUNE, RATE and KEYS knobs of an oscillator.

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `p` | string | What the names of the nodes start with. |
| `n` | string | What comes after TUNE, RATE and KEYS on the panel, such as " 2", or an empty string. |
| `tune` | number | Where TUNE stands at first, times the key. |
| `rate` | number | Where RATE stands at first, in hertz. The oscillator runs at it when KEYS is 0. |

Returns: (string) The id of the node that gives the frequency.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
say tuned(m, "", "", 1, 5)
```

```result
mine.hz
```

See also: [`pitched`](lib-euro.md#pitched), [`osc1004`](lib-matrix-sound.md#osc1004).

## adsr

```text
adsr(m, p, gate, names, at, label)
```

Adds an envelope of four stages that a gate runs.

Table: Parameters of adsr

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `p` | string | What the names of its nodes start with. |
| `gate` | string | The id of the node that the gate comes from. |
| `names` | list of strings | The names of the four knobs. |
| `at` | list of numbers | Where they start: attack and decay in milliseconds, sustain 0 to 1, release in milliseconds. |
| `label` | string | The name on the jack of its output. |

Returns: (string) The id of the node that gives the envelope.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let g = gatein(m, "g", "GATE")
say adsr(m, "e", g, ["ATTACK", "DECAY", "SUSTAIN", "RELEASE"], [3, 400, 0.7, 250], "ENV")
```

```result
mine.eout
```

See also: [`shaped`](lib-euro.md#shaped), [`envelopes1003`](lib-matrix-control.md#envelopes1003).

## gatein

```text
gatein(m, part, name)
```

Adds a gate input. The key runs it until something else goes in.

Table: Parameters of gatein

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `name` | string | The name on the jack. |

Returns: (string) The id of the node.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
say gatein(m, "g", "GATE")
```

```result
mine.g
```

See also: [`clockin`](lib-euro.md#clockin), [`adsr`](lib-matrix.md#adsr).

## wireout

```text
wireout(from, out, to, port)
```

Wires any output of a node into an input of another. `wire` takes the first output alone.

Table: Parameters of wireout

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | string | The id of the node to read. |
| `out` | whole number | Which output of the first node, counted from 0. A PAN has its left side at 0 and its right at 1. |
| `to` | string | The id of the node that receives. |
| `port` | whole number | Which input, counted from 0. |

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let p = panned(m, "p", "PAN", {}, 0)
let g = node(m, "right", "GAIN", {}, {out: "RIGHT"}, {})
wireout(p, 1, g, 0)
```

```result
song.micro: added a list of 1
```

See also: [`wire`](lib-racks.md#wire), [`design.wire`](cmd-design.md#design-wire).

## panned

```text
panned(m, part, label, cv, start)
```

Adds a PAN knob, which places a sound between left and right.

Table: Parameters of panned

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `label` | string | The name on the panel. |
| `cv` | map | The jack that moves it, as in `{cv: "PAN CV"}`, or an empty map. |
| `start` | number | Where the knob stands at first, -1 for left to 1 for right. |

Returns: (string) The id of the node. Its outputs are left and right.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
say panned(m, "p", "PAN", {cv: "PAN CV"}, 0)
```

```result
mine.p
```

See also: [`wireout`](lib-matrix.md#wireout), [`PAN`](words-dsp.md#pan).

## fourpans

```text
fourpans(m)
```

Adds four inputs with a level and a pan each, and one MASTER.

Table: Parameters of fourpans

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |

Returns: (map) `g`, the four levels, `p`, the four pans, `all`, the master, and `left` and `right`, the two outputs.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let p = fourpans(m)
say keys(p)
```

```result
["g", "p", "all", "left", "right"]
```

See also: [`stereomix`](lib-matrix-control.md#stereomix), [`twoways`](lib-matrix.md#twoways).

## twoways

```text
twoways(m, start)
```

Adds the two inputs of an output module, IN 1 on the left and IN 2 on the right, with a level and a pan each. With a cable in one alone, that sound goes to both sides.

Table: Parameters of twoways

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `start` | number | Where the two levels stand at first, 0 to 1. |

Returns: (map) `id`, the node with the jacks, `p1` and `p2`, the pans, and `left` and `right`, the nodes to wire out.

```spl alone
use "matrix-systems"
let r = rack("CABINET")
matrixrack(r)
let m = module(r, "MINE")
let w = twoways(m, 0.6)
say keys(w)
```

```result
["id", "p1", "p2", "left", "right"]
```

See also: [`output`](lib-matrix-control.md#output), [`PAIR`](words-dsp.md#pair).

## Related topics

- [Modular racks](../racks.md)
