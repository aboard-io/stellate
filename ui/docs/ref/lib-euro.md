# The euro library

<!-- reference -->

EURORACK (docs/EURORACK.md): what a module for a case is made with. A case is rows of HP with a depth and a supply; a.

```text
use "euro"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

Table: Functions of euro

| Function | What it does |
| --- | --- |
| [`eurorack`](#eurorack) | A new rack in a case of ROWS rows, HP wide. |
| [`unit`](#unit) | A module begun: GROUP is where the drawer keeps it, DEPTH in mm, PLUS and MINUS the mA it takes from +12 V and -12 V, PLATE its panel's colour ("" plain aluminium). |
| [`pot`](#pot) | A knob called LABEL: a number to wire from, START in the module's own numbers. |
| [`dialed`](#dialed) | The unit and reach of a knob that is a node's own setting. |
| [`capped`](#capped) | How a knob looks: SIZE "sm", "md" or "lg"; CAP "skirt", "bar", "dial", "mini", "black", "pale", or a colour, "red", "orange", "yellow", "green", "navy", "violet". |
| [`att`](#att) | An input with a knob that turns it up, off, or upside down. |
| [`octin`](#octin) | An input of octaves with an amount, as a control. |
| [`two`](#two) |  |
| [`cutoff`](#cutoff) | A filter's CUTOFF, times the key, with two inputs of octaves. |
| [`pitched`](#pitched) | An oscillator's frequency: TUNE times the key, or RATE Hz with KEYS off. |
| [`pace`](#pace) | A rate in Hz called LABEL, moved by an input of octaves. |
| [`clockin`](#clockin) | A clock input: the song's beat, a gate every BEATS, until a cord takes its place. |
| [`shaped`](#shaped) | Attack, decay, sustain and release on a gate, as knobs. |
| [`fallen`](#fallen) | A fall from 1 over a knob of milliseconds, fired by a gate. |
| [`drifting`](#drifting) | An old oscillator's drift, in octaves. |
| [`level`](#level) | Outputs level LVL, named LABEL. |
| [`turn`](#turn) | The knob PARAM of node PART in module NAME, set. |

## eurorack

```text
eurorack(name, rows, hp)
```

A new rack in a case of ROWS rows, HP wide.

Table: Parameters of eurorack

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `rows` |  |  |
| `hp` |  |  |

## unit

```text
unit(r, name, group, depth, plus, minus, plate)
```

A module begun: GROUP is where the drawer keeps it, DEPTH in mm, PLUS and MINUS the mA it takes from +12 V and -12 V, PLATE its panel's colour ("" plain aluminium).

Table: Parameters of unit

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `group` |  |  |
| `depth` |  |  |
| `plus` |  |  |
| `minus` |  |  |
| `plate` |  |  |

## pot

```text
pot(m, part, label, start, unit, low, high)
```

A knob called LABEL: a number to wire from, START in the module's own numbers. UNIT "%" (0 to 1), "st" (octaves, shown in semitones), "Hz", "ms", "oct", "x", "" or "switch", or its places' names "SAW/PULSE"; LOW and HIGH as they are shown.

Table: Parameters of pot

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `label` |  |  |
| `start` |  |  |
| `unit` |  |  |
| `low` |  |  |
| `high` |  |  |

## dialed

```text
dialed(id, param, start, unit, low, high)
```

The unit and reach of a knob that is a node's own setting.

Table: Parameters of dialed

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `param` |  |  |
| `start` |  |  |
| `unit` |  |  |
| `low` |  |  |
| `high` |  |  |

## capped

```text
capped(id, param, size, cap)
```

How a knob looks: SIZE "sm", "md" or "lg"; CAP "skirt", "bar", "dial", "mini", "black", "pale", or a colour, "red", "orange", "yellow", "green", "navy", "violet". The case's own way: resonance red, drive orange, a decay green, how far a cord moves something yellow, a level black, a number of steps a bar. A knob that does not say has its drawer's cap.

Table: Parameters of capped

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `param` |  |  |
| `size` |  |  |
| `cap` |  |  |

## att

```text
att(m, part, input, label, start)
```

An input with a knob that turns it up, off, or upside down.

Table: Parameters of att

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `input` |  |  |
| `label` |  |  |
| `start` |  |  |

## octin

```text
octin(m, part, input, label, start)
```

An input of octaves with an amount, as a control.

Table: Parameters of octin

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `input` |  |  |
| `label` |  |  |
| `start` |  |  |

## two

```text
two(m, part, kind, a, b)
```

Table: Parameters of two

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `kind` |  |  |
| `a` |  |  |
| `b` |  |  |

## cutoff

```text
cutoff(m, start)
```

A filter's CUTOFF, times the key, with two inputs of octaves.

Table: Parameters of cutoff

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `start` |  |  |

## pitched

```text
pitched(m, tune, rate)
```

An oscillator's frequency: TUNE times the key, or RATE Hz with KEYS off.

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `tune` |  |  |
| `rate` |  |  |

## pace

```text
pace(m, label, start, low, high)
```

A rate in Hz called LABEL, moved by an input of octaves.

Table: Parameters of pace

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `label` |  |  |
| `start` |  |  |
| `low` |  |  |
| `high` |  |  |

## clockin

```text
clockin(m, beats)
```

A clock input: the song's beat, a gate every BEATS, until a cord takes its place.

Table: Parameters of clockin

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `beats` |  |  |

## shaped

```text
shaped(m, p, gate, names, at, label)
```

Attack, decay, sustain and release on a gate, as knobs.

Table: Parameters of shaped

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `p` |  |  |
| `gate` |  |  |
| `names` |  |  |
| `at` |  |  |
| `label` |  |  |

## fallen

```text
fallen(m, p, gate, label, ms)
```

A fall from 1 over a knob of milliseconds, fired by a gate.

Table: Parameters of fallen

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `p` |  |  |
| `gate` |  |  |
| `label` |  |  |
| `ms` |  |  |

## drifting

```text
drifting(m)
```

An old oscillator's drift, in octaves.

Table: Parameters of drifting

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## level

```text
level(m, part, from, label, start)
```

Outputs level LVL, named LABEL.

Table: Parameters of level

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `from` |  |  |
| `label` |  |  |
| `start` |  |  |

## turn

```text
turn(name, part, param, value)
```

The knob PARAM of node PART in module NAME, set.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `part` |  |  |
| `param` |  |  |
| `value` |  |  |
