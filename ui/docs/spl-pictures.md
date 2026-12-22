# Picture programs

<!-- language -->

A picture program is a script that draws on the video of a song. It uses one of two methods: shapes that move from place to place, or a formula that gives each pixel its colour. The picture runs from the clock of the song, thirty frames a second.

This chapter gives the rules, the nodes and the settings. [Pictures](pictures.md) shows the methods step by step, and [Video](video.md) covers the video row of the Studio.

## The screen and the layers

The picture is 320 pixels across and 200 down. A song in the wide format has 384 by 216. `x` counts from the left and `y` from the top.

A song has four video layers, which the commands call channels and count from 0. Channel 0 is in front. A layer shows a scene, a pixel picture, or a picture generator. [Video commands](ref/cmd-video.md) lists what can be set on a layer.

## Shapes that move

A scene is a drawing of a number of bars, with at most 16 shapes. The commands run in this order:

- `motion.new` makes an empty scene and selects it.
- `motion.add` adds a shape and selects the shape.
- `motion.at` moves to a time, and `motion.key` says where the shape is at that time.
- `motion.air` shows the scene on a layer.

STELLATE works out the places between two keys.

```spl
use "neon"
song.init
motion.new bars=1 palette=[[1, 1, 1, 3], [2, 15, 4, 5], [3, 15, 11, 3]]
motion.bg value=1
disc(60, 100, 40, 40, 2)
pose(0, 60, 100, 100, 0)
pose(8, 260, 100, 160, 0)
pose(16, 60, 100, 100, 0)
caption("ROUND AND BACK", 160, 180, 12, 3)
motion.at value=0
motion.air ch=0
```

The disc goes to the right in half a bar, grows, and comes back.

- A time is in sixteenth notes from the start of the scene. A scene of one bar in 4/4 is 16 long.
- A palette is a list of colours. Each is the number of the colour, 0 to 255, and then its red, green and blue from 0 to 15.
- `x` and `y` are the middle of a shape.
- A shape has at most 32 keys.
- With `key=true` on `motion.air`, colour 0 is clear and the layer behind shows through it.

Table: Shapes of motion.add

