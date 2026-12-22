# Path commands

<!-- reference -->

A path is a list of places that a point visits by itself, with a time for each. It can move an operator through a cube of waves, move the filter, or be the source of any modulation route.

There are two kinds. The commands that start with `path` act on the paths of the selected sound. A sound has up to 4, and the MOD page calls them PATH 1 to PATH 4. The commands that start with `paths` act on the library of the song, which holds up to 32 paths with names. A path of the library can be laid on many sounds, and each of them follows a change to it.

Paths and places are counted from 0. A place has three numbers, X, Y and Z, each from 0 to 127, and the time that the point takes to reach it from the place before.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`path.add`](#path-add) | Adds a path to the sound, with two places: from the first corner of the cube to the last one in a second. |
| [`path.addPlace`](#path-addplace) | Adds a place to a path. |
| [`path.delPlace`](#path-delplace) | Removes a place from a path. |
| [`path.place`](#path-place) | Changes one value of a place on a path. |
| [`path.point`](#path-point) | Sets where a path loops, or where it waits for the key to go up. |
| [`path.remove`](#path-remove) | Removes a path from the sound. |
| [`path.set`](#path-set) | Writes a whole path of the sound at once. |
| [`path.tool`](#path-tool) | Changes a whole path of the sound in one step. |
| [`paths.addPlace`](#paths-addplace) | Adds a place to a path of the library, between two others or at the end. |
| [`paths.clock`](#paths-clock) | Sets how long a path of the library takes, in bars or as a multiple of its speed. |
| [`paths.colour`](#paths-colour) | Chooses the color of a path in the library. |
| [`paths.copy`](#paths-copy) | Adds a copy of a path to the library. |
| [`paths.delPlace`](#paths-delplace) | Removes a place from a path of the library. |
| [`paths.delete`](#paths-delete) | Deletes a path from the library. |
| [`paths.derive`](#paths-derive) | Adds a new path to the library, made from another one. |
| [`paths.edit`](#paths-edit) | Opens the chosen path of the library as a graph, with time across and the place up. |
| [`paths.free`](#paths-free) | Chooses whether each note starts a path from its first place, or goes on from where the last note left it. |
| [`paths.fromMorph`](#paths-frommorph) | Turns the AUTOMORPH of an operator into a path of the library, and lays the path on the operator. |
| [`paths.keep`](#paths-keep) | Puts a path of the sound into the library, with the name KEPT, so that other sounds can use it. |
| [`paths.lay`](#paths-lay) | Lays a path of the library on the selected sound. |
| [`paths.name`](#paths-name) | Names a path of the library. |
| [`paths.new`](#paths-new) | Adds a path to the library of the song. |
| [`paths.pick`](#paths-pick) | Chooses the path of the library that the page shows and `paths.edit` opens. |
| [`paths.place`](#paths-place) | Moves a place on a path of the library, or changes the time to reach it. |
| [`paths.point`](#paths-point) | Sets where a path of the library loops, or where it waits for the key to go up. |
| [`paths.record`](#paths-record) | Keeps a movement of an operator's point as a path that loops, and lays it on the operator. |
| [`paths.save`](#paths-save) | Writes a path into the library from a script. |
| [`paths.tool`](#paths-tool) | Changes a whole path of the library in one step. |

## path.add

```text
path.add
```

Adds a path to the sound, with two places: from the first corner of the cube to the last one in a second.

Needs: fewer than 4 paths on the sound.

> **Note:** A new path moves nothing by itself. Set `drive` of an operator with `op.value`, or make a route from PATH 1 X, Y or Z with `mod.wire`.

```spl alone
track.select t=2
path.add
```

```result
song.tracks[2].patch.paths: added a list of 1
```

See also: [`path.set`](cmd-paths.md#path-set), [`path.addPlace`](cmd-paths.md#path-addplace), [`mod.wire`](cmd-modulation.md#mod-wire), [`paths.lay`](cmd-paths.md#paths-lay).

## path.addPlace

```text
path.addPlace n=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [time=NUMBER] [at=WHOLE]
```

Adds a place to a path. A value that you leave out is the same as in the place before.

Table: Arguments of path.addPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |
| `x` | number | No |  |  | The place along X, 0 to 127. |
| `y` | number | No |  |  | The place along Y, 0 to 127. |
| `z` | number | No |  |  | The place along Z, 0 to 127. |
| `time` | number | No |  |  | The time to reach the place. Without it, the time of the place before. |
| `at` | whole number | No |  |  | Where the new place goes in the list, counted from 0. Without it, at the end. |

Needs: a path on the sound.

```spl alone
track.select t=2
path.add
path.addPlace n=0 x=0 y=127 z=64 time=1000
```

```result
song.tracks[2].patch.paths[0].places length: was 2, now 3
```

See also: [`path.delPlace`](cmd-paths.md#path-delplace), [`path.place`](cmd-paths.md#path-place).

## path.delPlace

```text
path.delPlace n=WHOLE i=WHOLE
```

Removes a place from a path.

Table: Arguments of path.delPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |
| `i` | whole number | Yes |  |  | The place, counted from 0. |

Needs: a path with 2 places or more.

```spl alone
track.select t=2
path.add
path.delPlace n=0 i=1
```

```result
song.tracks[2].patch.paths[0].places length: was 2, now 1
```

See also: [`path.addPlace`](cmd-paths.md#path-addplace), [`path.set`](cmd-paths.md#path-set).

## path.place

```text
path.place n=WHOLE i=WHOLE key=TEXT value=NUMBER
```

Changes one value of a place on a path.

Table: Arguments of path.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |
| `i` | whole number | Yes |  |  | The place, counted from 0. |
| `key` | string | Yes |  |  | `"x"`, `"y"` or `"z"` for the point, `"time"` for the time to reach it, `"sync"` for a note length, or `"smooth"` for a rounded movement. |
| `value` | number | Yes | 0 to 127 for a point, 0 to 600000 for `"time"`, 0 to 12 for `"sync"`, 0 or 1 for `"smooth"` |  | The new value. A `"sync"` of 0 uses the time, 3 is a bar, 5 is 1/4 and 6 is 1/8. A `"smooth"` of 1 eases in and out. |

Needs: a path on the sound.

```spl alone
track.select t=2
path.add
path.place n=0 i=1 key="time" value=2000
```

```result
song.tracks[2].patch.paths[0].places[1].time: was 1000, now 2000
```

See also: [`path.addPlace`](cmd-paths.md#path-addplace), [`path.set`](cmd-paths.md#path-set), [`paths.place`](cmd-paths.md#paths-place).

## path.point

```text
path.point n=WHOLE key=TEXT value=NUMBER
```

Sets where a path loops, or where it waits for the key to go up.

Table: Arguments of path.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |
| `key` | string | Yes |  |  | `"loop"` for the place that the path goes back to at its end. `"rel"` for the place where it waits while the key is down. |
| `value` | number | Yes | -1 to the last place |  | The place, counted from 0. -1 turns the point off. |

Needs: a path on the sound.

```spl alone
track.select t=2
path.add
path.point n=0 key="loop" value=0
```

```result
song.tracks[2].patch.paths[0].loop: was -1, now 0
```

See also: [`path.place`](cmd-paths.md#path-place), [`paths.point`](cmd-paths.md#paths-point).

## path.remove

```text
path.remove n=WHOLE
```

Removes a path from the sound. The operators that followed it stand still, and the paths after it move down one number.

Table: Arguments of path.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |

Needs: a path on the sound.

```spl alone
track.select t=2
path.add
path.remove n=0
```

```result
song.tracks[2].patch.paths length: was 1, now 0
```

See also: [`path.add`](cmd-paths.md#path-add), [`paths.delete`](cmd-paths.md#paths-delete).

## path.set

```text
path.set n=WHOLE places=LIST [loop=WHOLE] [rel=WHOLE]
```

Writes a whole path of the sound at once. It replaces the path that has the number, or adds one after the last.

Table: Arguments of path.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes | 0 to 3 |  | The path, counted from 0. It can be the first number that is not used yet. |
| `places` | list | Yes |  |  | The places: a list of maps with `x`, `y`, `z`, `time` in milliseconds, `sync` and `smooth`. What you leave out is 0 for the point. |
| `loop` | whole number | No |  |  | The place that the path goes back to at its end, counted from 0. Without it, the path stops at the last place. |
| `rel` | whole number | No |  |  | The place where the path waits while the key is down, counted from 0. Without it, there is no wait. |

```spl alone
track.select t=2
path.set n=0 places=[{x: 0, time: 0}, {x: 127, y: 64, time: 1000}, {x: 40, y: 127, time: 500}] loop=0
```

```result
song.tracks[2].patch.paths: added a list of 1
```

See also: [`path.add`](cmd-paths.md#path-add), [`paths.save`](cmd-paths.md#paths-save), [`path.point`](cmd-paths.md#path-point).

## path.tool

```text
path.tool n=WHOLE how=TEXT
```

Changes a whole path of the sound in one step.

Table: Arguments of path.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |
| `how` | string | Yes |  |  | `"slower"` doubles the times, and `"faster"` halves them. `"smooth"` rounds the movement, or makes it straight again. `"simpler"` removes a third of the places. `"even"` gives each leg the same time and keeps the length of the whole. |

Needs: a path on the sound. `"simpler"` and `"even"` need 3 places or more.

```spl alone
track.select t=2
path.add
path.tool n=0 how="faster"
```

```result
song.tracks[2].patch.paths[0].places[0].time: was 400, now 200
song.tracks[2].patch.paths[0].places[1].time: was 1000, now 500
```

See also: [`paths.tool`](cmd-paths.md#paths-tool), [`path.place`](cmd-paths.md#path-place).

## paths.addPlace

```text
paths.addPlace i=WHOLE at=WHOLE [f=NUMBER] [x=NUMBER] [y=NUMBER] [z=NUMBER]
```

Adds a place to a path of the library, between two others or at the end. Between two others, the path keeps its length.

Table: Arguments of paths.addPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `at` | whole number | Yes |  |  | Where the new place goes, counted from 0. It is 1 or more, because the first place stays the first. |
| `f` | number | No |  |  | How far along the way between the two places it goes, from 0.02 to 0.98. Without it, 0.5. |
| `x` | number | No |  |  | The place along X, 0 to 127. |
| `y` | number | No |  |  | The place along Y, 0 to 127. |
| `z` | number | No |  |  | The place along Z, 0 to 127. |

Needs: a path in the library.

> **Note:** Without `x`, `y` and `z`, the new place is on the line between its neighbors.

```spl alone
paths.new name="RISE"
paths.addPlace i=0 at=1 f=0.5 y=127
```

```result
song.paths[0].places length: was 2, now 3
```

See also: [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.place`](cmd-paths.md#paths-place).

## paths.clock

```text
paths.clock i=WHOLE key=TEXT value=NUMBER
```

Sets how long a path of the library takes, in bars or as a multiple of its speed.

Table: Arguments of paths.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `key` | string | Yes |  |  | `"bars"` for the length of one round, or `"ratio"` for the speed. |
| `value` | number | Yes | 0 to 64 for `"bars"`, 0.125 to 8 for `"ratio"` |  | The number of bars, where 0 keeps the times of the places. For `"ratio"`, 2 is twice as fast. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.clock i=0 key="bars" value=2
```

```result
song.paths[0].bars: was 0, now 2
```

See also: [`paths.free`](cmd-paths.md#paths-free), [`paths.tool`](cmd-paths.md#paths-tool).

## paths.colour

```text
paths.colour i=WHOLE value=NUMBER
```

Chooses the color of a path in the library.

Table: Arguments of paths.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `value` | number | Yes | 0 to 7 |  | One of eight colors, counted from 0. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.colour i=0 value=5
```

```result
song.paths[0].col: was 0, now 5
```

See also: [`paths.name`](cmd-paths.md#paths-name).

## paths.copy

```text
paths.copy i=WHOLE
```

Adds a copy of a path to the library. A change to the copy does not change the first one.

Table: Arguments of paths.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |

Needs: a path in the library, and fewer than 32 of them.

```spl alone
paths.new name="RISE"
paths.copy i=0
```

```result
song.paths length: was 1, now 2
```

See also: [`paths.derive`](cmd-paths.md#paths-derive), [`paths.new`](cmd-paths.md#paths-new).

## paths.delPlace

```text
paths.delPlace i=WHOLE k=WHOLE
```

Removes a place from a path of the library.

Table: Arguments of paths.delPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `k` | whole number | Yes |  |  | The place, counted from 0. |

Needs: a path with 3 places or more.

```spl alone
paths.save name="WALK" places=[{x: 0}, {x: 64, y: 30, time: 500}, {x: 127, time: 500}, {x: 30, y: 90, time: 1000}]
paths.delPlace i=0 k=1
```

```result
song.paths[0].places length: was 4, now 3
```

See also: [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.tool`](cmd-paths.md#paths-tool).

## paths.delete

```text
paths.delete i=WHOLE
```

Deletes a path from the library. A sound that has it laid on keeps its own copy.

Table: Arguments of paths.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.delete i=0
```

```result
song.paths length: was 1, now 0
```

See also: [`path.remove`](cmd-paths.md#path-remove), [`paths.new`](cmd-paths.md#paths-new).

## paths.derive

```text
paths.derive i=WHOLE how=TEXT [axes=TEXT] [by=LIST] [k=NUMBER] [ms=NUMBER] [n=WHOLE]
```

Adds a new path to the library, made from another one. The first path does not change.

Table: Arguments of paths.derive

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `how` | string | Yes |  |  | `"mirror"`, `"reverse"`, `"slide"`, `"stretch"`, `"delay"` or `"quantise"`, which moves each place to an even grid. |
| `axes` | string | No |  |  | The axes to turn over for `"mirror"`, such as `"x"` or `"xy"`. Without it, `"y"`. |
| `by` | list | No |  |  | How far to move for `"slide"`, as `[x, y, z]`. Without it, `[16, 0, 0]`. |
| `k` | number | No | 0.0625 to 16 |  | How many times longer for `"stretch"`. Less than 1 makes it shorter. Without it, 2. |
| `ms` | number | No |  |  | The rest at the start for `"delay"`. Without it, a bar. |
| `n` | whole number | No | 2 to 16 |  | The number of grid places on each side for `"quantise"`. Without it, 4. |

Needs: a path in the library, and fewer than 32 of them.

```spl alone
paths.new name="RISE"
paths.derive i=0 how="slide" by=[0, 20, 0]
```

```result
song.paths length: was 1, now 2
```

See also: [`paths.copy`](cmd-paths.md#paths-copy), [`paths.tool`](cmd-paths.md#paths-tool).

## paths.edit

```text
paths.edit
```

Opens the chosen path of the library as a graph, with time across and the place up. Used again, it closes the graph.

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.edit
```

The song does not change.

See also: [`paths.pick`](cmd-paths.md#paths-pick), [`paths.place`](cmd-paths.md#paths-place).

## paths.free

```text
paths.free i=WHOLE
```

Chooses whether each note starts a path from its first place, or goes on from where the last note left it. The command switches between the two.

Table: Arguments of paths.free

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.free i=0
```

```result
song.paths[0].free: was 0, now 1
```

See also: [`paths.clock`](cmd-paths.md#paths-clock), [`paths.point`](cmd-paths.md#paths-point).

## paths.fromMorph

```text
paths.fromMorph k=WHOLE
```

Turns the AUTOMORPH of an operator into a path of the library, and lays the path on the operator. The AUTOMORPH turns off.

Table: Arguments of paths.fromMorph

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A to 3 for D. |

Needs: an operator whose AUTOMORPH has a leg.

```spl alone
track.select t=2
table.set value=36
morph.aimPoint x=127 y=64 z=0
paths.fromMorph k=0
```

```result
song.tracks[2].patch.ops[0].morph.on: was 1, now 0
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`paths.lay`](cmd-paths.md#paths-lay).

## paths.keep

```text
paths.keep n=WHOLE
```

Puts a path of the sound into the library, with the name KEPT, so that other sounds can use it.

Table: Arguments of paths.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The path of the sound, counted from 0. 0 is PATH 1. |

Needs: a path on the sound that did not come from the library, and fewer than 32 in the library.

```spl alone
track.select t=2
path.add
paths.keep n=0
```

```result
song.tracks[2].patch.paths[0].lib: added "KEPT"
song.tracks[2].patch.paths[0].scale: added 1
song.paths: added a list of 1
```

See also: [`paths.lay`](cmd-paths.md#paths-lay), [`paths.save`](cmd-paths.md#paths-save).

## paths.lay

```text
paths.lay i=WHOLE [k=WHOLE]
```

Lays a path of the library on the selected sound. The sound follows every later change to the path.

Table: Arguments of paths.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `k` | whole number | No |  |  | The operator that the path moves through its cube: 0 for A to 3 for D. Without it, the path is a source on the MOD page and moves nothing yet. |

Needs: a path in the library, and fewer than 4 paths on the sound.

```spl alone
track.select t=2
paths.new name="RISE"
paths.lay i=0 k=0
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
```

See also: [`filter.lay`](cmd-modulation.md#filter-lay), [`paths.new`](cmd-paths.md#paths-new), [`path.add`](cmd-paths.md#path-add).

## paths.name

```text
paths.name i=WHOLE value=TEXT
```

Names a path of the library. The sounds that follow it keep following it.

Table: Arguments of paths.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `value` | string | Yes |  |  | The new name, up to 16 characters. A name that another path has changes nothing. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.name i=0 value="SLOW RISE"
```

```result
song.paths[0].name: was "RISE", now "SLOW RISE"
```

See also: [`paths.new`](cmd-paths.md#paths-new), [`paths.colour`](cmd-paths.md#paths-colour).

## paths.new

```text
paths.new [name=TEXT]
```

Adds a path to the library of the song. It has two smooth places, a second apart, and it loops.

Table: Arguments of paths.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The name, up to 16 characters. Without it, PATH and a number. |

Needs: fewer than 32 paths in the library.

```spl alone
paths.new name="RISE"
```

```result
song.paths: added a list of 1
```

See also: [`paths.lay`](cmd-paths.md#paths-lay), [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.save`](cmd-paths.md#paths-save), [`paths.edit`](cmd-paths.md#paths-edit).

## paths.pick

```text
paths.pick i=WHOLE
```

Chooses the path of the library that the page shows and `paths.edit` opens.

Table: Arguments of paths.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.pick i=0
```

The song does not change.

See also: [`paths.edit`](cmd-paths.md#paths-edit), [`paths.new`](cmd-paths.md#paths-new).

## paths.place

```text
paths.place i=WHOLE k=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [time=NUMBER] [smooth=WHOLE]
```

Moves a place on a path of the library, or changes the time to reach it. What you leave out stays.

Table: Arguments of paths.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `k` | whole number | Yes |  |  | The place, counted from 0. |
| `x` | number | No |  |  | The place along X, 0 to 127. |
| `y` | number | No |  |  | The place along Y, 0 to 127. |
| `z` | number | No |  |  | The place along Z, 0 to 127. |
| `time` | number | No |  |  | The time to reach the place from the one before. The first place has none. |
| `smooth` | whole number | No |  |  | 1 eases the movement in and out. 0 makes it straight. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.place i=0 k=1 y=127 time=2000
```

```result
song.paths[0].places[1].y: was 64, now 127
song.paths[0].places[1].time: was 1000, now 2000
```

See also: [`paths.addPlace`](cmd-paths.md#paths-addplace), [`path.place`](cmd-paths.md#path-place).

## paths.point

```text
paths.point i=WHOLE key=TEXT k=WHOLE
```

Sets where a path of the library loops, or where it waits for the key to go up.

Table: Arguments of paths.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `key` | string | Yes |  |  | `"loop"` for the place that the path goes back to at its end. `"rel"` for the place where it waits while the key is down. |
| `k` | whole number | Yes |  |  | The place, counted from 0. -1 turns the point off, and so does the place that has it already. |

Needs: a path in the library.

```spl alone
paths.new name="RISE"
paths.point i=0 key="rel" k=1
```

```result
song.paths[0].rel: was -1, now 1
```

See also: [`paths.free`](cmd-paths.md#paths-free), [`path.point`](cmd-paths.md#path-point).

## paths.record

```text
paths.record k=WHOLE places=LIST [name=TEXT]
```

Keeps a movement of an operator's point as a path that loops, and lays it on the operator. The page uses it when you record a drag.

Table: Arguments of paths.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A to 3 for D. |
| `places` | list | Yes |  |  | The movement: a list of 2 or more maps with `x`, `y`, `z` and `t`, the time in milliseconds. |
| `name` | string | No |  |  | The name of the path. Without it, the program chooses one. |

Needs: a TABLE operator, on a track that is not in DRUMS.

```spl alone
track.select t=2
paths.record k=0 places=[{x: 0, t: 0}, {x: 100, y: 40, t: 500}, {x: 30, t: 1100}]
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`cube.rec`](cmd-op.md#cube-rec), [`cube.wander`](cmd-op.md#cube-wander), [`filter.record`](cmd-modulation.md#filter-record).

## paths.save

```text
paths.save name=TEXT places=LIST [loop=WHOLE] [rel=WHOLE]
```

Writes a path into the library from a script. A path that has the name already is replaced.

Table: Arguments of paths.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name, up to 16 characters. |
| `places` | list | Yes |  |  | The places: a list of maps with `x`, `y`, `z`, `time` in milliseconds, `sync` and `smooth`. |
| `loop` | whole number | No |  |  | The place that the path goes back to at its end, counted from 0. Without it, the path stops at the last place. |
| `rel` | whole number | No |  |  | The place where the path waits while the key is down, counted from 0. Without it, there is no wait. |

```spl alone
paths.save name="WALK" places=[{x: 0}, {x: 64, y: 30, time: 500}, {x: 127, time: 500}] loop=0
```

```result
song.paths: added a list of 1
```

See also: [`paths.new`](cmd-paths.md#paths-new), [`path.set`](cmd-paths.md#path-set), [`paths.lay`](cmd-paths.md#paths-lay).

## paths.tool

```text
paths.tool i=WHOLE how=TEXT
```

Changes a whole path of the library in one step. Every sound that follows it changes too.

Table: Arguments of paths.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The path in the song's library, counted from 0. |
| `how` | string | Yes |  |  | `"slower"` doubles the times, and `"faster"` halves them. `"smooth"` rounds the movement, or makes it straight again. `"simpler"` removes a third of the places. `"even"` gives each leg the same time and keeps the length of the whole. |

Needs: a path in the library. `"simpler"` and `"even"` need 3 places or more.

```spl alone
paths.save name="WALK" places=[{x: 0}, {x: 64, y: 30, time: 500}, {x: 127, time: 500}, {x: 30, y: 90, time: 1000}]
paths.tool i=0 how="even"
```

```result
song.paths[0].places[1].time: was 500, now 667
song.paths[0].places[2].time: was 500, now 667
song.paths[0].places[3].time: was 1000, now 667
```

See also: [`path.tool`](cmd-paths.md#path-tool), [`paths.derive`](cmd-paths.md#paths-derive), [`paths.clock`](cmd-paths.md#paths-clock).

## Related topics

- [A sound with three directions](../cubes.md#a-walk-through-it)
- [Modulation](../modulation.md#a-walk-through-places)
- [Modulation](../modulation.md#a-route-on-a-route)
