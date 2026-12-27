# The widgets library

<!-- reference -->

The widgets library makes the controls of a document cell: knobs, switches, an XY pad, step grids and a wave cube. It brings in the controls library, so sliders, menus and text lines work too.

```text
use "widgets"
```

It brings in [`controls`](lib-controls.md), and their functions work too.

A control is a map. Read its `value` in the cell, and the control appears under the cell. Moving it runs the cell again, and every cell that uses it. The program keeps what a person sets in `here.values`, under the key of the control, so the examples here show the starting values.

These five kinds are for document cells. A panel on **NOTES** takes only the controls of the controls library and the buttons of the panels library.

Table: Functions of widgets

| Function | What it does |
| --- | --- |
| [`knob`](#knob) | Makes a knob for a whole number. |
| [`toggle`](#toggle) | Makes a switch that is on or off. |
| [`xypad`](#xypad) | Makes a square pad that sets two numbers with one drag. |
| [`stepgrid`](#stepgrid) | Makes a grid of steps to switch on and off, with a row for each name. |
| [`wavecube`](#wavecube) | Makes a picture of one wave cube with a point to drag. |

## knob

```text
knob(key, label, low, high, initial)
```

Makes a knob for a whole number.

Table: Parameters of knob

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It differs from the key of every other control in the cell. |
| `label` | string | The words beside the control. |
| `low` | whole number | The lowest value. |
| `high` | whole number | The highest value. |
| `initial` | whole number | The starting value. A value outside the range is moved to the nearest end. |

Returns: a map with `value`, the number now.

```spl alone
use "widgets"
let cut = knob("cut", "Cutoff", 20, 120, 70)
track.select track=2
patch.value key="cut" value=cut.value
say song.tracks[2].patch.cut
```

```result
70
```

See also: [`slider`](lib-controls.md#slider), [`xypad`](lib-widgets.md#xypad).

## toggle

```text
toggle(key, label, initial)
```

Makes a switch that is on or off.

Table: Parameters of toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It differs from the key of every other control in the cell. |
| `label` | string | The words beside the control. |
| `initial` | true or false | The starting state. |

Returns: a map with `value`, `true` or `false`.

```spl alone
use "widgets"
let double = toggle("double", "Double time", true)
if double.value
  song.bpm value=160
end
say song.bpm
```

```result
160
```

See also: [`stepgrid`](lib-widgets.md#stepgrid), [`steps`](lib-controls.md#steps).

## xypad

```text
xypad(key, xlabel, ylabel, x, y)
```

Makes a square pad that sets two numbers with one drag.

Table: Parameters of xypad

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It differs from the key of every other control in the cell. |
| `xlabel` | string | The name of the direction across. |
| `ylabel` | string | The name of the direction up. |
| `x` | whole number | The starting place across, 0 to 100. |
| `y` | whole number | The starting place up, 0 to 100. |

Returns: a map with `x` and `y`, the two numbers now, and `value`, a list of both.

```spl alone
use "widgets"
let pad = xypad("tone", "Cutoff", "Resonance", 60, 25)
say f"Cutoff {pad.x}, resonance {pad.y}"
```

```result
Cutoff 60, resonance 25
```

See also: [`wavecube`](lib-widgets.md#wavecube), [`knob`](lib-widgets.md#knob).

## stepgrid

```text
stepgrid(key, label, rows, initial)
```

Makes a grid of steps to switch on and off, with a row for each name.

Table: Parameters of stepgrid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It differs from the key of every other control in the cell. |
| `label` | string | The words beside the control. |
| `rows` | list | The names of the rows, from the top. |
| `initial` | list | The starting state: a string for each row, `x` for a step that is on and `.` for one that is off. |

Returns: a map with `value`, a list of strings in the same form.

```spl alone
use "widgets"
let beat = stepgrid("beat", "Beat", ["KICK", "SNARE"], ["x...x...", "..x...x."])
for line in beat.value as i
  say f"{beat.rows[i]} {line}"
end
```

```result
KICK x...x...
SNARE ..x...x.
```

See also: [`steps`](lib-controls.md#steps), [`toggle`](lib-widgets.md#toggle).

## wavecube

```text
wavecube(key, table, x, y, z)
```

Makes a picture of one wave cube with a point to drag. The square moves the point in X and Y, and the rail beside it moves Z.

Table: Parameters of wavecube

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It differs from the key of every other control in the cell. |
| `table` | string | The name of a wave cube, such as "SAW", "FM" or "VOWELS". |
| `x` | whole number | The starting place on X, 0 to 127. |
| `y` | whole number | The starting place on Y, 0 to 127. |
| `z` | whole number | The starting place on Z, 0 to 127. |

Returns: a map with `x`, `y` and `z`, the place now, and `value`, a list of the three.

```spl alone
use "widgets"
let place = wavecube("place", "VOWELS", 40, 90, 0)
track.select track=2
op.shape operator=0 table=place.table
op.value operator=0 key="pos" value=place.x
op.value operator=0 key="posY" value=place.y
say song.tracks[2].patch.ops[0].pos
```

```result
40
```

See also: [`xypad`](lib-widgets.md#xypad), [`play_on`](lib-cube.md#play-on), [`op.shape`](cmd-op.md#op-shape).

## Related topics

- [How these documents work](../documents.md)
