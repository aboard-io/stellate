# Wave cube commands

<!-- reference -->

A wave cube holds a row, a plane or a full cube of waves. Each wave is a frame. These commands make, draw, copy and order the frames of a set, and put the set on an operator.

The commands act on the set that `cube.set` chose. `cube.set` chooses it by its number in the list of [wave cubes](ref-wavetables.md), counted from 0. The song's own sets come after the sets of the program.

A set of the program does not change. A command that edits a frame first copies the set to a set of the song, called USER 1, USER 2 and so on, and edits the copy. A song holds 64 sets.

Frames are counted from 0. A frame has 256 numbers. The operator that `cube.use` and the path commands act on is the one that `op.select` selected.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`cube.addFrame`](#cube-addframe) | Adds a frame at the end of the set, a copy of the last one, and selects it. |
| [`cube.addRow`](#cube-addrow) | Puts another row of waves at the far end of a free direction. |
| [`cube.aim`](#cube-aim) | Starts AIM, where each click on a frame adds a leg to the path of the selected operator. |
| [`cube.aimAt`](#cube-aimat) | Adds a leg that ends on a frame to the path of the selected operator, and turns the AUTOMORPH on. |
| [`cube.capture`](#cube-capture) | Records the sound of the selected track at 8 keys and 4 velocities, and keeps the 32 notes as a cube. |
| [`cube.copy`](#cube-copy) | Copies the set shown to a new set of the song, which you can then edit. |
| [`cube.delFrame`](#cube-delframe) | Deletes the selected frame. |
| [`cube.delete`](#cube-delete) | Deletes the set shown from the song. |
| [`cube.draw`](#cube-draw) | Replaces a frame with 256 numbers given as text. |
| [`cube.drawFrame`](#cube-drawframe) | Selects a frame. |
| [`cube.dupFrame`](#cube-dupframe) | Puts a copy of the selected frame after it, and selects the copy. |
| [`cube.frame`](#cube-frame) | Selects a frame of the set. |
| [`cube.frameOp`](#cube-frameop) | Changes the whole of the selected frame in one step. |
| [`cube.harmonics`](#cube-harmonics) | Replaces a frame with a wave made of harmonics, each at a level you give. |
| [`cube.make`](#cube-make) | Runs one of the four example scripts that compute a cube, adds the cube to the song and plays it on the selected operator. |
| [`cube.morphTo`](#cube-morphto) | Sends the selected operator to a frame: its path moves there on each note, and the AUTOMORPH turns on. |
| [`cube.moveFrame`](#cube-moveframe) | Moves the selected frame one place later. |
| [`cube.new`](#cube-new) | Adds a set to the song with one frame, a sine, and shows it. |
| [`cube.open`](#cube-open) | Selects a track and the set of its first TABLE operator. |
| [`cube.path`](#cube-path) | Starts a new path at the point where the operator stands in its cube. |
| [`cube.place`](#cube-place) | Moves the selected operator to a place between the frames. |
| [`cube.playFrom`](#cube-playfrom) | Sets the place in the set where the selected operator starts, on a frame. |
| [`cube.put`](#cube-put) | Writes a whole set from a script. |
| [`cube.rec`](#cube-rec) | Arms the recording of a cube's point, or disarms it. |
| [`cube.rename`](#cube-rename) | Names the set shown. |
| [`cube.reshape`](#cube-reshape) | Makes a cube from the frames of the set shown, and shows it. |
| [`cube.set`](#cube-set) | Chooses the wave cube that the other commands act on. |
| [`cube.shape`](#cube-shape) | Replaces the selected frame with a plain wave. |
| [`cube.try`](#cube-try) | Puts the selected operator on any wave cube, and plays a note. |
| [`cube.use`](#cube-use) | Puts the set shown on the selected operator. |
| [`cube.wander`](#cube-wander) | Makes a path of eight places that wanders around the operator's point in the cube, and comes back to it in a loop. |

## cube.addFrame

```text
cube.addFrame
```

Adds a frame at the end of the set, a copy of the last one, and selects it.

Needs: a set of the song with fewer than 8 frames.

```spl alone
cube.new
cube.addFrame
cube.shape name="SAW"
```

```result
song.tables[0].frames[1]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZ...
```

See also: [`cube.dupFrame`](cmd-table.md#cube-dupframe), [`cube.delFrame`](cmd-table.md#cube-delframe), [`cube.new`](cmd-table.md#cube-new).

## cube.addRow

```text
cube.addRow operator=WHOLE axis=TEXT row=TEXT
```

Puts another row of waves at the far end of a free direction. The voice plays the new wave cube. The original stays in the song.

Table: Arguments of cube.addRow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | Yes |  |  | The operator, counted from 0. |
| `axis` | string | Yes |  |  | "Y" or "Z". |
| `row` | string | Yes |  |  | The name of the row to blend towards. |

Needs: a wave cube with a free direction and room for a new cube.

```spl alone
track.select track=2
op.shape operator=0 table="SAW"
cube.addRow operator=0 axis="Y" row="SQUARE"
```

```result
song.tracks[2].patch.ops[0].table: was "SAW", now "USER 1"
song.tracks[2].patch.ops[0].posY: was 64, now 0
song.tables length: was 0, now 1
```

See also: [`op.shape`](cmd-op.md#op-shape), [`cube.put`](cmd-table.md#cube-put).

## cube.aim

```text
cube.aim [off=TRUE]
```

Starts AIM, where each click on a frame adds a leg to the path of the selected operator. Used again, it ends AIM.

Table: Arguments of cube.aim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `off` | true or false | No |  |  |  |

```spl alone
track.select track=2
cube.set value=30
cube.aim
```

The song does not change.

See also: [`cube.aimAt`](cmd-table.md#cube-aimat), [`morph.clear`](cmd-sound.md#morph-clear).

## cube.aimAt

```text
cube.aimAt field=WHOLE
```

Adds a leg that ends on a frame to the path of the selected operator, and turns the AUTOMORPH on.

Table: Arguments of cube.aimAt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select track=2
cube.set value=30
cube.use
cube.aimAt field=7
cube.aimAt field=2
```

```result
song.tracks[2].patch.ops[0].morph.stages length: was 1, now 2
```

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`cube.morphTo`](cmd-table.md#cube-morphto), [`morph.time`](cmd-sound.md#morph-time).

## cube.capture

```text
cube.capture
```

Records the sound of the selected track at 8 keys and 4 velocities, and keeps the 32 notes as a cube. A new track plays the cube, or the same track when the song has no room for another.

Needs: a track in POLY or MONO, and fewer than 16 recorded cubes in the song. Changes: the song's list `cubes`.

```spl alone
track.select track=2
cube.capture
```

```result
song.tracks length: changed
song.scenes[0].pats length: changed
song.cubes: changed
```

See also: [`audio.cube`](cmd-audio.md#audio-cube), [`sample.resample`](cmd-sample.md#sample-resample), [Wave cubes](../cubes.md).

## cube.copy

```text
cube.copy
```

Copies the set shown to a new set of the song, which you can then edit.

Needs: a wave cube of up to 64 frames.

> **Note:** To edit a longer row, use the command that changes it. It makes the copy itself.

```spl alone
cube.set value=36
cube.copy
```

```result
song.tables length: was 0, now 1
```

See also: [`cube.new`](cmd-table.md#cube-new), [`cube.rename`](cmd-table.md#cube-rename), [`cube.delete`](cmd-table.md#cube-delete).

## cube.delFrame

```text
cube.delFrame
```

Deletes the selected frame.

Needs: a row of 2 frames or more. A cube keeps all its frames.

```spl alone
cube.set value=30
cube.delFrame
```

```result
song.tables length: was 0, now 1
```

See also: [`cube.dupFrame`](cmd-table.md#cube-dupframe), [`cube.delete`](cmd-table.md#cube-delete).

## cube.delete

```text
cube.delete
```

Deletes the set shown from the song.

Needs: a set of the song.

```spl alone
cube.new
cube.delete
```

```result
song.tables length: was 1, now 0
```

See also: [`cube.new`](cmd-table.md#cube-new), [`cube.delFrame`](cmd-table.md#cube-delframe).

## cube.draw

```text
cube.draw data=TEXT field=WHOLE
```

Replaces a frame with 256 numbers given as text. The page uses it when you draw with the mouse.

Table: Arguments of cube.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `data` | string | Yes |  |  | The 256 numbers in base64, each one a byte from -127 to 127. |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

> **Note:** From a script, `cube.put` is simpler to use: it takes numbers.

```spl alone
cube.new
let high = join(list(42, "f39/"))
let low = join(list(42, "gYGB"))
cube.draw field=0 data=f"{high}f3+B{low}gQ=="
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/...
```

See also: [`cube.put`](cmd-table.md#cube-put), [`cube.harmonics`](cmd-table.md#cube-harmonics).

## cube.drawFrame

```text
cube.drawFrame field=WHOLE
```

Selects a frame.

Table: Arguments of cube.drawFrame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
cube.set value=30
cube.drawFrame field=2
```

The song does not change.

See also: [`cube.frame`](cmd-table.md#cube-frame).

## cube.dupFrame

```text
cube.dupFrame
```

Puts a copy of the selected frame after it, and selects the copy.

Needs: a row of fewer than 8 frames.

```spl alone
cube.new
cube.dupFrame
```

```result
song.tables[0].frames length: was 1, now 2
```

See also: [`cube.addFrame`](cmd-table.md#cube-addframe), [`cube.moveFrame`](cmd-table.md#cube-moveframe).

## cube.frame

```text
cube.frame field=WHOLE
```

Selects a frame of the set. The drawing commands act on it.

Table: Arguments of cube.frame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
cube.set value=30
cube.frame field=3
```

The song does not change.

See also: [`cube.drawFrame`](cmd-table.md#cube-drawframe).

## cube.frameOp

```text
cube.frameOp kind=TEXT
```

Changes the whole of the selected frame in one step.

Table: Arguments of cube.frameOp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `"NORM"` centers the wave and makes it as loud as it can be. `"INV"` turns it upside down. `"REV"` plays it backward. |

```spl alone
cube.new
cube.shape name="SAW"
cube.frameOp kind="REV"
```

```result
song.tables[0].frames[0]: was "f359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZ..., now "goOEhYaHiImKi4yNjo+QkZKTlJWWl5iZmpucnZ6foKGio6Slpqeo...
```

See also: [`cube.shape`](cmd-table.md#cube-shape), [`cube.draw`](cmd-table.md#cube-draw).

## cube.harmonics

```text
cube.harmonics field=WHOLE levels=LIST
```

Replaces a frame with a wave made of harmonics, each at a level you give.

Table: Arguments of cube.harmonics

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |
| `levels` | list | Yes |  |  | The levels of up to 16 harmonics, 0 to 1. The first is the note itself, the second an octave up, and so on. |

```spl alone
cube.new
cube.harmonics field=0 levels=[1, 0, 0.33, 0, 0.2]
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "AAoUHicxOkJKUllgZmtwdHd6fH5/f39+fXx6eXZ0cnBta2lnZWNi...
```

See also: [`cube.shape`](cmd-table.md#cube-shape), [`cube.put`](cmd-table.md#cube-put), [`op.partial`](cmd-op.md#op-partial).

## cube.make

```text
cube.make script=TEXT
```

Runs one of the four example scripts that compute a cube, adds the cube to the song and plays it on the selected operator.

Table: Arguments of cube.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `script` | string | Yes |  |  | `"examples/cube-glass"`, `"examples/cube-pipe"`, `"examples/cube-tide"` or `"examples/cube-gravel"`. |

Needs: a track that is not in AUDIO.

```spl alone
track.select track=2
cube.make script="examples/cube-glass"
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "GLASS"
song.tables length: was 0, now 1
```

See also: [`cube.try`](cmd-table.md#cube-try), [`cube.put`](cmd-table.md#cube-put), [Wave cubes](../cubes.md#build-your-own).

## cube.morphTo

```text
cube.morphTo field=WHOLE
```

Sends the selected operator to a frame: its path moves there on each note, and the AUTOMORPH turns on. Outside AIM it starts a new path.

Table: Arguments of cube.morphTo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select track=2
cube.set value=30
cube.use
cube.morphTo field=7
```

```result
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.from: was 0, now 5
song.tracks[2].patch.ops[0].morph.stages length: was 2, now 1
song.tracks[2].patch.ops[0].morph.mode: added "AUTO"
```

See also: [`cube.aimAt`](cmd-table.md#cube-aimat), [`morph.on`](cmd-sound.md#morph-on), [`cube.playFrom`](cmd-table.md#cube-playfrom).

## cube.moveFrame

```text
cube.moveFrame
```

Moves the selected frame one place later. It changes places with the frame after it.

Needs: a row, with the selected frame not the last.

```spl alone
cube.set value=30
cube.frame field=0
cube.moveFrame
```

```result
song.tables length: was 0, now 1
```

See also: [`cube.frame`](cmd-table.md#cube-frame), [`cube.dupFrame`](cmd-table.md#cube-dupframe).

## cube.new

```text
cube.new
```

Adds a set to the song with one frame, a sine, and shows it.

Needs: fewer than 64 sets in the song.

```spl alone
cube.new
```

```result
song.tables length: was 0, now 1
```

See also: [`cube.addFrame`](cmd-table.md#cube-addframe), [`cube.reshape`](cmd-table.md#cube-reshape), [`cube.put`](cmd-table.md#cube-put), [`cube.copy`](cmd-table.md#cube-copy).

## cube.open

```text
cube.open track=WHOLE
```

Selects a track and the set of its first TABLE operator.

Table: Arguments of cube.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Needs: a track with a TABLE operator that is not in DRUMS.

```spl alone
cube.open track=2
```

The song does not change.

## cube.path

```text
cube.path operator=WHOLE
```

Starts a new path at the point where the operator stands in its cube. The path has one place, and `paths.addPlace` adds more.

Table: Arguments of cube.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | Yes |  |  | The operator, counted from 0. |

Needs: a TABLE operator, and fewer than 4 paths on the sound. Changes: the song's library of paths, the paths of the sound, and `drive` of the operator.

```spl alone
track.select track=2
op.shape operator=0 table="ANALOG CUBE"
cube.path operator=0
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`cube.wander`](cmd-table.md#cube-wander), [`paths.new`](cmd-paths.md#paths-new), [Modulation](../modulation.md).

## cube.place

```text
cube.place x=WHOLE [y=WHOLE]
```

Moves the selected operator to a place between the frames. An operator that does not play the set starts to play it.

Table: Arguments of cube.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes | 0 to 127 |  | The place along X, where 0 is the first frame and 127 the last. |
| `y` | whole number | No | 0 to 127 |  | The place along Y in a cube. Without it, Y stays. |

```spl alone
track.select track=2
cube.set value=36
cube.place x=64 y=20
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].table: was "BASICS", now "ANALOG CUBE"
song.tracks[2].patch.ops[0].posY: was 64, now 20
```

See also: [`cube.playFrom`](cmd-table.md#cube-playfrom), [`op.value`](cmd-op.md#op-value), [`cube.use`](cmd-table.md#cube-use).

## cube.playFrom

```text
cube.playFrom field=WHOLE
```

Sets the place in the set where the selected operator starts, on a frame.

Table: Arguments of cube.playFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | whole number | Yes |  |  | The frame, counted from 0. |

```spl alone
track.select track=2
cube.set value=30
cube.playFrom field=3
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 54
song.tracks[2].patch.ops[0].table: was "BASICS", now "RESO SWEEP"
song.tracks[2].patch.ops[0].posY: was 64, now 0
```

See also: [`cube.place`](cmd-table.md#cube-place), [`cube.morphTo`](cmd-table.md#cube-morphto).

## cube.put

```text
cube.put name=TEXT frames=LIST [dims=LIST]
```

Writes a whole set from a script. A set of the song that has the name already is replaced.

Table: Arguments of cube.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the set, 1 to 10 characters. It cannot be the name of a set of the program. |
| `frames` | list | Yes |  |  | The frames, 1 to 64 of them. Each is a list of 256 numbers from -1 to 1. |
| `dims` | list | No |  |  | The sides of a cube, as `[x, y, z]`, with at most 64 frames in all. Without it, the frames are a row. |

```spl alone
def saw(i)
  return 1 - i / 128
end
def square(i)
  return i < 128 ? 1 : -1
end
cube.put name="TWO WAVES" frames=[map(0..256, saw), map(0..256, square)]
```

```result
song.tables length: was 0, now 1
```

See also: [`cube.new`](cmd-table.md#cube-new), [`cube.harmonics`](cmd-table.md#cube-harmonics), [`cube.make`](cmd-table.md#cube-make), [Wave cubes](../cubes.md#build-your-own).

## cube.rec

```text
cube.rec id=TEXT
```

Arms the recording of a cube's point, or disarms it. While it is armed, the next drag of the point becomes a path that loops.

Table: Arguments of cube.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id. |

```spl alone
track.select track=2
cube.rec id="tb.k.wire"
```

The song does not change.

See also: [`paths.record`](cmd-paths.md#paths-record).

## cube.rename

```text
cube.rename value=TEXT
```

Names the set shown. Every operator that plays the set follows the new name.

Table: Arguments of cube.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The new name, up to 10 characters. A name that another set of the song has changes nothing. |

Needs: a set of the song. The sets of the program keep their names.

```spl alone
cube.new
cube.rename value="GLASS"
```

```result
song.tables[0].name: was "USER 1", now "GLASS"
```

See also: [`cube.new`](cmd-table.md#cube-new), [`cube.copy`](cmd-table.md#cube-copy).

## cube.reshape

```text
cube.reshape [size=WHOLE]
```

Makes a cube from the frames of the set shown, and shows it. When the frames run out, they start again. A TABLE operator that is selected plays the cube.

Table: Arguments of cube.reshape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `size` | whole number | No | 2 to 4 |  | The number of frames along each side. Without it, 2, which takes the first 8 frames. |

Needs: fewer than 64 sets in the song.

```spl alone
track.select track=2
cube.set value=30
cube.reshape size=2
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "CUBE 1"
song.tables length: was 0, now 1
```

See also: [`cube.put`](cmd-table.md#cube-put), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [Wave cubes](../cubes.md).

## cube.set

```text
cube.set value=WHOLE
```

Chooses the wave cube that the other commands act on. It does not change the operator.

Table: Arguments of cube.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The place in the list of sets, counted from 0. A number past the end gives the last set. |

```spl alone
track.select track=2
cube.set value=36
```

The song does not change.

See also: [`cube.use`](cmd-table.md#cube-use), [`op.table`](cmd-op.md#op-table), [`cube.new`](cmd-table.md#cube-new).

## cube.shape

```text
cube.shape name=TEXT
```

Replaces the selected frame with a plain wave.

Table: Arguments of cube.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | `"SINE"`, `"SAW"`, `"SQUARE"`, `"TRIANGLE"` or `"NOISE"`. |

```spl alone
cube.new
cube.shape name="SQUARE"
```

```result
song.tables[0].frames[0]: was "AAMGCQwQExYZHB8iJSgrLjEzNjk8P0FER0lMTlFTVVhaXF5gYmRm..., now "f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/...
```

See also: [`cube.harmonics`](cmd-table.md#cube-harmonics), [`cube.draw`](cmd-table.md#cube-draw), [`cube.frameOp`](cmd-table.md#cube-frameop).

## cube.try

```text
cube.try name=TEXT [lfo=TRUE]
```

Puts the selected operator on any wave cube, and plays a note.

Table: Arguments of cube.try

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the set. |
| `lfo` | true or false | No |  |  | `true` gives the set to LFO 1 as its shape, in place of the operator. |

Needs: a track that is not in AUDIO.

```spl alone
track.select track=2
cube.try name="HORN CUBE"
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "HORN CUBE"
```

See also: [`op.shape`](cmd-op.md#op-shape), [`cube.make`](cmd-table.md#cube-make), [Wave cubes](../cubes.md).

## cube.use

```text
cube.use
```

Puts the set shown on the selected operator. An operator of another kind becomes a TABLE operator.

```spl alone
track.select track=2
cube.set value=36
cube.use
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "ANALOG CUBE"
```

See also: [`op.table`](cmd-op.md#op-table), [`op.shape`](cmd-op.md#op-shape), [`cube.place`](cmd-table.md#cube-place).

## cube.wander

```text
cube.wander operator=WHOLE [seed=WHOLE]
```

Makes a path of eight places that wanders around the operator's point in the cube, and comes back to it in a loop. Each use with no seed gives another path.

Table: Arguments of cube.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | Yes |  |  | The operator, counted from 0. |
| `seed` | whole number | No |  |  | A number that chooses the path. The same number gives the same path. Without it, the time chooses. |

Needs: a TABLE operator, and fewer than 4 paths on the sound. Changes: the song's library of paths, the paths of the sound, and `drive` of the operator.

```spl alone
track.select track=2
op.shape operator=0 table="ANALOG CUBE"
cube.wander operator=0 seed=7
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`cube.path`](cmd-table.md#cube-path), [`paths.lay`](cmd-paths.md#paths-lay), [Wave cubes](../cubes.md#a-walk-through-it).

## Related topics

- [Wave cubes](../cubes.md)
- [The sound of a track](../sound.md)
