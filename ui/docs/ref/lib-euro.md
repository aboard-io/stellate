# The euro library

<!-- reference -->

The euro library holds what a Eurorack module is made with: a case, a panel, and the knobs and inputs that modules share. The modules themselves are in the libraries that use it.

```text
use "euro"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

`use "euro-systems"` brings every module.

- [euro-sources](lib-euro-sources.md): the key, oscillators and noise.
- [euro-sound](lib-euro-sound.md): more sources and filters.
- [euro-shapers](lib-euro-shapers.md): filters, amplifiers, mixers and the way out.
- [euro-control](lib-euro-control.md): envelopes, slow waves and other voltages.
- [euro-sequence](lib-euro-sequence.md): clocks and sequencers.
- [euro-tools](lib-euro-tools.md): switches, dividers and gates.
- [euro-models](lib-euro-models.md): struck and blown bodies.
- [euro-units](lib-euro-units.md): the models of the engine.
- [euro-effects](lib-euro-effects.md): every effect as a module.
- [euro-voices](lib-euro-voices.md): whole voices and drums.
- [euro-cube](lib-euro-cube.md): the cube, the key and other tracks.

A cord can carry a sound, from -1 to 1. It can carry an envelope, a gate or a trigger, from 0 to 1. It can also carry a pitch in octaves, where 0.25 is three semitones. The oscillators follow the key already, so V/OCT adds to it. A frequency marked x is times the key.

Each part of a module is a node, and its id is the name of the module in small letters with no spaces, a dot and the part: `lowpassgate.g1`. The tables of knobs give the part and the setting, which `turn` takes.

Table: Functions of euro

| Function | What it does |
| --- | --- |
| [`eurorack`](#eurorack) | Makes a rack that stands in a Eurorack case. |
| [`unit`](#unit) | Begins a module of your own for a case. |
| [`pot`](#pot) | Adds a knob that is a number to wire from. |
| [`dialed`](#dialed) | Sets a knob that is a setting of a node: where it starts, its unit and its range. |
| [`capped`](#capped) | Sets the size of a knob and its cap. |
| [`att`](#att) | Adds an input with a knob that turns it up, off or upside down. |
| [`octin`](#octin) | Adds an input that counts in octaves, with a knob for how far it moves things. |
| [`two`](#two) | Adds a node with two signals wired into it. |
| [`cutoff`](#cutoff) | Adds the CUTOFF knob of a filter, with two inputs that move it in octaves. |
| [`pitched`](#pitched) | Adds the TUNE, RATE and KEYS knobs of an oscillator. |
| [`pace`](#pace) | Adds a knob for a speed in hertz, with an input named RATE CV that moves it in octaves. |
| [`clockin`](#clockin) | Adds a CLOCK input. |
| [`shaped`](#shaped) | Adds an envelope of four stages, with a slider for each. |
| [`fallen`](#fallen) | Adds a fall from 1 to 0 that a gate starts, with a knob for how long it takes. |
| [`drifting`](#drifting) | Adds the drift of an old oscillator: a small, slow wander of the pitch. |
| [`level`](#level) | Adds an output with a LEVEL knob. |
| [`turn`](#turn) | Turns a knob of a module that is in the rack already. |

## eurorack

```text
eurorack(name, rows, hp)
```

Makes a rack that stands in a Eurorack case.

Table: Parameters of eurorack

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the design. |
| `rows` | whole number | How many rows the case has, 1 to 6. |
| `hp` | whole number | How wide each row is in HP, 20 to 208. |

Returns: (map) The rack, as `rack` returns it.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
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

See also: [`rack`](lib-racks.md#rack), [`design.case`](cmd-design.md#design-case), [`unit`](lib-euro.md#unit).

## unit

```text
unit(r, name, group, depth, plus, minus, plate)
```

Begins a module of your own for a case. The nodes added to it next are drawn as one panel.

Table: Parameters of unit

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `group` | string | The drawer that the module is kept in: "SOURCE", "FILTER", "SHAPE", "CONTROL", "SEQUENCE", "UTILITY" or "MODEL". |
| `depth` | whole number | How deep it is, in millimeters. |
| `plus` | whole number | The current it takes from +12 V, in milliamperes. |
| `minus` | whole number | The current it takes from -12 V, in milliamperes. |
| `plate` | string | The color of its panel, such as "#1d2126". An empty string is plain aluminium. |

Returns: (map) The module, which `node` and the other functions here take.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let v = pot(m, "v", "VOLTS", 0.5, "", 0, 1)
say v
```

```result
mine.v
```

