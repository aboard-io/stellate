# Path commands

<!-- reference -->

Path commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`path.add`](#path-add) | Add a path: a point that moves through a cube by itself. |
| [`path.addPlace`](#path-addplace) | Add a place to the path, at the end or at the number given. |
| [`path.delPlace`](#path-delplace) | Take a place off the path. |
| [`path.place`](#path-place) | Where the place is along X. |
| [`path.point`](#path-point) | Where the path goes back to when it comes round. |
| [`path.remove`](#path-remove) | Take the path off the sound. Routes and oscillators it moved stand still. |
| [`path.set`](#path-set) | A whole path at once, from a script: its places, its loop and release points. |
| [`path.tool`](#path-tool) | Change the path where it is. |
| [`paths.addPlace`](#paths-addplace) | A new place on the path, between two others or at the end. |
| [`paths.clock`](#paths-clock) | One round of the path in this many bars. 0: its times as drawn. |
| [`paths.colour`](#paths-colour) | The path's colour in the library. |
| [`paths.copy`](#paths-copy) | A copy of the path, to change on its own. |
| [`paths.delPlace`](#paths-delplace) | Take this place off the path. The rest keeps its time. |
| [`paths.delete`](#paths-delete) | Take the path out of the library. Cubes it is laid on keep it. |
| [`paths.derive`](#paths-derive) | A new path made from this one. |
| [`paths.edit`](#paths-edit) | Open the path as a graph: time across, its place up. Drag, add and delete places. |
| [`paths.free`](#paths-free) | Each note starts the path from its first place, click to carry it on. |
| [`paths.fromMorph`](#paths-frommorph) | Put the automorph's legs in the song's PATHS, the operator walking it there. |
| [`paths.keep`](#paths-keep) | Put the sound's path in the library, to lay it on other cubes. |
| [`paths.lay`](#paths-lay) | Lay the path on the sound: PATH n X, Y and Z on MOD. |
| [`paths.name`](#paths-name) | The path's name, on every cube it is laid on. |
| [`paths.new`](#paths-new) | A new path in the library: drag it onto a cube, then click places in it. |
| [`paths.pick`](#paths-pick) | Choose the path: its clock and what can be made from it. |
| [`paths.place`](#paths-place) | Where the path is at this place, and how long it takes to get there. |
| [`paths.point`](#paths-point) | At its end the path comes back to this place and goes round. |
| [`paths.record`](#paths-record) | A path of where the point went, timed, looping on the cube. |
| [`paths.save`](#paths-save) | Save a path to the library by name from a script, over one of that name. |
| [`paths.tool`](#paths-tool) | Change the path where it is. |

## path.add

```text
path.add
```

Add a path: a point that moves through a cube by itself.

See also: [`path.addPlace`](cmd-paths.md#path-addplace), [`path.delPlace`](cmd-paths.md#path-delplace).

## path.addPlace

```text
path.addPlace n=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [time=NUMBER] [at=WHOLE]
```

Add a place to the path, at the end or at the number given.

Table: Arguments of path.addPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `x` | number | No |  |  |  |
| `y` | number | No |  |  |  |
| `z` | number | No |  |  |  |
| `time` | number | No |  |  |  |
| `at` | whole number | No |  |  |  |

See also: [`path.add`](cmd-paths.md#path-add), [`path.delPlace`](cmd-paths.md#path-delplace), [`path.place`](cmd-paths.md#path-place).

## path.delPlace

```text
path.delPlace n=WHOLE i=WHOLE
```

Take a place off the path.

Table: Arguments of path.delPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`path.add`](cmd-paths.md#path-add), [`path.addPlace`](cmd-paths.md#path-addplace), [`path.place`](cmd-paths.md#path-place), [`path.point`](cmd-paths.md#path-point).

## path.place

```text
path.place n=WHOLE i=WHOLE key=TEXT value=NUMBER
```

Where the place is along X.

Table: Arguments of path.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`path.addPlace`](cmd-paths.md#path-addplace), [`path.delPlace`](cmd-paths.md#path-delplace), [`path.point`](cmd-paths.md#path-point), [`path.remove`](cmd-paths.md#path-remove).

## path.point

```text
path.point n=WHOLE key=TEXT value=NUMBER
```

Where the path goes back to when it comes round.

Table: Arguments of path.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | -1 to -1 |  |  |

See also: [`path.delPlace`](cmd-paths.md#path-delplace), [`path.place`](cmd-paths.md#path-place), [`path.remove`](cmd-paths.md#path-remove), [`path.set`](cmd-paths.md#path-set).

## path.remove

```text
path.remove n=WHOLE
```

Take the path off the sound. Routes and oscillators it moved stand still.

Table: Arguments of path.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`path.place`](cmd-paths.md#path-place), [`path.point`](cmd-paths.md#path-point), [`path.set`](cmd-paths.md#path-set), [`path.tool`](cmd-paths.md#path-tool).

## path.set

```text
path.set n=WHOLE places=LIST [loop=WHOLE] [rel=WHOLE]
```

A whole path at once, from a script: its places, its loop and release points.

Table: Arguments of path.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `places` | list | Yes |  |  |  |
| `loop` | whole number | No |  |  |  |
| `rel` | whole number | No |  |  |  |

See also: [`path.point`](cmd-paths.md#path-point), [`path.remove`](cmd-paths.md#path-remove), [`path.tool`](cmd-paths.md#path-tool).

## path.tool

```text
path.tool n=WHOLE how=TEXT
```

Change the path where it is.

Table: Arguments of path.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `how` | string | Yes |  |  |  |

See also: [`path.remove`](cmd-paths.md#path-remove), [`path.set`](cmd-paths.md#path-set).

## paths.addPlace

```text
paths.addPlace i=WHOLE at=WHOLE [f=NUMBER] [x=NUMBER] [y=NUMBER] [z=NUMBER]
```

A new place on the path, between two others or at the end.

Table: Arguments of paths.addPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `at` | whole number | Yes |  |  |  |
| `f` | number | No |  |  |  |
| `x` | number | No |  |  |  |
| `y` | number | No |  |  |  |
| `z` | number | No |  |  |  |

See also: [`paths.clock`](cmd-paths.md#paths-clock), [`paths.colour`](cmd-paths.md#paths-colour).

## paths.clock

```text
paths.clock i=WHOLE key=TEXT value=NUMBER
```

One round of the path in this many bars. 0: its times as drawn.

Table: Arguments of paths.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 64 |  |  |

See also: [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.colour`](cmd-paths.md#paths-colour), [`paths.copy`](cmd-paths.md#paths-copy).

## paths.colour

```text
paths.colour i=WHOLE value=NUMBER
```

The path's colour in the library.

Table: Arguments of paths.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 7 |  |  |

See also: [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.clock`](cmd-paths.md#paths-clock), [`paths.copy`](cmd-paths.md#paths-copy), [`paths.delPlace`](cmd-paths.md#paths-delplace).

## paths.copy

```text
paths.copy i=WHOLE
```

A copy of the path, to change on its own.

Table: Arguments of paths.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`paths.clock`](cmd-paths.md#paths-clock), [`paths.colour`](cmd-paths.md#paths-colour), [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.delete`](cmd-paths.md#paths-delete).

## paths.delPlace

```text
paths.delPlace i=WHOLE k=WHOLE
```

Take this place off the path. The rest keeps its time.

Table: Arguments of paths.delPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`paths.colour`](cmd-paths.md#paths-colour), [`paths.copy`](cmd-paths.md#paths-copy), [`paths.delete`](cmd-paths.md#paths-delete), [`paths.derive`](cmd-paths.md#paths-derive).

## paths.delete

```text
paths.delete i=WHOLE
```

Take the path out of the library. Cubes it is laid on keep it.

Table: Arguments of paths.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`paths.copy`](cmd-paths.md#paths-copy), [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.derive`](cmd-paths.md#paths-derive), [`paths.edit`](cmd-paths.md#paths-edit).

## paths.derive

```text
paths.derive i=WHOLE how=TEXT [axes=TEXT] [by=LIST] [k=NUMBER] [ms=NUMBER] [n=WHOLE]
```

A new path made from this one.

Table: Arguments of paths.derive

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `how` | string | Yes |  |  |  |
| `axes` | string | No |  |  |  |
| `by` | list | No |  |  |  |
| `k` | number | No |  |  |  |
| `ms` | number | No |  |  |  |
| `n` | whole number | No |  |  |  |

See also: [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.delete`](cmd-paths.md#paths-delete), [`paths.edit`](cmd-paths.md#paths-edit), [`paths.free`](cmd-paths.md#paths-free).

## paths.edit

```text
paths.edit
```

Open the path as a graph: time across, its place up. Drag, add and delete places.

See also: [`paths.delete`](cmd-paths.md#paths-delete), [`paths.derive`](cmd-paths.md#paths-derive), [`paths.free`](cmd-paths.md#paths-free), [`paths.fromMorph`](cmd-paths.md#paths-frommorph).

## paths.free

```text
paths.free i=WHOLE
```

Each note starts the path from its first place, click to carry it on.

Table: Arguments of paths.free

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`paths.derive`](cmd-paths.md#paths-derive), [`paths.edit`](cmd-paths.md#paths-edit), [`paths.fromMorph`](cmd-paths.md#paths-frommorph), [`paths.keep`](cmd-paths.md#paths-keep).

## paths.fromMorph

```text
paths.fromMorph k=WHOLE
```

Put the automorph's legs in the song's PATHS, the operator walking it there.

Table: Arguments of paths.fromMorph

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`paths.edit`](cmd-paths.md#paths-edit), [`paths.free`](cmd-paths.md#paths-free), [`paths.keep`](cmd-paths.md#paths-keep), [`paths.lay`](cmd-paths.md#paths-lay).

## paths.keep

```text
paths.keep n=WHOLE
```

Put the sound's path in the library, to lay it on other cubes.

Table: Arguments of paths.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`paths.free`](cmd-paths.md#paths-free), [`paths.fromMorph`](cmd-paths.md#paths-frommorph), [`paths.lay`](cmd-paths.md#paths-lay), [`paths.name`](cmd-paths.md#paths-name).

## paths.lay

```text
paths.lay i=WHOLE [k=WHOLE]
```

Lay the path on the sound: PATH n X, Y and Z on MOD.

Table: Arguments of paths.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `k` | whole number | No |  |  |  |

See also: [`paths.fromMorph`](cmd-paths.md#paths-frommorph), [`paths.keep`](cmd-paths.md#paths-keep), [`paths.name`](cmd-paths.md#paths-name), [`paths.new`](cmd-paths.md#paths-new).

## paths.name

```text
paths.name i=WHOLE value=TEXT
```

The path's name, on every cube it is laid on.

Table: Arguments of paths.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`paths.keep`](cmd-paths.md#paths-keep), [`paths.lay`](cmd-paths.md#paths-lay), [`paths.new`](cmd-paths.md#paths-new), [`paths.pick`](cmd-paths.md#paths-pick).

## paths.new

```text
paths.new [name=TEXT]
```

A new path in the library: drag it onto a cube, then click places in it.

Table: Arguments of paths.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  |  |

See also: [`paths.lay`](cmd-paths.md#paths-lay), [`paths.name`](cmd-paths.md#paths-name), [`paths.pick`](cmd-paths.md#paths-pick), [`paths.place`](cmd-paths.md#paths-place).

## paths.pick

```text
paths.pick i=WHOLE
```

Choose the path: its clock and what can be made from it.

Table: Arguments of paths.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`paths.name`](cmd-paths.md#paths-name), [`paths.new`](cmd-paths.md#paths-new), [`paths.place`](cmd-paths.md#paths-place), [`paths.point`](cmd-paths.md#paths-point).

## paths.place

```text
paths.place i=WHOLE k=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [time=NUMBER] [smooth=WHOLE]
```

Where the path is at this place, and how long it takes to get there.

Table: Arguments of paths.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `x` | number | No |  |  |  |
| `y` | number | No |  |  |  |
| `z` | number | No |  |  |  |
| `time` | number | No |  |  |  |
| `smooth` | whole number | No |  |  |  |

See also: [`paths.new`](cmd-paths.md#paths-new), [`paths.pick`](cmd-paths.md#paths-pick), [`paths.point`](cmd-paths.md#paths-point), [`paths.record`](cmd-paths.md#paths-record).

## paths.point

```text
paths.point i=WHOLE key=TEXT k=WHOLE
```

At its end the path comes back to this place and goes round.

Table: Arguments of paths.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`paths.pick`](cmd-paths.md#paths-pick), [`paths.place`](cmd-paths.md#paths-place), [`paths.record`](cmd-paths.md#paths-record), [`paths.save`](cmd-paths.md#paths-save).

## paths.record

```text
paths.record k=WHOLE places=LIST [name=TEXT]
```

A path of where the point went, timed, looping on the cube.

Table: Arguments of paths.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `places` | list | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`paths.place`](cmd-paths.md#paths-place), [`paths.point`](cmd-paths.md#paths-point), [`paths.save`](cmd-paths.md#paths-save), [`paths.tool`](cmd-paths.md#paths-tool).

## paths.save

```text
paths.save name=TEXT places=LIST [loop=WHOLE] [rel=WHOLE]
```

Save a path to the library by name from a script, over one of that name.

Table: Arguments of paths.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `places` | list | Yes |  |  |  |
| `loop` | whole number | No |  |  |  |
| `rel` | whole number | No |  |  |  |

See also: [`paths.point`](cmd-paths.md#paths-point), [`paths.record`](cmd-paths.md#paths-record), [`paths.tool`](cmd-paths.md#paths-tool).

## paths.tool

```text
paths.tool i=WHOLE how=TEXT
```

Change the path where it is.

Table: Arguments of paths.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `how` | string | Yes |  |  |  |

See also: [`paths.record`](cmd-paths.md#paths-record), [`paths.save`](cmd-paths.md#paths-save).
