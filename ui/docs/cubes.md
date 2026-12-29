# Wave cubes

<!-- guide -->

A wave cube holds waves in one, two or three directions. A point in the cube gives one tone, which is a blend of the waves near it. When the point moves, the tone changes.

## Purpose

Use a cube when one tone must turn into another while a note sounds. A row uses X. A plane adds Y or Z. A full cube uses all three, for example for shape, brightness and width.

This chapter covers the cube of a track, the cube of a NEURON voice, paths that move the point, and cubes made by a script.

## The box Place in the waves

The instrument tab of a track with a wave cube starts with the cube, and the point in it is the place in the waves. Drag the point to the side and up or down, and the wave under it changes with it.

![A track with wave cubes: 1 the point in the cube, 2 the wave at the point, 3 the box of a cube, 4 the wave set, 5 what moves the point, 6 blended or in steps, 7 joins the ends of a direction](img/cubes-tab.png)

**All settings** shows a box for each wave cube, with its level and its pitch. **More** in the box has the rest.

Table: The controls of a wave cube

| Control | Function |
| --- | --- |
| **The whole cube moved by** | Moves every place of the cube in one direction. |
| **Wave cube** | Chooses the [waves](ref/ref-wavetables.md). |
| **Moved by path** | Lets a [path](#making-the-point-move) move the point. |
| **Between waves** | **Blended** mixes the waves around the point. **Stepped** plays the nearest one. |
| **X wraps**, **Y wraps**, **Z wraps** | Joins the two ends of a direction, so that a movement can go round. |

## Choosing a cube and moving the point

To give a voice of a sound a cube:

1. Click the name of the track.
2. Click the instrument tab.
3. Click the three dots of the instrument, and choose **Edit sound…**.
   The sound opens in NEURON, with one card for each voice.
4. Click **Change** on the card of the voice.
5. Click **Wave cubes**.
   The groups tell you what the waves are, for example **Analog**, **Organ** and **Vowels**.
6. Under **Vowels**, click *Vowel cube*.
   You hear a note with it.
7. Click **Done**.
8. Drag the point in the cube.
   The tone changes, and the wave under the cube with it.
9. Click **Close** to go back to the song.

If the voice was a model or a recording, the cube takes its place, and Undo brings it back.

A cube can also stand in a rack, with cables for X, Y and Z. See [Wave cube](racks.md#wave-cube).

## Add a direction

To build a cube from a saw wave:

1. Under **Wave cubes**, choose **Saw** under **Analog**.
   The first row runs along X.
2. Drag across the row to move along X.
3. In the voice, open **Add a row on Y** and choose **Square**.
4. Move along Y. At one end you hear the saws, at the other the squares.
5. Under **Add a row on Z**, choose **Vowels**. Z now blends the plane toward that row.

You can add Z first. Each step makes a new wave cube in the song. Undo takes back one step. The rows share the same number of places along X. The program blends between waves to fit shorter rows and keeps the whole cube within 64 waves.

```spl
track.select track=2
op.shape operator=0 table="SAW"
cube.addRow operator=0 axis="Y" row="SQUARE"
cube.addRow operator=0 axis="Z" row="VOWELS"
```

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
preset.load for="patch" name="Soft saw pad" track=2
preset.load for="fx" slot=2 name="Big hall"
op.table operator=0 value=35
op.value operator=0 key="pos" value=here_now.x
op.value operator=0 key="posY" value=here_now.y
op.value operator=0 key="posZ" value=here_now.z
patch.value key="cut" value=112
phrase.put track=2 bar=1 bars=4 text="[c3,g3,eb4]@16 | [ab2,eb3,c4]@16 | [f2,c3,ab3]@16 | [g2,d3,b3]@16"
```

Listen for the vowels, which change with the place of the point.

## A cube in a NEURON voice

A sound has up to four voices in [NEURON](models.md#neuron). Each of them can have a cube of its own, with its own point, brightness and tuning. The Library has ready sounds of this kind, such as Grand piano sweep.

![NEURON with a wave cube: 1 the voices, 2 the balance between them, 3 the cube of the chosen voice, 4 chooses another cube, 5 the movements, 6 what moves what](img/cubes-neuron.png)

A voice is chosen by a click on its name under **Blend**. A dashed box, such as **Voice 3**, adds one.

## Making the point move

An LFO moves the point round and round at its own speed. A path is a list of places with a time between them, and the point follows it on each note.

To make the point follow a path:

1. Click the three dots of the instrument in the instrument tab, and choose **Edit sound…**.
2. Click the name of a voice that has a cube.
3. Click **Path** under **Movement**.
   A path of nine places appears, and the picture of the cube shows its way.
4. Drag the point to another place.
5. Click **Add this place**.
   The path ends at the new place.
6. Click **Hear it**.
   The point goes along the path while the note sounds.

**Another walk** makes a new path by chance. **Goes round** repeats it, and **Smooth** rounds its corners. **Take the last** removes the last place. **LFO** under **Movement** adds an LFO instead, and **What moves what** says what it moves and how far.

[Modulation](modulation.md) describes the LFOs. In a script, [`cube.wander`](ref/cmd-table.md#cube-wander) makes a slow path of eight places around the point. This cell plays one chord while the point wanders.

```spl
let walk = slider("walk", "Number of the walk", 1, 50, 7)
```

```spl
song.init
song.name value="WANDER"
song.bpm value=70
track.select track=2
sound.init
op.shape operator=0 table="ANALOG CUBE"
for key in ["pos", "posY", "posZ"]
  op.value operator=0 key=key value=64
end
cube.wander operator=0 seed=walk.value
patch.value key="cut" value=112
phrase.put track=2 bar=1 bars=4 text="[c3,g3,d4]@16 | ~@16 | [bb2,f3,c4]@16 | ~@16"
```

Listen for the tone, which changes through each chord and comes back to where it was. The same number always gives the same walk. [A walk through it](#a-walk-through-it) makes a path place by place.

## Reading a cube another way

The settings of [the wave cube](#the-box-place-in-the-waves) have keys in a script. Set them with [`op.value`](ref/cmd-op.md#op-value).

Table: The keys that say how a cube is read

| Key | Values | What it does |
| --- | --- | --- |
| `rule` | 0, 1 | 0 blends the waves around the point. 1 plays the nearest one, so the tone changes in steps. |
| `wrapX`, `wrapY`, `wrapZ` | 0, 1 | 1 joins the two ends of a direction, so that a movement can go round. |
| `originX`, `originY`, `originZ` | −127 to 127 | Moves every place in that direction by the same amount. |
| `drive` | 0 to 4 | Chooses which path of the sound moves the point. 0 is none. |

## Making a cube from a sound

[`cube.capture`](ref/cmd-table.md#cube-capture) records the sound of a track at eight keys and four strengths, and makes a cube of the 32 notes.

To make a cube from the sound of a track:

1. Open the [Script room](#room:script/in).
2. Click the line at its foot.
3. Type `track.select track=1`, with the number of your track counted from 0, and press Return.
4. Type `cube.capture`, and press Return.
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
track.select track=2
sound.init
let c = cube_as("GROWL", "wave", [4, 4, 2], growl)
play_on(c, "A")
mark(c, "low", [0, 0, 0])
mark(c, "bite", [127, 90, 0])
mark(c, "dirt", [64, 127, 127])
note.add notes=[[0, "A1", 16]]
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
track.select track=2
let hook = path(["low", "1/4", "bite", "1/4", "dirt", "1/2", {loop: "low"}])
drive(c, hook + slide_path(mirror_path(hook, "y"), [20, 0, 0]))
```

Listen for the return to the plain tone, once in each bar.

## Not only waves

The same picture is used for other things that have a place between others.

Table: Other cubes

| Cube | Where | What a point gives |
| --- | --- | --- |
| LFO | [The LFOs](modulation.md) | The shape of an LFO. |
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
| `op.table`, `op.shape` | Gives an operator a wave cube. |
| `op.value key="pos"`, `"posY"`, `"posZ"` | Sets the point. |
| [`cube.wander`](ref/cmd-table.md#cube-wander) | Makes a slow path for an operator. |
| [`cube_as`, `play_on`, `mark`, `read`](ref/lib-cube.md) | Makes a cube and uses it. |
| [`path`, `slide_path`, `mirror_path`](ref/lib-cube-paths.md) | Makes and changes paths. |
| [`rhythm_read`](ref/lib-cube-rhythm.md) | Returns the steps at a place of the rhythm cube. |

## Notes

- A sound has room for four paths.
- A set of your own is in the song, and its file takes the set with it.

## Related topics

- [Sound](sound.md): operators, envelopes and algorithms.
- [Wave cubes](ref/ref-wavetables.md): the sets to choose from.
- [Models of instruments](models.md): NEURON, whose voices can read a cube.
- [The library cube](ref/lib-cube.md): every function for cubes.
- [Modulation](modulation.md): other ways to move a value.
