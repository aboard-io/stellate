# The faces library

<!-- reference -->

A face is what a panel shows: commands in rows. The machine draws each one as the control it is.

```text
use "faces"
```

Table: Functions of faces

| Function | What it does |
| --- | --- |
| [`command`](#command) | A command with no arguments, by its name: "track.dac". |
| [`commandwith`](#commandwith) |  |
| [`setting`](#setting) | A setting of the voice, by its key: "cut", "res", "glide". |
| [`named`](#named) | The same cell under another name, or wider than its neighbours. |
| [`drums`](#drums) | Only on a drum track, or only off one. |
| [`pitched`](#pitched) |  |
| [`caption`](#caption) | A caption over the rows that follow. |

## command

```text
command(id)
```

A command with no arguments, by its name: "track.dac".

Table: Parameters of command

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |

## commandwith

```text
commandwith(id, args)
```

Table: Parameters of commandwith

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `args` |  |  |

## setting

```text
setting(key)
```

A setting of the voice, by its key: "cut", "res", "glide".

Table: Parameters of setting

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |

## named

```text
named(cell, label)
```

The same cell under another name, or wider than its neighbours.

Table: Parameters of named

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` |  |  |
| `label` |  |  |

## drums

```text
drums(cell)
```

Only on a drum track, or only off one.

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` |  |  |

## pitched

```text
pitched(cell)
```

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` |  |  |

## caption

```text
caption(label)
```

A caption over the rows that follow.

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
