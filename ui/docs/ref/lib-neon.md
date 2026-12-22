# The neon library

<!-- reference -->

The neon library draws and moves flat shapes on a motion scene in short calls. Each function runs one or two `motion` commands on the scene that is open.

```text
use "neon"
```

The stage is 320 pixels wide and 200 pixels high. A position is the centre of a shape, with `x` from the left edge and `y` from the top. A colour is an entry of the palette, from 0 to 255.

A new shape has one key, at time 0. Time is counted in sixteenths of a bar: bar 2 starts at 16, and a scene of four bars ends at 64. A time past the end of the scene is moved to its end. `motion.new` makes a scene, and must run before the first shape. The functions that set keys act on the selected shape, and a new shape becomes the selected one.

Table: Functions of neon

| Function | What it does |
| --- | --- |
| [`box`](#box) | Adds a rectangle to the open scene. |
| [`disc`](#disc) | Adds an oval to the open scene. |
| [`caption`](#caption) | Adds a line of text to the open scene. |
| [`paper`](#paper) | Adds a filled polygon to the open scene, as if cut from paper. |
| [`outline`](#outline) | Changes the selected box, disc or polygon from a filled shape to its outline. |
| [`pose`](#pose) | Sets a key of the selected shape at a time: its position, size and rotation. |
| [`glide`](#glide) | Sets a key of the selected shape at a time, with a new position. |
| [`turn`](#turn) | Sets a key of the selected shape at a time, with a new rotation. |

## box

```text
box(x, y, w, h, ink)
```

Adds a rectangle to the open scene.

Table: Parameters of box

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `w` | whole number | The width in pixels, 1 to 640. |
| `h` | whole number | The height in pixels, 1 to 400. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

Errors: `motion.add REFUSED` when there is no scene, or when the scene holds 16 shapes. Run `motion.new` first.

```spl alone
use "neon"
motion.new
box(160, 100, 120, 60, 7)
let shape = song.video.motion[0].shapes[0]
say shape.kind + " " + shape.w + " x " + shape.h
```

```result
BOX 120 x 60
```

See also: [`disc`](lib-neon.md#disc), [`outline`](lib-neon.md#outline), [`motion.add`](cmd-motion.md#motion-add).

## disc

```text
disc(x, y, w, h, ink)
```

Adds an oval to the open scene. A disc has the same width and height.

Table: Parameters of disc

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `w` | whole number | The width in pixels, 1 to 640. |
| `h` | whole number | The height in pixels, 1 to 400. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "neon"
motion.new
disc(160, 90, 80, 80, 6)
let shape = song.video.motion[0].shapes[0]
say shape.kind + " " + shape.w + " x " + shape.h
```

```result
OVAL 80 x 80
```

See also: [`box`](lib-neon.md#box), [`outline`](lib-neon.md#outline), [`motion.add`](cmd-motion.md#motion-add).

## caption

```text
caption(words, x, y, size, ink)
```

Adds a line of text to the open scene.

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | string | The text, up to 24 letters. The rest is left off. |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | whole number | The height of the letters in pixels, 1 to 400. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "neon"
motion.new
caption("TONIGHT", 160, 100, 30, 8)
let shape = song.video.motion[0].shapes[0]
say shape.text + " " + shape.h
```

```result
TONIGHT 30
```

See also: [`headline`](lib-broadcast.md#headline), [`fittedline`](lib-broadcast.md#fittedline), [`motion.text`](cmd-motion.md#motion-text).

## paper

```text
paper(x, y, corners, ink)
```

Adds a filled polygon to the open scene, as if cut from paper.

Table: Parameters of paper

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `corners` | list | The corners in order round the shape, each `[x, y]` in pixels from the centre. 3 to 64 corners. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "neon"
motion.new
paper(160, 100, [[0, -40], [40, 30], [-40, 30]], 5)
say song.video.motion[0].shapes[0].pts
```

```result
[[0, -40], [40, 30], [-40, 30]]
```

See also: [`box`](lib-neon.md#box), [`strap`](lib-broadcast.md#strap), [`motion.points`](cmd-motion.md#motion-points).

## outline

```text
outline()
```

Changes the selected box, disc or polygon from a filled shape to its outline.

Errors: `motion.set REFUSED` when no shape is selected, or when the selected shape is text.

```spl alone
use "neon"
motion.new
box(160, 100, 120, 60, 7)
outline()
say song.video.motion[0].shapes[0].fill
```

```result
0
```

See also: [`motion.set`](cmd-motion.md#motion-set).

## pose

```text
pose(t, x, y, scale, angle)
```

Sets a key of the selected shape at a time: its position, size and rotation. Between two keys the shape moves from one to the other.

Table: Parameters of pose

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The time of the key, in sixteenths of a bar from the start of the scene. |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `scale` | number | The size in percent, 1 to 800. 100 is the actual size. |
| `angle` | number | The rotation, in degrees clockwise. |

```spl alone
use "neon"
motion.new
disc(40, 100, 30, 30, 6)
pose(32, 280, 60, 150, 90)
for k in song.video.motion[0].shapes[0].keys
  say "" + k.t + ": " + k.x + ", " + k.y + ", " + k.s + "%"
end
```

```result
0: 40, 100, 100%
32: 280, 60, 150%
```

See also: [`glide`](lib-neon.md#glide), [`turn`](lib-neon.md#turn), [`motion.key`](cmd-motion.md#motion-key), [`motion.ease`](cmd-motion.md#motion-ease).

## glide

```text
glide(t, x, y)
```

Sets a key of the selected shape at a time, with a new position. Its size and rotation stay as they are at that time.

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The time of the key, in sixteenths of a bar from the start of the scene. |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |

```spl alone
use "neon"
motion.new
box(-60, 100, 100, 40, 7)
glide(16, 160, 100)
for k in song.video.motion[0].shapes[0].keys
  say "" + k.t + ": " + k.x
end
```

```result
0: -60
16: 160
```

See also: [`pose`](lib-neon.md#pose), [`turn`](lib-neon.md#turn), [`settle`](lib-broadcast.md#settle).

## turn

```text
turn(t, angle)
```

Sets a key of the selected shape at a time, with a new rotation. Its position and size stay as they are at that time.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The time of the key, in sixteenths of a bar from the start of the scene. |
| `angle` | number | The rotation, in degrees clockwise. |

```spl alone
use "neon"
motion.new bars=4
box(160, 100, 80, 80, 7)
turn(64, 360)
for k in song.video.motion[0].shapes[0].keys
  say "" + k.t + ": " + k.r + " degrees"
end
```

```result
0: 0 degrees
64: 360 degrees
```

See also: [`pose`](lib-neon.md#pose), [`glide`](lib-neon.md#glide), [`motion.key`](cmd-motion.md#motion-key).

## Related topics

- [Scenes, layers and transitions](../video.md)
- [Pictures that hear the music](../pictures.md)
