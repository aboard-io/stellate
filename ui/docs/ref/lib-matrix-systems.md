# The matrix-systems library

<!-- reference -->

THE MATRIX SYSTEMS: a main cabinet and two wings, each built by one word and left with every slider off but the way out.

```text
use "matrix-systems"
```

It brings in [`matrix-sound`](lib-matrix-sound.md), [`matrix-control`](lib-matrix-control.md), and their functions work too.

Table: Functions of matrix-systems

| Function | What it does |
| --- | --- |
| [`at`](#at) | A module's node by its name and its part: at("1004 OSC 1", "tune"). |
| [`turn`](#turn) | A setting of a module by its name: turn("1006 FILTAMP", "cut", "v", 3). |
| [`maincabinet`](#maincabinet) | THE MAIN CABINET: the keyboard, two 1004s, the 1016, the 1005, the 1047, the 1006, the 1003, the 1036 and the way out. |
| [`sequencewing`](#sequencewing) | THE FIRST WING, added to C on the next row: the 1027, the 1050 and the 1033. |
| [`voicewing`](#voicewing) | THE SECOND WING: the 1023, two 1045 voices, a second 1005 and 1006. |
| [`plainvoice`](#plainvoice) | The plain voice most patches start from: line 1 the sources into the 1006, line 10 out; below, line 1 the first envelope to the amplifier and line 2 the second to the cutoff. |

## at

```text
at(name, p)
```

A module's node by its name and its part: at("1004 OSC 1", "tune").

Table: Parameters of at

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `p` |  |  |

## turn

```text
turn(name, p, param, value)
```

A setting of a module by its name: turn("1006 FILTAMP", "cut", "v", 3).

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `p` |  |  |
| `param` |  |  |
| `value` |  |  |

## maincabinet

```text
maincabinet(r)
```

THE MAIN CABINET: the keyboard, two 1004s, the 1016, the 1005, the 1047, the 1006, the 1003, the 1036 and the way out.

Table: Parameters of maincabinet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## sequencewing

```text
sequencewing(r, c)
```

THE FIRST WING, added to C on the next row: the 1027, the 1050 and the 1033.

Table: Parameters of sequencewing

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `c` |  |  |

## voicewing

```text
voicewing(r, c)
```

THE SECOND WING: the 1023, two 1045 voices, a second 1005 and 1006.

Table: Parameters of voicewing

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `c` |  |  |

## plainvoice

```text
plainvoice(c, sources)
```

The plain voice most patches start from: line 1 the sources into the 1006, line 10 out; below, line 1 the first envelope to the amplifier and line 2 the second to the cutoff.

Table: Parameters of plainvoice

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `sources` |  |  |
