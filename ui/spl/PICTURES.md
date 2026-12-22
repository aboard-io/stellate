# Drawing pictures in SPL

The machine has a video chip. It draws 320 by 200 pixels in 256 colours, thirty times a second, in time with the song. SPL can draw on it in two ways: with shapes that move, or with arithmetic worked out for every pixel.

[Pictures that hear the music](../docs/pictures.md) shows both as a page you can play, at `#/docs/pictures`. The shipped pictures are in [pictures](pictures), and the Studio lists them under LIBRARY, VIDEO SCENES. How scenes sit on the timeline is in [Scenes and loss](../../docs/SCENES-AND-LOSS.md).

- [Shapes that move](#shapes-that-move)
- [Solid shapes](#solid-shapes)
- [Titles](#titles)
- [Arithmetic for each pixel](#arithmetic-for-each-pixel)
- [Controls on a picture](#controls-on-a-picture)
- [Change what is under it](#change-what-is-under-it)
- [A wipe of your own](#a-wipe-of-your-own)
- [Backdrops](#backdrops)
- [Change one clip](#change-one-clip)

## Shapes that move

`motion.new` makes a scene some bars long. Add shapes, then say where one is at which sixteenth. The machine works out what is between.

```spl
use "neon"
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

- A palette row is a colour's number, then its red, green and blue from 0 to 15. Colour 0 is clear.
- `x` and `y` are a shape's centre. The screen is 320 across and 200 down.
- `pose(when, x, y, size %, turn)` comes from the [neon](libraries/neon.spl) library, with `box`, `disc`, `caption` and `paper`. Underneath are `motion.at` and `motion.key`.
- `motion.air ch=0` puts the scene on video channel 1. Channel 1 is in front.
- With `key=true` on `motion.air`, whatever is behind shows through colour 0.

A shape can follow a path, at an even pace along it:

```spl
motion.new bars=1 palette=[[1, 1, 1, 3], [4, 15, 8, 4]]
motion.bg value=1
motion.add kind="POLY" n=4 x=97 y=37 w=24 h=24 col=4
motion.path pts=[[97,37],[223,37],[223,163],[97,163],[97,37]]
motion.set key="follow" value=1
motion.air ch=0
```

`motion.add` takes a `kind` of `BOX`, `OVAL`, `POLY` or `TEXT`. A scene holds 16 shapes.

Read [Four corners](pictures/pulse.spl), [Pendulum wave](pictures/pendulum.spl) and [Pacific 88](pictures/80-coast.spl).

## Solid shapes

`solid` adds shapes with depth, lights and a camera to the same scene.

```spl
motion.new bars=2 palette=[[1, 1, 1, 3], [2, 8, 8, 14]]
motion.bg value=1
solid.add kind="CUBE"
solid.spin turns=1
solid.cam key="pitch" value=18
motion.air ch=0
```

Read [Spinning solid](pictures/solid.spl) and [Growing chart](pictures/chart.spl), then `node tools/spl.js --commands solid.` for the rest.

## Titles

```spl
vid.title text="EVENING/EDITION" font="NEWS" look="NEON" speed=64 knobs=[1, 0, 0, 0, 0, 0]
```

A slash starts a second line. The six knobs are motion, size, typing speed, colour, position and entrance. Motion 1 stands still and 2 rolls. Size 0 fits the words to the screen.

The [broadcast](libraries/broadcast.spl) library times a title's entrance, wait and exit: see [Lower third](pictures/tv-lower-third.spl) and [Evening news](pictures/tv-news.spl).

## Arithmetic for each pixel

`design.pixel` is a small program the chip runs for every pixel of every frame. It is written as nodes, each a name, what it does, where it sits on the board, and what goes into it.

```spl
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

In a node's settings a name takes another node's answer and a number is itself. What reaches `OUT` is a colour's number from 0 to 255. `design.use` puts the picture on the channel `vid.sel` chose.

| Node | Gives |
| --- | --- |
| `X` `Y` `WIDTH` `HEIGHT` | Where the pixel is, and how big the picture is |
| `TIME` | Frames since the start, 30 a second |
| `NOTE` | The channel's last note, or -1 |
| `SPEED` `SEED` | The channel's own. A speed of 64 is normal |
| `SETTING` `{"k": 0}` | One of the channel's eight knobs, 0 to 255 |
| `NUMBER` `{"v": 4}` | A number |
| `ADD` `SUB` `MULT` `DIV` `MOD` `MIN` `MAX` `AVG` | Sums on `a` and `b`, in whole numbers |
| `SCALE` | `a` times `b` over 256 |
| `ABS` | `a` without its sign |
| `LESS` | 1 when `a` is below `b`, or 0 |
| `PICK` | `a` when `if` is not 0, or `b` |
| `AND` `OR` `XOR` | The bits of `a` and `b` combined |
| `SHIFT` `{"n": -1}` | `a` halved for each step below 0, doubled for each above |
| `SIN` | A wave, -127 to 127, with 256 to a turn |
| `DIST` `ANGLE` | How far `dx`, `dy` is, and which way, 0 to 255 clockwise from up |
| `RAMP` | A slope from `start`, `span` long, that climbs by `rise` and stays |
| `HASH` `HASHLOW` `HASHMOD` | Noise that is the same for the same `a` and `b` |
| `ROLL` | A number drawn from the channel's seed |
| `READ` `BOX2` | The colour under it at `x`, `y`. `BOX2` blends four, for a half-size picture |
| `WIPE` `FIT` | For [wipes](#a-wipe-of-your-own) |

A program may be 64 instructions long. The palettes are `FIRE` `ICE` `ACID` `MONO` `SUNSET` `RAINBOW` `MIAMI` `EARTH`, or leave it out for colours from the channel's seed. With `black=true`, colour 0 is always black.

What depends on neither X nor Y is worked out once a frame, and what depends on one of them once a row or column, so it costs almost nothing. Every pixel pays for the rest.

Read [Rings](pictures/rings.spl), [Munching squares](pictures/munching-squares.spl), [Lava](pictures/lava.spl) and [Through the tube](pictures/tunnel.spl).

## Controls on a picture

For a scene of shapes, take the controls from the [controls](libraries/controls.spl) library and list them in `panel` in the order you want.

```spl
use "controls"
let size = slider("size", "Diameter", 8, 160, 80)
let panel = [size]
motion.new bars=1
motion.add kind="OVAL" x=160 y=100 w=size.value h=size.value col=6
motion.air ch=0
```

| Control | Takes |
| --- | --- |
| `slider` | A key, a label, the lowest, the highest and where it starts |
| `choice` | A key, a label, a list of names and which it starts on |
| `steps` | A key, a label and a list of 0s and 1s |
| `field` | A key, a label, the longest text and what it starts with |

A picture has six rows. A bank of steps takes two.

For a pixel program, give a `SETTING` node a line after the graph:

```spl part
design.control k=0 start=12 label="Density" unit="%" tip="Raise the density to pack more rings into the same space."
```

`start` is the byte it starts at, 0 to 255. `group`, `low`, `high`, `unit` and `scale` (`"steps"` or `"switch"`) say how it is shown. They change nothing in the picture.

## Change what is under it

A pixel program with `READ` or `BOX2` in it changes the channel's picture in place of drawing one. This one folds the left half over the right.

```spl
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

Read [Monitor wall](pictures/monitor-wall.spl), [Over the shoulder](pictures/shoulder.spl) and [Key shadow](pictures/key-shadow.spl).

## A wipe of your own

A wipe is a pixel program that gives each pixel a number. The pixels with 0 change first and those with 255 last. Use `design.tool value=4` and `wipe=true`.

```spl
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

It cannot read the picture, the time, the note or the knobs. `FIT` just before `OUT` stretches whatever you have to fill 0 to 255. Read [Chevron wipe](pictures/wipe-chevron.spl).

The wipes in the machine's own list are JSON files in [ui/wipes](../wipes). [How to add one](CONTRIBUTING.md#data-beside-the-scripts).

## Backdrops

A backdrop is one of the chip's own moving pictures with its settings chosen. The names come from [ui/backdrops](../backdrops).

```spl
vid.place ch=1 bar=0 backdrop="SUNSET DRIVE"
vid.place ch=1 bar=4 generator=0
```

The first line saves the picture as a scene and puts it on channel 2 at the first bar. The second shows the same scene again at bar 5. Channels and bars count from 0.

## Change one clip

`vid.mangle` changes how one appearance of a scene plays. The scene itself, and its other appearances, stay as they are. It works on the clip you have picked, or on cue `k`.

```spl
vid.place ch=0 bar=0 backdrop="SUNSET DRIVE"
vid.mangle k=0 reset=1 reverse=1 rate=200 repeat=4 mirror=1
say here.clip
```

| Setting | Does |
| --- | --- |
| `rate` | Speed in percent, 25 to 400 |
| `offset` | Where it starts, in sixteenths, 0 to 255 |
| `repeat` | How much of it to go round, in sixteenths, 0 to 256. 0 is all of it |
| `reverse`, `alternate` | Plays backwards, or changes direction each time round |
| `hold` | Stops on the last picture |
| `stride` | Moves the loop's start this many sixteenths each time round, -256 to 256 |
| `mirror`, `flip` | Swaps left and right, or swaps them each time round |
| `crop` | Closer, in percent, 100 to 400 |
| `cycle` | Colours moved round the palette each beat, 0 to 64 |
| `bypass` | 1 to see it unchanged |
| `reset` | 1 to start again from the original |

What you leave out stays as it was. [clip-mangles](clip-mangles) holds the ready-made ones: [Backspin](clip-mangles/14-backspin.spl) is five lines.
