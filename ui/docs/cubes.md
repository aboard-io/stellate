# Cubes

<!-- guide -->

A cube is a set of waves in three directions, X, Y and Z. A point in the cube gives one tone, which is a blend of the waves near it. When the point moves, the tone changes.

## Purpose

Use a cube when one tone must turn into another while a note sounds. A wavetable has one row of waves, and so one direction. A cube has three, for example the shape, the brightness and the width.

This chapter covers the cube of a track, the cube of a Neural 9 voice, paths that move the point, and cubes made by a script.

## The cube in the sound row

![The cube of an operator in the Studio, with the set BASICS: 1 the menu of sets, 2 the point, 3 the rail, 4 the waves of the set, 5 the movement by LFOs](img/cubes-row.png)

Table: The controls of the cube

| Control | Range | Function |
| --- | --- | --- |
| Menu | | Chooses a set. **3D Wavecubes** have three directions, and **Wavetables** have one or two. |
| Point | 0 to 127 in each direction | Sets the place in the cube. Drag to the side for X, and up or down for the last direction of the set. Hold Shift for Y. |
| Rail | 0 to 127 | Sets the last direction of the set: Z in a cube, Y in a set with two directions, X in a set with one. |
| Shapes | | Lists the waves of the set in order. Drag or scroll in the list to go from one wave to the next. |
| **X**, **Y**, **Z** | On, reversed, off | Lets an LFO move the point in one direction. The second click reverses the movement, and the third stops it. |
| **3D** | On, off | Lets three LFOs move the point in all three directions. |

A double click in the cube puts the point in the middle. The numbers over the shapes are the place of the point. The arrow keys go from wave to wave when the cube has the focus.

[Wave sets](ref/ref-wavetables.md) lists every set, with the names of its directions.

## Choosing a cube and moving the point

To give an operator a cube in the Studio:

1. Click **Sound & Mix** on the track.
2. Click the menu above the cube.
3. Point at **3D Wavecubes**.
4. Click a set, for example **VOWEL CUBE**.
   The picture shows the waves of the set.
5. Drag the point in the cube.
6. Click **PLAY** to hear the tone at this place.
7. Click **3D** to make the point move by itself.

The menu makes a wavetable of operator A. If the track plays a model or a recording, the wavetable takes its place, and Undo brings it back.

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

## A cube in a Neural 9 voice

A voice of [Neural 9](models.md#neural-9) can read a cube as its source. Up to four voices then have a cube each, and each voice has its own point, brightness and tuning. The family Keys and others have ready sounds of this kind, such as Grand cube, neural.

![A Neural 9 voice that reads a cube: 1 the core of the voice, 2 the set, 3 the movement by LFOs, 4 the point, 5 the rail, 6 the shapes](img/cubes-neural9.png)

To make a voice of Neural 9 read a cube:

1. Click **N9 SYNTH** in the row Sound & Mix.
2. Click the menu that starts with **A:**.
3. Click the core CUBE.
   The cube takes the place of the square beside the voice.
4. Choose a set from the wide menu under the voices.
5. Drag the point in the cube.

**RND** puts the voice on a set and a place chosen at random. The square that balances the voices comes back when you select a voice with another core.

## Making the point move

An LFO moves the point round and round at its own speed. A path is a list of places with a time between them, and the point follows it on each note.

To move the point with an LFO:

1. Click **3D** over the cube.
   The point moves in all directions, and the picture draws its way.
2. Click an LFO picture in the head of the track to set its speed and its shape.
3. Click **X** until it is off, to keep that direction still.

[Modulation](modulation.md) describes the LFOs. The Studio has no page for paths, so [a command](tracks.md#running-a-command-on-the-open-song) writes them. [`cube.wander`](ref/cmd-op.md#cube-wander) makes a slow path of eight places around the point. This cell plays one chord while the point wanders.

```spl
let walk = slider("walk", "Number of the walk", 1, 50, 7)
```

```spl
song.init
song.name value="WANDER"
song.bpm value=70
track.select t=2
sound.init
op.shape k=0 table="ANALOG CUBE"
for key in ["pos", "posY", "posZ"]
  op.value k=0 key=key value=64
end
cube.wander k=0 seed=walk.value
patch.value key="cut" value=112
phrase.put t=2 bar=1 bars=4 text="[c3,g3,d4]@16 | ~@16 | [bb2,f3,c4]@16 | ~@16"
```

Listen for the tone, which changes through each chord and comes back to where it was. The same number always gives the same walk. [A walk through it](#a-walk-through-it) makes a path place by place.

## Reading a cube another way

These settings have no control in the Studio. Set them with [`op.value`](ref/cmd-op.md#op-value). [Running a command on the open song](tracks.md#running-a-command-on-the-open-song) tells how to use it on your own track.

Table: The keys that say how a cube is read

| Key | Values | What it does |
| --- | --- | --- |
| `rule` | 0, 1 | 0 blends the waves around the point. 1 plays the nearest one, so the tone changes in steps. |
| `wrapX`, `wrapY`, `wrapZ` | 0, 1 | 1 joins the two ends of a direction, so that a movement can go round. |
| `originX`, `originY`, `originZ` | −127 to 127 | Moves every place in that direction by the same amount. |
| `drive` | 0 to 4 | Chooses which path of the sound moves the point. 0 is none. |

## Making a cube from a sound

[`table.cube`](ref/cmd-table.md#table-cube) records the sound of a track at eight keys and four strengths, and makes a cube of the 32 notes.

To make a cube from the sound of a track:

1. Open [the script of the open song](#/source/songs/this-song).
2. Click after the last line.
3. Press Enter.
4. Type `track.select t=1`, with the number of your track counted from 0.
5. Press Enter.
6. Type `table.cube`.
7. Click **APPLY**.
   After some seconds a new track plays the cube, and the first track keeps its sound.

A cube holds the wave of each note and not its fall, so a plucked sound becomes one that holds. The cube has the name of the track, and it is saved in the song.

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

| Cube | Where | What a point gives |
| --- | --- | --- |
| LFO | [The LFO window](modulation.md) | The shape of an LFO. |
| Rhythm | [`rhythm_read`](ref/lib-cube-rhythm.md) in a script | A bar of one drum. |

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
- [Models of instruments](models.md): Neural 9, whose voices can read a cube.
- [The library cube](ref/lib-cube.md): every function for cubes.
- [Modulation](modulation.md): other ways to move a value.