See also: [`module`](lib-racks.md#module), [`design.place`](cmd-design.md#design-place).

## pot

```text
pot(m, part, label, start, unit, low, high)
```

Adds a knob that is a number to wire from.

Table: Parameters of pot

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `label` | string | The name on the panel. |
| `start` | number | Where the knob stands at first, in the numbers of the module. |
| `unit` | string | "%" for 0 to 1, "st" for octaves shown in semitones, "Hz", "ms", "oct", "x", "switch", an empty string, or the names of its places, as in "SAW/PULSE". |
| `low` | number | The lowest number that the knob shows. |
| `high` | number | The highest number that the knob shows. |

Returns: (string) The id of the node.

> **Note:** The start is in the numbers of the module and the range is as shown. A knob in semitones that starts at 0.25 shows 3.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let v = pot(m, "pitch", "PITCH", 0.25, "st", -12, 12)
say v
```

```result
mine.pitch
```

See also: [`dialed`](lib-euro.md#dialed), [`capped`](lib-euro.md#capped), [`count`](lib-euro-tools.md#count).

## dialed

```text
dialed(id, param, start, unit, low, high)
```

Sets a knob that is a setting of a node: where it starts, its unit and its range.

Table: Parameters of dialed

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `param` | string | The setting of the node, such as "v", "amt" or "hz". |
| `start` | number | Where the knob stands at first, in the numbers of the node. |
| `unit` | string | The unit, as `pot` takes it. |
| `low` | number | The lowest number that the knob shows. |
| `high` | number | The highest number that the knob shows. |

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let g = node(m, "g", "GAIN", {in: "IN"}, {out: "OUT"}, {amt: "LEVEL"})
dialed(g, "amt", 0.8, "%", 0, 100)
```

```result
song.micro: added a list of 1
```

See also: [`pot`](lib-euro.md#pot), [`design.dial`](cmd-design.md#design-dial).

## capped

```text
capped(id, param, size, cap)
```

Sets the size of a knob and its cap.

Table: Parameters of capped

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `param` | string | The setting of the node, such as "v", "amt" or "hz". |
| `size` | string | "sm", "md" or "lg". |
| `cap` | string | "skirt", "bar", "dial", "mini", "black", "pale", or a color: "red", "orange", "yellow", "green", "navy" or "violet". |

> **Note:** The modules here use red for resonance, orange for drive, green for a decay, yellow for how far a cord moves something and black for a level.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let v = pot(m, "cut", "CUTOFF", 4, "x", 0.1, 60)
capped(v, "v", "lg", "navy")
```

```result
song.micro: added a list of 1
```

See also: [`pot`](lib-euro.md#pot), [`design.dial`](cmd-design.md#design-dial).

## att

```text
att(m, part, input, label, start)
```

Adds an input with a knob that turns it up, off or upside down.

Table: Parameters of att

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `input` | string | The name on the jack. |
| `label` | string | The name on the panel. |
| `start` | number | Where the knob stands at first, -1 to 1. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let a = att(m, "in", "IN", "AMOUNT", 1)
say jack(a, 0)
```

```result
{id: "mine.in", port: 0}
```

See also: [`octin`](lib-euro.md#octin), [`offsets`](lib-euro-control.md#offsets).

## octin

```text
octin(m, part, input, label, start)
```

Adds an input that counts in octaves, with a knob for how far it moves things.

Table: Parameters of octin

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `input` | string | The name on the jack. |
| `label` | string | The name on the panel. |
| `start` | number | Where the knob stands at first, in octaves. |

Returns: (map) `id`, the node with the jack, and `amt`, the node to wire from.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let c = octin(m, "c1", "CV 1", "CV 1 AMT", 3)
say keys(c)
```

```result
["id", "amt"]
```

See also: [`cutoff`](lib-euro.md#cutoff), [`octaves`](lib-matrix.md#octaves).

## two

```text
two(m, part, kind, a, b)
```

Adds a node with two signals wired into it.

Table: Parameters of two

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `kind` | string | The kind of node, such as "ADD", "MULT", "MAX" or "Cx". |
| `a` | string | The id of the node that goes into its first input. |
| `b` | string | The id of the node that goes into its second input. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let a = pot(m, "a", "A", 0.5, "", 0, 1)
let b = pot(m, "b", "B", 0.5, "", 0, 1)
say two(m, "sum", "ADD", a, b)
```

```result
mine.sum
```

See also: [`formula`](lib-racks.md#formula), [`wire`](lib-racks.md#wire).

## cutoff

```text
cutoff(m, start)
```

Adds the CUTOFF knob of a filter, with two inputs that move it in octaves.

Table: Parameters of cutoff

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `start` | number | Where the knob stands at first, times the key. |

Returns: (map) `hz`, the node to wire into a filter, and the jacks `cv1` and `cv2`.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let c = cutoff(m, 4)
say keys(c)
```

```result
["hz", "cv1", "cv2"]
```

See also: [`filtered`](lib-euro-voices.md#filtered), [`ladder`](lib-euro-shapers.md#ladder).

## pitched

```text
pitched(m, tune, rate)
```

Adds the TUNE, RATE and KEYS knobs of an oscillator.

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `tune` | number | Where TUNE stands at first, times the key. |
| `rate` | number | Where RATE stands at first, in hertz. The oscillator runs at it when KEYS is off. |

Returns: (string) The id of the node that gives the frequency.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let hz = pitched(m, 1, 5)
say hz
```

```result
mine.hz
```

See also: [`tuned`](lib-matrix.md#tuned), [`oscillator`](lib-euro-sources.md#oscillator).

## pace

```text
pace(m, label, start, low, high)
```

Adds a knob for a speed in hertz, with an input named RATE CV that moves it in octaves.

Table: Parameters of pace

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `label` | string | The name on the panel. |
| `start` | number | Where the knob stands at first, in hertz. |
| `low` | number | The lowest number that the knob shows. |
| `high` | number | The highest number that the knob shows. |

Returns: (map) `id`, the node to wire from, and `cv`, the jack.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let p = pace(m, "RATE", 2, 0.05, 50)
say keys(p)
```

```result
["id", "cv"]
```

See also: [`lfo4`](lib-euro-control.md#lfo4), [`octin`](lib-euro.md#octin).

## clockin

```text
clockin(m, beats)
```

Adds a CLOCK input. The beat of the song runs it until a cord takes its place.

Table: Parameters of clockin

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `beats` | number | How long a step is at first, in beats. 0.25 is a sixteenth. |

Returns: (string) The id of the node that gives the gate.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let c = clockin(m, 0.25)
say jack(c, 0)
```

```result
{id: "mine.clkin", port: 0}
```

See also: [`clocks`](lib-euro-sequence.md#clocks), [`gatein`](lib-matrix.md#gatein).

## shaped

```text
shaped(m, p, gate, names, at, label)
```

Adds an envelope of four stages, with a slider for each.

Table: Parameters of shaped

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `p` | string | What the names of its nodes start with. |
| `gate` | string | The id of the node that the gate comes from. |
| `names` | list of strings | The names of the four sliders. |
| `at` | list of numbers | Where they start: attack and decay in milliseconds, sustain 0 to 1, release in milliseconds. |
| `label` | string | The name on the jack of its output. |

Returns: (string) The id of the node that gives the envelope.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let g = gatein(m, "gate", "GATE")
say shaped(m, "e", g, ["ATTACK", "DECAY", "SUSTAIN", "RELEASE"], [3, 400, 0.7, 250], "OUT")
```

```result
mine.eout
```

See also: [`adsr`](lib-matrix.md#adsr), [`envelope`](lib-euro-control.md#envelope).

## fallen

```text
fallen(m, p, gate, label, ms)
```

Adds a fall from 1 to 0 that a gate starts, with a knob for how long it takes.

Table: Parameters of fallen

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `p` | string | The name of the new node inside the module. The names of the other nodes start with it. |
| `gate` | string | The id of the node that the gate comes from. |
| `label` | string | The name on the panel. |
| `ms` | number | Where the knob stands at first, in milliseconds. |

Returns: (string) The id of the node that gives the fall.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let g = gatein(m, "gate", "GATE")
say fallen(m, "fall", g, "DECAY", 300)
```

```result
mine.fall
```

See also: [`shaped`](lib-euro.md#shaped), [`kick`](lib-euro-voices.md#kick).

## drifting

```text
drifting(m)
```

Adds the drift of an old oscillator: a small, slow wander of the pitch.

Table: Parameters of drifting

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |

Returns: (string) The id of the node, which gives octaves.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let d = drifting(m)
say d
```

```result
mine.drift
```

See also: [`DRIFT`](words-dsp.md#drift), [`pitched`](lib-euro.md#pitched).

## level

```text
level(m, part, from, label, start)
```

Adds an output with a LEVEL knob.

Table: Parameters of level

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `from` | string | The id of the node to read. |
| `label` | string | The name on the jack. |
| `start` | number | Where the knob stands at first, 0 to 1. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let n = node(m, "n", "NOISE", {}, {}, {})
let o = level(m, "o", n, "OUT", 0.5)
say jack(o, 0)
```

```result
{id: "mine.o", port: 0}
```

See also: [`pot`](lib-euro.md#pot), [`jack`](lib-racks.md#jack).

## turn

```text
turn(name, part, param, value)
```

Turns a knob of a module that is in the rack already.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate. |
| `part` | string | The name of the node inside the module, as the tables of knobs give it. |
| `param` | string | The setting of the node, such as "v", "amt" or "hz". |
| `value` | number | The value, in the numbers of the module. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let f = ladder(r, "LADDER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, f.input], [f.out, way.in1]])
turn("LADDER", "cut", "v", 2)
turn("LADDER", "f", "res", 0.9)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

See also: [`set`](lib-racks.md#set), [`turn`](lib-matrix-systems.md#turn).

## Related topics

- [Modular racks](../racks.md)
