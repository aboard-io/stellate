# The controls library

<!-- reference -->

The controls library makes the sliders, menus, switches and text lines of a script. Panels, pictures and document cells use it.

```text
use "controls"
```

A control is a map. Read its `value` in the script, and put the control in the list called `panel` to show it. In a document cell the control appears under the cell without a list.

The first parameter of each function is the key, a name of its own for the control. When somebody moves a control, the program keeps the new value under that key in `here.values` and runs the script again. Until then the control has its starting value, so the examples here show the starting values.

Table: Functions of controls

| Function | What it does |
| --- | --- |
| [`setting`](#setting) | Returns the value that a person has given a control, or a starting value if nobody has moved it. |
| [`slider`](#slider) | Makes a slider for a whole number. |
| [`steps`](#steps) | Makes a row of on and off switches, such as the steps of a rhythm. |
| [`choice`](#choice) | Makes a menu of names. |
| [`field`](#field) | Makes a line of text that a person can edit. |

## setting

```text
setting(key, initial)
```

Returns the value that a person has given a control, or a starting value if nobody has moved it. The other functions of this library use it.

Table: Parameters of setting

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It starts with a letter, holds letters, digits and underscores, and differs from the key of every other control. |
| `initial` | any value | The value to return when `here.values` has nothing under the key. |

Returns: The kept value, or `initial`.

```spl alone
use "controls"
let depth = setting("depth", 40)
say "Depth " + depth
```

```result
Depth 40
```

See also: [`slider`](lib-controls.md#slider), [`field`](lib-controls.md#field).

## slider

```text
slider(key, label, low, high, initial)
```

Makes a slider for a whole number.

Table: Parameters of slider

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It starts with a letter, holds letters, digits and underscores, and differs from the key of every other control. |
| `label` | string | The words beside the control. |
| `low` | whole number | The lowest value. |
| `high` | whole number | The highest value, above `low`. |
| `initial` | whole number | The starting value. A value outside the range is moved to the nearest end. |

Returns: a map with `value`, the number now.

```spl alone
use "controls"
let octaves = slider("oct", "Octaves", -2, 2, 1)
say "Up " + octaves.value + " octave"
say octaves
```

```result
Up 1 octave
{kind: "slider", key: "oct", label: "Octaves", low: -2, high: 2, value: 1}
```

See also: [`choice`](lib-controls.md#choice), [`knob`](lib-widgets.md#knob), [`presetbutton`](lib-panels.md#presetbutton).

## steps

```text
steps(key, label, initial)
```

Makes a row of on and off switches, such as the steps of a rhythm.

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It starts with a letter, holds letters, digits and underscores, and differs from the key of every other control. |
| `label` | string | The words beside the control. |
| `initial` | list | The starting state of each switch, 1 for on and 0 for off. A panel takes 1 to 12 switches. |

Returns: a map with `value`, a list of 1 and 0.

```spl alone
use "controls"
let gate = steps("gate", "Gate", [1, 0, 1, 1])
for on in gate.value as i
  say "Step " + i + ": " + on
end
```

```result
Step 0: 1
Step 1: 0
Step 2: 1
Step 3: 1
```

See also: [`stepgrid`](lib-widgets.md#stepgrid), [`slider`](lib-controls.md#slider).

## choice

```text
choice(key, label, options, initial)
```

Makes a menu of names.

Table: Parameters of choice

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It starts with a letter, holds letters, digits and underscores, and differs from the key of every other control. |
| `label` | string | The words beside the control. |
| `options` | list | The names to choose from. A panel takes 2 to 64 different names of up to 32 characters. |
| `initial` | whole number | The place of the starting name, counted from 0. |

Returns: a map with `value`, the place of the chosen name, and `selected`, the name itself.

```spl alone
use "controls"
let wave = choice("wave", "Wave", ["SINE", "SAW", "SQUARE"], 1)
say wave.selected + " is number " + wave.value
```

```result
SAW is number 1
```

See also: [`slider`](lib-controls.md#slider), [`field`](lib-controls.md#field).

## field

```text
field(key, label, limit, initial)
```

Makes a line of text that a person can edit. The text is data, and the program never runs it as a script.

Table: Parameters of field

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name the value is kept under. It starts with a letter, holds letters, digits and underscores, and differs from the key of every other control. |
| `label` | string | The words beside the control. |
| `limit` | whole number | The greatest number of characters. A panel takes 1 to 24. |
| `initial` | string | The starting text. |

Returns: a map with `value`, the text now.

```spl alone
use "controls"
let name = field("name", "Name", 24, "MARA")
say "HELLO " + name.value
```

```result
HELLO MARA
```

See also: [`choice`](lib-controls.md#choice).

## Related topics

- [Panels and controls](../panels.md)
- [How these documents work](../documents.md)
