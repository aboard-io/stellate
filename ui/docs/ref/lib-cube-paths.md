# The cube-paths library

<!-- reference -->

The cube-paths library makes paths: lists of places in a cube and the times between them. A path moves the point of a sound through its wave cube, and it can be moved, mirrored, stretched, joined and kept in the song.

```text
use "cube-paths"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

A path is a list such as `["dark", 1, "bright", "2 beats"]`. A place is `[x, y, z]`, each from 0 to 127, or a name given with [`mark`](lib-cube.md#mark). A path holds 1 to 16 places. A number between two places is a time in bars. A string is a time too: "3 beats", "500 ms", or a tempo division such as "1/8", "1/4 T" and "1/8 DOT". Two places with no time between them make a jump. A time after the last place is the way back to the first when the path loops.

A map in the list holds settings. With `{loop: 0}` the path loops from place 0. The setting `{release: 2}` makes a held note wait at place 2 until the key is released. With `{smooth: true}` the movement eases in and out of each place. Places count from 0.

The [cube](lib-cube.md) library brings this library in. `along` and `save_path` need it, so a script that uses them starts with `use "cube"`. To hear a path, give it to [`drive`](lib-cube.md#drive).

Table: Functions of cube-paths

| Function | What it does |
| --- | --- |
| [`cube_is`](#cube-is) | (a cube, or why not). |
| [`cube_place`](#cube-place) | (a place as numbers: a name looked up, a list padded, a moved name moved, and each axis kept 0 to 127, round a wrapped one). |
| [`path`](#path) | Checks a path and returns a copy of it. |
| [`slide_path`](#slide-path) | Returns a path with every place moved by the same amount, as a melody is transposed. |
| [`mirror_path`](#mirror-path) | Returns a path mirrored across the middle of the cube, as a melody is inverted. |
| [`stretch_path`](#stretch-path) | Returns a path with every time multiplied by a number. |
| [`euclid_walk`](#euclid-walk) | Returns a list with a place for each step. |
| [`steps_path`](#steps-path) | Returns a path that jumps from place to place and holds each one, round and round. |
| [`delay_path`](#delay-path) | Returns a path that waits at its first place before it starts, as the second voice of a canon does. |
| [`then`](#then) | Returns two paths joined into one. |
| [`along`](#along) | Returns a path with its names replaced by the places they have in a cube. |
| [`record`](#record) | Returns a path made from a movement of the hand. |
| [`wander`](#wander) | Returns a slow smooth path of nine places that starts at a place, strays round it and comes home. |
| [`follow_path`](#follow-path) | Returns a path that follows another one, later, at a distance, or both. |
| [`answer_path`](#answer-path) | Returns a path that goes back the way another one came, mirrored in Y. |
| [`save_path`](#save-path) | Keeps a path in the paths of the song under a name. |
| [`path_named`](#path-named) | Returns a path that the song keeps, by its name. |

## cube_is

```text
cube_is(c, where)
```

(a cube, or why not).

Table: Parameters of cube_is

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `where` |  |  |

## cube_place

```text
cube_place(c, p, where)
```

(a place as numbers: a name looked up, a list padded, a moved name moved, and each axis kept 0 to 127, round a wrapped one).

Table: Parameters of cube_place

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `p` |  |  |
| `where` |  |  |

## path

```text
path(items)
```

Checks a path and returns a copy of it.

Table: Parameters of path

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | The places, times and settings, in order. |

Returns: the path.

Errors: `path: no places in it`, `a path holds 16` for more than 16 places, or a message with the number of the item that is no place, time or setting.

```spl alone
use "cube-paths"
let sweep = path([[0, 0, 0], 1, [127, 0, 0], "2 beats", {loop: 0}])
say sweep
```

```result
[[0, 0, 0], 1, [127, 0, 0], "2 beats", {loop: 0}]
```

See also: [`drive`](lib-cube.md#drive), [`save_path`](lib-cube-paths.md#save-path), [`steps_path`](lib-cube-paths.md#steps-path).

## slide_path

```text
slide_path(p, by)
```

Returns a path with every place moved by the same amount, as a melody is transposed. A place that leaves the cube is brought to its edge when the path is played.

Table: Parameters of slide_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |
| `by` | list or number | The move, `[x, y, z]`. A number moves X alone. |

Returns: the new path.

```spl alone
use "cube-paths"
say slide_path([[0, 0, 0], 1, [64, 0, 0]], [10, 20, 0])
```

```result
[[10, 20, 0], 1, [74, 20, 0]]
```

See also: [`mirror_path`](lib-cube-paths.md#mirror-path), [`follow_path`](lib-cube-paths.md#follow-path).

## mirror_path

```text
mirror_path(p, axes)
```

Returns a path mirrored across the middle of the cube, as a melody is inverted. On a mirrored axis a value becomes 127 minus itself.

Table: Parameters of mirror_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |
| `axes` | string or list | The axes to mirror, as letters: "y", "xz" or `["x", "z"]`. |

Returns: the new path.

Errors: `mirror_path: the axes are letters x, y and z` for another letter.

```spl alone
use "cube-paths"
say mirror_path([[10, 20, 0], 1, [100, 64, 0]], "x")
```

```result
[[117, 20, 0], 1, [27, 64, 0]]
```

See also: [`slide_path`](lib-cube-paths.md#slide-path), [`answer_path`](lib-cube-paths.md#answer-path).

## stretch_path

```text
stretch_path(p, k)
```

Returns a path with every time multiplied by a number.

Table: Parameters of stretch_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |
| `k` | number | The number to multiply by, 0 or more. 2 takes twice as long and 0.5 half as long. |

Returns: the new path.

```spl alone
use "cube-paths"
say stretch_path([[0, 0, 0], 1, [64, 0, 0], "500 ms"], 2)
```

```result
[[0, 0, 0], 2, [64, 0, 0], "1000 ms"]
```

See also: [`slide_path`](lib-cube-paths.md#slide-path), [`delay_path`](lib-cube-paths.md#delay-path).

## euclid_walk

```text
euclid_walk(places, steps, hits, rot)
```

Returns a list with a place for each step. On each hit of an evenly spread rhythm the list goes on to the next place, and between hits it stays.

Table: Parameters of euclid_walk

| Parameter | Type | Description |
| --- | --- | --- |
| `places` | list | The places to go round, or numbers from 0 to 127 for one axis. |
| `steps` | whole number | The number of steps. |
| `hits` | whole number | The number of hits, spread as evenly as the steps allow. |
| `rot` | whole number | How many steps the rhythm is turned by. 0 leaves it. |

Returns: a list of places, one for each step, for `chip_ticks` or `steps_path`.

```spl alone
use "cube-paths"
say euclid_walk([0, 64, 127], 8, 3, 0)
```

```result
[0, 0, 0, 64, 64, 64, 127, 127]
```

See also: [`steps_path`](lib-cube-paths.md#steps-path), [`chip_ticks`](lib-cube.md#chip-ticks), [`euclid`](lib-euclid.md#euclid).

## steps_path

```text
steps_path(places, each)
```

Returns a path that jumps from place to place and holds each one, round and round. Equal places next to each other become one longer hold.

Table: Parameters of steps_path

| Parameter | Type | Description |
| --- | --- | --- |
| `places` | list | The places, one for each step. |
| `each` | number or string | How long a step lasts: bars, or a time such as "1/16". |

Returns: the path, which loops.

Errors: `a path holds 16` when the places change more than eight times. Each change takes two places.

```spl alone
use "cube-paths"
let places = euclid_walk([[0, 0, 0], [127, 0, 0]], 8, 3, 0)
say steps_path(places, "1/16")
```

```result
[[0, 0, 0], 0.1875, [0, 0, 0], 0, [127, 0, 0], 0.1875, [127, 0, 0], 0, [0, 0, 0], 0.125, [0, 0, 0], 0, {loop: 0}]
```

See also: [`euclid_walk`](lib-cube-paths.md#euclid-walk), [`path`](lib-cube-paths.md#path), [`drive`](lib-cube.md#drive).

## delay_path

```text
delay_path(p, t)
```

Returns a path that waits at its first place before it starts, as the second voice of a canon does.

Table: Parameters of delay_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |
| `t` | number or string | How long to wait: bars, or a time such as "500 ms". |

Returns: the new path.

> **Note:** The path gets one more place, so it can start with 15 at most.

```spl alone
use "cube-paths"
say delay_path([[0, 0, 0], 1, [127, 0, 0]], "2 beats")
```

```result
[[0, 0, 0], "2 beats", [0, 0, 0], 1, [127, 0, 0]]
```

See also: [`follow_path`](lib-cube-paths.md#follow-path), [`then`](lib-cube-paths.md#then).

## then

```text
then(a, b)
```

Returns two paths joined into one. A time at the end of the first is the way to the second. Without it the path jumps.

Table: Parameters of then

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | list | The first path. |
| `b` | list | The second path. |

Returns: the new path.

```spl alone
use "cube-paths"
let rise = [[0, 0, 0], 1, [127, 0, 0], "1/4"]
let fall = [[127, 64, 0], 2, [0, 64, 0]]
say then(rise, fall)
```

```result
[[0, 0, 0], 1, [127, 0, 0], "1/4", [127, 64, 0], 2, [0, 64, 0]]
```

See also: [`delay_path`](lib-cube-paths.md#delay-path), [`path`](lib-cube-paths.md#path).

## along

```text
along(c, p)
```

Returns a path with its names replaced by the places they have in a cube. Any cube can then use the path.

Table: Parameters of along

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The cube, made with `cube` or `cube_as`. |
| `p` | list | The path. |

Returns: the path, with numbers for places.

Errors: `no place called` when the path has a name that the cube has not. Give the cube the name with `mark` first.

```spl alone
use "cube"
let c = cube("wave", [2], ["sine", "saw"])
mark(c, "dark", [10, 0, 0])
mark(c, "bright", [120, 0, 0])
say along(c, ["dark", "1/2", "bright", {loop: "dark"}])
```

```result
[[10, 0, 0], "1/2", [120, 0, 0], {loop: 0}]
```

See also: [`mark`](lib-cube.md#mark), [`save_path`](lib-cube-paths.md#save-path), [`drive`](lib-cube.md#drive).

## record

```text
record(g)
```

Returns a path made from a movement of the hand. It takes up to 15 places spread evenly over the list, keeps their times, and makes the path smooth and looping.

Table: Parameters of record

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | list | Two places or more, each `[x, y, z, ms]` or `{at: [x, y, z], t: ms}`. `ms` is the time from the start in milliseconds. |

Returns: the path.

```spl alone
use "cube-paths"
say record([[0, 0, 0, 0], [64, 20, 0, 400], [127, 40, 0, 900]])
```

```result
[[0, 0, 0], "400 ms", [64, 20, 0], "500 ms", [127, 40, 0], "450 ms", {loop: 0, smooth: true}]
```

See also: [`wander`](lib-cube-paths.md#wander), [`save_path`](lib-cube-paths.md#save-path).

## wander

```text
wander(place, n)
```

Returns a slow smooth path of nine places that starts at a place, strays round it and comes home. It loops.

Table: Parameters of wander

| Parameter | Type | Description |
| --- | --- | --- |
| `place` | list | The place to start from and come back to, `[x, y, z]`. |
| `n` | whole number | The number that picks the walk. The same number gives the same walk. |

Returns: the path.

```spl alone
use "cube-paths"
let walk = wander([64, 64, 0], 3)
say walk[0]
say walk[1]
say walk[2]
```

```result
[64, 64, 0]
2002 ms
[36, 58, 13]
```

See also: [`record`](lib-cube-paths.md#record), [`drive`](lib-cube.md#drive).

## follow_path

```text
follow_path(p, offset)
```

Returns a path that follows another one, later, at a distance, or both.

Table: Parameters of follow_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |
| `offset` | number, string, list or map | A time makes the path start late. A list `[x, y, z]` moves its places. A map such as `{late: 0.5, by: [0, 20, 0]}` does both. |

Returns: the new path.

```spl alone
use "cube-paths"
let lead = [[0, 0, 0], 1, [64, 0, 0]]
say follow_path(lead, {late: 0.5, by: [0, 20, 0]})
```

```result
[[0, 20, 0], 0.5, [0, 20, 0], 1, [64, 20, 0]]
```

See also: [`delay_path`](lib-cube-paths.md#delay-path), [`slide_path`](lib-cube-paths.md#slide-path), [`answer_path`](lib-cube-paths.md#answer-path).

## answer_path

```text
answer_path(p)
```

Returns a path that goes back the way another one came, mirrored in Y. The settings of the first path, such as its loop, are left out.

Table: Parameters of answer_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | list | The path. |

Returns: the new path.

```spl alone
use "cube-paths"
say answer_path([[0, 0, 0], 1, [64, 40, 0]])
```

```result
[[64, 87, 0], 1, [0, 127, 0]]
```

See also: [`mirror_path`](lib-cube-paths.md#mirror-path), [`follow_path`](lib-cube-paths.md#follow-path).

## save_path

```text
save_path(name, p)
```

Keeps a path in the paths of the song under a name. A path that has that name already is replaced.

Table: Parameters of save_path

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `p` | list | The path. |

Returns: the name as the song keeps it, in capitals.

Errors: `is a place's name: lay the path through its cube first` when the path has names. Use `along` first.

