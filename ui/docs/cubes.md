# Cubes

<!-- guide -->

A cube is a set of waves in three directions, X, Y and Z. A point in the cube gives one tone, which is a blend of the waves near it. When the point moves, the tone changes.

## Purpose

Use a cube when one tone must turn into another while a note sounds. A wavetable has one row of waves, and so one direction. A cube has three, for example the shape, the brightness and the width.

This chapter covers the cube of an operator in the Studio and in the full machine, paths, and cubes made by a script. The full machine is the page `machine.html` at the address of the Studio.

## The cube in the sound row

![The cube of an operator in the Studio, with the set BASICS: 1 the menu of sets, 2 the point, 3 the rail, 4 the waves of the set, 5 the movement by LFOs](img/cubes-row.png)

Table: The controls of the cube

| Control | Range | Function |
| --- | --- | --- |
| Menu | | Chooses a set. **3D Wavecubes** have three directions, and **Wavetables** have one or two. |
| Point | 0 to 127 in each direction | Sets the place in the cube. Drag to the side for X, and up or down for Z. Hold Shift to move Y in place of Z. |
| Rail | 0 to 127 | Sets Z. If the set has two directions, it sets Y. |
| **X**, **Y**, **Z**, **3D** | On, off | Moves the point with an LFO in one direction, or in all three. |

[Wave sets](ref/ref-wavetables.md) lists every set, with the names of its directions.

## Choosing a cube and moving the point

To give an operator a cube in the Studio:

1. Click **Sound & Mix** on the track.
2. Click the menu above the cube.
3. Move the pointer to **3D Wavecubes**.
4. Click a set, for example **VOWEL CUBE**.
   The picture shows the waves of the set.
5. Drag the point in the cube.
6. Click **PLAY** to hear the tone at this place.
7. Click **3D** to make the point move by itself.

If the operator is not an oscillator, it has no cube. Change its kind first: see [Sound](sound.md).

## Drag through one

The next cells play four chords on the set VOWEL CUBE. Drag inside the cube for X and Y, and drag the rail for Z. The line under the cube is the wave at the point.

```spl
use "widgets"
let here_now = wavecube("place", "VOWEL CUBE", 30, 80, 20)
```

```spl
use "songs"
song.init
song.name value="INSIDE THE CUBE"
song.bpm value=90
setup(2, 0, "CUBE", 76, [20, 20, 35])
preset.load for="patch" name="Soft saw pad" t=2
preset.load for="fx" slot=2 name="Big hall"
op.table k=0 value=35
op.value k=0 key="pos" value=here_now.x
op.value k=0 key="posY" value=here_now.y
op.value k=0 key="posZ" value=here_now.z
patch.value key="cut" value=112
phrase.put t=2 bar=1 bars=4 text="[c3,g3,eb4]@16 | [ab2,eb3,c4]@16 | [f2,c3,ab3]@16 | [g2,d3,b3]@16"
```

Listen for the vowels, which change with the place of the point.

## The large cube

![The large view of a cube in the full machine: 1 the cube in space, 2 the three flat views, 3 the path along time, 4 the place of the point, 5 how the cube is read, 6 the paths of the song](img/cubes-large.png)

In the full machine, a cube opens over the page. The picture at the left shows the cube in space, and you can drag it to turn it. The three flat views each show two directions.

Table: The controls of the large cube

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Three fields | 0 to 127 | 0 | Sets the point in each direction. The names come from the set. |
| **PATH** | None, or a path of the sound | None | Chooses the path that moves the point. |
| **MIX**, **STEP** | | **MIX** | Blends the waves around the point, or plays the nearest one. |
| **WRAP** | X, Y, Z | Off | Joins the two ends of a direction, so that a path can go round. |
| **ORIGIN** | −127 to 127 | 0 | Moves every place of the cube by the same amount. |
| **REC** | | | Records the movement of the point as a path. |
| **RETRACE** | | | Makes a path from the last movement of the point. |
| **WANDER** | | | Makes a slow path around the point. |

## Making the point move

A path is a list of places with a time between them. The point follows it on each note.

To add a slow movement to a tone:

1. Click the tab **SOUND** in the full machine.
2. Click a track whose sound has an oscillator.
3. Click the square at the corner of the cube.
   The cube opens large.
4. Drag the point in one of the flat views to choose the middle of the movement.
5. Click **WANDER**.
   The path is in the cube and in the list **PATHS**.
6. Click **SLOWER** to double its time.
7. Press Escape to close the cube.

A path belongs to the song, and several cubes can follow the same one. [The CUBES page](ref/page-cubes.md) has the steps for paths that you draw or record, and for paths that keep time with the bar.

## Making a cube from a sound

To turn the sound of a track into a cube:

