# Selection commands

<!-- reference -->

Selection commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sel.all`](#sel-all) | Select every note of the pattern (⌘A). |
| [`sel.copy`](#sel-copy) | Copy the selected notes (⌘C). |
| [`sel.cut`](#sel-cut) | Copy the selected notes to the clipboard and remove them (⌘X). |
| [`sel.delete`](#sel-delete) | Remove the selected notes (BACKSPACE, DELETE). |
| [`sel.dup`](#sel-dup) | Duplicate the selection after itself (⌘D). |
| [`sel.field`](#sel-field) | Note setting. |
| [`sel.flip`](#sel-flip) | Exchange high and low pad rows. |
| [`sel.join`](#sel-join) | Join touching notes of the same pitch. |
| [`sel.length`](#sel-length) | Change the length of selected notes without moving their starts. |
| [`sel.move`](#sel-move) | Move the selected notes. |
| [`sel.none`](#sel-none) | Deselect the notes and keep them in the pattern (ESC). |
| [`sel.nudge`](#sel-nudge) | Nudge the selection (LEFT, RIGHT). |
| [`sel.paste`](#sel-paste) | Copy some notes first (⌘V). |
| [`sel.quantize`](#sel-quantize) | Align starts and lengths to whole steps. |
| [`sel.reverse`](#sel-reverse) | Reverse the order in time. Keep each pitch and duration. |
| [`sel.set`](#sel-set) | Select these notes. |
| [`sel.split`](#sel-split) | Split each selected note in two. |
| [`sel.toggle`](#sel-toggle) | Add the note to the selection, or take it away. |
| [`sel.velocity`](#sel-velocity) | Velocity of the selected notes. |
| [`sub.add`](#sub-add) | Make a SUB of these steps and rows. |
| [`sub.addVar`](#sub-addvar) | Add an empty variant after this one. |
| [`sub.delVar`](#sub-delvar) | Delete this variant. |
| [`sub.dissolve`](#sub-dissolve) | Keep A as ordinary notes. Remove the SUB and its other variations. |
| [`sub.dupVar`](#sub-dupvar) | Duplicate this variant. |
| [`sub.move`](#sub-move) | Move the SUB and its variants. The notes under it stay. |
| [`sub.moveVar`](#sub-movevar) | Move the variant in the chain. |
| [`sub.pick`](#sub-pick) | A sub. |
| [`sub.rep`](#sub-rep) | How many times this variant plays before the next one. |
| [`sub.resize`](#sub-resize) | Change the steps and rows the SUB covers. |
| [`sub.show`](#sub-show) | A variant. |

## sel.all

```text
sel.all
```

Select every note of the pattern (⌘A).

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.cut`](cmd-select.md#sel-cut).

## sel.copy

```text
sel.copy
```

Copy the selected notes (⌘C).

See also: [`sel.all`](cmd-select.md#sel-all), [`sel.cut`](cmd-select.md#sel-cut), [`sel.delete`](cmd-select.md#sel-delete).

## sel.cut

```text
sel.cut
```

Copy the selected notes to the clipboard and remove them (⌘X).

See also: [`sel.all`](cmd-select.md#sel-all), [`sel.copy`](cmd-select.md#sel-copy), [`sel.delete`](cmd-select.md#sel-delete), [`sel.dup`](cmd-select.md#sel-dup).

## sel.delete

```text
sel.delete
```

Remove the selected notes (BACKSPACE, DELETE).

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.cut`](cmd-select.md#sel-cut), [`sel.dup`](cmd-select.md#sel-dup), [`sel.field`](cmd-select.md#sel-field).

## sel.dup

```text
sel.dup
```

Duplicate the selection after itself (⌘D).

See also: [`sel.cut`](cmd-select.md#sel-cut), [`sel.delete`](cmd-select.md#sel-delete), [`sel.field`](cmd-select.md#sel-field), [`sel.flip`](cmd-select.md#sel-flip).

## sel.field

```text
sel.field k=TEXT value=WHOLE
```

Note setting.

Table: Arguments of sel.field

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`sel.delete`](cmd-select.md#sel-delete), [`sel.dup`](cmd-select.md#sel-dup), [`sel.flip`](cmd-select.md#sel-flip), [`sel.join`](cmd-select.md#sel-join).

## sel.flip

```text
sel.flip
```

Exchange high and low pad rows.

See also: [`sel.dup`](cmd-select.md#sel-dup), [`sel.field`](cmd-select.md#sel-field), [`sel.join`](cmd-select.md#sel-join), [`sel.length`](cmd-select.md#sel-length).

## sel.join

```text
sel.join
```

Join touching notes of the same pitch.

See also: [`sel.field`](cmd-select.md#sel-field), [`sel.flip`](cmd-select.md#sel-flip), [`sel.length`](cmd-select.md#sel-length), [`sel.move`](cmd-select.md#sel-move).

## sel.length

```text
sel.length dl=WHOLE
```

Change the length of selected notes without moving their starts.

Table: Arguments of sel.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dl` | whole number | Yes |  |  |  |

See also: [`sel.flip`](cmd-select.md#sel-flip), [`sel.join`](cmd-select.md#sel-join), [`sel.move`](cmd-select.md#sel-move), [`sel.none`](cmd-select.md#sel-none).

## sel.move

```text
sel.move dn=WHOLE ds=WHOLE
```

Move the selected notes.

Table: Arguments of sel.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dn` | whole number | Yes |  |  |  |
| `ds` | whole number | Yes |  |  |  |

See also: [`sel.join`](cmd-select.md#sel-join), [`sel.length`](cmd-select.md#sel-length), [`sel.none`](cmd-select.md#sel-none), [`sel.nudge`](cmd-select.md#sel-nudge).

## sel.none

```text
sel.none
```

Deselect the notes and keep them in the pattern (ESC).

See also: [`sel.length`](cmd-select.md#sel-length), [`sel.move`](cmd-select.md#sel-move), [`sel.nudge`](cmd-select.md#sel-nudge), [`sel.paste`](cmd-select.md#sel-paste).

## sel.nudge

```text
sel.nudge [dn=WHOLE] [ds=WHOLE]
```

Nudge the selection (LEFT, RIGHT).

Table: Arguments of sel.nudge

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dn` | whole number | No |  |  |  |
| `ds` | whole number | No |  |  |  |

See also: [`sel.move`](cmd-select.md#sel-move), [`sel.none`](cmd-select.md#sel-none), [`sel.paste`](cmd-select.md#sel-paste), [`sel.quantize`](cmd-select.md#sel-quantize).

## sel.paste

```text
sel.paste
```

Copy some notes first (⌘V).

See also: [`sel.none`](cmd-select.md#sel-none), [`sel.nudge`](cmd-select.md#sel-nudge), [`sel.quantize`](cmd-select.md#sel-quantize), [`sel.reverse`](cmd-select.md#sel-reverse).

## sel.quantize

```text
sel.quantize
```

Align starts and lengths to whole steps.

See also: [`sel.nudge`](cmd-select.md#sel-nudge), [`sel.paste`](cmd-select.md#sel-paste), [`sel.reverse`](cmd-select.md#sel-reverse), [`sel.set`](cmd-select.md#sel-set).

## sel.reverse

```text
sel.reverse
```

Reverse the order in time. Keep each pitch and duration.

See also: [`sel.paste`](cmd-select.md#sel-paste), [`sel.quantize`](cmd-select.md#sel-quantize), [`sel.set`](cmd-select.md#sel-set), [`sel.split`](cmd-select.md#sel-split).

## sel.set

```text
sel.set [add=TRUE] idxs=LIST
```

Select these notes.

Table: Arguments of sel.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `add` | true or false | No |  |  |  |
| `idxs` | list | Yes |  |  |  |

See also: [`sel.quantize`](cmd-select.md#sel-quantize), [`sel.reverse`](cmd-select.md#sel-reverse), [`sel.split`](cmd-select.md#sel-split), [`sel.toggle`](cmd-select.md#sel-toggle).

## sel.split

```text
sel.split
```

Split each selected note in two.

See also: [`sel.reverse`](cmd-select.md#sel-reverse), [`sel.set`](cmd-select.md#sel-set), [`sel.toggle`](cmd-select.md#sel-toggle), [`sel.velocity`](cmd-select.md#sel-velocity).

## sel.toggle

```text
sel.toggle i=WHOLE
```

Add the note to the selection, or take it away.

Table: Arguments of sel.toggle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`sel.set`](cmd-select.md#sel-set), [`sel.split`](cmd-select.md#sel-split), [`sel.velocity`](cmd-select.md#sel-velocity).

## sel.velocity

```text
sel.velocity v=WHOLE
```

Velocity of the selected notes.

Table: Arguments of sel.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`sel.split`](cmd-select.md#sel-split), [`sel.toggle`](cmd-select.md#sel-toggle).

## sub.add

```text
sub.add hi=WHOLE len=WHOLE lo=WHOLE s=WHOLE
```

Make a SUB of these steps and rows.

Table: Arguments of sub.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hi` | whole number | Yes |  |  |  |
| `len` | whole number | Yes |  |  |  |
| `lo` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.delVar`](cmd-select.md#sub-delvar).

## sub.addVar

```text
sub.addVar k=WHOLE
```

Add an empty variant after this one.

Table: Arguments of sub.addVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`sub.add`](cmd-select.md#sub-add), [`sub.delVar`](cmd-select.md#sub-delvar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

## sub.delVar

```text
sub.delVar k=WHOLE v=WHOLE
```

Delete this variant.

Table: Arguments of sub.delVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`sub.add`](cmd-select.md#sub-add), [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.dissolve`](cmd-select.md#sub-dissolve), [`sub.dupVar`](cmd-select.md#sub-dupvar).

## sub.dissolve

```text
sub.dissolve k=WHOLE
```

Keep A as ordinary notes. Remove the SUB and its other variations.

Table: Arguments of sub.dissolve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.delVar`](cmd-select.md#sub-delvar), [`sub.dupVar`](cmd-select.md#sub-dupvar), [`sub.move`](cmd-select.md#sub-move).

## sub.dupVar

```text
sub.dupVar k=WHOLE
```

Duplicate this variant.

Table: Arguments of sub.dupVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`sub.delVar`](cmd-select.md#sub-delvar), [`sub.dissolve`](cmd-select.md#sub-dissolve), [`sub.move`](cmd-select.md#sub-move), [`sub.moveVar`](cmd-select.md#sub-movevar).

## sub.move

```text
sub.move k=WHOLE lo=WHOLE s=WHOLE
```

Move the SUB and its variants. The notes under it stay.

Table: Arguments of sub.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `lo` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`sub.dissolve`](cmd-select.md#sub-dissolve), [`sub.dupVar`](cmd-select.md#sub-dupvar), [`sub.moveVar`](cmd-select.md#sub-movevar), [`sub.pick`](cmd-select.md#sub-pick).

## sub.moveVar

```text
sub.moveVar k=WHOLE to=WHOLE v=WHOLE
```

Move the variant in the chain.

Table: Arguments of sub.moveVar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`sub.dupVar`](cmd-select.md#sub-dupvar), [`sub.move`](cmd-select.md#sub-move), [`sub.pick`](cmd-select.md#sub-pick), [`sub.rep`](cmd-select.md#sub-rep).

## sub.pick

```text
sub.pick k=WHOLE
```

A sub.

Table: Arguments of sub.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`sub.move`](cmd-select.md#sub-move), [`sub.moveVar`](cmd-select.md#sub-movevar), [`sub.rep`](cmd-select.md#sub-rep), [`sub.resize`](cmd-select.md#sub-resize).

## sub.rep

```text
sub.rep k=WHOLE v=WHOLE value=NUMBER
```

How many times this variant plays before the next one.

Table: Arguments of sub.rep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |
| `value` | number | Yes | 1 to 16 |  |  |

See also: [`sub.moveVar`](cmd-select.md#sub-movevar), [`sub.pick`](cmd-select.md#sub-pick), [`sub.resize`](cmd-select.md#sub-resize), [`sub.show`](cmd-select.md#sub-show).

## sub.resize

```text
sub.resize hi=WHOLE k=WHOLE len=WHOLE lo=WHOLE s=WHOLE
```

Change the steps and rows the SUB covers.

Table: Arguments of sub.resize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hi` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `len` | whole number | Yes |  |  |  |
| `lo` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`sub.pick`](cmd-select.md#sub-pick), [`sub.rep`](cmd-select.md#sub-rep), [`sub.show`](cmd-select.md#sub-show).

## sub.show

```text
sub.show k=WHOLE v=WHOLE
```

A variant.

Table: Arguments of sub.show

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`sub.rep`](cmd-select.md#sub-rep), [`sub.resize`](cmd-select.md#sub-resize).