```spl alone
use "cube"
say save_path("hook", [[0, 0, 0], 1, [127, 0, 0], {loop: 0}])
say song.paths[0].name
```

```result
HOOK
HOOK
```

See also: [`path_named`](lib-cube-paths.md#path-named), [`along`](lib-cube-paths.md#along), [`paths.save`](cmd-paths.md#paths-save).

## path_named

```text
path_named(name)
```

Returns a path that the song keeps, by its name.

Table: Parameters of path_named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. Small letters and capitals count as the same. |

Returns: the path.

Errors: `path_named: no path called` when the song has none of that name.

```spl alone
use "cube"
save_path("hook", [[0, 0, 0], 1, [127, 0, 0], {loop: 0}])
say path_named("hook")
```

```result
[[0, 0, 0], "1 BAR", [127, 0, 0], {loop: 0}]
```

See also: [`save_path`](lib-cube-paths.md#save-path), [`drive`](lib-cube.md#drive).

## Functions the library uses itself

These read the items of a path and prepare it for the commands `path.set` and `paths.save`.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `cube_xyz(p, where)` | Returns a place as three numbers, with 0 for those left out of `p`. An error starts with `where`. |
| `cube_move(at, mv)` | Returns the place `at` after one move `mv`, which is `["slide", [x, y, z]]` or `["mirror", [1, 0, 0]]`. |
| `cube_item(x)` | Returns what an item of a path is: "place", "time", "set" for settings, or an empty string. |
| `cube_time(x, where)` | Returns a time as `{bars: number}` or `{ms: number}`. An error starts with `where`. |
| `cube_divs()` | Returns the tempo divisions a path can keep, each with its length in bars. |
| `cube_leg(t, where)` | Returns a time `t` as the pair `time` and `sync` that `path.set` takes. Ten minutes is the longest. |
| `cube_moved(p, mv)` | Returns the path `p` with one move `mv` added to every place. |
| `cube_same(a, b)` | Returns `true` if two places are equal. |
| `cube_path(c, p)` | Returns a path as `path.set` takes it, with its names looked up in the cube `c`. |
| `cube_point(v, names, what)` | Returns the number of the place that a loop or release setting names. |
| `cube_bounce(v)` | Returns a value brought back inside 0 to 127, as far in as it was out. |
| `cube_list(w)` | Returns a path that the song keeps, `w`, as a list of places and times. |

```spl alone
use "cube-paths"
say cube_time("3 beats", "my path")
say cube_item([0, 0, 0])
```

```result
{bars: 0.75}
place
```

## Related topics

- [Wave cubes](../cubes.md)
- [Modulation](../modulation.md)
