# The cube-paths library

<!-- reference -->

CUBE PATHS: a path is a list of places and the times between them (use "cube", which uses this): checked, moved,.

```text
use "cube-paths"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

Table: Functions of cube-paths

| Function | What it does |
| --- | --- |
| [`cube_xyz`](#cube-xyz) | (three numbers from one to three; missing ones 0). |
| [`cube_move`](#cube-move) | (a move of a place: ["slide", [dx, dy, dz]] or ["mirror", [1, 0, 0]]). |
| [`path`](#path) | ---------------------------------------------------------------- paths a path: places (names or [x, y, z]) and the time to reach each from the one before. |
| [`cube_item`](#cube-item) | (what an item of a path is: "place", "time", "set" or ""). |
| [`cube_time`](#cube-time) | (a time in bars, or in ms: {bars: n} or {ms: n}). |
| [`cube_divs`](#cube-divs) | (the tempo divisions a path's place can keep, in bars, by their names on the screen). |
| [`cube_leg`](#cube-leg) | (a leg as path.set takes it: a tempo division's number, else 0 and ms at the song's tempo). |
| [`slide_path`](#slide-path) | The path moved by BY: [dx, dy, dz] (a number moves X). |
| [`mirror_path`](#mirror-path) | The path mirrored across the middle of the cube along AXES ("y", "xz"; a list too): an inversion. |
| [`cube_moved`](#cube-moved) | (each place of a path moved: a list at once, a name when the cube is known). |
| [`stretch_path`](#stretch-path) | The path's times multiplied by K: 2 takes twice as long (augmentation), 0.5 half (diminution). |
| [`euclid_walk`](#euclid-walk) | ---------------------------------------------------------------- rhythm: Euclid's recipe where a rhythm is wanted a list of STEPS places: on each of Euclid's HITS (spread as evenly as STEPS allow, turned ROT) it goes on to the next of PLACES, and holds between. |
| [`steps_path`](#steps-path) | A path that jumps from place to place, each held EACH long (a time, as "1/16"): one place a step of a list such as euclid_walk gives, round and round. |
| [`cube_same`](#cube-same) | (two places the same: names by name, lists by their numbers). |
| [`cube_path`](#cube-path) | ---------------------------------------------------------------- paths, in a cube (drive's: cube_place is cube's) (a path's places as path.set takes them, the names looked up in C, and its loop and release points). |
| [`cube_point`](#cube-point) | (a loop or release point: a place's number, or the first place of that name). |
| [`delay_path`](#delay-path) | The path after a rest at its first place of T (a time: bars, or "500 ms"): a late entry, a canon's second voice. |
| [`then`](#then) | A, then B: one path (a time at the end of A is the leg into B's first place; none, a jump). |
| [`along`](#along) | The path laid through cube C: its places as numbers in C (names looked up, moved names moved), its times as ms or a tempo division, its loop and release points: a path any cube takes, or save_path keeps. |
| [`record`](#record) | A played gesture as a path: G is the places a hand went through, each [x, y, z, ms] (ms from the start) or {at: [x, y, z], t: ms}. |
| [`wander`](#wander) | A slow smooth walk round PLACE ([x, y, z]) and home again, eight places, looping: the same N (a seed), the same walk. |
| [`cube_bounce`](#cube-bounce) | (off an edge: back in, as far again). |
| [`follow_path`](#follow-path) | A relation: a path that follows P by OFFSET: a time (late: a canon), a move [dx, dy, dz] (slid: a sequence), or {late: a time, by: [dx, dy, dz]} (both). |
| [`answer_path`](#answer-path) | A relation: the answer to a call: back the way it came, the other way up (mirrored in Y). |
| [`save_path`](#save-path) | ---------------------------------------------------------------- the song's PATHS library keep P in the song's library as NAME (written over a path of that name, laid again on every cube it lies on); its places numbers (a path of names: along(c, p) first). |
| [`path_named`](#path-named) | A path of the song's library, by its name, as a path value (to change, lay with drive, or save again). |
| [`cube_list`](#cube-list) | (a path as the song keeps it, {places: [{x, y, z, time, sync, smooth}], loop, rel}, as a path value). |

## cube_xyz

```text
cube_xyz(p, where)
```

(three numbers from one to three; missing ones 0).

Table: Parameters of cube_xyz

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `where` |  |  |

## cube_move

```text
cube_move(at, mv)
```

(a move of a place: ["slide", [dx, dy, dz]] or ["mirror", [1, 0, 0]]).

Table: Parameters of cube_move

| Parameter | Type | Description |
| --- | --- | --- |
| `at` |  |  |
| `mv` |  |  |

## path

```text
path(items)
```

---------------------------------------------------------------- paths a path: places (names or [x, y, z]) and the time to reach each from the one before. A time after the last place is the way back to the first, when it loops. A map anywhere sets {loop: a place's name or number, release: ..., smooth: true}. Two places with no time between: a jump.

Table: Parameters of path

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## cube_item

```text
cube_item(x)
```

(what an item of a path is: "place", "time", "set" or "").

Table: Parameters of cube_item

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## cube_time

```text
cube_time(x, where)
```

(a time in bars, or in ms: {bars: n} or {ms: n}).

Table: Parameters of cube_time

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `where` |  |  |

## cube_divs

```text
cube_divs()
```

(the tempo divisions a path's place can keep, in bars, by their names on the screen).

## cube_leg

```text
cube_leg(t, where)
```

(a leg as path.set takes it: a tempo division's number, else 0 and ms at the song's tempo).

Table: Parameters of cube_leg

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `where` |  |  |

## slide_path

```text
slide_path(p, by)
```

The path moved by BY: [dx, dy, dz] (a number moves X). A transposition, a sequence.

Table: Parameters of slide_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `by` |  |  |

## mirror_path

```text
mirror_path(p, axes)
```

The path mirrored across the middle of the cube along AXES ("y", "xz"; a list too): an inversion.

Table: Parameters of mirror_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `axes` |  |  |

## cube_moved

```text
cube_moved(p, mv)
```

(each place of a path moved: a list at once, a name when the cube is known).

Table: Parameters of cube_moved

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `mv` |  |  |

## stretch_path

```text
stretch_path(p, k)
```

The path's times multiplied by K: 2 takes twice as long (augmentation), 0.5 half (diminution).

Table: Parameters of stretch_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `k` |  |  |

## euclid_walk

```text
euclid_walk(places, steps, hits, rot)
```

---------------------------------------------------------------- rhythm: Euclid's recipe where a rhythm is wanted a list of STEPS places: on each of Euclid's HITS (spread as evenly as STEPS allow, turned ROT) it goes on to the next of PLACES, and holds between. For chip_ticks (a tick a step) or steps_path.

Table: Parameters of euclid_walk

| Parameter | Type | Description |
| --- | --- | --- |
| `places` |  |  |
| `steps` |  |  |
| `hits` |  |  |
| `rot` |  |  |

## steps_path

```text
steps_path(places, each)
```

A path that jumps from place to place, each held EACH long (a time, as "1/16"): one place a step of a list such as euclid_walk gives, round and round. Each change takes two of the path's 16 places, so eight changes at most.

Table: Parameters of steps_path

| Parameter | Type | Description |
| --- | --- | --- |
| `places` |  |  |
| `each` |  |  |

## cube_same

```text
cube_same(a, b)
```

(two places the same: names by name, lists by their numbers).

Table: Parameters of cube_same

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## cube_path

```text
cube_path(c, p)
```

---------------------------------------------------------------- paths, in a cube (drive's: cube_place is cube's) (a path's places as path.set takes them, the names looked up in C, and its loop and release points).

Table: Parameters of cube_path

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `p` |  |  |

## cube_point

```text
cube_point(v, names, what)
```

(a loop or release point: a place's number, or the first place of that name).

Table: Parameters of cube_point

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |
| `names` |  |  |
| `what` |  |  |

## delay_path

```text
delay_path(p, t)
```

The path after a rest at its first place of T (a time: bars, or "500 ms"): a late entry, a canon's second voice.

Table: Parameters of delay_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `t` |  |  |

## then

```text
then(a, b)
```

A, then B: one path (a time at the end of A is the leg into B's first place; none, a jump). The same as A + B, checked.

Table: Parameters of then

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## along

```text
along(c, p)
```

The path laid through cube C: its places as numbers in C (names looked up, moved names moved), its times as ms or a tempo division, its loop and release points: a path any cube takes, or save_path keeps.

Table: Parameters of along

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `p` |  |  |

## record

```text
record(g)
```

A played gesture as a path: G is the places a hand went through, each [x, y, z, ms] (ms from the start) or {at: [x, y, z], t: ms}. Taken evenly to at most fifteen places and the way home, its times kept, eased, looping.

Table: Parameters of record

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## wander

```text
wander(place, n)
```

A slow smooth walk round PLACE ([x, y, z]) and home again, eight places, looping: the same N (a seed), the same walk.

Table: Parameters of wander

| Parameter | Type | Description |
| --- | --- | --- |
| `place` |  |  |
| `n` |  |  |

## cube_bounce

```text
cube_bounce(v)
```

(off an edge: back in, as far again).

Table: Parameters of cube_bounce

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |

## follow_path

```text
follow_path(p, offset)
```

A relation: a path that follows P by OFFSET: a time (late: a canon), a move [dx, dy, dz] (slid: a sequence), or {late: a time, by: [dx, dy, dz]} (both).

Table: Parameters of follow_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `offset` |  |  |

## answer_path

```text
answer_path(p)
```

A relation: the answer to a call: back the way it came, the other way up (mirrored in Y). Its loop and release settings are left behind: they named places of the call.

Table: Parameters of answer_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## save_path

```text
save_path(name, p)
```

---------------------------------------------------------------- the song's PATHS library keep P in the song's library as NAME (written over a path of that name, laid again on every cube it lies on); its places numbers (a path of names: along(c, p) first). Gives the name as the library keeps it.

Table: Parameters of save_path

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `p` |  |  |

## path_named

```text
path_named(name)
```

A path of the song's library, by its name, as a path value (to change, lay with drive, or save again).

Table: Parameters of path_named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## cube_list

```text
cube_list(w)
```

(a path as the song keeps it, {places: [{x, y, z, time, sync, smooth}], loop, rel}, as a path value).

Table: Parameters of cube_list

| Parameter | Type | Description |
| --- | --- | --- |
| `w` |  |  |