| Kind | Shape | Own settings |
| --- | --- | --- |
| `BOX` | A rectangle | `w`, `h` |
| `OVAL` | An ellipse | `w`, `h` |
| `LINE` | A line | `w` |
| `POLY` | A shape with 3 to 24 sides | `n`, or corners from [`motion.points`](ref/cmd-motion.md#motion-points) |
| `TEXT` | Words | `text`, `font`, `h`, `fit` |
| `SPRITE` | A picture from a clip | The clip, by `motion.set key="clip"` |

Table: Functions of the neon library

| Function | What it does |
| --- | --- |
| [`box(x, y, w, h, colour)`](ref/lib-neon.md#box) | Adds a rectangle. |
| [`disc(x, y, w, h, colour)`](ref/lib-neon.md#disc) | Adds an ellipse. |
| [`paper(x, y, corners, colour)`](ref/lib-neon.md#paper) | Adds a shape with corners of its own. |
| [`caption(words, x, y, size, colour)`](ref/lib-neon.md#caption) | Adds words. |
| [`outline()`](ref/lib-neon.md#outline) | Draws the last shape as a line and not filled. |
| [`pose(time, x, y, size, turn)`](ref/lib-neon.md#pose) | Sets a place, a size in per cent and a turn in degrees at a time. |
| [`glide(time, x, y)`](ref/lib-neon.md#glide) | Sets only a place at a time. |
| [`turn(time, angle)`](ref/lib-neon.md#turn) | Sets only a turn at a time. |

### Following a path

`motion.path` gives the selected shape a line to follow at an even speed. `motion.set key="follow" value=1` turns the shape to face along the line.

```spl
song.init
motion.new bars=1 palette=[[1, 1, 1, 3], [4, 15, 8, 4]]
motion.bg value=1
motion.add kind="POLY" n=4 x=97 y=37 w=24 h=24 col=4
motion.path pts=[[97,37],[223,37],[223,163],[97,163],[97,37]]
motion.set key="follow" value=1
motion.air ch=0
```

Read [Four corners](#/source/pictures/pulse), [Pendulum wave](#/source/pictures/pendulum) and [Paper iris](#/source/pictures/iris).

## Solid shapes

`solid.add` adds a shape with depth to a scene. The kinds are `CUBE`, `BALL`, `TUBE`, `CONE`, `RING`, `LATHE`, `LETTER`, `TEAPOT` and `CHART`.

```spl
song.init
motion.new bars=2 palette=[[1, 1, 1, 3], [2, 8, 8, 14]]
motion.bg value=1
solid.add kind="CUBE" x=160 y=100 w=120 col=168
solid.spin turns=1
solid.cam key="pitch" value=18
motion.air ch=0
```

- [`solid.spin`](ref/cmd-sound.md#solid-spin) turns the shape that was added last a whole number of times in the scene.
- [`solid.cam`](ref/cmd-sound.md#solid-cam) moves the eye. `pitch` looks down and `eye` is the distance.
- [`solid.light`](ref/cmd-sound.md#solid-light) moves two lights, and [`solid.amb`](ref/cmd-sound.md#solid-amb) sets the light that comes from everywhere.

Read [Spinning solid](#/source/pictures/solid) and [Growing chart](#/source/pictures/chart).

## Titles

`vid.title` makes a scene of words.

```spl
song.init
vid.title text="EVENING/EDITION" font="NEWS" look="NEON" speed=64 knobs=[1, 0, 0, 0, 0, 0]
```

A slash starts a second line. The knobs are the motion, the size, the typing speed, the colour, the position and the entrance. Motion 1 stands still and 2 rolls. Size 0 fits the words to the screen. [The broadcast library](ref/lib-broadcast.md) makes titles with an entrance, a wait and an exit. Read [Lower third](#/source/pictures/tv-lower-third) and [Evening news](#/source/pictures/tv-news).

## A formula for each pixel

`design.pixel` makes a program that runs for every pixel of every frame. `design.tool value=1` chooses the tool first. The program is a list of nodes.

```spl
song.init
design.tool value=1
design.pixel name="CHECKS" palette="MIAMI" nodes=[
  ["x", "X", 30, 20],
  ["y", "Y", 30, 80],
  ["both", "XOR", 150, 50, {"a": "x", "b": "y"}],
  ["t", "TIME", 30, 150],
  ["go", "ADD", 270, 90, {"a": "both", "b": "t"}],
  ["out", "OUT", 390, 90, {"v": "go"}]
]
vid.sel ch=0
design.use
```

- A node is a list: its name, its kind, its place on the board across and down, and a map of settings.
- In the settings, a number is that number, and a string is the name of another node.
- A program has one `OUT` node. The number that reaches it is a colour from 0 to 255. Higher numbers start again from 0.
- All sums are in whole numbers.
- A node cannot depend on itself.
- `vid.sel` selects a layer and `design.use` puts the picture on it.

`palette` is `FIRE`, `ICE`, `ACID`, `MONO`, `SUNSET`, `RAINBOW`, `MIAMI` or `EARTH`. Without it, the seed of the layer decides the colours. With `black=true`, colour 0 is black.

### The nodes

[Picture program nodes](ref/words-pixel.md) gives each node a section with its ranges.

Table: Nodes that read the picture and the layer

| Node | Value |
| --- | --- |
| `X`, `Y` | The place of the pixel. |
| `WIDTH`, `HEIGHT` | The size of the picture. |
| `TIME` | The frames since the start, 30 for each second. |
| `NOTE` | The last note on the layer. −1 before the first. |
| `SPEED` | The speed of the layer. 64 is normal. |
| `SEED` | The seed of the layer. |
| `SETTING {"k": 0}` | One of the eight knobs of the layer, 0 to 255. |
| `ROLL {"limit": 256, "draw": 1}` | A number below `limit`, from the seed. It is the same for every pixel. |
| `READ` | The colour at `x`, `y` of the picture that is there already. |
| `BOX2` | The mean colour of four pixels at `x`, `y`. Connect it directly to `OUT`. |

Table: Nodes that calculate

| Node | Value |
| --- | --- |
| `NUMBER {"v": 4}` | A fixed number. |
| `ADD`, `SUB`, `MULT` | The sum, difference or product of `a` and `b`. |
| `DIV` | `a` divided by `b` without the fraction. 0 when `b` is 0. |
| `MOD` | The rest after dividing `a` by `b`. `b` is 256 when left out. |
| `SCALE` | `a` times `b`, divided by 256. |
| `MIN`, `MAX`, `AVG` | The smaller, the larger or the mean of `a` and `b`. |
| `ABS` | `a` without its sign. |
| `LESS` | 1 when `a` is below `b`, and 0 otherwise. |
| `PICK` | `a` when `if` is not 0, and `b` when it is 0. |
| `AND`, `OR`, `XOR` | The bits of `a` and `b` combined. |
| `SHIFT {"n": -1}` | `a` halved for each step of `n` below 0, or doubled for each step above. |
| `SIN` | A wave from −127 to 127. A `phase` of 256 is one turn. |
| `DIST` | The distance to a point that is `dx` across and `dy` down. |
| `ANGLE` | The direction of that point, 0 to 255 clockwise from the top. |
| `RAMP` | 0 up to `start`, then a slope of `span` that climbs to `rise` and stays there. |
| `HASH`, `HASHLOW` | Noise from 0 to 255. The same `a` and `b` give the same number. |
| `HASHMOD {"limit": 10}` | Noise below `limit`. |

`WIPE` and `FIT` are for [wipes](#a-wipe).

A node that depends on neither `X` nor `Y` is worked out once a frame. A node that depends on one of them is worked out once a row or a column. The other nodes run for every pixel and cost the most.

Read [Rings](#/source/pictures/rings), [Munching squares](#/source/pictures/munching-squares) and [Lava](#/source/pictures/lava).

## Changing the picture that is there

A program with `READ` or `BOX2` changes the picture of the layer and does not draw a new one. This one shows the left half again on the right, reversed.

```spl
song.init
vid.gen ch=0 value=4
vid.fader ch=0 value=255
design.tool value=1
design.pixel name="FOLD" nodes=[
  ["x", "X", 30, 20],
  ["w", "WIDTH", 30, 70],
  ["half", "SHIFT", 150, 70, {"n": -1, "a": "w"}],
  ["leftside", "LESS", 270, 20, {"a": "x", "b": "half"}],
  ["back", "SUB", 150, 130, {"a": "w", "b": "x"}],
  ["back1", "SUB", 270, 130, {"a": "back", "b": 1}],
  ["from", "PICK", 390, 60, {"if": "leftside", "a": "x", "b": "back1"}],
  ["y", "Y", 390, 160],
  ["there", "READ", 510, 80, {"x": "from", "y": "y"}],
  ["out", "OUT", 630, 80, {"v": "there"}]
]
vid.sel ch=0
design.use
```

Read [Monitor wall](#/source/pictures/monitor-wall), [Over the shoulder](#/source/pictures/shoulder) and [Key shadow](#/source/pictures/key-shadow).

## A wipe

A wipe is a change from one picture to another. A wipe program gives each pixel a number: the pixels with 0 change first and those with 255 change last. Choose the tool with `design.tool value=4`, and write `wipe=true`.

```spl
song.init
design.tool value=4
design.pixel name="ACROSS" wipe=true nodes=[
  ["x", "X", 30, 20],
  ["w", "WIDTH", 30, 80],
  ["far", "MULT", 150, 20, {"a": "x", "b": 255}],
  ["when", "DIV", 270, 20, {"a": "far", "b": "w"}],
  ["out", "OUT", 390, 20, {"v": "when"}]
]
vid.sel ch=0
design.use
```

- A wipe is worked out once. It cannot use `TIME`, `NOTE`, `SPEED`, `SEED`, `SETTING`, `ROLL`, `READ` or `BOX2`.
- `FIT` stretches the numbers over the whole range of 0 to 255. Connect it directly to `OUT`.
- `WIPE {"wipe": 11}` gives the numbers of a wipe that STELLATE has.

Read [Chevron wipe](#/source/pictures/wipe-chevron).

## Controls on a picture

A scene of shapes takes its controls from the `controls` library, in a list named `panel`: see [Controls on a picture](panels.md#controls-on-a-picture).

A pixel picture has eight knobs, which `SETTING` reads. `design.control` gives one of them a label, a unit and a start from 0 to 255. Write it after the program.

```spl
use "widgets"
let dense = knob("dense", "Density", 1, 40, 12)
```

```spl
song.init
design.tool value=1
design.pixel name="RINGS" palette="ICE" nodes=[
  ["x", "X", 30, 20],
  ["y", "Y", 30, 80],
  ["dx", "SUB", 120, 20, {"a": "x", "b": 160}],
  ["dy", "SUB", 120, 80, {"a": "y", "b": 100}],
  ["d", "DIST", 210, 50, {"dx": "dx", "dy": "dy"}],
  ["many", "SETTING", 210, 130, {"k": 0}],
  ["m", "MULT", 300, 50, {"a": "d", "b": "many"}],
  ["out", "OUT", 390, 50, {"v": "m"}]
]
design.control k=0 start=12 label="Density" tip="How many rings there are."
vid.sel ch=0
design.use
vid.knob ch=0 j=0 value=dense.value
```

[`vid.knob`](ref/cmd-video.md#vid-knob) turns the knob of a layer from a script.

## Backdrops

A backdrop is a picture generator with its settings chosen. [`vid.place`](ref/cmd-video.md#vid-place) puts one on a layer from a bar on, and lists the names.

```spl
song.init
vid.place ch=1 bar=0 backdrop="SUNSET DRIVE"
vid.place ch=1 bar=4 generator=0
```

The first line saves the backdrop among the scenes of the song and shows it from the first bar. The second line shows the same scene again from bar 5. Channels and bars count from 0.

## Change one clip

`vid.mangle` changes how one appearance of a scene plays. The scene stays as it is. `k` is the number of the cue. Without it, the selected clip changes.

```spl
song.init
vid.place ch=0 bar=0 backdrop="SUNSET DRIVE"
vid.mangle k=0 reset=1 reverse=1 rate=200 repeat=4 mirror=1
say here.clip
```

Table: Settings of vid.mangle

| Setting | Range | Start | What it sets |
| --- | --- | --- | --- |
| `rate` | 25 to 400 | 100 | The speed in per cent. |
| `offset` | 0 to 255 | 0 | Where the clip starts, in sixteenth notes. |
| `repeat` | 0 to 256 | 0 | The length that repeats, in sixteenth notes. 0 is the whole clip. |
| `reverse` | 0 or 1 | 0 | Plays backwards. |
| `alternate` | 0 or 1 | 0 | Changes direction each time round. |
| `hold` | 0 or 1 | 0 | Stops on the last picture. |
| `stride` | −256 to 256 | 0 | Moves the start of the loop each time round, in sixteenth notes. |
| `mirror` | 0 or 1 | 0 | Changes left and right over. |
| `flip` | 0 or 1 | 0 | Changes them over each time round. |
| `crop` | 100 to 400 | 100 | Moves closer, in per cent. |
| `cycle` | 0 to 64 | 0 | Moves the colours round the palette on each beat. |
| `bypass` | 0 or 1 | 0 | Shows the clip without the changes. |
| `reset` | 1 |  | Starts again from the original clip. |

A setting that is left out keeps its value. A setting outside its range stops the script with a message. The ready-made changes are scripts of a few lines: read [Backspin](#/source/clip-mangles/14-backspin).

## Limits

Table: Limits of a picture

| Part | Most |
| --- | --- |
| Shapes in a scene | 16 |
| Keys of a shape | 32 |
| Characters of a TEXT shape | 24 |
| Bars of a scene | 16 |
| Instructions of a pixel program | 64 |
| Values held at once in a pixel program | 15 |

## Errors

A shape needs a scene.

```text wrong
song.init
motion.add kind="BOX"
```

```result
Line 2: motion.add REFUSED: NO SCENE HERE YET. NEW SCENE MAKES ONE
```

The second part of a node has to be one of the kinds.

```text wrong
design.tool value=1
design.pixel name="A" nodes=[["x", "WOB", 0, 0], ["out", "OUT", 9, 9, {"v": "x"}]]
```

```result
Line 2: design.pixel REFUSED: UNKNOWN PIXEL NODE AT X.
```

A wipe has no time.

```text wrong
design.tool value=4
design.pixel name="A" wipe=true nodes=[["x", "TIME", 0, 0], ["out", "OUT", 9, 9, {"v": "x"}]]
```

```result
Line 2: design.pixel REFUSED: A WIPE IS DRAWN ONCE: IT READS NO TIME
```

Two nodes cannot wait for each other.

```text wrong
design.tool value=1
design.pixel name="A" nodes=[["x", "ADD", 0, 0, {"a": "y"}], ["y", "ADD", 0, 0, {"a": "x"}], ["out", "OUT", 9, 9, {"v": "x"}]]
```

```result
Line 2: design.pixel REFUSED: A LOOP: A PIXEL CANNOT READ WHAT IT BECOMES
```

## Related topics

- [Pictures](pictures.md): the same methods as tasks.
- [Picture program nodes](ref/words-pixel.md): every node with its ranges.
- [Motion commands](ref/cmd-motion.md): every command for scenes.
- [Video commands](ref/cmd-video.md): layers, cues, clips and titles.
- [Panels and controls](panels.md): controls that a script makes.