1. Click the track in the list at the left of the full machine. Choose one that is not a drum track.
2. Click the tab **SAMPLE**.
3. Click **RESAMPLE TO CUBE**.
   The line at the bottom says that the cube is made, and which track plays it. The cube has the name of the track.

A new track plays the cube, and the first track keeps its sound.

> **Warning:** In a song with every track in use, the cube replaces the sound of the track. Click the button for undo at the top to have the old sound back.

To draw waves by hand, or to change the set that you made, see [the page for wave sets](ref/page-table.md).

## Build your own

In a script, a cube is a function of three numbers from 0 to 1, which returns a wave. In the next cell, X blends a sine into a saw, Y folds the wave back on itself, and Z adds noise.

```spl
use "cube"
def growl(x, y, z)
  return layer(noise_wave(z * 0.3, 7), fold(blend("sine", "saw", x), y * 4))
end
```

`cube_as` calculates the function on a grid and writes the waves into the song as a set. The grid here is 4 by 4 by 2.

`play_on` gives the set to an operator. `mark` gives a name to a place.

```spl
song.init
song.name value="GROWL"
song.bpm value=110
track.select t=2
sound.init
let c = cube_as("GROWL", "wave", [4, 4, 2], growl)
play_on(c, "A")
mark(c, "low", [0, 0, 0])
mark(c, "bite", [127, 90, 0])
mark(c, "dirt", [64, 127, 127])
note.add notes=[{s: 0, n: 33, l: 16, v: 100}]
```

The next two cells show the waves at two of the marks. The first is a sine, and the second is a folded saw.

```spl
read(c, "low")
```

```spl
read(c, "bite")
```

## A walk through it

`path` makes a path from places and times, and `drive` ties the cube to it. The next cell goes from `low` to `bite` in a quarter note, to `dirt` in another, and back in a half note. A second path is added to it, mirrored in Y and moved in X.

```spl
track.select t=2
let hook = path(["low", "1/4", "bite", "1/4", "dirt", "1/2", {loop: "low"}])
drive(c, hook + slide_path(mirror_path(hook, "y"), [20, 0, 0]))
```

Listen for the return to the plain tone, once in each bar.

## Not only waves

The same picture is used for other things that have a place between others.

Table: Other cubes

| Cube | Place | What a point gives |
| --- | --- | --- |
| Filter | SOUND | A setting of the [filter](filters.md). |
| LFO | MOD | The shape of an [LFO](modulation.md). |
| Harmony | CHORDS | A [chord](chords.md), next to the chords that share notes with it. |
| Rhythm | NOTES | A bar of one drum. |
| Effect | MIX | The settings of an [effect](effects-rack.md). |

In the rhythm cube, X is the number of hits, Y is the syncopation and Z turns the bar. One place always gives the same bar, and more hits leave the old ones where they are. The next cells play a kick from one place and a hat from another.

```spl
let dense = slider("dense", "Density", 0, 127, 50)
let odd = slider("odd", "Syncopation", 0, 127, 40)
```

```spl
song.init
song.name value="RHYTHM CUBE"
song.bpm value=100
drums(0, "KIT", "Electro kit", 80, [0, 0, 10])
let hits = rhythm_read(16, [dense.value, odd.value, 0], "METRIC", "SYNC")
let bar = []
for s in hits
  push(bar, {s: s, n: 0, l: 1, v: 112})
end
for s in rhythm_read(16, [127 - dense.value, 90, 32], "METRIC", "SYNC")
  push(bar, {s: s, n: 3, l: 1, v: 70})
end
note.add notes=bar
say hits
```

The list under the cell gives the steps of the kick. Listen for the new hits as you raise the density.

## In SPL

Table: The functions and commands for cubes

| Name | Function |
| --- | --- |
| `op.table`, `op.shape` | Gives an operator a wave set. |
| `op.value key="pos"`, `"posY"`, `"posZ"` | Sets the point. |
| `op.value key="rule"` | Chooses MIX, 0, or STEP, 1. |
| [`cube.wander`](ref/cmd-op.md#cube-wander) | Makes a slow path for an operator. |
| [`cube_as`, `play_on`, `mark`, `read`](ref/lib-cube.md) | Makes a cube and uses it. |
| [`path`, `slide_path`, `mirror_path`](ref/lib-cube-paths.md) | Makes and changes paths. |
| [`rhythm_read`](ref/lib-cube-rhythm.md) | Returns the steps at a place of the rhythm cube. |

## Notes

- A sound has room for four paths.
- A set of your own is in the song, and its file takes the set with it.

## Related topics

- [Sound](sound.md): operators, envelopes and algorithms.
- [Wave sets](ref/ref-wavetables.md): the sets to choose from.
- [The CUBES page](ref/page-cubes.md): every part of the large cube.
- [The library cube](ref/lib-cube.md): every function for cubes.
- [Modulation](modulation.md): other ways to move a value.
