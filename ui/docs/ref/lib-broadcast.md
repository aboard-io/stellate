# The broadcast library

<!-- reference -->

The broadcast library builds television titles on a motion scene: lettering, ribbons and slanted bands. Its moves are timed for a scene of four bars.

```text
use "broadcast"
```

It brings in [`neon`](lib-neon.md), and their functions work too.

Run `motion.new bars=4` before the first shape. A position is the centre of a shape on a stage of 320 by 200 pixels, and a colour is an entry of the palette, from 0 to 255. Time is counted in sixteenths of a bar, so the scene ends at 64.

Table: Functions of broadcast

| Function | What it does |
| --- | --- |
| [`lettering`](#lettering) | Adds a line of text in a chosen typeface. |
| [`headline`](#headline) | Adds a line of text in the slanted drawn typeface, ITALIC. |
| [`settle`](#settle) | Slides the selected shape in from one side, holds it at its place, and slides it out the same way at the end. |
| [`bands`](#bands) | Adds three slanted strokes side by side that slide in from the left and slide out again at the end of four bars. |
| [`ribbons`](#ribbons) | Adds the three strokes of `bands` in palette entries 5, 6 and 7. |
| [`strap`](#strap) | Adds a band with slanted ends, to stand behind a line of text. |
| [`fittedline`](#fittedline) | Adds a line of text in a chosen typeface that stays inside a width. |
| [`fittedheadline`](#fittedheadline) | Adds a line of text in the slanted drawn typeface, ITALIC, that stays inside a width. |

## lettering

```text
lettering(words, face, x, y, size, ink)
```

Adds a line of text in a chosen typeface.

Table: Parameters of lettering

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | string | The text, up to 24 letters. |
| `face` | string | The typeface, by its name, such as "NEWS", "TECHNO", "ROUND" or "SPORT". |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | whole number | The height of the letters in pixels, 1 to 400. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

Errors: `motion.add REFUSED` when the typeface has another name, or when there is no scene. Run `motion.new` first.

```spl alone
use "broadcast"
motion.new bars=4
lettering("LIVE", "NEWS", 160, 100, 24, 8)
say song.video.motion[0].shapes[0].text
```

```result
LIVE
```

See also: [`headline`](lib-broadcast.md#headline), [`fittedline`](lib-broadcast.md#fittedline), [`caption`](lib-neon.md#caption).

## headline

```text
headline(words, x, y, size, ink)
```

Adds a line of text in the slanted drawn typeface, ITALIC.

Table: Parameters of headline

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | string | The text, up to 24 letters. |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | whole number | The height of the letters in pixels, 1 to 400. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "broadcast"
motion.new bars=4
headline("CITY REPORT", 160, 100, 28, 8)
let shape = song.video.motion[0].shapes[0]
say shape.text + ", face " + shape.face
```

```result
CITY REPORT, face 2
```

See also: [`lettering`](lib-broadcast.md#lettering), [`fittedheadline`](lib-broadcast.md#fittedheadline).

## settle

```text
settle(x, y, travel, delay, length)
```

Slides the selected shape in from one side, holds it at its place, and slides it out the same way at the end. It arrives with an ease out and leaves with an ease in. The timing is for a scene of four bars.

Table: Parameters of settle

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position where the shape comes to rest, in pixels. |
| `y` | whole number | The vertical position, which stays the same, in pixels. |
| `travel` | whole number | How far from its place the shape starts, in pixels. A negative number starts it on the left. |
| `delay` | number | How long the shape waits before it moves, in sixteenths of a bar. It also leaves that much earlier. |
| `length` | number | How long each slide lasts, in sixteenths of a bar. |

```spl alone
use "broadcast"
motion.new bars=4
headline("NEWS 8", 160, 100, 30, 8)
settle(160, 100, -300, 2, 5)
for k in song.video.motion[0].shapes[0].keys
  say "" + k.t + ": " + k.x
end
```

```result
0: -140
2: -140
7: 160
57: 160
62: -140
64: -140
```

See also: [`glide`](lib-neon.md#glide), [`motion.ease`](cmd-motion.md#motion-ease).

## bands

```text
bands(x, y, size, speed, first)
```

Adds three slanted strokes side by side that slide in from the left and slide out again at the end of four bars. Each stroke moves one sixteenth after the one before it.

Table: Parameters of bands

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | number | The size in percent. 100 makes strokes 64 pixels high. |
| `speed` | number | How long the bands take to slide in and out, in sixteenths of a bar. |
| `first` | whole number | The colour of the first stroke. The next two take the two palette entries after it. |

```spl alone
use "broadcast"
motion.new bars=4
bands(160, 100, 80, 5, 5)
for shape in song.video.motion[0].shapes
  say shape.kind + " colour " + shape.col + ", " + len(shape.keys) + " keys"
end
```

```result
POLY colour 5, 4 keys
POLY colour 6, 4 keys
POLY colour 7, 4 keys
```

See also: [`ribbons`](lib-broadcast.md#ribbons), [`strap`](lib-broadcast.md#strap).

## ribbons

```text
ribbons(x, y, size, speed)
```

Adds the three strokes of `bands` in palette entries 5, 6 and 7.

Table: Parameters of ribbons

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | number | The size in percent. 100 makes strokes 64 pixels high. |
| `speed` | number | How long the bands take to slide in and out, in sixteenths of a bar. |

```spl alone
use "broadcast"
motion.new bars=4
ribbons(60, 109, 53, 5)
say len(song.video.motion[0].shapes)
```

```result
3
```

See also: [`bands`](lib-broadcast.md#bands), [`strap`](lib-broadcast.md#strap).

## strap

```text
strap(x, y, width, height, colour)
```

Adds a band with slanted ends, to stand behind a line of text. Each end leans to the right by half the height of the band.

Table: Parameters of strap

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `width` | whole number | The width in pixels. |
| `height` | whole number | The height in pixels. |
| `colour` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "broadcast"
motion.new bars=4
strap(160, 150, 240, 32, 3)
say song.video.motion[0].shapes[0].pts
```

```result
[[-104, 16], [-88, -16], [136, -16], [120, 16]]
```

See also: [`settle`](lib-broadcast.md#settle), [`paper`](lib-neon.md#paper).

## fittedline

```text
fittedline(words, face, x, y, size, width, ink)
```

Adds a line of text in a chosen typeface that stays inside a width. Text that is too wide is drawn smaller.

Table: Parameters of fittedline

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | string | The text, up to 24 letters. |
| `face` | string | The typeface, by its name, such as "NEWS", "TECHNO", "ROUND" or "SPORT". |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | whole number | The height of the letters in pixels, 1 to 400. |
| `width` | whole number | The width to stay inside, 1 to 320 pixels. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

Errors: `motion.add REFUSED` when the width is outside 1 to 320 or the typeface has another name.

```spl alone
use "broadcast"
motion.new bars=4
fittedline("EVENING REPORT", "NEWS", 160, 150, 15, 180, 8)
let shape = song.video.motion[0].shapes[0]
say shape.text + " in " + shape.fit + " pixels"
```

```result
EVENING REPORT in 180 pixels
```

See also: [`lettering`](lib-broadcast.md#lettering), [`fittedheadline`](lib-broadcast.md#fittedheadline).

## fittedheadline

```text
fittedheadline(words, x, y, size, width, ink)
```

Adds a line of text in the slanted drawn typeface, ITALIC, that stays inside a width. Text that is too wide is drawn smaller.

Table: Parameters of fittedheadline

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | string | The text, up to 24 letters. |
| `x` | whole number | The horizontal position of the centre, in pixels from the left edge. |
| `y` | whole number | The vertical position of the centre, in pixels from the top edge. |
| `size` | whole number | The height of the letters in pixels, 1 to 400. |
| `width` | whole number | The width to stay inside, 1 to 320 pixels. |
| `ink` | whole number | The colour, an entry of the palette from 0 to 255. |

```spl alone
use "broadcast"
motion.new bars=4
fittedheadline("NEWS AT TEN", 184, 110, 30, 188, 8)
let shape = song.video.motion[0].shapes[0]
say shape.text + " in " + shape.fit + " pixels"
```

```result
NEWS AT TEN in 188 pixels
```

See also: [`headline`](lib-broadcast.md#headline), [`fittedline`](lib-broadcast.md#fittedline).

## Related topics

- [Scenes, layers and transitions](../video.md)
- [Pictures that hear the music](../pictures.md)
