# Wavetable commands

<!-- reference -->

Wavetable commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`table.addFrame`](#table-addframe) | Add a copy of the last frame. |
| [`table.aim`](#table-aim) | Set the automorph path by clicking frames. |
| [`table.aimAt`](#table-aimat) | Morph to a frame. |
| [`table.back`](#table-back) | Back to SOUND (ESC). |
| [`table.copy`](#table-copy) | Too big to copy: a song's own set holds 64 frames, 4 a side. |
| [`table.cube`](#table-cube) | The track's sound held at 8 keys and 4 velocities, as a cube. |
| [`table.delFrame`](#table-delframe) | Delete this frame. |
| [`table.delete`](#table-delete) | Delete this set. |
| [`table.draw`](#table-draw) | Draw the frame with the mouse. |
| [`table.drawFrame`](#table-drawframe) | Select this frame and draw it. |
| [`table.dupFrame`](#table-dupframe) | Duplicate this frame. |
| [`table.frame`](#table-frame) | Select a frame. |
| [`table.frameOp`](#table-frameop) | A frame op. |
| [`table.harmonics`](#table-harmonics) | Build the frame from harmonics 1 to 16. |
| [`table.layer`](#table-layer) | The layer shown, along Z. |
| [`table.morphTo`](#table-morphto) | Morph the operator to this frame. |
| [`table.moveFrame`](#table-moveframe) | Move this frame one later. |
| [`table.new`](#table-new) | New set with one sine frame. |
| [`table.newCube`](#table-newcube) | New 2 x 2 x 2 cube from the first eight frames. |
| [`table.open`](#table-open) | Open DRUMS's wave set in CUBE, TABLE. |
| [`table.page`](#table-page) | Later frames. |
| [`table.place`](#table-place) | Put operator A here in the set. |
| [`table.playFrom`](#table-playfrom) | Set the operator's position to this frame. |
| [`table.put`](#table-put) | A whole set from a script, its frames and sides, in place of the one so named. |
| [`table.rename`](#table-rename) | Set name. |
| [`table.set`](#table-set) | Wavetable set. |
| [`table.shape`](#table-shape) | A wave. |
| [`table.tool`](#table-tool) | A brush. |
| [`table.use`](#table-use) | Use this set on operator A of KICK. |
| [`table.view`](#table-view) | A view. |

## table.addFrame

```text
table.addFrame
```

Add a copy of the last frame.

See also: [`table.aim`](cmd-table.md#table-aim), [`table.aimAt`](cmd-table.md#table-aimat).

## table.aim

```text
table.aim
```

Set the automorph path by clicking frames.

See also: [`table.addFrame`](cmd-table.md#table-addframe), [`table.aimAt`](cmd-table.md#table-aimat), [`table.back`](cmd-table.md#table-back).

## table.aimAt

```text
table.aimAt f=WHOLE
```

Morph to a frame.

Table: Arguments of table.aimAt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |

See also: [`table.addFrame`](cmd-table.md#table-addframe), [`table.aim`](cmd-table.md#table-aim), [`table.back`](cmd-table.md#table-back), [`table.copy`](cmd-table.md#table-copy).

## table.back

```text
table.back
```

Back to SOUND (ESC).

See also: [`table.aim`](cmd-table.md#table-aim), [`table.aimAt`](cmd-table.md#table-aimat), [`table.copy`](cmd-table.md#table-copy), [`table.cube`](cmd-table.md#table-cube).

## table.copy

```text
table.copy
```

Too big to copy: a song's own set holds 64 frames, 4 a side.

See also: [`table.aimAt`](cmd-table.md#table-aimat), [`table.back`](cmd-table.md#table-back), [`table.cube`](cmd-table.md#table-cube), [`table.delFrame`](cmd-table.md#table-delframe).

## table.cube

```text
table.cube
```

The track's sound held at 8 keys and 4 velocities, as a cube.

See also: [`table.back`](cmd-table.md#table-back), [`table.copy`](cmd-table.md#table-copy), [`table.delFrame`](cmd-table.md#table-delframe), [`table.delete`](cmd-table.md#table-delete).

## table.delFrame

```text
table.delFrame
```

Delete this frame.

See also: [`table.copy`](cmd-table.md#table-copy), [`table.cube`](cmd-table.md#table-cube), [`table.delete`](cmd-table.md#table-delete), [`table.draw`](cmd-table.md#table-draw).

## table.delete

```text
table.delete
```

Delete this set.

See also: [`table.cube`](cmd-table.md#table-cube), [`table.delFrame`](cmd-table.md#table-delframe), [`table.draw`](cmd-table.md#table-draw), [`table.drawFrame`](cmd-table.md#table-drawframe).

## table.draw

```text
table.draw data=TEXT f=WHOLE
```

Draw the frame with the mouse.

Table: Arguments of table.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `data` | string | Yes |  |  |  |
| `f` | whole number | Yes |  |  |  |

See also: [`table.delFrame`](cmd-table.md#table-delframe), [`table.delete`](cmd-table.md#table-delete), [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.dupFrame`](cmd-table.md#table-dupframe).

## table.drawFrame

```text
table.drawFrame f=WHOLE
```

Select this frame and draw it.

Table: Arguments of table.drawFrame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |

See also: [`table.delete`](cmd-table.md#table-delete), [`table.draw`](cmd-table.md#table-draw), [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.frame`](cmd-table.md#table-frame).

## table.dupFrame

```text
table.dupFrame
```

Duplicate this frame.

See also: [`table.draw`](cmd-table.md#table-draw), [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.frame`](cmd-table.md#table-frame), [`table.frameOp`](cmd-table.md#table-frameop).

## table.frame

```text
table.frame f=WHOLE
```

Select a frame.

Table: Arguments of table.frame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |

See also: [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.frameOp`](cmd-table.md#table-frameop), [`table.harmonics`](cmd-table.md#table-harmonics).

## table.frameOp

```text
table.frameOp kind=TEXT
```

A frame op.

Table: Arguments of table.frameOp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  |  |

See also: [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.frame`](cmd-table.md#table-frame), [`table.harmonics`](cmd-table.md#table-harmonics), [`table.layer`](cmd-table.md#table-layer).

## table.harmonics

```text
table.harmonics f=WHOLE hs=LIST
```

Build the frame from harmonics 1 to 16.

Table: Arguments of table.harmonics

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |
| `hs` | list | Yes |  |  |  |

See also: [`table.frame`](cmd-table.md#table-frame), [`table.frameOp`](cmd-table.md#table-frameop), [`table.layer`](cmd-table.md#table-layer), [`table.morphTo`](cmd-table.md#table-morphto).

## table.layer

```text
table.layer value=WHOLE
```

The layer shown, along Z.

Table: Arguments of table.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`table.frameOp`](cmd-table.md#table-frameop), [`table.harmonics`](cmd-table.md#table-harmonics), [`table.morphTo`](cmd-table.md#table-morphto), [`table.moveFrame`](cmd-table.md#table-moveframe).

## table.morphTo

```text
table.morphTo f=WHOLE
```

Morph the operator to this frame.

Table: Arguments of table.morphTo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |

See also: [`table.harmonics`](cmd-table.md#table-harmonics), [`table.layer`](cmd-table.md#table-layer), [`table.moveFrame`](cmd-table.md#table-moveframe), [`table.new`](cmd-table.md#table-new).

## table.moveFrame

```text
table.moveFrame
```

Move this frame one later.

See also: [`table.layer`](cmd-table.md#table-layer), [`table.morphTo`](cmd-table.md#table-morphto), [`table.new`](cmd-table.md#table-new), [`table.newCube`](cmd-table.md#table-newcube).

## table.new

```text
table.new
```

New set with one sine frame.

See also: [`table.morphTo`](cmd-table.md#table-morphto), [`table.moveFrame`](cmd-table.md#table-moveframe), [`table.newCube`](cmd-table.md#table-newcube), [`table.open`](cmd-table.md#table-open).

## table.newCube

```text
table.newCube [size=WHOLE]
```

New 2 x 2 x 2 cube from the first eight frames.

Table: Arguments of table.newCube

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `size` | whole number | No |  |  |  |

See also: [`table.moveFrame`](cmd-table.md#table-moveframe), [`table.new`](cmd-table.md#table-new), [`table.open`](cmd-table.md#table-open), [`table.page`](cmd-table.md#table-page).

## table.open

```text
table.open t=WHOLE
```

Open DRUMS's wave set in CUBE, TABLE.

Table: Arguments of table.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`table.new`](cmd-table.md#table-new), [`table.newCube`](cmd-table.md#table-newcube), [`table.page`](cmd-table.md#table-page), [`table.place`](cmd-table.md#table-place).

## table.page

```text
table.page d=WHOLE per=WHOLE
```

Later frames.

Table: Arguments of table.page

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `per` | whole number | Yes |  |  |  |

See also: [`table.newCube`](cmd-table.md#table-newcube), [`table.open`](cmd-table.md#table-open), [`table.place`](cmd-table.md#table-place), [`table.playFrom`](cmd-table.md#table-playfrom).

## table.place

```text
table.place x=WHOLE [y=WHOLE]
```

Put operator A here in the set.

Table: Arguments of table.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | No |  |  |  |

See also: [`table.open`](cmd-table.md#table-open), [`table.page`](cmd-table.md#table-page), [`table.playFrom`](cmd-table.md#table-playfrom), [`table.put`](cmd-table.md#table-put).

## table.playFrom

```text
table.playFrom f=WHOLE
```

Set the operator's position to this frame.

Table: Arguments of table.playFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  |  |

See also: [`table.page`](cmd-table.md#table-page), [`table.place`](cmd-table.md#table-place), [`table.put`](cmd-table.md#table-put), [`table.rename`](cmd-table.md#table-rename).

## table.put

```text
table.put name=TEXT frames=LIST [dims=LIST]
```

A whole set from a script, its frames and sides, in place of the one so named.

Table: Arguments of table.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `frames` | list | Yes |  |  |  |
| `dims` | list | No |  |  |  |

See also: [`table.place`](cmd-table.md#table-place), [`table.playFrom`](cmd-table.md#table-playfrom), [`table.rename`](cmd-table.md#table-rename), [`table.set`](cmd-table.md#table-set).

## table.rename

```text
table.rename value=TEXT
```

Set name.

Table: Arguments of table.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`table.playFrom`](cmd-table.md#table-playfrom), [`table.put`](cmd-table.md#table-put), [`table.set`](cmd-table.md#table-set), [`table.shape`](cmd-table.md#table-shape).

## table.set

```text
table.set value=WHOLE
```

Wavetable set.

Table: Arguments of table.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`table.put`](cmd-table.md#table-put), [`table.rename`](cmd-table.md#table-rename), [`table.shape`](cmd-table.md#table-shape), [`table.tool`](cmd-table.md#table-tool).

## table.shape

```text
table.shape name=TEXT
```

A wave.

Table: Arguments of table.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`table.rename`](cmd-table.md#table-rename), [`table.set`](cmd-table.md#table-set), [`table.tool`](cmd-table.md#table-tool), [`table.use`](cmd-table.md#table-use).

## table.tool

```text
table.tool v=WHOLE
```

A brush.

Table: Arguments of table.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`table.set`](cmd-table.md#table-set), [`table.shape`](cmd-table.md#table-shape), [`table.use`](cmd-table.md#table-use), [`table.view`](cmd-table.md#table-view).

## table.use

```text
table.use
```

Use this set on operator A of KICK.

See also: [`table.shape`](cmd-table.md#table-shape), [`table.tool`](cmd-table.md#table-tool), [`table.view`](cmd-table.md#table-view).

## table.view

```text
table.view v=WHOLE
```

A view.

Table: Arguments of table.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`table.tool`](cmd-table.md#table-tool), [`table.use`](cmd-table.md#table-use).
