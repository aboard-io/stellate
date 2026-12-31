# Picture programs

<!-- language -->

## The screen and the layers

Use `video.track` to add layers from back to front. A clip plays for its length in
beats. For a moving drawing, use a scene slot as the source. The drawing fills
the layer. Change the layer’s size and position to leave space around it.

## Shapes that move

A scene is a drawing of a number of bars, with at most 16 shapes. The commands run in this order:

- `motion.new` makes an empty scene and selects it.
- `motion.add` adds a shape and selects the shape.
- `motion.at` moves to a time, and `motion.key` says where the shape is at that time.
- `video.clip` shows the scene on a layer.

STELLATE works out the places between two keys.

```spl
use "neon"
song.init
motion.new slot=0 bars=1 palette=[[1, 1, 1, 3], [2, 15, 4, 5], [3, 15, 11, 3]]
motion.bg value=1
disc(60, 100, 40, 40, 2)
pose(0, 60, 100, 100, 0)
pose(8, 260, 100, 160, 0)
pose(16, 60, 100, 100, 0)
caption("ROUND AND BACK", 160, 180, 12, 3)
motion.at value=0
video.track action="add" name="Drawing"
video.clip action="add" track=1 source="drawing:0" length=16
```

The disc goes to the right in half a bar, grows, and comes back.

- A time is in sixteenth notes from the start of the scene. A scene of one bar in 4/4 is 16 long.
- A palette is a list of colors. Each is the number of the color, 0 to 255, and then its red, green and blue from 0 to 15.
- `x` and `y` are the middle of a shape.
- A shape has at most 32 keys.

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
| [`box(x, y, w, h, color)`](ref/lib-neon.md#box) | Adds a rectangle. |
| [`disc(x, y, w, h, color)`](ref/lib-neon.md#disc) | Adds an ellipse. |
| [`paper(x, y, corners, color)`](ref/lib-neon.md#paper) | Adds a shape with corners of its own. |
| [`caption(words, x, y, size, color)`](ref/lib-neon.md#caption) | Adds words. |
| [`outline()`](ref/lib-neon.md#outline) | Draws the last shape as a line and not filled. |
| [`pose(time, x, y, size, turn)`](ref/lib-neon.md#pose) | Sets a place, a size in per cent and a turn in degrees at a time. |
| [`glide(time, x, y)`](ref/lib-neon.md#glide) | Sets only a place at a time. |
| [`turn(time, angle)`](ref/lib-neon.md#turn) | Sets only a turn at a time. |

### Following a path

`motion.path` gives the selected shape a line to follow at an even speed. `motion.set key="follow" value=1` turns the shape to face along the line.

```spl
song.init
motion.new slot=0 bars=1 palette=[[1, 1, 1, 3], [4, 15, 8, 4]]
motion.bg value=1
motion.add kind="POLY" count=4 x=97 y=37 width=24 height=24 colour=4
motion.path points=[[97,37],[223,37],[223,163],[97,163],[97,37]]
motion.set key="follow" value=1
video.track action="add" name="Drawing"
video.clip action="add" track=1 source="drawing:0" length=16
```

See *Four Corners*, *Pendulum Wave* and *Paper Iris*.

## Titles

Add a Words clip, then set its text, size and face. A Words stage adds a title to
the image already on the track. See [VideoLab](video.md#videolab).

## Change one clip

```spl
song.init
video.track action="add" name="Curtain"
video.clip action="add" track=1 source="photo:keyboard.png" length=8
video.stage action="add" track=1 kind="kaleidoscope"
video.set address="vid.lab.1.stage.3.sectors" value=5
video.set address="vid.lab.1.clip.2.fadeIn" value=2
```

The keyboard fades in over two beats. Set the sector count to three to see how
the symmetry changes. Read [Video commands](ref/cmd-video.md) for the other edits.
