# The panels library

<!-- reference -->

The panels library makes the parts of a note tool: captions, pictures of the notes, buttons and the edits themselves. A panel script sets `title`, `panel` and `changes`, and the program draws the panel beside the notes.

```text
use "panels"
```

It brings in [`controls`](lib-controls.md), and their functions work too.

The library brings in the controls library, so `slider`, `choice`, `steps` and `field` work too. Each function returns a map. Put the maps of the controls in the list `panel`, and the maps of the edits in the list `changes`. The pattern stays as it is until a person presses the button made with `button("apply", ...)`.

In an ordinary script these functions only make maps, so the examples say the maps.

Table: Functions of panels

| Function | What it does |
| --- | --- |
| [`caption`](#caption) | Makes a line of words in the panel. |
| [`roll`](#roll) | Makes a picture of the notes before and after the change. |
| [`button`](#button) | Makes a button that plays or keeps the change. |
| [`presetbutton`](#presetbutton) | Makes a button that sets another control of the panel to a value. |
| [`loopbutton`](#loopbutton) | Makes a button that keeps the original notes and stores variations of them, to play on later times round. |
| [`newnote`](#newnote) | Makes an edit that adds a note. |
| [`omitnote`](#omitnote) | Makes an edit that removes a note. |
| [`levels`](#levels) | Makes a chart of how hard each note is, a bar for each note. |
| [`keylights`](#keylights) | Makes a keyboard of one octave with some keys lit. |

## caption

```text
caption(label)
```

Makes a line of words in the panel.

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words to show. |

```spl alone
use "panels"
say caption("Try the other steps.")
```

```result
{kind: "caption", label: "Try the other steps."}
```

See also: [`roll`](lib-panels.md#roll), [`button`](lib-panels.md#button).

## roll

```text
roll(label)
```

Makes a picture of the notes before and after the change. Old notes are grey, new ones are green, and notes that are removed are red.

Table: Parameters of roll

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words over the picture. |

```spl alone
use "panels"
say roll("Listen to the offbeats")
```

```result
{kind: "roll", label: "Listen to the offbeats"}
```

See also: [`levels`](lib-panels.md#levels), [`keylights`](lib-panels.md#keylights).

## button

```text
button(action, label)
```

Makes a button that plays or keeps the change.

Table: Parameters of button

| Parameter | Type | Description |
| --- | --- | --- |
| `action` | string | What the button does: "before" plays the original, "after" plays the change, "sequence" plays a cycle made with `loopbutton`, "stop" stops, and "apply" writes the change to the pattern. |
| `label` | string | The words on the control. |

```spl alone
use "panels"
let panel = [button("before", "Original"), button("after", "New"), button("apply", "Keep")]
for b in panel
  say b.kind + ": " + b.label
end
```

```result
before: Original
after: New
apply: Keep
```

See also: [`presetbutton`](lib-panels.md#presetbutton), [`loopbutton`](lib-panels.md#loopbutton).

## presetbutton

```text
presetbutton(key, label, value)
```

Makes a button that sets another control of the panel to a value. The panel then runs again.

Table: Parameters of presetbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The key of the control to set. |
| `label` | string | The words on the control. |
| `value` | any value | The new value, one that the control can take: a whole number for a slider, a list of 1 and 0 for steps, a string for a field. |

```spl alone
use "panels"
let turn = slider("turn", "Rotation", -8, 8, 1)
let panel = [turn, presetbutton("turn", "Reverse", -turn.value)]
say panel[1]
```

```result
{kind: "preset", key: "turn", label: "Reverse", value: -1}
```

See also: [`slider`](lib-controls.md#slider), [`button`](lib-panels.md#button).

## loopbutton

```text
loopbutton(label, first, passes)
```

Makes a button that keeps the original notes and stores variations of them, to play on later times round. A panel takes one.

Table: Parameters of loopbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words on the control. |
| `first` | whole number | How many times the original plays first, 1 to 16. |
| `passes` | list | 1 to 15 variations, each `{rep: times, changes: edits}`. `rep` is 1 to 16, and each list of edits starts from the original notes. |

```spl alone
use "panels"
let answer = {rep: 1, changes: [omitnote(0)]}
say loopbutton("Leave a gap every fourth time", 3, [answer])
```

```result
{kind: "loop", label: "Leave a gap every fourth time", first: 3, passes: [{rep: 1, changes: [{i: 0, remove: 1}]}]}
```

See also: [`button`](lib-panels.md#button), [`omitnote`](lib-panels.md#omitnote).

## newnote

```text
newnote(start, pitch, duration, velocity)
```

Makes an edit that adds a note.

Table: Parameters of newnote

| Parameter | Type | Description |
| --- | --- | --- |
| `start` | whole number | The step where the note starts, counted from 0. |
| `pitch` | whole number | The key number, 0 to 127. On a drum track, the pad, 0 to 7. |
| `duration` | number | The length in steps, 0.01 to 256. |
| `velocity` | whole number | How hard the note is, 1 to 127. |

Returns: a map for the list `changes`.

```spl alone
use "panels"
let changes = [newnote(2, 64, 1, 72), newnote(6, 67, 1, 90)]
say changes
```

```result
[{add: 1, s: 2, n: 64, l: 1, v: 72}, {add: 1, s: 6, n: 67, l: 1, v: 90}]
```

See also: [`omitnote`](lib-panels.md#omitnote), [`note.add`](cmd-pattern.md#note-add).

## omitnote

```text
omitnote(i)
```

Makes an edit that removes a note.

Table: Parameters of omitnote

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | whole number | The place of the note in `here.notes`, counted from 0. |

Returns: a map for the list `changes`.

> **Note:** A note that carries words cannot be removed by a panel.

```spl alone
use "panels"
let changes = [omitnote(0), omitnote(3)]
say changes
```

```result
[{i: 0, remove: 1}, {i: 3, remove: 1}]
```

See also: [`newnote`](lib-panels.md#newnote), [`note.remove`](cmd-pattern.md#note-remove).

## levels

```text
levels(label)
```

Makes a chart of how hard each note is, a bar for each note. A white mark on a bar shows the original velocity.

Table: Parameters of levels

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words over the chart. |

```spl alone
use "panels"
say levels("White marks the original")
```

```result
{kind: "levels", label: "White marks the original"}
```

See also: [`roll`](lib-panels.md#roll).

## keylights

```text
keylights(label, low, notes)
```

Makes a keyboard of one octave with some keys lit. The first key in the list is the reference.

Table: Parameters of keylights

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words over the keyboard. |
| `low` | whole number | The key number of the lowest key, a C: 0, 12, 24 and so on to 108. |
| `notes` | list | The key numbers to light, each from `low` to the C above it. Up to 13. |

```spl alone
use "panels"
say keylights("C and G", 48, [48, 55])
```

```result
{kind: "keylights", label: "C and G", low: 48, value: [48, 55]}
```

See also: [`roll`](lib-panels.md#roll), [`interval`](lib-pitch.md#interval).

## Related topics

- [Panels and controls](../panels.md)
- [Notes and the note editor](../notes.md)
- [Mangles and transform lanes](../mangles.md)
