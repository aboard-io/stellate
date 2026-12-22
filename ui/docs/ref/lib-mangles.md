# The mangles library

<!-- reference -->

MANGLES: a mangle built as a MANGLER design (docs/STELLATE88.md 49 and 55), by the design commands, as if patched by.

```text
use "mangles"
```

Table: Functions of mangles

| Function | What it does |
| --- | --- |
| [`mangle_new`](#mangle-new) | A new design, bare: only its end, called "out" (OUT, or MAKE for one that makes notes), with what it is in a line. |
| [`mangle_knob`](#mangle-knob) | Knob K (1 to 4): its name, and where it starts (0 to 127). |
| [`mangle_node`](#mangle-node) | A node of a kind (ADD, PICK, DICE ...: THE BLOCKS, NOTES) by its own name, at its place on the board. |
| [`mangle_set`](#mangle-set) | A node's setting: what an input is where no cable goes in ("a", "b", "if"), a NUMBER's "v", a SETTING's "k" (0 to 3). |
| [`mangle_socket`](#mangle-socket) | The place of an input by its name on a node of a kind. |
| [`mangle_wire`](#mangle-wire) | A cable from a node into an input of another: "a", "b", "if"; into "out": "note", "vel", "shift", "len", "copies". |
| [`mangle_build`](#mangle-build) | A whole design at once: g.makes, g.about, g.knobs and g.starts (four each), g.nodes ([id, type, x, y, {settings}]) and g.wires ([from, to, input]); g.spl, the block as written, what the design shows as its SPL. |

## mangle_new

```text
mangle_new(name, makes, about)
```

A new design, bare: only its end, called "out" (OUT, or MAKE for one that makes notes), with what it is in a line.

Table: Parameters of mangle_new

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `makes` |  |  |
| `about` |  |  |

## mangle_knob

```text
mangle_knob(k, name, start)
```

Knob K (1 to 4): its name, and where it starts (0 to 127).

Table: Parameters of mangle_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `name` |  |  |
| `start` |  |  |

## mangle_node

```text
mangle_node(id, kind, x, y)
```

A node of a kind (ADD, PICK, DICE ...: THE BLOCKS, NOTES) by its own name, at its place on the board.

Table: Parameters of mangle_node

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `kind` |  |  |
| `x` |  |  |
| `y` |  |  |

## mangle_set

```text
mangle_set(id, name, value)
```

A node's setting: what an input is where no cable goes in ("a", "b", "if"), a NUMBER's "v", a SETTING's "k" (0 to 3).

Table: Parameters of mangle_set

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `name` |  |  |
| `value` |  |  |

## mangle_socket

```text
mangle_socket(kind, input)
```

The place of an input by its name on a node of a kind.

Table: Parameters of mangle_socket

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` |  |  |
| `input` |  |  |

## mangle_wire

```text
mangle_wire(from, to, input)
```

A cable from a node into an input of another: "a", "b", "if"; into "out": "note", "vel", "shift", "len", "copies".

Table: Parameters of mangle_wire

| Parameter | Type | Description |
| --- | --- | --- |
| `from` |  |  |
| `to` |  |  |
| `input` |  |  |

## mangle_build

```text
mangle_build(name, g)
```

A whole design at once: g.makes, g.about, g.knobs and g.starts (four each), g.nodes ([id, type, x, y, {settings}]) and g.wires ([from, to, input]); g.spl, the block as written, what the design shows as its SPL. What a `mangle` block is compiled to (ui/os/core/spl-mangle.js).

Table: Parameters of mangle_build

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `g` |  |  |
