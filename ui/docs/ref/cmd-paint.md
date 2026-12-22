# Paint commands

<!-- reference -->

Paint commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`paint.addFrame`](#paint-addframe) | A copy of this frame after it: the next page of the animation. |
| [`paint.air`](#paint-air) |  |
| [`paint.beats`](#paint-beats) | How many beats the picture lasts. FREE follows the video clock. |
| [`paint.bg`](#paint-bg) | The colour the other button draws in, and CLEAR fills with. |
| [`paint.brush`](#paint-brush) | A brush: round 1. |
| [`paint.brushColour`](#paint-brushcolour) | Every pixel of your brush but its background in the colour you draw in. |
| [`paint.brushDouble`](#paint-brushdouble) | Your brush twice as wide and twice as tall. |
| [`paint.brushFlipX`](#paint-brushflipx) | Flip your brush left to right. |
| [`paint.brushFlipY`](#paint-brushflipy) | Flip your brush upside down. |
| [`paint.brushHalve`](#paint-brushhalve) | Your brush half as wide and half as tall. |
| [`paint.brushHandle`](#paint-brushhandle) | Where you hold your brush: the middle, then each corner in turn. |
| [`paint.brushOutline`](#paint-brushoutline) | A line one pixel wide round your brush, in the colour you draw in. |
| [`paint.brushTurn`](#paint-brushturn) | Turn your brush a quarter turn clockwise. |
| [`paint.clear`](#paint-clear) | The frame filled with the background colour. |
| [`paint.colour`](#paint-colour) | One of the picture's 256 colours set to a 12-bit red, green and blue. |
| [`paint.copyColour`](#paint-copycolour) | The drawing colour copied into the background colour's place. |
| [`paint.cycleAdd`](#paint-cycleadd) | A new cycle over the colours from the background to the drawing colour. |
| [`paint.cycleDel`](#paint-cycledel) | Take the cycle shown out of the picture. |
| [`paint.cycleFrom`](#paint-cyclefrom) | The cycle shown set to run from the background to the drawing colour. |
| [`paint.cyclePreview`](#paint-cyclepreview) | The canvas turns the colours as the picture will play, while it is lit. |
| [`paint.cycleRange`](#paint-cyclerange) | Which of the picture's cycles the panel shows. |
| [`paint.cycleSet`](#paint-cycleset) | A setting of the cycle. |
| [`paint.delFrame`](#paint-delframe) | Take this frame out of the picture. |
| [`paint.exchange`](#paint-exchange) | Exchange the drawing and background colours (X). |
| [`paint.fg`](#paint-fg) | The colour you draw in. |
| [`paint.focus`](#paint-focus) | Hide the tools or bring them back (V). |
| [`paint.frame`](#paint-frame) | The frame of the picture shown and painted on. |
| [`paint.freeMask`](#paint-freemask) | Release all protected colours. |
| [`paint.grab`](#paint-grab) | The box from corner to corner picked up as your brush. |
| [`paint.guides`](#paint-guides) | Guides over the picture for the edges a TV crops. |
| [`paint.gun`](#paint-gun) | How much red the drawing colour has, 0 to 15. |
| [`paint.invertMask`](#paint-invertmask) | Swap protected and paintable colours. |
| [`paint.key`](#paint-key) | Colour 0, the key, shown as a checker where the picture under will show. |
| [`paint.magnify`](#paint-magnify) | Twice as big about the point pressed, and from 4X back to the whole picture. |
| [`paint.makeSafe`](#paint-makesafe) | Each colour too bright or too strong for TV pulled toward its own grey. |
| [`paint.mode`](#paint-mode) | The brush in the colour, in its own colours, or all of it. |
| [`paint.move.cyclic`](#paint-move-cyclic) | The last step one short of the end, so the frames loop without a seam. |
| [`paint.move.draw`](#paint-move-draw) | The brush drawn at every step of the fly, a frame a step from this one. |
| [`paint.move.dx`](#paint-move-dx) | How far the move goes across, in pixels. |
| [`paint.move.dy`](#paint-move-dy) | How far the move goes down, in pixels. |
| [`paint.move.dz`](#paint-move-dz) | How far the move goes into the picture. Below 0 it comes toward you. |
| [`paint.move.ease`](#paint-move-ease) | How the steps are spaced: evenly, slow away, slow to a stop, or both. |
| [`paint.move.eye`](#paint-move-eye) | How far the eye is from the picture. Nearer, the perspective is deeper. |
| [`paint.move.hold`](#paint-move-hold) | Frames after the last step with the brush at rest where it ends, its trail gone. |
| [`paint.move.place`](#paint-move-place) | HERE, where the move starts or lands, put at a press on the picture. |
| [`paint.move.play`](#paint-move-play) | The picture's frames flipped through at the beat length or video frame rate. |
| [`paint.move.preset`](#paint-move-preset) | A ready-made move to start from. |
| [`paint.move.ramp`](#paint-move-ramp) | A run of this many colours from the colour, a step each (0 is off). |
| [`paint.move.steps`](#paint-move-steps) | Steps in the move, a frame each (STILL puts them all in one). |
| [`paint.move.still`](#paint-move-still) | Every step drawn into this frame, a trail on a still picture. |
| [`paint.move.trails`](#paint-move-trails) | How many steps before each one are drawn with it (64 is every one). |
| [`paint.move.turnX`](#paint-move-turnx) | Degrees it turns about the across axis, its top tipping toward you. |
| [`paint.move.turnY`](#paint-move-turny) | Degrees it turns about the upright axis, its right side toward you. |
| [`paint.move.turnZ`](#paint-move-turnz) | Degrees it spins in its own plane, clockwise. |
| [`paint.move.way`](#paint-move-way) | From HERE along the move, or the move backwards to land at HERE. |
| [`paint.move.x`](#paint-move-x) | Where the move starts across the picture, or lands with TO HERE. |
| [`paint.move.y`](#paint-move-y) | Where the move starts down the picture, or lands with TO HERE. |
| [`paint.new`](#paint-new) | Make an independent painting for the sequence. |
| [`paint.onion`](#paint-onion) | Show the previous frame in blue and the next in pink, looping round. |
| [`paint.opt`](#paint-opt) | A setting of the tool. |
| [`paint.palette`](#paint-palette) | The palette a new picture has. |
| [`paint.pan`](#paint-pan) | Move the magnified view down. |
| [`paint.panel`](#paint-panel) | What the panel under the colours shows. |
| [`paint.photo.drop`](#paint-photo-drop) | The photo let go, the picture left as it is. |
| [`paint.photo.import`](#paint-photo-import) | A PNG or JPEG from a file, shown as the picture will have it. |
| [`paint.photo.keep`](#paint-photo-keep) | The photo as shown becomes this frame of the picture: one undo step. |
| [`paint.photo.set`](#paint-photo-set) | A setting of the photo. |
| [`paint.photo.take`](#paint-photo-take) | The frame shown taken up as the photo, to retouch and keep again. |
| [`paint.pick`](#paint-pick) | The colour under the pointer becomes the one you draw in. |
| [`paint.pickup`](#paint-pickup) | Drag over a shape to use it as a brush (B). |
| [`paint.protect`](#paint-protect) | Keep pixels of the selected colour as you paint, press again to release it. |
| [`paint.rampPreview`](#paint-ramppreview) | Preview a gradient. |
| [`paint.slot`](#paint-slot) | Choose a painting or a sprite slot. |
| [`paint.spread`](#paint-spread) | Fill the colours between the drawing colour and background with a gradient. |
| [`paint.step`](#paint-step) | Go forward one frame ([, ]). |
| [`paint.stroke`](#paint-stroke) | Draw on the picture with the tool. |
| [`paint.swap`](#paint-swap) | The two colours exchanged, and their pixels, so the picture looks the same. |
| [`paint.text.brush`](#paint-text-brush) | The words picked up as your brush, to draw with, turn, or fly in with MOVE. |
| [`paint.text.face`](#paint-text-face) | The face for the words, from the type ROM, the cartridge or the disk. |
| [`paint.text.outline`](#paint-text-outline) | A line this many pixels wide round the letters, in the background colour. |
| [`paint.text.shadow`](#paint-text-shadow) | A shadow this many pixels down and right, in the background colour. |
| [`paint.text.size`](#paint-text-size) | How tall the capitals are, in pixels. |
| [`paint.text.words`](#paint-text-words) | What TEXT sets: one line, 40 letters at most. |
| [`paint.tool`](#paint-tool) | Choose a tool. |
| [`paint.twitter`](#paint-twitter) | Mark the rows a line one pixel high would flicker on an interlaced TV. |
| [`paint.zoom`](#paint-zoom) | How much the picture is magnified. |

## paint.addFrame

```text
paint.addFrame
```

A copy of this frame after it: the next page of the animation.

See also: [`paint.air`](cmd-paint.md#paint-air), [`paint.beats`](cmd-paint.md#paint-beats).

## paint.air

```text
paint.air ch=WHOLE
```

Table: Arguments of paint.air

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.beats`](cmd-paint.md#paint-beats), [`paint.bg`](cmd-paint.md#paint-bg).

## paint.beats

```text
paint.beats value=WHOLE [slot=WHOLE]
```

How many beats the picture lasts. FREE follows the video clock.

Table: Arguments of paint.beats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |

See also: [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.air`](cmd-paint.md#paint-air), [`paint.bg`](cmd-paint.md#paint-bg), [`paint.brush`](cmd-paint.md#paint-brush).

## paint.bg

```text
paint.bg value=WHOLE
```

The colour the other button draws in, and CLEAR fills with.

Table: Arguments of paint.bg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.air`](cmd-paint.md#paint-air), [`paint.beats`](cmd-paint.md#paint-beats), [`paint.brush`](cmd-paint.md#paint-brush), [`paint.brushColour`](cmd-paint.md#paint-brushcolour).

## paint.brush

```text
paint.brush value=WHOLE
```

A brush: round 1.

Table: Arguments of paint.brush

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.beats`](cmd-paint.md#paint-beats), [`paint.bg`](cmd-paint.md#paint-bg), [`paint.brushColour`](cmd-paint.md#paint-brushcolour), [`paint.brushDouble`](cmd-paint.md#paint-brushdouble).

## paint.brushColour

```text
paint.brushColour
```

Every pixel of your brush but its background in the colour you draw in.

See also: [`paint.bg`](cmd-paint.md#paint-bg), [`paint.brush`](cmd-paint.md#paint-brush), [`paint.brushDouble`](cmd-paint.md#paint-brushdouble), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx).

## paint.brushDouble

```text
paint.brushDouble
```

Your brush twice as wide and twice as tall.

See also: [`paint.brush`](cmd-paint.md#paint-brush), [`paint.brushColour`](cmd-paint.md#paint-brushcolour), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy).

## paint.brushFlipX

```text
paint.brushFlipX
```

Flip your brush left to right.

See also: [`paint.brushColour`](cmd-paint.md#paint-brushcolour), [`paint.brushDouble`](cmd-paint.md#paint-brushdouble), [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy), [`paint.brushHalve`](cmd-paint.md#paint-brushhalve).

## paint.brushFlipY

```text
paint.brushFlipY
```

Flip your brush upside down.

See also: [`paint.brushDouble`](cmd-paint.md#paint-brushdouble), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.brushHalve`](cmd-paint.md#paint-brushhalve), [`paint.brushHandle`](cmd-paint.md#paint-brushhandle).

## paint.brushHalve

```text
paint.brushHalve
```

Your brush half as wide and half as tall.

See also: [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy), [`paint.brushHandle`](cmd-paint.md#paint-brushhandle), [`paint.brushOutline`](cmd-paint.md#paint-brushoutline).

## paint.brushHandle

```text
paint.brushHandle
```

Where you hold your brush: the middle, then each corner in turn.

See also: [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy), [`paint.brushHalve`](cmd-paint.md#paint-brushhalve), [`paint.brushOutline`](cmd-paint.md#paint-brushoutline), [`paint.brushTurn`](cmd-paint.md#paint-brushturn).

## paint.brushOutline

```text
paint.brushOutline
```

A line one pixel wide round your brush, in the colour you draw in.

See also: [`paint.brushHalve`](cmd-paint.md#paint-brushhalve), [`paint.brushHandle`](cmd-paint.md#paint-brushhandle), [`paint.brushTurn`](cmd-paint.md#paint-brushturn), [`paint.clear`](cmd-paint.md#paint-clear).

## paint.brushTurn

```text
paint.brushTurn
```

Turn your brush a quarter turn clockwise.

See also: [`paint.brushHandle`](cmd-paint.md#paint-brushhandle), [`paint.brushOutline`](cmd-paint.md#paint-brushoutline), [`paint.clear`](cmd-paint.md#paint-clear), [`paint.colour`](cmd-paint.md#paint-colour).

## paint.clear

```text
paint.clear
```

The frame filled with the background colour.

See also: [`paint.brushOutline`](cmd-paint.md#paint-brushoutline), [`paint.brushTurn`](cmd-paint.md#paint-brushturn), [`paint.colour`](cmd-paint.md#paint-colour), [`paint.copyColour`](cmd-paint.md#paint-copycolour).

## paint.colour

```text
paint.colour k=WHOLE value=WHOLE
```

One of the picture's 256 colours set to a 12-bit red, green and blue.

Table: Arguments of paint.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.brushTurn`](cmd-paint.md#paint-brushturn), [`paint.clear`](cmd-paint.md#paint-clear), [`paint.copyColour`](cmd-paint.md#paint-copycolour), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd).

## paint.copyColour

```text
paint.copyColour [from=WHOLE] [to=WHOLE]
```

The drawing colour copied into the background colour's place.

Table: Arguments of paint.copyColour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  |  |
| `to` | whole number | No |  |  |  |

See also: [`paint.clear`](cmd-paint.md#paint-clear), [`paint.colour`](cmd-paint.md#paint-colour), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleDel`](cmd-paint.md#paint-cycledel).

## paint.cycleAdd

```text
paint.cycleAdd
```

A new cycle over the colours from the background to the drawing colour.

See also: [`paint.colour`](cmd-paint.md#paint-colour), [`paint.copyColour`](cmd-paint.md#paint-copycolour), [`paint.cycleDel`](cmd-paint.md#paint-cycledel), [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom).

## paint.cycleDel

```text
paint.cycleDel [k=WHOLE]
```

Take the cycle shown out of the picture.

Table: Arguments of paint.cycleDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`paint.copyColour`](cmd-paint.md#paint-copycolour), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom), [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview).

## paint.cycleFrom

```text
paint.cycleFrom [k=WHOLE]
```

The cycle shown set to run from the background to the drawing colour.

Table: Arguments of paint.cycleFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleDel`](cmd-paint.md#paint-cycledel), [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview), [`paint.cycleRange`](cmd-paint.md#paint-cyclerange).

## paint.cyclePreview

```text
paint.cyclePreview
```

The canvas turns the colours as the picture will play, while it is lit.

See also: [`paint.cycleDel`](cmd-paint.md#paint-cycledel), [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom), [`paint.cycleRange`](cmd-paint.md#paint-cyclerange), [`paint.cycleSet`](cmd-paint.md#paint-cycleset).

## paint.cycleRange

```text
paint.cycleRange value=WHOLE
```

Which of the picture's cycles the panel shows.

Table: Arguments of paint.cycleRange

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom), [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview), [`paint.cycleSet`](cmd-paint.md#paint-cycleset), [`paint.delFrame`](cmd-paint.md#paint-delframe).

## paint.cycleSet

```text
paint.cycleSet [k=WHOLE] key=TEXT value=WHOLE
```

A setting of the cycle.

Table: Arguments of paint.cycleSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview), [`paint.cycleRange`](cmd-paint.md#paint-cyclerange), [`paint.delFrame`](cmd-paint.md#paint-delframe), [`paint.exchange`](cmd-paint.md#paint-exchange).

## paint.delFrame

```text
paint.delFrame
```

Take this frame out of the picture.

See also: [`paint.cycleRange`](cmd-paint.md#paint-cyclerange), [`paint.cycleSet`](cmd-paint.md#paint-cycleset), [`paint.exchange`](cmd-paint.md#paint-exchange), [`paint.fg`](cmd-paint.md#paint-fg).

## paint.exchange

```text
paint.exchange
```

Exchange the drawing and background colours (X).

See also: [`paint.cycleSet`](cmd-paint.md#paint-cycleset), [`paint.delFrame`](cmd-paint.md#paint-delframe), [`paint.fg`](cmd-paint.md#paint-fg), [`paint.focus`](cmd-paint.md#paint-focus).

## paint.fg

```text
paint.fg value=WHOLE
```

The colour you draw in.

Table: Arguments of paint.fg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.delFrame`](cmd-paint.md#paint-delframe), [`paint.exchange`](cmd-paint.md#paint-exchange), [`paint.focus`](cmd-paint.md#paint-focus), [`paint.frame`](cmd-paint.md#paint-frame).

## paint.focus

```text
paint.focus
```

Hide the tools or bring them back (V).

See also: [`paint.exchange`](cmd-paint.md#paint-exchange), [`paint.fg`](cmd-paint.md#paint-fg), [`paint.frame`](cmd-paint.md#paint-frame), [`paint.freeMask`](cmd-paint.md#paint-freemask).

## paint.frame

```text
paint.frame value=WHOLE
```

The frame of the picture shown and painted on.

Table: Arguments of paint.frame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.fg`](cmd-paint.md#paint-fg), [`paint.focus`](cmd-paint.md#paint-focus), [`paint.freeMask`](cmd-paint.md#paint-freemask), [`paint.grab`](cmd-paint.md#paint-grab).

## paint.freeMask

```text
paint.freeMask
```

Release all protected colours.

See also: [`paint.focus`](cmd-paint.md#paint-focus), [`paint.frame`](cmd-paint.md#paint-frame), [`paint.grab`](cmd-paint.md#paint-grab), [`paint.guides`](cmd-paint.md#paint-guides).

## paint.grab

```text
paint.grab pts=LIST
```

The box from corner to corner picked up as your brush.

Table: Arguments of paint.grab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`paint.frame`](cmd-paint.md#paint-frame), [`paint.freeMask`](cmd-paint.md#paint-freemask), [`paint.guides`](cmd-paint.md#paint-guides), [`paint.gun`](cmd-paint.md#paint-gun).

## paint.guides

```text
paint.guides value=WHOLE
```

Guides over the picture for the edges a TV crops.

Table: Arguments of paint.guides

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.freeMask`](cmd-paint.md#paint-freemask), [`paint.grab`](cmd-paint.md#paint-grab), [`paint.gun`](cmd-paint.md#paint-gun), [`paint.invertMask`](cmd-paint.md#paint-invertmask).

## paint.gun

```text
paint.gun gun=WHOLE value=WHOLE
```

How much red the drawing colour has, 0 to 15.

Table: Arguments of paint.gun

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `gun` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.guides`](cmd-paint.md#paint-guides), [`paint.invertMask`](cmd-paint.md#paint-invertmask), [`paint.key`](cmd-paint.md#paint-key).

## paint.invertMask

```text
paint.invertMask
```

Swap protected and paintable colours.

See also: [`paint.guides`](cmd-paint.md#paint-guides), [`paint.gun`](cmd-paint.md#paint-gun), [`paint.key`](cmd-paint.md#paint-key), [`paint.magnify`](cmd-paint.md#paint-magnify).

## paint.key

```text
paint.key
```

Colour 0, the key, shown as a checker where the picture under will show.

See also: [`paint.gun`](cmd-paint.md#paint-gun), [`paint.invertMask`](cmd-paint.md#paint-invertmask), [`paint.magnify`](cmd-paint.md#paint-magnify), [`paint.makeSafe`](cmd-paint.md#paint-makesafe).

## paint.magnify

```text
paint.magnify pts=LIST
```

Twice as big about the point pressed, and from 4X back to the whole picture.

Table: Arguments of paint.magnify

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`paint.invertMask`](cmd-paint.md#paint-invertmask), [`paint.key`](cmd-paint.md#paint-key), [`paint.makeSafe`](cmd-paint.md#paint-makesafe), [`paint.mode`](cmd-paint.md#paint-mode).

## paint.makeSafe

```text
paint.makeSafe
```

Each colour too bright or too strong for TV pulled toward its own grey.

See also: [`paint.key`](cmd-paint.md#paint-key), [`paint.magnify`](cmd-paint.md#paint-magnify), [`paint.mode`](cmd-paint.md#paint-mode), [`paint.move.cyclic`](cmd-paint.md#paint-move-cyclic).

## paint.mode

```text
paint.mode value=WHOLE
```

The brush in the colour, in its own colours, or all of it.

Table: Arguments of paint.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.magnify`](cmd-paint.md#paint-magnify), [`paint.makeSafe`](cmd-paint.md#paint-makesafe), [`paint.move.cyclic`](cmd-paint.md#paint-move-cyclic), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.move.cyclic

```text
paint.move.cyclic value=WHOLE
```

The last step one short of the end, so the frames loop without a seam.

Table: Arguments of paint.move.cyclic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.draw`](cmd-paint.md#paint-move-draw), [`paint.move.dx`](cmd-paint.md#paint-move-dx).

## paint.move.draw

```text
paint.move.draw
```

The brush drawn at every step of the fly, a frame a step from this one.

See also: [`paint.move.cyclic`](cmd-paint.md#paint-move-cyclic), [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dy`](cmd-paint.md#paint-move-dy).

## paint.move.dx

```text
paint.move.dx value=WHOLE
```

How far the move goes across, in pixels.

Table: Arguments of paint.move.dx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.cyclic`](cmd-paint.md#paint-move-cyclic), [`paint.move.draw`](cmd-paint.md#paint-move-draw), [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.dz`](cmd-paint.md#paint-move-dz).

## paint.move.dy

```text
paint.move.dy value=WHOLE
```

How far the move goes down, in pixels.

Table: Arguments of paint.move.dy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.draw`](cmd-paint.md#paint-move-draw), [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.ease`](cmd-paint.md#paint-move-ease).

## paint.move.dz

```text
paint.move.dz value=WHOLE
```

How far the move goes into the picture. Below 0 it comes toward you.

Table: Arguments of paint.move.dz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.ease`](cmd-paint.md#paint-move-ease), [`paint.move.eye`](cmd-paint.md#paint-move-eye).

## paint.move.ease

```text
paint.move.ease value=WHOLE
```

How the steps are spaced: evenly, slow away, slow to a stop, or both.

Table: Arguments of paint.move.ease

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.eye`](cmd-paint.md#paint-move-eye), [`paint.move.hold`](cmd-paint.md#paint-move-hold).

## paint.move.eye

```text
paint.move.eye value=WHOLE
```

How far the eye is from the picture. Nearer, the perspective is deeper.

Table: Arguments of paint.move.eye

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.ease`](cmd-paint.md#paint-move-ease), [`paint.move.hold`](cmd-paint.md#paint-move-hold), [`paint.move.place`](cmd-paint.md#paint-move-place).

## paint.move.hold

```text
paint.move.hold value=WHOLE
```

Frames after the last step with the brush at rest where it ends, its trail gone.

Table: Arguments of paint.move.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.ease`](cmd-paint.md#paint-move-ease), [`paint.move.eye`](cmd-paint.md#paint-move-eye), [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.play`](cmd-paint.md#paint-move-play).

## paint.move.place

```text
paint.move.place pts=LIST
```

HERE, where the move starts or lands, put at a press on the picture.

Table: Arguments of paint.move.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`paint.move.eye`](cmd-paint.md#paint-move-eye), [`paint.move.hold`](cmd-paint.md#paint-move-hold), [`paint.move.play`](cmd-paint.md#paint-move-play), [`paint.move.preset`](cmd-paint.md#paint-move-preset).

## paint.move.play

```text
paint.move.play
```

The picture's frames flipped through at the beat length or video frame rate.

See also: [`paint.move.hold`](cmd-paint.md#paint-move-hold), [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.preset`](cmd-paint.md#paint-move-preset), [`paint.move.ramp`](cmd-paint.md#paint-move-ramp).

## paint.move.preset

```text
paint.move.preset value=WHOLE
```

A ready-made move to start from.

Table: Arguments of paint.move.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.play`](cmd-paint.md#paint-move-play), [`paint.move.ramp`](cmd-paint.md#paint-move-ramp), [`paint.move.steps`](cmd-paint.md#paint-move-steps).

## paint.move.ramp

```text
paint.move.ramp value=WHOLE
```

A run of this many colours from the colour, a step each (0 is off).

Table: Arguments of paint.move.ramp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.play`](cmd-paint.md#paint-move-play), [`paint.move.preset`](cmd-paint.md#paint-move-preset), [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.still`](cmd-paint.md#paint-move-still).

## paint.move.steps

```text
paint.move.steps value=WHOLE
```

Steps in the move, a frame each (STILL puts them all in one).

Table: Arguments of paint.move.steps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.preset`](cmd-paint.md#paint-move-preset), [`paint.move.ramp`](cmd-paint.md#paint-move-ramp), [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.trails`](cmd-paint.md#paint-move-trails).

## paint.move.still

```text
paint.move.still value=WHOLE
```

Every step drawn into this frame, a trail on a still picture.

Table: Arguments of paint.move.still

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.ramp`](cmd-paint.md#paint-move-ramp), [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.turnX`](cmd-paint.md#paint-move-turnx).

## paint.move.trails

```text
paint.move.trails value=WHOLE
```

How many steps before each one are drawn with it (64 is every one).

Table: Arguments of paint.move.trails

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnY`](cmd-paint.md#paint-move-turny).

## paint.move.turnX

```text
paint.move.turnX value=WHOLE
```

Degrees it turns about the across axis, its top tipping toward you.

Table: Arguments of paint.move.turnX

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz).

## paint.move.turnY

```text
paint.move.turnY value=WHOLE
```

Degrees it turns about the upright axis, its right side toward you.

Table: Arguments of paint.move.turnY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.way`](cmd-paint.md#paint-move-way).

## paint.move.turnZ

```text
paint.move.turnZ value=WHOLE
```

Degrees it spins in its own plane, clockwise.

Table: Arguments of paint.move.turnZ

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.move.way`](cmd-paint.md#paint-move-way), [`paint.move.x`](cmd-paint.md#paint-move-x).

## paint.move.way

```text
paint.move.way value=WHOLE
```

From HERE along the move, or the move backwards to land at HERE.

Table: Arguments of paint.move.way

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.x`](cmd-paint.md#paint-move-x), [`paint.move.y`](cmd-paint.md#paint-move-y).

## paint.move.x

```text
paint.move.x value=WHOLE
```

Where the move starts across the picture, or lands with TO HERE.

Table: Arguments of paint.move.x

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.way`](cmd-paint.md#paint-move-way), [`paint.move.y`](cmd-paint.md#paint-move-y).

## paint.move.y

```text
paint.move.y value=WHOLE
```

Where the move starts down the picture, or lands with TO HERE.

Table: Arguments of paint.move.y

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.move.way`](cmd-paint.md#paint-move-way), [`paint.move.x`](cmd-paint.md#paint-move-x).

## paint.new

```text
paint.new [copy=WHOLE]
```

Make an independent painting for the sequence.

Table: Arguments of paint.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `copy` | whole number | No |  |  |  |

See also: [`paint.move.x`](cmd-paint.md#paint-move-x), [`paint.move.y`](cmd-paint.md#paint-move-y), [`paint.onion`](cmd-paint.md#paint-onion), [`paint.opt`](cmd-paint.md#paint-opt).

## paint.onion

```text
paint.onion
```

Show the previous frame in blue and the next in pink, looping round.

See also: [`paint.move.y`](cmd-paint.md#paint-move-y), [`paint.new`](cmd-paint.md#paint-new), [`paint.opt`](cmd-paint.md#paint-opt), [`paint.palette`](cmd-paint.md#paint-palette).

## paint.opt

```text
paint.opt key=TEXT value=WHOLE
```

A setting of the tool.

Table: Arguments of paint.opt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.new`](cmd-paint.md#paint-new), [`paint.onion`](cmd-paint.md#paint-onion), [`paint.palette`](cmd-paint.md#paint-palette), [`paint.pan`](cmd-paint.md#paint-pan).

## paint.palette

```text
paint.palette value=WHOLE
```

The palette a new picture has.

Table: Arguments of paint.palette

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.onion`](cmd-paint.md#paint-onion), [`paint.opt`](cmd-paint.md#paint-opt), [`paint.pan`](cmd-paint.md#paint-pan), [`paint.panel`](cmd-paint.md#paint-panel).

## paint.pan

```text
paint.pan dx=WHOLE dy=WHOLE
```

Move the magnified view down.

Table: Arguments of paint.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dx` | whole number | Yes |  |  |  |
| `dy` | whole number | Yes |  |  |  |

See also: [`paint.opt`](cmd-paint.md#paint-opt), [`paint.palette`](cmd-paint.md#paint-palette), [`paint.panel`](cmd-paint.md#paint-panel), [`paint.photo.drop`](cmd-paint.md#paint-photo-drop).

## paint.panel

```text
paint.panel key=TEXT
```

What the panel under the colours shows.

Table: Arguments of paint.panel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |

See also: [`paint.palette`](cmd-paint.md#paint-palette), [`paint.pan`](cmd-paint.md#paint-pan), [`paint.photo.drop`](cmd-paint.md#paint-photo-drop), [`paint.photo.import`](cmd-paint.md#paint-photo-import).

## paint.photo.drop

```text
paint.photo.drop
```

The photo let go, the picture left as it is.

See also: [`paint.photo.import`](cmd-paint.md#paint-photo-import), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep).

## paint.photo.import

```text
paint.photo.import
```

A PNG or JPEG from a file, shown as the picture will have it.

See also: [`paint.photo.drop`](cmd-paint.md#paint-photo-drop), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.set`](cmd-paint.md#paint-photo-set).

## paint.photo.keep

```text
paint.photo.keep
```

The photo as shown becomes this frame of the picture: one undo step.

See also: [`paint.photo.drop`](cmd-paint.md#paint-photo-drop), [`paint.photo.import`](cmd-paint.md#paint-photo-import), [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.take`](cmd-paint.md#paint-photo-take).

## paint.photo.set

```text
paint.photo.set key=TEXT value=WHOLE
```

A setting of the photo.

Table: Arguments of paint.photo.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.photo.import`](cmd-paint.md#paint-photo-import), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.take`](cmd-paint.md#paint-photo-take).

## paint.photo.take

```text
paint.photo.take
```

The frame shown taken up as the photo, to retouch and keep again.

See also: [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.set`](cmd-paint.md#paint-photo-set).

## paint.pick

```text
paint.pick pts=LIST
```

The colour under the pointer becomes the one you draw in.

Table: Arguments of paint.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.take`](cmd-paint.md#paint-photo-take), [`paint.pickup`](cmd-paint.md#paint-pickup), [`paint.protect`](cmd-paint.md#paint-protect).

## paint.pickup

```text
paint.pickup
```

Drag over a shape to use it as a brush (B).

See also: [`paint.photo.take`](cmd-paint.md#paint-photo-take), [`paint.pick`](cmd-paint.md#paint-pick), [`paint.protect`](cmd-paint.md#paint-protect), [`paint.rampPreview`](cmd-paint.md#paint-ramppreview).

## paint.protect

```text
paint.protect
```

Keep pixels of the selected colour as you paint, press again to release it.

See also: [`paint.pick`](cmd-paint.md#paint-pick), [`paint.pickup`](cmd-paint.md#paint-pickup), [`paint.rampPreview`](cmd-paint.md#paint-ramppreview), [`paint.slot`](cmd-paint.md#paint-slot).

## paint.rampPreview

```text
paint.rampPreview value=WHOLE
```

Preview a gradient.

Table: Arguments of paint.rampPreview

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.pickup`](cmd-paint.md#paint-pickup), [`paint.protect`](cmd-paint.md#paint-protect), [`paint.slot`](cmd-paint.md#paint-slot), [`paint.spread`](cmd-paint.md#paint-spread).

## paint.slot

```text
paint.slot value=WHOLE
```

Choose a painting or a sprite slot.

Table: Arguments of paint.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.protect`](cmd-paint.md#paint-protect), [`paint.rampPreview`](cmd-paint.md#paint-ramppreview), [`paint.spread`](cmd-paint.md#paint-spread), [`paint.step`](cmd-paint.md#paint-step).

## paint.spread

```text
paint.spread [from=WHOLE] [to=WHOLE] [cycle=WHOLE]
```

Fill the colours between the drawing colour and background with a gradient.

Table: Arguments of paint.spread

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  |  |
| `to` | whole number | No |  |  |  |
| `cycle` | whole number | No |  |  |  |

See also: [`paint.rampPreview`](cmd-paint.md#paint-ramppreview), [`paint.slot`](cmd-paint.md#paint-slot), [`paint.step`](cmd-paint.md#paint-step), [`paint.stroke`](cmd-paint.md#paint-stroke).

## paint.step

```text
paint.step d=WHOLE
```

Go forward one frame ([, ]).

Table: Arguments of paint.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`paint.slot`](cmd-paint.md#paint-slot), [`paint.spread`](cmd-paint.md#paint-spread), [`paint.stroke`](cmd-paint.md#paint-stroke), [`paint.swap`](cmd-paint.md#paint-swap).

## paint.stroke

```text
paint.stroke pts=LIST [tool=TEXT] [fg=WHOLE] [frame=WHOLE]
```

Draw on the picture with the tool.

Table: Arguments of paint.stroke

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |
| `tool` | string | No |  |  |  |
| `fg` | whole number | No |  |  |  |
| `frame` | whole number | No |  |  |  |

See also: [`paint.spread`](cmd-paint.md#paint-spread), [`paint.step`](cmd-paint.md#paint-step), [`paint.swap`](cmd-paint.md#paint-swap), [`paint.text.brush`](cmd-paint.md#paint-text-brush).

## paint.swap

```text
paint.swap [a=WHOLE] [b=WHOLE]
```

The two colours exchanged, and their pixels, so the picture looks the same.

Table: Arguments of paint.swap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `a` | whole number | No |  |  |  |
| `b` | whole number | No |  |  |  |

See also: [`paint.step`](cmd-paint.md#paint-step), [`paint.stroke`](cmd-paint.md#paint-stroke), [`paint.text.brush`](cmd-paint.md#paint-text-brush), [`paint.text.face`](cmd-paint.md#paint-text-face).

## paint.text.brush

```text
paint.text.brush
```

The words picked up as your brush, to draw with, turn, or fly in with MOVE.

See also: [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.outline`](cmd-paint.md#paint-text-outline).

## paint.text.face

```text
paint.text.face value=WHOLE
```

The face for the words, from the type ROM, the cartridge or the disk.

Table: Arguments of paint.text.face

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.text.brush`](cmd-paint.md#paint-text-brush), [`paint.text.outline`](cmd-paint.md#paint-text-outline), [`paint.text.shadow`](cmd-paint.md#paint-text-shadow).

## paint.text.outline

```text
paint.text.outline value=WHOLE
```

A line this many pixels wide round the letters, in the background colour.

Table: Arguments of paint.text.outline

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.text.brush`](cmd-paint.md#paint-text-brush), [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.shadow`](cmd-paint.md#paint-text-shadow), [`paint.text.size`](cmd-paint.md#paint-text-size).

## paint.text.shadow

```text
paint.text.shadow value=WHOLE
```

A shadow this many pixels down and right, in the background colour.

Table: Arguments of paint.text.shadow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.outline`](cmd-paint.md#paint-text-outline), [`paint.text.size`](cmd-paint.md#paint-text-size), [`paint.text.words`](cmd-paint.md#paint-text-words).

## paint.text.size

```text
paint.text.size value=WHOLE
```

How tall the capitals are, in pixels.

Table: Arguments of paint.text.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.text.outline`](cmd-paint.md#paint-text-outline), [`paint.text.shadow`](cmd-paint.md#paint-text-shadow), [`paint.text.words`](cmd-paint.md#paint-text-words).

## paint.text.words

```text
paint.text.words value=TEXT
```

What TEXT sets: one line, 40 letters at most.

Table: Arguments of paint.text.words

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`paint.text.shadow`](cmd-paint.md#paint-text-shadow), [`paint.text.size`](cmd-paint.md#paint-text-size).

## paint.tool

```text
paint.tool key=TEXT
```

Choose a tool.

Table: Arguments of paint.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |

See also: [`paint.text.size`](cmd-paint.md#paint-text-size), [`paint.text.words`](cmd-paint.md#paint-text-words), [`paint.twitter`](cmd-paint.md#paint-twitter), [`paint.zoom`](cmd-paint.md#paint-zoom).

## paint.twitter

```text
paint.twitter
```

Mark the rows a line one pixel high would flicker on an interlaced TV.

See also: [`paint.text.words`](cmd-paint.md#paint-text-words), [`paint.tool`](cmd-paint.md#paint-tool), [`paint.zoom`](cmd-paint.md#paint-zoom).

## paint.zoom

```text
paint.zoom value=WHOLE
```

How much the picture is magnified.

Table: Arguments of paint.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`paint.tool`](cmd-paint.md#paint-tool), [`paint.twitter`](cmd-paint.md#paint-twitter).
