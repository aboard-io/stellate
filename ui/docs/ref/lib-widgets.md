# The widgets library

<!-- reference -->

WIDGETS: controls a document's cell puts under itself, to change what is playing (docs, in the Library). use "widgets".

```text
use "widgets"
```

It brings in [`controls`](lib-controls.md), and their functions work too.

Table: Functions of widgets

| Function | What it does |
| --- | --- |
| [`knob`](#knob) | A knob: a whole number from LOW to HIGH, starting at INITIAL. |
| [`toggle`](#toggle) | On or off: true or false. |
| [`xypad`](#xypad) | Two numbers from one finger: .x across and .y up, each 0 to 100. |
| [`stepgrid`](#stepgrid) | Rows of steps to switch on and off: ROWS their names, INITIAL a line of x and . |
| [`wavecube`](#wavecube) | A place in one of the machine's wave cubes (SAW, FM, VOWELS ...): .x, .y and .z, each 0 to 127, for an oscillator's table position. |

## knob

```text
knob(key, label, low, high, initial)
```

A knob: a whole number from LOW to HIGH, starting at INITIAL.

Table: Parameters of knob

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `low` |  |  |
| `high` |  |  |
| `initial` |  |  |

## toggle

```text
toggle(key, label, initial)
```

On or off: true or false.

Table: Parameters of toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `initial` |  |  |

## xypad

```text
xypad(key, xlabel, ylabel, x, y)
```

Two numbers from one finger: .x across and .y up, each 0 to 100.

Table: Parameters of xypad

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `xlabel` |  |  |
| `ylabel` |  |  |
| `x` |  |  |
| `y` |  |  |

## stepgrid

```text
stepgrid(key, label, rows, initial)
```

Rows of steps to switch on and off: ROWS their names, INITIAL a line of x and . for each. .value is a list of lines.

Table: Parameters of stepgrid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `rows` |  |  |
| `initial` |  |  |

## wavecube

```text
wavecube(key, table, x, y, z)
```

A place in one of the machine's wave cubes (SAW, FM, VOWELS ...): .x, .y and .z, each 0 to 127, for an oscillator's table position. Drag in the cube for X and Y, the rail for Z.

Table: Parameters of wavecube

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `table` |  |  |
| `x` |  |  |
| `y` |  |  |
| `z` |  |  |
