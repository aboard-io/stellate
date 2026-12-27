# The mangles library

<!-- reference -->

The `mangles` library builds a mangle as a design, node by node. A mangle changes the notes of a pattern while it plays.

```text
use "mangles"
```

Start with `mangle_new`, add nodes and cables, and run `design.use` to put the mangle on the pattern shown.

A `mangle` block does the same from formulas and is shorter to write. The program turns it into a call of `mangle_build`.

Table: Functions of mangles

| Function | What it does |
| --- | --- |
| [`mangle_new`](#mangle-new) | Opens a new mangle with nothing in it but its end. |
| [`mangle_knob`](#mangle-knob) | Names one of the four knobs and sets where it starts. |
| [`mangle_node`](#mangle-node) | Adds a node. |
| [`mangle_set`](#mangle-set) | Sets a value of a node, for an input that has no cable. |
| [`mangle_socket`](#mangle-socket) | Returns the place of an input among the inputs of a kind of node. |
| [`mangle_wire`](#mangle-wire) | Joins the output of a node to an input of another. |
| [`mangle_build`](#mangle-build) | Builds a whole mangle from one map. |

## mangle_new

```text
mangle_new(name, makes, about)
```

Opens a new mangle with nothing in it but its end. The end is a node with the name `out`.

Table: Parameters of mangle_new

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `makes` | true or false | True for a mangle that makes notes of its own, false for one that changes the notes of the pattern. |
| `about` | string | What it does, in one line. |

Returns: `none`.

```spl alone
use "mangles"
mangle_new("FIFTH UP", false, "MOVES EACH NOTE UP A FIFTH")
say song.micro[0].graph.nodes
```

```result
[{id: "out", type: "OUT", x: 260, y: 40}]
```

See also: [`mangle_node`](lib-mangles.md#mangle-node), [`mangle_wire`](lib-mangles.md#mangle-wire), [`design.use`](cmd-design.md#design-use).

## mangle_knob

```text
mangle_knob(k, name, start)
```

Names one of the four knobs and sets where it starts.

Table: Parameters of mangle_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | number | The knob, from 1 to 4. |
| `name` | string | The name on the screen. |
| `start` | number | The value it starts at, from 0 to 127. |

Returns: `none`.

Errors: design.knob REFUSED: HAND-WRITTEN: NO PATCH, for a knob above 4.

```spl alone
use "mangles"
mangle_new("LIFT", false, "MOVES EACH NOTE UP")
mangle_knob(1, "SEMIS", 7)
say song.micro[0].graph.knobs
```

```result
["SEMIS", "K2", "K3", "K4"]
```

See also: [`mangle_new`](lib-mangles.md#mangle-new), [`mangle_set`](lib-mangles.md#mangle-set).

## mangle_node

```text
mangle_node(id, kind, x, y)
```

Adds a node. For the kinds `"OUT"` and `"MAKE"` it moves the end that is already there.

Table: Parameters of mangle_node

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The name of the node. |
| `kind` | string | The kind, such as `"NOTE"`, `"ADD"`, `"PICK"`, `"DICE"` or `"SETTING"`, which reads a knob. |
| `x` | number | The place on the board from the left. |
| `y` | number | The place on the board from the top. |

Returns: `none`.

Errors: design.add REFUSED: NO SUCH NODE.

```spl alone
use "mangles"
mangle_new("LIFT", false, "MOVES EACH NOTE UP")
mangle_node("note", "NOTE", 30, 40)
mangle_node("up", "ADD", 150, 40)
say len(song.micro[0].graph.nodes)
```

```result
3
```

See also: [`mangle_set`](lib-mangles.md#mangle-set), [`mangle_wire`](lib-mangles.md#mangle-wire), [`design.add`](cmd-design.md#design-add).

## mangle_set

```text
mangle_set(id, name, value)
```

Sets a value of a node, for an input that has no cable.

Table: Parameters of mangle_set

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The name of the node. |
| `name` | string | `"a"`, `"b"` or `"if"` for an input, `"v"` for the value of a NUMBER, or `"k"` for the knob of a SETTING. |
| `value` | number | The value. The knobs count from 0 to 3 here. |

Returns: `none`.

Errors: design.param REFUSED for a node that is not there.

```spl alone
use "mangles"
mangle_new("OCTAVE", false, "UP AN OCTAVE")
mangle_node("up", "ADD", 150, 40)
mangle_set("up", "b", 12)
say song.micro[0].graph.nodes[1]
```

```result
{id: "up", type: "ADD", x: 150, y: 40, p: {b: 12}}
```

See also: [`mangle_node`](lib-mangles.md#mangle-node), [`mangle_wire`](lib-mangles.md#mangle-wire).

## mangle_socket

```text
mangle_socket(kind, input)
```

Returns the place of an input among the inputs of a kind of node.

Table: Parameters of mangle_socket

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` | string | The kind of node. |
| `input` | string | The name of the input. |

Returns: a number counted from 0, or -1 when there is no such input.

```spl alone
use "mangles"
say mangle_socket("PICK", "a")
say mangle_socket("OUT", "len")
say mangle_socket("ADD", "if")
```

```result
1
3
-1
```

See also: [`mangle_wire`](lib-mangles.md#mangle-wire).

## mangle_wire

```text
mangle_wire(from, to, input)
```

Joins the output of a node to an input of another.

Table: Parameters of mangle_wire

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | string | The node that the cable comes from. |
| `to` | string | The node that it goes to. |
| `input` | string | The input: `"a"`, `"b"` or `"if"`. The end `out` has `"note"`, `"vel"`, `"shift"`, `"len"` and `"copies"`. |

Returns: `none`.

Errors: design.wire REFUSED for a node or an input that is not there.

```spl alone
use "mangles"
track.select track=2
mangle_new("FIFTH UP", false, "MOVES EACH NOTE UP A FIFTH")
mangle_node("note", "NOTE", 30, 40)
mangle_node("up", "ADD", 150, 40)
mangle_set("up", "b", 7)
mangle_wire("note", "up", "a")
mangle_wire("up", "out", "note")
design.use
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle_node`](lib-mangles.md#mangle-node), [`mangle_socket`](lib-mangles.md#mangle-socket), [`design.wire`](cmd-design.md#design-wire).

## mangle_build

```text
mangle_build(name, g)
```

Builds a whole mangle from one map.

Table: Parameters of mangle_build

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `g` | map | `makes` and `about` as in `mangle_new`, `knobs` and `starts` with four values each, `nodes` as `[id, kind, x, y, settings]`, and `wires` as `[from, to, input]`. `spl` is the text to show as its source, and can be left out. |

Returns: `none`.

```spl alone
use "mangles"
let g = {makes: false, about: "MOVES EACH NOTE UP", knobs: ["SEMIS", "K2", "K3", "K4"], starts: [7, 0, 0, 0]}
g.nodes = [["note", "NOTE", 30, 40, {}], ["knob", "SETTING", 30, 100, {k: 0}], ["sum", "ADD", 150, 40, {}]]
g.wires = [["note", "sum", "a"], ["knob", "sum", "b"], ["sum", "out", "note"]]
track.select track=2
mangle_build("LIFT", g)
design.use
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle_new`](lib-mangles.md#mangle-new), [`mangle_node`](lib-mangles.md#mangle-node), [`mangles`](lib-presets.md#mangles).

## Related topics

- [Mangles and transform lanes](../mangles.md)
- [SPL, a tour](../spl.md)
