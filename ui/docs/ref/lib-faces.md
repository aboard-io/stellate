# The faces library

<!-- reference -->

The faces library describes which controls a panel of the full machine shows. A face script sets `face` to a map of rows, and each cell in a row is a command or a setting.

```text
use "faces"
```

Every function returns a map that names a control. The machine draws the control when the script runs as a face. A face script starts with the comment `# @face voice`, and its map has a `title`, `rows` that are always shown and `more` for the rows that are folded away. A row holds 1 to 6 cells. `cube` takes three settings and `point` takes two.

There is one face, for the VOICE panel on the **SOUND** page. In an ordinary script these functions only make maps, so the examples say the maps.

Table: Functions of faces

| Function | What it does |
| --- | --- |
| [`command`](#command) | Makes a cell for a command that takes no arguments. |
| [`commandwith`](#commandwith) | Makes a cell for a command with its arguments filled in. |
| [`setting`](#setting) | Makes a cell for one setting of the sound of the track, drawn as the control that sets it. |
| [`named`](#named) | Gives a cell another name on the panel. |
| [`drums`](#drums) | Makes a cell appear only when the selected track is a drum track. |
| [`pitched`](#pitched) | Makes a cell appear only when the selected track is not a drum track. |
| [`caption`](#caption) | Makes a heading over the rows that follow it. |

## command

```text
command(id)
```

Makes a cell for a command that takes no arguments.

Table: Parameters of command

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The name of the command, such as "track.dac". |

Returns: a map with `cmd`.

```spl alone
use "faces"
say command("track.dac")
```

```result
{cmd: "track.dac"}
```

See also: [`commandwith`](lib-faces.md#commandwith), [`setting`](lib-faces.md#setting).

## commandwith

```text
commandwith(id, args)
```

Makes a cell for a command with its arguments filled in.

Table: Parameters of commandwith

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The name of the command. |
| `args` | map | The arguments, by name. |

Returns: a map with `cmd` and `args`.

```spl alone
use "faces"
say commandwith("tuning.import", {where: "track"})
```

```result
{cmd: "tuning.import", args: {where: "track"}}
```

See also: [`command`](lib-faces.md#command), [`setting`](lib-faces.md#setting).

## setting

```text
setting(key)
```

Makes a cell for one setting of the sound of the track, drawn as the control that sets it.

Table: Parameters of setting

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The key of the setting, as `patch.value` takes it: "cut" for the cutoff, "res" for the resonance, "glide" and so on. |

Returns: a map for the command `patch.value`.

```spl alone
use "faces"
let row = [setting("cut"), setting("res"), setting("glide")]
say row
```

```result
[{cmd: "patch.value", args: {key: "cut"}}, {cmd: "patch.value", args: {key: "res"}}, {cmd: "patch.value", args: {key: "glide"}}]
```

See also: [`patch.value`](cmd-view.md#patch-value), [`command`](lib-faces.md#command).

## named

```text
named(cell, label)
```

Gives a cell another name on the panel.

Table: Parameters of named

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` | map | A cell made with `setting`, `command` or `commandwith`. |
| `label` | string | The words to show. |

Returns: a map with the same command and the new `label`.

```spl alone
use "faces"
say named(setting("glide"), "SLIDE TIME")
```

```result
{cmd: "patch.value", args: {key: "glide"}, label: "SLIDE TIME"}
```

See also: [`caption`](lib-faces.md#caption), [`setting`](lib-faces.md#setting).

## drums

```text
drums(cell)
```

Makes a cell appear only when the selected track is a drum track.

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` | map | A cell made with `setting`, `command` or `commandwith`. |

Returns: the cell with `for: "drum"`.

> **Note:** A name given with `named` is left out. The cell shows its own name.

```spl alone
use "faces"
say drums(setting("choke"))
```

```result
{cmd: "patch.value", args: {key: "choke"}, for: "drum"}
```

See also: [`pitched`](lib-faces.md#pitched).

## pitched

```text
pitched(cell)
```

Makes a cell appear only when the selected track is not a drum track.

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `cell` | map | A cell made with `setting`, `command` or `commandwith`. |

Returns: the cell with `for: "!drum"`.

> **Note:** A name given with `named` is left out. The cell shows its own name.

```spl alone
use "faces"
say pitched(command("track.tuning"))
```

```result
{cmd: "track.tuning", args: none, for: "!drum"}
```

See also: [`drums`](lib-faces.md#drums).

## caption

```text
caption(label)
```

Makes a heading over the rows that follow it. Put it in `rows` or `more` in place of a row.

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The words to show. |

```spl alone
use "faces"
let rows = [caption("WEAR"), [setting("bits"), command("track.dac")]]
say rows
```

```result
[{head: "WEAR"}, [{cmd: "patch.value", args: {key: "bits"}}, {cmd: "track.dac"}]]
```

See also: [`named`](lib-faces.md#named).

## Related topics

- [The sound of a track](../sound.md)
- [Commands and the console](../commands.md)
