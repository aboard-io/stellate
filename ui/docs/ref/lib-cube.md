# The cube library

<!-- reference -->

CUBE: cubes, places in them, paths through them, and what moves a cube's point (docs/CUBE.md, "Cubes in SPL").

```text
use "cube"
```

It brings in [`cube-frames`](lib-cube-frames.md), [`cube-paths`](lib-cube-paths.md), [`cube-harmony`](lib-cube-harmony.md), [`cube-rhythm`](lib-cube-rhythm.md), and their functions work too.

Table: Functions of cube

| Function | What it does |
| --- | --- |
| [`cube`](#cube) | ---------------------------------------------------------------- cubes a cube of KIND ("wave", or "lfo": an LFO's slow shapes) with DIMS frames a side ([4, 4, 2]; a row: [8]), each corner from CORNERS: a function of (x, y, z) given by its name, a map of places ({"0 0 0": "sine", "1 0 0": saw(), ...}) or a list of frames in order (x fastest). |
| [`cube_as`](#cube-as) | The same, named (10 letters at most). |
| [`cube_dims`](#cube-dims) | (the sides: one to three numbers, a row of up to 64 or a cube of up to 4 a side). |
| [`cube_corner`](#cube-corner) | (one corner's frame, said wrong by its corner). |
| [`cube_axis`](#cube-axis) | (where a lattice index sits, 0 to 1). |
| [`cube_key`](#cube-key) | (a map of places: "i j k", or "i j" and "i" where the cube is flat that way). |
| [`play_on`](#play-on) | Play the cube: an operator ("A" to "D") of the selected track's sound plays it, or an LFO ("LFO 1" to "LFO 4") reads its shape from it. |
| [`cube_is`](#cube-is) | (a cube, or why not). |
| [`mark`](#mark) | ---------------------------------------------------------------- places name a place in the cube: [x, y, z], each 0 to 127. |
| [`cube_place`](#cube-place) | (a place as numbers: a name looked up, a list padded, a moved name moved, and each axis kept 0 to 127, round a wrapped one). |
| [`read`](#read) | What a place gives: the wave there (the origin added, read by the cube's rule). |
| [`cube_corners`](#cube-corners) | (the frames around a point and how much of each: [[frame, weight], ...]. |
| [`nearest`](#nearest) | The named place nearest PLACE (none when the cube has no names). |
| [`near`](#near) | The named place nearest where the cube's player stands now (its X, Y and Z as set, the origin added). |
| [`point`](#point) | Where the operator or LFO that plays the cube stands, as set: [x, y, z]. |
| [`wrap`](#wrap) | ---------------------------------------------------------------- settings of the player which axes are circles: "x", "xz", "" (none), or a list ["x", "z"]. |
| [`rule`](#rule) | How the cube is read between corners: "mix" (a blend of the frames around the point) or "step" (the nearest one). |
| [`origin_at`](#origin-at) | Move the cube's origin: PLACE is added to the point wherever it is (-127 to 127 an axis); a key change, a transposition. |
| [`cube_settings`](#cube-settings) | (the operator's settings as the cube holds them; an LFO has none of these). |
| [`cube_plain`](#cube-plain) | (no wrap, the rule MIX, the origin at 0: as a player starts). |
| [`cube_track`](#cube-track) | (the commands go to the track the cube plays on). |
| [`axis`](#axis) | ---------------------------------------------------------------- movers and wiring one axis of a cube ("x", "y" or "z"), for drive. |
| [`by_lfo`](#by-lfo) | A mover: LFO N (1 to 4) of the sound. |
| [`chip_ticks`](#chip-ticks) | A mover: the chip's cube register for the axis it drives (X chip.cube, Y chip.cubeY, Z chip.cubeZ), set to each of TICKS a tick in turn, round and round: numbers 0 to 127, or places. |
| [`drive`](#drive) | TARGET (a cube played by play_on, or one axis of it: axis(c, "y")) follows MOVER: a path (all three axes, or the one), an LFO (by_lfo: X, or the axis), the chip's register (chip_ticks: X, or the axis), or none (nothing drives it). |
| [`cube_slot`](#cube-slot) | (the path a cube's driving uses: the one its operator follows already, or the one this cube drove this axis by before, else a new one; four a sound). |
| [`cube_base`](#cube-base) | (the axis's own place set to 0, so a route at 100 puts the point where its source is). |

## cube

```text
cube(kind, dims, corners)
```

---------------------------------------------------------------- cubes a cube of KIND ("wave", or "lfo": an LFO's slow shapes) with DIMS frames a side ([4, 4, 2]; a row: [8]), each corner from CORNERS: a function of (x, y, z) given by its name, a map of places ({"0 0 0": "sine", "1 0 0": saw(), ...}) or a list of frames in order (x fastest). It is written into the song as CUBE 1, CUBE 2 ...; cube_as names it.

Table: Parameters of cube

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` |  |  |
| `dims` |  |  |
| `corners` |  |  |

## cube_as

```text
cube_as(name, kind, dims, corners)
```

The same, named (10 letters at most). A song's set of that name is written over, so a script run again leaves one.

Table: Parameters of cube_as

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `kind` |  |  |
| `dims` |  |  |
| `corners` |  |  |

## cube_dims

```text
cube_dims(dims)
```

(the sides: one to three numbers, a row of up to 64 or a cube of up to 4 a side).

Table: Parameters of cube_dims

| Parameter | Type | Description |
| --- | --- | --- |
| `dims` |  |  |

## cube_corner

```text
cube_corner(corners, d, i, j, k, at)
```

(one corner's frame, said wrong by its corner).

Table: Parameters of cube_corner

| Parameter | Type | Description |
| --- | --- | --- |
| `corners` |  |  |
| `d` |  |  |
| `i` |  |  |
| `j` |  |  |
| `k` |  |  |
| `at` |  |  |

## cube_axis

```text
cube_axis(i, n)
```

(where a lattice index sits, 0 to 1).

Table: Parameters of cube_axis

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `n` |  |  |

## cube_key

```text
cube_key(m, i, j, k, d)
```

(a map of places: "i j k", or "i j" and "i" where the cube is flat that way).

Table: Parameters of cube_key

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `i` |  |  |
| `j` |  |  |
| `k` |  |  |
| `d` |  |  |

## play_on

```text
play_on(c, where)
```

Play the cube: an operator ("A" to "D") of the selected track's sound plays it, or an LFO ("LFO 1" to "LFO 4") reads its shape from it. The cube remembers which, for drive, wrap, rule and origin_at.

Table: Parameters of play_on

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `where` |  |  |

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

## mark

```text
mark(c, name, place)
```

---------------------------------------------------------------- places name a place in the cube: [x, y, z], each 0 to 127.

Table: Parameters of mark

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `name` |  |  |
| `place` |  |  |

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

## read

```text
read(c, place)
```

What a place gives: the wave there (the origin added, read by the cube's rule).

Table: Parameters of read

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `place` |  |  |

## cube_corners

```text
cube_corners(c, p)
```

(the frames around a point and how much of each: [[frame, weight], ...]. A wrapped axis is a circle of 128, frame k of n at 128 k / n; another runs from frame 0 at 0 to the last at 127. STEP takes the nearest).

Table: Parameters of cube_corners

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `p` |  |  |

## nearest

```text
nearest(c, place)
```

The named place nearest PLACE (none when the cube has no names).

Table: Parameters of nearest

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `place` |  |  |

## near

```text
near(c)
```

The named place nearest where the cube's player stands now (its X, Y and Z as set, the origin added).

Table: Parameters of near

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## point

```text
point(c)
```

Where the operator or LFO that plays the cube stands, as set: [x, y, z].

Table: Parameters of point

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## wrap

```text
wrap(c, axes)
```

---------------------------------------------------------------- settings of the player which axes are circles: "x", "xz", "" (none), or a list ["x", "z"]. Past the last frame it comes round to the first.

Table: Parameters of wrap

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `axes` |  |  |

## rule

```text
rule(c, how)
```

How the cube is read between corners: "mix" (a blend of the frames around the point) or "step" (the nearest one).

Table: Parameters of rule

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `how` |  |  |

## origin_at

```text
origin_at(c, place)
```

Move the cube's origin: PLACE is added to the point wherever it is (-127 to 127 an axis); a key change, a transposition.

Table: Parameters of origin_at

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `place` |  |  |

## cube_settings

```text
cube_settings(c)
```

(the operator's settings as the cube holds them; an LFO has none of these).

Table: Parameters of cube_settings

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## cube_plain

```text
cube_plain(c)
```

(no wrap, the rule MIX, the origin at 0: as a player starts).

Table: Parameters of cube_plain

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## cube_track

```text
cube_track(c)
```

(the commands go to the track the cube plays on).

Table: Parameters of cube_track

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## axis

```text
axis(c, which)
```

---------------------------------------------------------------- movers and wiring one axis of a cube ("x", "y" or "z"), for drive.

Table: Parameters of axis

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `which` |  |  |

## by_lfo

```text
by_lfo(n)
```

A mover: LFO N (1 to 4) of the sound.

Table: Parameters of by_lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## chip_ticks

```text
chip_ticks(ticks)
```

A mover: the chip's cube register for the axis it drives (X chip.cube, Y chip.cubeY, Z chip.cubeZ), set to each of TICKS a tick in turn, round and round: numbers 0 to 127, or places.

Table: Parameters of chip_ticks

| Parameter | Type | Description |
| --- | --- | --- |
| `ticks` |  |  |

## drive

```text
drive(target, mover)
```

TARGET (a cube played by play_on, or one axis of it: axis(c, "y")) follows MOVER: a path (all three axes, or the one), an LFO (by_lfo: X, or the axis), the chip's register (chip_ticks: X, or the axis), or none (nothing drives it).

Table: Parameters of drive

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |
| `mover` |  |  |

## cube_slot

```text
cube_slot(c, a)
```

(the path a cube's driving uses: the one its operator follows already, or the one this cube drove this axis by before, else a new one; four a sound).

Table: Parameters of cube_slot

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `a` |  |  |

## cube_base

```text
cube_base(c, a)
```

(the axis's own place set to 0, so a route at 100 puts the point where its source is).

Table: Parameters of cube_base

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `a` |  |  |
