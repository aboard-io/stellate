# The cube library

<!-- reference -->

The cube library makes wave cubes and moves the point inside them. A cube is a set of single-cycle waves placed on one, two or three axes, and the point between them sets the sound.

```text
use "cube"
```

It brings in [`cube-frames`](lib-cube-frames.md), [`cube-paths`](lib-cube-paths.md), [`cube-harmony`](lib-cube-harmony.md), [`cube-rhythm`](lib-cube-rhythm.md), and their functions work too.

First make a cube with [`cube`](#cube). Its corners are frames: lists of 256 numbers, wave names or functions, as the [cube-frames](lib-cube-frames.md) library makes them. Give it to an oscillator or an LFO with [`play_on`](#play-on). Then move the point with [`drive`](#drive) and a path, an LFO or a list of values for the chip.

A cube is a map, and the functions that change it change that map, so there is no need to keep what they return. A place is `[x, y, z]`, each from 0 to 127, or a name given with [`mark`](#mark). A song keeps the waves of the cube in its own wave sets.

The library also brings in paths, chords as places ([cube-harmony](lib-cube-harmony.md)) and rhythms as places ([cube-rhythm](lib-cube-rhythm.md)).

Table: Functions of cube

| Function | What it does |
| --- | --- |
| [`cube`](#cube) | Makes a cube and writes its waves into the song as a wave set. |
| [`cube_as`](#cube-as) | Makes a cube with a name of your own. |
| [`play_on`](#play-on) | Makes an oscillator or an LFO of the selected track play the cube. |
| [`mark`](#mark) | Gives a place in the cube a name. |
| [`read`](#read) | Returns the wave that the cube gives at a place. |
| [`nearest`](#nearest) | Returns the name of the marked place that is nearest to a place. |
| [`near`](#near) | Returns the name of the marked place that is nearest to the point as it is set now. |
| [`point`](#point) | Returns the place where the point is set, with the origin added. |
| [`wrap`](#wrap) | Sets which axes are circles. |
| [`rule`](#rule) | Sets what is heard between the frames. |
| [`origin_at`](#origin-at) | Sets a place that is added to the point wherever it goes. |
| [`axis`](#axis) | Names one axis of a cube, so that `drive` moves that axis alone. |
| [`by_lfo`](#by-lfo) | Names an LFO of the sound as what moves the point, for `drive`. |
| [`chip_ticks`](#chip-ticks) | Names a list of values as what moves the point, for `drive`. |
| [`drive`](#drive) | Makes the point follow a path, an LFO or the ticks of the chip. |

## cube

```text
cube(kind, dims, corners)
```

Makes a cube and writes its waves into the song as a wave set. The set is named CUBE 1, CUBE 2 and so on, by the first number that is free.

Table: Parameters of cube

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` | string | "wave" for an oscillator, or "lfo" for the slow shapes of an LFO. |
| `dims` | list or number | How many frames each axis has, as `[4, 4, 2]`. With one axis the limit is 64 frames, with more it is 4 on each. |
| `corners` | string, map or list | The frames. A string is the name of a function of yours, which takes x, y and z from 0 to 1 and returns a frame. A map has the places as keys, such as "0 0" and "1 0". A list has the frames in order, with x counting fastest. |

Returns: a map with the `name` of the wave set, `dims`, `frames` and the settings of the cube.

Errors: a message that names the corner, when a corner gives no frame or a frame is not 256 numbers. `4 frames a side at most` when an axis is too long.

> **Note:** If a frame goes past 1, the whole set is made quieter so that the loudest frame reaches 1.

```spl alone
use "cube"
def corner(x, y, z)
  return fold(blend("sine", "saw", x), y * 2)
end
let c = cube("wave", [4, 2], "corner")
say c.name + ": " + len(c.frames) + " frames"
```

```result
CUBE 1: 8 frames
```

See also: [`cube_as`](lib-cube.md#cube-as), [`play_on`](lib-cube.md#play-on), [`blend`](lib-cube-frames.md#blend), [`table.put`](cmd-table.md#table-put).

## cube_as

```text
cube_as(name, kind, dims, corners)
```

Makes a cube with a name of your own. A wave set of the song that has the name is replaced, so a script that runs again leaves one set.

Table: Parameters of cube_as

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name, up to 10 letters. The names of the factory wave sets are taken. |
| `kind` | string | "wave" for an oscillator, or "lfo" for the slow shapes of an LFO. |
| `dims` | list or number | How many frames each axis has, as `[4, 4, 2]`. With one axis the limit is 64 frames, with more it is 4 on each. |
| `corners` | string, map or list | The frames, as for `cube`: the name of a function, a map of places or a list of frames. |

Returns: a map with the `name` of the wave set, `dims`, `frames` and the settings of the cube.

Errors: `table.put REFUSED` when the name belongs to a factory set. Choose another name.

```spl alone
use "cube"
let c = cube_as("GLINT", "wave", [2, 2], {"0 0": "sine", "1 0": "saw", "0 1": "triangle", "1 1": "square"})
say c.name + ": " + len(c.frames) + " frames"
```

```result
GLINT: 4 frames
```

See also: [`cube`](lib-cube.md#cube), [`play_on`](lib-cube.md#play-on).

## play_on

```text
play_on(c, where)
```

Makes an oscillator or an LFO of the selected track play the cube. The cube remembers where it plays, for the functions that move it.

Table: Parameters of play_on

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `where` | string or number | An operator, "A" to "D" or 0 to 3, or an LFO, "LFO 1" to "LFO 4". |

Returns: the cube.

Errors: `play_on: choose a POLY or MONO track, one with a sound of its own` on a drum or audio track.

```spl alone
use "cube"
track.select t=2
let c = cube_as("GLINT", "wave", [2], ["sine", "saw"])
play_on(c, "A")
say song.tracks[2].patch.ops[0].type
say c.on
```

```result
TABLE
{op: 0, track: 2}
```

See also: [`drive`](lib-cube.md#drive), [`point`](lib-cube.md#point), [`op.shape`](cmd-op.md#op-shape), [`lfo.table`](cmd-modulation.md#lfo-table).

## mark

```text
mark(c, name, place)
```

Gives a place in the cube a name. Paths and the other functions then take the name.

Table: Parameters of mark

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `name` | string | The name, which does not start with a digit. |
| `place` | list | The place, `[x, y, z]`, each 0 to 127. Axes left out are 0. |

Returns: the cube.

```spl alone
use "cube"
let c = cube("wave", [2], ["sine", "saw"])
mark(c, "dark", [0, 0, 0])
mark(c, "bright", [120, 0, 0])
say c.marks
```

```result
{dark: [0, 0, 0], bright: [120, 0, 0]}
```

See also: [`nearest`](lib-cube.md#nearest), [`drive`](lib-cube.md#drive), [`along`](lib-cube-paths.md#along).

## read

```text
read(c, place)
```

Returns the wave that the cube gives at a place.

Table: Parameters of read

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `place` | list or string | The place: `[x, y, z]`, each 0 to 127, or a name given with `mark`. |

Returns: a frame, a list of 256 numbers.

Errors: `no place called` for a name that the cube has not.

```spl alone
use "cube"
let c = cube("wave", [2], ["sine", "saw"])
let wave = read(c, [64, 0, 0])
say "Quarter of the way round: " + round(wave[64] * 100) + "%"
```

```result
Quarter of the way round: 75%
```

See also: [`mark`](lib-cube.md#mark), [`rule`](lib-cube.md#rule), [`blend`](lib-cube-frames.md#blend).

## nearest

```text
nearest(c, place)
```

Returns the name of the marked place that is nearest to a place.

Table: Parameters of nearest

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `place` | list or string | The place: `[x, y, z]`, each 0 to 127, or a name given with `mark`. |

Returns: a string, or `none` when the cube has no marked places.

```spl alone
use "cube"
let c = cube("wave", [2], ["sine", "saw"])
mark(c, "dark", [0, 0, 0])
mark(c, "bright", [120, 0, 0])
say nearest(c, [90, 0, 0])
```

```result
bright
```

See also: [`near`](lib-cube.md#near), [`mark`](lib-cube.md#mark).

## near

```text
near(c)
```

Returns the name of the marked place that is nearest to the point as it is set now.

Table: Parameters of near

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |

Returns: a string, or `none` when the cube has no marked places.

Errors: `point: play the cube first` when nothing plays the cube.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2], ["sine", "saw"])
play_on(c, "A")
mark(c, "dark", [0, 0, 0])
mark(c, "bright", [120, 0, 0])
op.value k=0 key="pos" value=30
say near(c)
```

```result
dark
```

See also: [`nearest`](lib-cube.md#nearest), [`point`](lib-cube.md#point).

## point

```text
point(c)
```

Returns the place where the point is set, with the origin added. It is the setting of the oscillator or LFO, without the movement of a path or an LFO.

Table: Parameters of point

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |

Returns: a list of three numbers.

Errors: `point: play the cube first` when nothing plays the cube. Run `play_on` first.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2], ["sine", "saw"])
play_on(c, "A")
op.value k=0 key="pos" value=30
say point(c)
```

```result
[30, 64, 0]
```

See also: [`near`](lib-cube.md#near), [`play_on`](lib-cube.md#play-on), [`op.value`](cmd-op.md#op-value).

## wrap

```text
wrap(c, axes)
```

Sets which axes are circles. A point that passes the last frame of a circle comes round to the first.

Table: Parameters of wrap

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `axes` | string or list | The letters of the axes, such as "x" or "xz". An empty string makes no axis a circle. |

Returns: the cube.

Errors: `an LFO's cube has no wrap, rule or origin` when an LFO plays the cube.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [4], ["sine", "triangle", "square", "saw"])
play_on(c, "A")
wrap(c, "x")
say song.tracks[2].patch.ops[0].wrapX
```

```result
1
```

See also: [`rule`](lib-cube.md#rule), [`origin_at`](lib-cube.md#origin-at), [`op.value`](cmd-op.md#op-value).

## rule

```text
rule(c, how)
```

Sets what is heard between the frames.

Table: Parameters of rule

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `how` | string | "mix" blends the frames round the point. "step" plays the nearest frame alone. |

Returns: the cube.

Errors: `an LFO's cube has no wrap, rule or origin` when an LFO plays the cube.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [4], ["sine", "triangle", "square", "saw"])
play_on(c, "A")
rule(c, "step")
say song.tracks[2].patch.ops[0].rule
```

```result
1
```

See also: [`wrap`](lib-cube.md#wrap), [`read`](lib-cube.md#read), [`op.value`](cmd-op.md#op-value).

## origin_at

```text
origin_at(c, place)
```

Sets a place that is added to the point wherever it goes. It moves a whole path without changing the path.

Table: Parameters of origin_at

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `place` | list or string | The amount to add on each axis, -127 to 127, or the name of a marked place. |

Returns: the cube.

Errors: `an LFO's cube has no wrap, rule or origin` when an LFO plays the cube.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2], ["sine", "saw"])
play_on(c, "A")
op.value k=0 key="pos" value=30
origin_at(c, [20, 0, 0])
say point(c)
```

```result
[50, 64, 0]
```

See also: [`point`](lib-cube.md#point), [`slide_path`](lib-cube-paths.md#slide-path), [`op.value`](cmd-op.md#op-value).

## axis

```text
axis(c, which)
```

Names one axis of a cube, so that `drive` moves that axis alone.

Table: Parameters of axis

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `which` | string | "x", "y" or "z". |

Returns: a map for `drive`.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2, 2], ["sine", "saw", "triangle", "square"])
play_on(c, "A")
drive(axis(c, "y"), by_lfo(1))
say song.tracks[2].patch.mod[0]
```

```result
{via: 0, src: 2, dst: "OP A TABLE Y", amt: 100}
```

See also: [`drive`](lib-cube.md#drive), [`by_lfo`](lib-cube.md#by-lfo).

## by_lfo

```text
by_lfo(n)
```

Names an LFO of the sound as what moves the point, for `drive`.

Table: Parameters of by_lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The LFO, 1 to 4. LFOs count from 1 here, as on the screen. |

Returns: a map for `drive`.

```spl alone
use "cube"
say by_lfo(2)
```

```result
{lfo: 2}
```

See also: [`drive`](lib-cube.md#drive), [`axis`](lib-cube.md#axis), [`chip_ticks`](lib-cube.md#chip-ticks).

## chip_ticks

```text
chip_ticks(ticks)
```

Names a list of values as what moves the point, for `drive`. The chip driver sets the point to the next value on each of its ticks, round and round, so the sound jumps.

Table: Parameters of chip_ticks

| Parameter | Type | Description |
| --- | --- | --- |
| `ticks` | list | 1 to 64 values from 0 to 127, or places. |

Returns: a map for `drive`.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2], ["sine", "saw"])
play_on(c, "A")
drive(axis(c, "x"), chip_ticks([0, 127, 42, 85]))
say song.tracks[2].patch.chip.cube
```

```result
{v: [0, 127, 42, 85], loop: 0, rel: -1, mode: 0}
```

See also: [`drive`](lib-cube.md#drive), [`euclid_walk`](lib-cube-paths.md#euclid-walk), [`chip.set`](cmd-chip.md#chip-set).

## drive

```text
drive(target, mover)
```

Makes the point follow a path, an LFO or the ticks of the chip. The cube must be playing already.

Table: Parameters of drive

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | map | The cube, or one axis of it from `axis`. An LFO and ticks move X when the whole cube is given. |
| `mover` | list, map or none | A path, `by_lfo(n)`, `chip_ticks(list)`, or `none` to stop the path of a whole cube. |

Returns: the cube.

Errors: `drive: play the cube first` before `play_on`. `drive: the sound has four paths, its most` when the sound has no room for another.

> **Note:** An LFO that plays a cube moves along X only. When one axis is driven, its own setting goes to 0, so that the path or LFO alone sets the place.

```spl alone
use "cube"
track.select t=2
let c = cube("wave", [2], ["sine", "saw"])
play_on(c, "A")
mark(c, "dark", [0, 0, 0])
mark(c, "bright", [120, 0, 0])
drive(c, path(["dark", 1, "bright", 1, {loop: 0}]))
say song.tracks[2].patch.paths[0].places[1]
```

```result
{x: 120, y: 0, z: 0, time: 2000, sync: 3, smooth: 0}
```

See also: [`path`](lib-cube-paths.md#path), [`axis`](lib-cube.md#axis), [`by_lfo`](lib-cube.md#by-lfo), [`path.set`](cmd-paths.md#path-set), [`mod.wire`](cmd-modulation.md#mod-wire).

## Functions the library uses itself

These check what a script gives and do the arithmetic of places.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `cube_dims(dims)` | Returns the sizes of a cube as three whole numbers, and stops the script if they are out of range. |
| `cube_corner(corners, d, i, j, k, at)` | Returns the frame of one corner, from the function, map or list that `cube` was given. An error names the corner. |
| `cube_axis(i, n)` | Returns where frame `i` of `n` is on its axis, from 0 to 1. |
| `cube_key(m, i, j, k, d)` | Returns the frame that a map of places has for one corner. A flat axis can be left out of the key. |
| `cube_is(c, where)` | Stops the script with an error if `c` is not a cube. |
| `cube_place(c, p, where)` | Returns a place as three numbers, with a name looked up and each axis kept inside the cube. |
| `cube_corners(c, p)` | Returns the frames round a point, each with its share of the sound. |
| `cube_settings(c)` | Sends the wrap, rule and origin of the cube to the operator that plays it. |
| `cube_plain(c)` | Returns `true` if the cube has no wrap, no origin and the rule "mix". |
| `cube_track(c)` | Selects the track that the cube plays on. |
| `cube_slot(c, a)` | Returns the number of the path that `drive` writes, one of the four a sound has. |
| `cube_base(c, a)` | Sets the point to 0 on the axis `a`, before a path or an LFO moves it. |

```spl alone
use "cube"
say cube_dims([4, 2])
say cube_axis(1, 3)
```

```result
[4, 2, 1]
0.5
```

## Related topics

- [A sound with three directions](../cubes.md)
- [A sound from four operators](../sound.md)
- [Modulation](../modulation.md)
