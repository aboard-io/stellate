# Wavetable commands

<!-- reference -->

A wavetable set is a row or a cube of waves, called frames, that a TABLE operator reads. These commands make, draw, copy and order the frames of a set, and put the set on an operator.

The commands act on the set that the TABLE page shows. `table.set` chooses it by its number in the list of [wavetable sets](ref-wavetables.md), counted from 0. The song's own sets come after the sets of the program.

A set of the program does not change. A command that edits a frame first copies the set to a set of the song, called USER 1, USER 2 and so on, and edits the copy. A song holds 64 sets.

Frames are counted from 0. A frame has 256 numbers. The operator that `table.use` and the path commands act on is the one that `op.select` selected.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`table.addFrame`](#table-addframe) | Adds a frame at the end of the set, a copy of the last one, and selects it. |
| [`table.aim`](#table-aim) | Starts AIM, where each click on a frame adds a leg to the path of the selected operator. |
| [`table.aimAt`](#table-aimat) | Adds a leg that ends on a frame to the path of the selected operator, and turns the AUTOMORPH on. |
| [`table.back`](#table-back) | Ends AIM if it is on. |
| [`table.copy`](#table-copy) | Copies the set shown to a new set of the song, which you can then edit. |
| [`table.cube`](#table-cube) | Records the sound of the selected track at 8 keys and 4 velocities, and keeps the 32 notes as a cube. |
| [`table.delFrame`](#table-delframe) | Deletes the selected frame. |
| [`table.delete`](#table-delete) | Deletes the set shown from the song. |
| [`table.draw`](#table-draw) | Replaces a frame with 256 numbers given as text. |
| [`table.drawFrame`](#table-drawframe) | Selects a frame and opens it in the DRAW view. |
| [`table.dupFrame`](#table-dupframe) | Puts a copy of the selected frame after it, and selects the copy. |
| [`table.frame`](#table-frame) | Selects a frame of the set. |
| [`table.frameOp`](#table-frameop) | Changes the whole of the selected frame in one step. |
| [`table.harmonics`](#table-harmonics) | Replaces a frame with a wave made of harmonics, each at a level you give. |
| [`table.layer`](#table-layer) | Chooses the layer of a cube that the GRID view shows. |
| [`table.morphTo`](#table-morphto) | Sends the selected operator to a frame: its path moves there on each note, and the AUTOMORPH turns on. |
| [`table.moveFrame`](#table-moveframe) | Moves the selected frame one place later. |
| [`table.new`](#table-new) | Adds a set to the song with one frame, a sine, and shows it. |
| [`table.newCube`](#table-newcube) | Makes a cube from the frames of the set shown, and shows it. |
| [`table.open`](#table-open) | Selects a track and opens the set of its first TABLE operator on the TABLE page. |
| [`table.page`](#table-page) | Shows the next or the previous page of frames, and selects the first frame on it. |
| [`table.place`](#table-place) | Moves the selected operator to a place between the frames. |
| [`table.playFrom`](#table-playfrom) | Sets the place in the set where the selected operator starts, on a frame. |
| [`table.put`](#table-put) | Writes a whole set from a script. |
| [`table.rename`](#table-rename) | Names the set shown. |
| [`table.set`](#table-set) | Chooses the wavetable set that the TABLE page shows and the other commands act on. |
| [`table.shape`](#table-shape) | Replaces the selected frame with a plain wave. |
| [`table.tool`](#table-tool) | Chooses the brush that draws on a frame. |
| [`table.use`](#table-use) | Puts the set shown on the selected operator. |
| [`table.view`](#table-view) | Chooses how the TABLE page shows the set. |

## table.addFrame

```text
table.addFrame
```

Adds a frame at the end of the set, a copy of the last one, and selects it.

Needs: a set of the song with fewer than 8 frames.

```spl alone
table.new
table.addFrame
table.shape name="SAW"
```

```result
song.tables[0].frames[1]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZ...
```

See also: [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.delFrame`](cmd-table.md#table-delframe), [`table.new`](cmd-table.md#table-new).

## table.aim

```text
table.aim
```

Starts AIM, where each click on a frame adds a leg to the path of the selected operator. Used again, it ends AIM.

```spl alone
track.select t=2
table.set value=30
table.aim
```

The song does not change.

See also: [`table.aimAt`](cmd-table.md#table-aimat), [`morph.clear`](cmd-sound.md#morph-clear), [`table.back`](cmd-table.md#table-back).

## table.aimAt

```text
table.aimAt f=WHOLE
```

Adds a leg that ends on a frame to the path of the selected operator, and turns the AUTOMORPH on.

Table: Arguments of table.aimAt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select t=2
table.set value=30
table.use
table.aimAt f=7
table.aimAt f=2
```

```result
song.tracks[2].patch.ops[0].morph.stages length: was 1, now 2
```

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`table.morphTo`](cmd-table.md#table-morphto), [`morph.time`](cmd-sound.md#morph-time).

## table.back

```text
table.back
```

Ends AIM if it is on. If not, it goes to the SOUND page, as the Escape key does.

```spl alone
track.select t=2
go.table
table.back
```

The song does not change.

See also: [`table.aim`](cmd-table.md#table-aim), [`op.toTable`](cmd-op.md#op-totable).

## table.copy

```text
table.copy
```

Copies the set shown to a new set of the song, which you can then edit.

Needs: a cube of up to 4 frames a side, or a row of up to 4 frames.

> **Note:** To edit a longer row, use the command that changes it. It makes the copy itself.

```spl alone
table.set value=36
table.copy
```

```result
song.tables length: was 0, now 1
```

See also: [`table.new`](cmd-table.md#table-new), [`table.rename`](cmd-table.md#table-rename), [`table.delete`](cmd-table.md#table-delete).

## table.cube

```text
table.cube
```

Records the sound of the selected track at 8 keys and 4 velocities, and keeps the 32 notes as a cube.

Needs: a track in POLY or MONO, and fewer than 16 recorded cubes in the song. Changes: the song's list `cubes`.

```spl alone
track.select t=2
table.cube
```

```result
song.tracks[2].patch.name: was "INIT", now "KEYS CUBE"
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].vel: was 50, now 75
and 21 more changes
```

See also: [`audio.cube`](cmd-audio.md#audio-cube), [`sample.resample`](cmd-sample.md#sample-resample), [A sound with three directions](../cubes.md).

## table.delFrame

```text
table.delFrame
```

Deletes the selected frame.

Needs: a row of 2 frames or more. A cube keeps all its frames.

```spl alone
table.set value=30
table.delFrame
```

```result
song.tables length: was 0, now 1
```

See also: [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.delete`](cmd-table.md#table-delete).

## table.delete

```text
table.delete
```

Deletes the set shown from the song.

Needs: a set of the song.

```spl alone
table.new
table.delete
```

```result
song.tables length: was 1, now 0
```

See also: [`table.new`](cmd-table.md#table-new), [`table.delFrame`](cmd-table.md#table-delframe).

## table.draw

```text
table.draw data=TEXT f=WHOLE
```

Replaces a frame with 256 numbers given as text. The page uses it when you draw with the mouse.

Table: Arguments of table.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `data` | string | Yes |  |  | The 256 numbers in base64, each one a byte from -127 to 127. |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

> **Note:** From a script, `table.put` is simpler to use: it takes numbers.

```spl alone
table.new
let high = join(list(42, "f39/"))
let low = join(list(42, "gYGB"))
table.draw f=0 data=high + "f3+B" + low + "gQ=="
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/...
```

See also: [`table.put`](cmd-table.md#table-put), [`table.harmonics`](cmd-table.md#table-harmonics), [`table.tool`](cmd-table.md#table-tool).

## table.drawFrame

```text
table.drawFrame f=WHOLE
```

Selects a frame and opens it in the DRAW view.

Table: Arguments of table.drawFrame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
table.set value=30
table.drawFrame f=2
```

The song does not change.

See also: [`table.frame`](cmd-table.md#table-frame), [`table.view`](cmd-table.md#table-view), [`table.tool`](cmd-table.md#table-tool).

## table.dupFrame

```text
table.dupFrame
```

Puts a copy of the selected frame after it, and selects the copy.

Needs: a row of fewer than 8 frames.

```spl alone
table.new
table.dupFrame
```

```result
song.tables[0].frames length: was 1, now 2
```

See also: [`table.addFrame`](cmd-table.md#table-addframe), [`table.moveFrame`](cmd-table.md#table-moveframe).

## table.frame

```text
table.frame f=WHOLE
```

Selects a frame of the set. The drawing commands act on it.

Table: Arguments of table.frame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
table.set value=30
table.frame f=3
```

The song does not change.

See also: [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.page`](cmd-table.md#table-page).

## table.frameOp

```text
table.frameOp kind=TEXT
```

Changes the whole of the selected frame in one step.

Table: Arguments of table.frameOp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `"NORM"` centers the wave and makes it as loud as it can be. `"INV"` turns it upside down. `"REV"` plays it backward. |

```spl alone
table.new
table.shape name="SAW"
table.frameOp kind="REV"
```

```result
song.tables[0].frames[0]: was "f359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZ..., now "goOEhYaHiImKi4yNjo+QkZKTlJWWl5iZmpucnZ6foKGio6Slpqeo...
```

See also: [`table.shape`](cmd-table.md#table-shape), [`table.draw`](cmd-table.md#table-draw).

## table.harmonics

```text
table.harmonics f=WHOLE hs=LIST
```

Replaces a frame with a wave made of harmonics, each at a level you give.

Table: Arguments of table.harmonics

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |
| `hs` | list | Yes |  |  | The levels of up to 16 harmonics, 0 to 1. The first is the note itself, the second an octave up, and so on. |

```spl alone
table.new
table.harmonics f=0 hs=[1, 0, 0.33, 0, 0.2]
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "AAoUHicxOkJKUllgZmtwdHd6fH5/f39+fXx6eXZ0cnBta2lnZWNi...
```

See also: [`table.shape`](cmd-table.md#table-shape), [`table.put`](cmd-table.md#table-put), [`op.partial`](cmd-op.md#op-partial).

## table.layer

```text
table.layer value=WHOLE
```

Chooses the layer of a cube that the GRID view shows.

Table: Arguments of table.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The layer along Z, counted from 0. |

Needs: a cube.

```spl alone
table.set value=36
table.layer value=2
```

The song does not change.

See also: [`table.view`](cmd-table.md#table-view), [`table.page`](cmd-table.md#table-page).

## table.morphTo

```text
table.morphTo f=WHOLE
```

Sends the selected operator to a frame: its path moves there on each note, and the AUTOMORPH turns on. Outside AIM it starts a new path.

Table: Arguments of table.morphTo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select t=2
table.set value=30
table.use
table.morphTo f=7
```

```result
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.from: was 0, now 5
song.tracks[2].patch.ops[0].morph.stages length: was 2, now 1
song.tracks[2].patch.ops[0].morph.mode: added "AUTO"
```

See also: [`table.aimAt`](cmd-table.md#table-aimat), [`morph.on`](cmd-sound.md#morph-on), [`table.playFrom`](cmd-table.md#table-playfrom).

## table.moveFrame

```text
table.moveFrame
```

Moves the selected frame one place later. It changes places with the frame after it.

Needs: a row, with the selected frame not the last.

```spl alone
table.set value=30
table.frame f=0
table.moveFrame
```

```result
song.tables length: was 0, now 1
```

See also: [`table.frame`](cmd-table.md#table-frame), [`table.dupFrame`](cmd-table.md#table-dupframe).

## table.new

```text
table.new
```

Adds a set to the song with one frame, a sine, and shows it.

Needs: fewer than 64 sets in the song.

```spl alone
table.new
```

```result
song.tables length: was 0, now 1
```

See also: [`table.addFrame`](cmd-table.md#table-addframe), [`table.newCube`](cmd-table.md#table-newcube), [`table.put`](cmd-table.md#table-put), [`table.copy`](cmd-table.md#table-copy).

## table.newCube

```text
table.newCube [size=WHOLE]
```

Makes a cube from the frames of the set shown, and shows it. When the frames run out, they start again. A TABLE operator that is selected plays the cube.

Table: Arguments of table.newCube

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `size` | whole number | No | 2 to 4 |  | The number of frames along each side. Without it, 2, which takes the first 8 frames. |

Needs: fewer than 64 sets in the song.

```spl alone
track.select t=2
table.set value=30
table.newCube size=2
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "CUBE 1"
song.tables length: was 0, now 1
```

See also: [`table.put`](cmd-table.md#table-put), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [A sound with three directions](../cubes.md).

## table.open

```text
table.open t=WHOLE
```

Selects a track and opens the set of its first TABLE operator on the TABLE page.

Table: Arguments of table.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

Needs: a track with a TABLE operator that is not in DRUMS.

```spl alone
table.open t=2
```

The song does not change.

See also: [`op.toTable`](cmd-op.md#op-totable), [`table.view`](cmd-table.md#table-view).

## table.page

```text
table.page d=WHOLE per=WHOLE
```

Shows the next or the previous page of frames, and selects the first frame on it.

Table: Arguments of table.page

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | 1 for the next page, -1 for the previous one. |
| `per` | whole number | Yes |  |  | The number of frames on a page. The TABLE page uses 16. |

Needs: a set with more frames than one page.

```spl alone
table.set value=36
table.page d=1 per=16
```

The song does not change.

See also: [`table.frame`](cmd-table.md#table-frame), [`table.layer`](cmd-table.md#table-layer).

## table.place

```text
table.place x=WHOLE [y=WHOLE]
```

Moves the selected operator to a place between the frames. An operator that does not play the set starts to play it.

Table: Arguments of table.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes | 0 to 127 |  | The place along X, where 0 is the first frame and 127 the last. |
| `y` | whole number | No | 0 to 127 |  | The place along Y in a cube. Without it, Y stays. |

```spl alone
track.select t=2
table.set value=36
table.place x=64 y=20
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].table: was "BASICS", now "ANALOG CUBE"
song.tracks[2].patch.ops[0].posY: was 64, now 20
```

See also: [`table.playFrom`](cmd-table.md#table-playfrom), [`op.value`](cmd-op.md#op-value), [`table.use`](cmd-table.md#table-use).

## table.playFrom

```text
table.playFrom f=WHOLE
```

Sets the place in the set where the selected operator starts, on a frame.

Table: Arguments of table.playFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select t=2
table.set value=30
table.playFrom f=3
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 54
song.tracks[2].patch.ops[0].table: was "BASICS", now "RESO SWEEP"
song.tracks[2].patch.ops[0].posY: was 64, now 0
```

See also: [`table.place`](cmd-table.md#table-place), [`table.morphTo`](cmd-table.md#table-morphto).

## table.put

```text
table.put name=TEXT frames=LIST [dims=LIST]
```

Writes a whole set from a script. A set of the song that has the name already is replaced.

Table: Arguments of table.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the set, 1 to 10 characters. It cannot be the name of a set of the program. |
| `frames` | list | Yes |  |  | The frames, 1 to 64 of them. Each is a list of 256 numbers from -1 to 1. |
| `dims` | list | No |  |  | The sides of a cube, as `[x, y, z]`, with at most 4 frames a side. Without it, the frames are a row. |

```spl alone
def saw(i)
  return 1 - i / 128
end
def square(i)
  return i < 128 ? 1 : -1
end
table.put name="TWO WAVES" frames=[map(range(256), saw), map(range(256), square)]
```

```result
song.tables length: was 0, now 1
```

See also: [`table.new`](cmd-table.md#table-new), [`table.harmonics`](cmd-table.md#table-harmonics), [`cube.make`](cmd-op.md#cube-make), [A sound with three directions](../cubes.md#build-your-own).

## table.rename

```text
table.rename value=TEXT
```

Names the set shown. Every operator that plays the set follows the new name.

Table: Arguments of table.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The new name, up to 10 characters. A name that another set of the song has changes nothing. |

Needs: a set of the song. The sets of the program keep their names.

```spl alone
table.new
table.rename value="GLASS"
```

```result
song.tables[0].name: was "USER 1", now "GLASS"
```

See also: [`table.new`](cmd-table.md#table-new), [`table.copy`](cmd-table.md#table-copy).

## table.set

```text
table.set value=WHOLE
```

Chooses the wavetable set that the TABLE page shows and the other commands act on. It does not change the operator.

Table: Arguments of table.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The place in the list of sets, counted from 0. A number past the end gives the last set. |

```spl alone
track.select t=2
table.set value=36
```

The song does not change.

See also: [`table.use`](cmd-table.md#table-use), [`op.table`](cmd-op.md#op-table), [`table.new`](cmd-table.md#table-new).

## table.shape

```text
table.shape name=TEXT
```

Replaces the selected frame with a plain wave.

Table: Arguments of table.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | `"SINE"`, `"SAW"`, `"SQUARE"`, `"TRIANGLE"` or `"NOISE"`. |

```spl alone
table.new
table.shape name="SQUARE"
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/...
```

See also: [`table.harmonics`](cmd-table.md#table-harmonics), [`table.draw`](cmd-table.md#table-draw), [`table.frameOp`](cmd-table.md#table-frameop).

## table.tool

```text
table.tool v=WHOLE
```

Chooses the brush that draws on a frame.

Table: Arguments of table.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 2 |  | 0 is a smooth brush, 1 draws sixteen flat steps, and 2 is a pencil. |

```spl alone
table.view v=0
table.tool v=1
```

The song does not change.

See also: [`table.draw`](cmd-table.md#table-draw), [`table.view`](cmd-table.md#table-view).

## table.use

```text
table.use
```

Puts the set shown on the selected operator. An operator of another kind becomes a TABLE operator.

```spl alone
track.select t=2
table.set value=36
table.use
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "ANALOG CUBE"
```

See also: [`op.table`](cmd-op.md#op-table), [`op.shape`](cmd-op.md#op-shape), [`table.place`](cmd-table.md#table-place).

## table.view

```text
table.view v=WHOLE
```

Chooses how the TABLE page shows the set.

Table: Arguments of table.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 4 |  | 0 DRAW, where you draw a frame. 1 3D, the frames one behind another. 2 CUBE. 3 GRID, the frames flat, one layer at a time. 4 GALLERY, ready cubes to try. |

```spl alone
table.set value=36
table.view v=2
```

The song does not change.

See also: [`cube.view`](cmd-op.md#cube-view), [`table.layer`](cmd-table.md#table-layer), [`table.drawFrame`](cmd-table.md#table-drawframe).

## Related topics

- [A sound with three directions](../cubes.md)
- [A sound from four operators](../sound.md)
- [A sound from four operators](../sound.md#draw-the-wave)
