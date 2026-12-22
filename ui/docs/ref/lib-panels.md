# The panels library

<!-- reference -->

```text
use "panels"
```

It brings in [`controls`](lib-controls.md), and their functions work too.

Table: Functions of panels

| Function | What it does |
| --- | --- |
| [`caption`](#caption) |  |
| [`roll`](#roll) |  |
| [`button`](#button) |  |
| [`presetbutton`](#presetbutton) | Compute a new control value from the current one. |
| [`loopbutton`](#loopbutton) | Keep the original for first loops. |
| [`newnote`](#newnote) | New notes have no words. |
| [`omitnote`](#omitnote) |  |
| [`levels`](#levels) | One bar per input note. |
| [`keylights`](#keylights) | A keyboard from one C to the next. |

## caption

```text
caption(label)
```

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |

## roll

```text
roll(label)
```

Table: Parameters of roll

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |

## button

```text
button(action, label)
```

Table: Parameters of button

| Parameter | Type | Description |
| --- | --- | --- |
| `action` |  |  |
| `label` |  |  |

## presetbutton

```text
presetbutton(key, label, value)
```

Compute a new control value from the current one. The click runs the panel again.

Table: Parameters of presetbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `value` |  |  |

## loopbutton

```text
loopbutton(label, first, passes)
```

Keep the original for first loops. Each following pass has rep and changes.

Table: Parameters of loopbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `first` |  |  |
| `passes` |  |  |

## newnote

```text
newnote(start, pitch, duration, velocity)
```

New notes have no words. Removing a note uses its position in here.notes.

Table: Parameters of newnote

| Parameter | Type | Description |
| --- | --- | --- |
| `start` |  |  |
| `pitch` |  |  |
| `duration` |  |  |
| `velocity` |  |  |

## omitnote

```text
omitnote(i)
```

Table: Parameters of omitnote

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## levels

```text
levels(label)
```

One bar per input note. A white mark shows its original velocity.

Table: Parameters of levels

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |

## keylights

```text
keylights(label, low, notes)
```

A keyboard from one C to the next. The first lit key is the reference.

Table: Parameters of keylights

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `low` |  |  |
| `notes` |  |  |
