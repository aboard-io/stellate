# A sound with three directions

<!-- Sounds 3 -->

A wavetable is a row of waves you can slide along. A wave cube is a block of them. Every point inside is a different tone, and moving through it is how a sound comes alive.

## Drag through one

The strip under the cube is the wave at the point you are on. Drag inside the cube for X and Y, and drag the rail for Z.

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
preset.load for="patch" name="SOFT PAD" t=2
preset.load for="fx" slot=2 name="BIG HALL"
op.table k=0 value=35
op.value k=0 key="pos" value=here_now.x
op.value k=0 key="posY" value=here_now.y
op.value k=0 key="posZ" value=here_now.z
patch.value key="cut" value=112
phrase.put t=2 bar=1 bars=4 text="[c3,g3,eb4]@16 | [ab2,eb3,c4]@16 | [f2,c3,ab3]@16 | [g2,d3,b3]@16"
```

## Build your own

A cube is a function of three numbers from 0 to 1 that returns a wave. In this one X bends a sine into a saw, Y folds it back on itself, and Z rubs noise into it.

```spl
use "cube"
def growl(x, y, z)
  return layer(noise_wave(z * 0.3, 7), fold(blend("sine", "saw", x), y * 4))
end
```

`cube_as` works the function out on a grid and makes a table of it. `play_on` gives it to operator A of the track. A mark is a name for a place.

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

Here are the waves at two of those marks. First at rest, then with teeth.

```spl
read(c, "low")
```

```spl
read(c, "bite")
```

## A walk through it

A path is a list of places with times between them. `drive` ties the oscillator to it. The hook goes from low to bite in a quarter note, on to dirt in another, and takes a half note to come home. A second path is laid over it, mirrored and pushed to one side, so no two rounds are quite the same.

```spl
track.select t=2
let hook = path(["low", "1/4", "bite", "1/4", "dirt", "1/2", {loop: "low"}])
drive(c, hook + slide_path(mirror_path(hook, "y"), [20, 0, 0]))
```

## Not only waves

`cube` can also hold chords or rhythms: a harmony cube has the circle of fifths on one side, and a rhythm cube has density on another. A place in the rhythm cube always gives the same bar, and raising the density adds hits without moving the ones you had.

```spl
let dense = slider("dense", "Density", 0, 127, 50)
let odd = slider("odd", "Syncopation", 0, 127, 40)
```

```spl
song.init
song.name value="RHYTHM CUBE"
song.bpm value=100
drums(0, "KIT", "ELECTRO", 80, [0, 0, 10])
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
