# Paint commands

<!-- reference -->

The `paint` commands draw the pictures that the video layers show. A picture is 320 by 200 pixels in 256 colors, and it can hold up to 64 frames for an animation.

The commands work on the picture in the selected slot, on the frame that is shown, with the selected tool and colors. There are eight shared slots, counted from 0, and `paint.new` makes more paintings after them. Points are lists of x and y in pixels from the top left corner, so `[160, 100]` is the middle. Color 0 is the key: on a layer whose blend is KEY, the layer below shows through it. A few commands need the paint page to be open, which `go.vid` and then `vid.view value=8` do. The first picture of a song stores its whole video at once, and an example then shows `song.video: added a map`.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`paint.addFrame`](#paint-addframe) | Adds a copy of the shown frame after it, and shows the copy. |
| [`paint.air`](#paint-air) | Shows the picture on a video layer all the time, as the picture the layer plays when no cue changes it. |
| [`paint.beats`](#paint-beats) | Sets how long the picture takes to play all of its frames. |
| [`paint.bg`](#paint-bg) | Sets the background color. |
| [`paint.brush`](#paint-brush) | Chooses the brush that the tools draw with. |
| [`paint.brushColour`](#paint-brushcolour) | Turns every pixel of the picked-up brush to the drawing color, except its background. |
| [`paint.brushDouble`](#paint-brushdouble) | Makes the picked-up brush twice as wide and twice as tall. |
| [`paint.brushFlipX`](#paint-brushflipx) | Mirrors the picked-up brush from left to right. |
| [`paint.brushFlipY`](#paint-brushflipy) | Turns the picked-up brush upside down as a mirror does. |
| [`paint.brushHalve`](#paint-brushhalve) | Makes the picked-up brush half as wide and half as tall. |
| [`paint.brushHandle`](#paint-brushhandle) | Moves the point by which the pointer holds the brush. |
| [`paint.brushOutline`](#paint-brushoutline) | Adds a line one pixel wide around the picked-up brush, in the drawing color. |
| [`paint.brushTurn`](#paint-brushturn) | Turns the picked-up brush a quarter turn clockwise. |
| [`paint.clear`](#paint-clear) | Fills the shown frame with the background color. |
| [`paint.colour`](#paint-colour) | Sets one color of the picture's palette. |
| [`paint.copyColour`](#paint-copycolour) | Copies the red, green and blue of one color to another place of the palette. |
| [`paint.cycleAdd`](#paint-cycleadd) | Adds a color cycle: a run of colors that move along by one place again and again, so that still pixels seem to flow. |
| [`paint.cycleDel`](#paint-cycledel) | Removes a color cycle from the picture. |
| [`paint.cycleFrom`](#paint-cyclefrom) | Moves a color cycle to the run between the background color and the drawing color. |
| [`paint.cyclePreview`](#paint-cyclepreview) | Runs the color cycles on the paint page while the song is stopped, or stops them. |
| [`paint.cycleRange`](#paint-cyclerange) | Chooses which color cycle the cycle panel shows. |
| [`paint.cycleSet`](#paint-cycleset) | Changes one setting of a color cycle. |
| [`paint.delFrame`](#paint-delframe) | Deletes the shown frame from the picture. |
| [`paint.exchange`](#paint-exchange) | Exchanges the drawing color and the background color. |
| [`paint.fg`](#paint-fg) | Sets the color that the tools draw in. |
| [`paint.focus`](#paint-focus) | Hides the tools on the paint page so that the picture fills it, or brings the tools back. |
| [`paint.frame`](#paint-frame) | Chooses the frame of the picture that is shown and painted on. |
| [`paint.freeMask`](#paint-freemask) | Releases every protected color, so that painting can change any pixel. |
| [`paint.grab`](#paint-grab) | Copies a box of the picture and makes it the brush. |
| [`paint.guides`](#paint-guides) | Shows guide lines over the picture for the edges that a television hides. |
| [`paint.gun`](#paint-gun) | Sets how much red, green or blue the drawing color has. |
| [`paint.invertMask`](#paint-invertmask) | Protects the colors that were free, and frees the colors that were protected. |
| [`paint.key`](#paint-key) | Shows color 0 as a checker pattern on the paint page, to mark where the layer below shows through, or shows it as black again. |
| [`paint.magnify`](#paint-magnify) | Shows the picture twice as large around a point. |
| [`paint.makeSafe`](#paint-makesafe) | Moves each color that is too bright or too strong for television toward gray until it is legal. |
| [`paint.mode`](#paint-mode) | Sets how a picked-up brush puts its pixels on the picture. |
| [`paint.move.cyclic`](#paint-move-cyclic) | Sets whether the flight stops one step before its end, so that the frames repeat without a pause. |
| [`paint.move.draw`](#paint-move-draw) | Draws the flight of the brush into the picture. |
| [`paint.move.dx`](#paint-move-dx) | Sets how far the brush flies across the picture. |
| [`paint.move.dy`](#paint-move-dy) | Sets how far the brush flies down the picture. |
| [`paint.move.dz`](#paint-move-dz) | Sets how far the brush flies away into the picture, where it looks smaller. |
| [`paint.move.ease`](#paint-move-ease) | Sets how the steps of the flight are spaced. |
| [`paint.move.eye`](#paint-move-eye) | Sets how far the viewer is from the picture. |
| [`paint.move.hold`](#paint-move-hold) | Sets how many frames the brush rests where it lands, with its trail gone. |
| [`paint.move.place`](#paint-move-place) | Sets the place where the flight starts or lands, both x and y at once. |
| [`paint.move.play`](#paint-move-play) | Plays the frames of the picture on the paint page, or stops them. |
| [`paint.move.preset`](#paint-move-preset) | Sets every number of the flight to a ready-made move. |
| [`paint.move.ramp`](#paint-move-ramp) | Draws the steps of the flight in a run of colors that begins at the drawing color. |
| [`paint.move.steps`](#paint-move-steps) | Sets how many times the brush is drawn along the flight. |
| [`paint.move.still`](#paint-move-still) | Sets whether all steps of the flight are drawn into the shown frame, as a trail on a still picture. |
| [`paint.move.trails`](#paint-move-trails) | Sets how many earlier steps are drawn again behind the brush in each frame. |
| [`paint.move.turnX`](#paint-move-turnx) | Sets how far the brush tumbles during the flight, its top edge coming toward the viewer. |
| [`paint.move.turnY`](#paint-move-turny) | Sets how far the brush turns like a door during the flight, its right edge coming toward the viewer. |
| [`paint.move.turnZ`](#paint-move-turnz) | Sets how far the brush spins like a wheel during the flight, clockwise. |
| [`paint.move.way`](#paint-move-way) | Sets whether the brush leaves from the chosen place or lands on it. |
| [`paint.move.x`](#paint-move-x) | Sets the horizontal place where the flight of the brush starts, or where it lands when `paint.move.way` is 1. |
| [`paint.move.y`](#paint-move-y) | Sets the vertical place where the flight of the brush starts, or where it lands when `paint.move.way` is 1. |
| [`paint.new`](#paint-new) | Makes a painting of its own beside the eight shared slots, and selects it. |
| [`paint.onion`](#paint-onion) | Shows the frame before in blue and the next frame in pink under the frame being painted, or stops showing them. |
| [`paint.opt`](#paint-opt) | Changes one setting of the selected tool. |
| [`paint.palette`](#paint-palette) | Replaces the whole palette of the picture with a ready-made one. |
| [`paint.pan`](#paint-pan) | Moves the enlarged view over the picture. |
| [`paint.panel`](#paint-panel) | Chooses the panel that the paint page shows under the colors. |
| [`paint.photo.drop`](#paint-photo-drop) | Lets the photo go and leaves the picture as it was. |
| [`paint.photo.import`](#paint-photo-import) | Asks for a PNG or JPEG file and shows it as the picture could look in 256 colors. |
| [`paint.photo.keep`](#paint-photo-keep) | Puts the photo, as it is shown, into the frame of the picture. |
| [`paint.photo.set`](#paint-photo-set) | Changes one setting of how the photo is made into a picture. |
| [`paint.photo.take`](#paint-photo-take) | Takes the shown frame as the photo, so that the photo settings can change it. |
| [`paint.pick`](#paint-pick) | Takes the drawing color from a pixel of the picture. |
| [`paint.pickup`](#paint-pickup) | Selects the tool that picks up part of the picture as a brush. |
| [`paint.protect`](#paint-protect) | Protects every pixel that has the drawing color, so that painting cannot change it. |
| [`paint.rampPreview`](#paint-ramppreview) | Shows on the paint page how a gradient between the drawing color and the background color looks, before `paint.spread` makes it. |
| [`paint.slot`](#paint-slot) | Chooses the picture that the other `paint` commands work on. |
| [`paint.spread`](#paint-spread) | Fills the palette places between two colors with an even gradient from one to the other. |
| [`paint.step`](#paint-step) | Shows the next frame or the one before. |
| [`paint.stroke`](#paint-stroke) | Draws on the shown frame with a tool, as a drag of the mouse does. |
| [`paint.swap`](#paint-swap) | Exchanges two places of the palette, and the pixels that use them. |
| [`paint.text.brush`](#paint-text-brush) | Picks the words up as the brush, to draw with, to turn or to fly in. |
| [`paint.text.face`](#paint-text-face) | Chooses the typeface of the words. |
| [`paint.text.outline`](#paint-text-outline) | Draws a line around the letters in the background color. |
| [`paint.text.shadow`](#paint-text-shadow) | Draws a shadow below and to the right of the letters in the background color. |
| [`paint.text.size`](#paint-text-size) | Sets the height of the words. |
| [`paint.text.words`](#paint-text-words) | Sets the words that the TEXT tool draws and that `paint.text.brush` picks up. |
| [`paint.tool`](#paint-tool) | Chooses the tool that draws. |
| [`paint.twitter`](#paint-twitter) | Marks the rows where a line one pixel high flickers on an interlaced television, or removes the marks. |
| [`paint.zoom`](#paint-zoom) | Sets how large the paint page shows the picture. |

## paint.addFrame

```text
paint.addFrame
```

Adds a copy of the shown frame after it, and shows the copy. Changing each copy a little makes an animation.

Needs: a picture with fewer than 64 frames, and room in the clip memory.

```spl alone
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
```

```result
song.video.clips[0].n: was 1, now 2
song.video.clips[0].fd length: was 1, now 2
```

See also: [`paint.frame`](cmd-paint.md#paint-frame), [`paint.delFrame`](cmd-paint.md#paint-delframe), [`paint.beats`](cmd-paint.md#paint-beats), [`paint.onion`](cmd-paint.md#paint-onion).

## paint.air

```text
paint.air ch=WHOLE
```

Shows the picture on a video layer all the time, as the picture the layer plays when no cue changes it.

Table: Arguments of paint.air

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The video layer, counted from 0. There are four. |

Needs: a picture in the selected slot. Changes: the layer's generator becomes CLIP, its slot becomes the selected slot, and its fader goes to 255.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [260, 140]] tool="SOLIDOVAL" fg=2
paint.air ch=2
```

```result
song.video.channels[2].gen: was "CYCLE", now "CLIP"
song.video.channels[2].fader: was 0, now 255
```

See also: [`vid.clip`](cmd-video.md#vid-clip), [`vid.place`](cmd-video.md#vid-place), [`motion.air`](cmd-motion.md#motion-air).

## paint.beats

```text
paint.beats value=WHOLE [slot=WHOLE]
```

Sets how long the picture takes to play all of its frames.

Table: Arguments of paint.beats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 16 |  | The length in beats. 0 is FREE: the frames follow the video speed and not the song. |
| `slot` | whole number | No |  |  | The slot of the picture, counted from 0. Left out, the selected slot. |

Needs: a picture in the slot.

```spl alone
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
paint.beats value=2
```

```result
song.video.clips[0].beats: added 2
```

See also: [`paint.addFrame`](cmd-paint.md#paint-addframe), [`vid.fps`](cmd-video.md#vid-fps).

## paint.bg

```text
paint.bg value=WHOLE
```

Sets the background color. The other mouse button draws in it, and `paint.clear` fills with it.

Table: Arguments of paint.bg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 255 |  | The color. It starts at 0, the key. |

```spl alone
paint.bg value=3
```

The song does not change.

See also: [`paint.fg`](cmd-paint.md#paint-fg), [`paint.clear`](cmd-paint.md#paint-clear), [`paint.exchange`](cmd-paint.md#paint-exchange).

## paint.brush

```text
paint.brush value=WHOLE
```

Chooses the brush that the tools draw with.

Table: Arguments of paint.brush

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 to 5 are round, 1, 2, 3, 5, 7 and 9 pixels wide. 6 to 9 are square, 2, 4, 6 and 8 pixels wide. -1 is the brush that was picked up. |

Errors: -1 is refused when no brush has been picked up.

```spl alone
paint.brush value=4
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.mode`](cmd-paint.md#paint-mode), [`paint.tool`](cmd-paint.md#paint-tool).

## paint.brushColour

```text
paint.brushColour
```

Turns every pixel of the picked-up brush to the drawing color, except its background.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.fg value=6
paint.brushColour
```

The song does not change.

See also: [`paint.mode`](cmd-paint.md#paint-mode), [`paint.brushOutline`](cmd-paint.md#paint-brushoutline).

## paint.brushDouble

```text
paint.brushDouble
```

Makes the picked-up brush twice as wide and twice as tall.

Needs: a picked-up brush that stays within 320 pixels when it is doubled.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushDouble
```

The song does not change.

See also: [`paint.brushHalve`](cmd-paint.md#paint-brushhalve), [`paint.grab`](cmd-paint.md#paint-grab).

## paint.brushFlipX

```text
paint.brushFlipX
```

Mirrors the picked-up brush from left to right.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushFlipX
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy), [`paint.brushTurn`](cmd-paint.md#paint-brushturn).

## paint.brushFlipY

```text
paint.brushFlipY
```

Turns the picked-up brush upside down as a mirror does.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushFlipY
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.brushTurn`](cmd-paint.md#paint-brushturn).

## paint.brushHalve

```text
paint.brushHalve
```

Makes the picked-up brush half as wide and half as tall.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushHalve
```

The song does not change.

See also: [`paint.brushDouble`](cmd-paint.md#paint-brushdouble), [`paint.grab`](cmd-paint.md#paint-grab).

## paint.brushHandle

```text
paint.brushHandle
```

Moves the point by which the pointer holds the brush. It starts in the middle, and each use goes to the next corner and then back to the middle.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushHandle
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab).

## paint.brushOutline

```text
paint.brushOutline
```

Adds a line one pixel wide around the picked-up brush, in the drawing color.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.fg value=2
paint.brushOutline
```

The song does not change.

See also: [`paint.brushColour`](cmd-paint.md#paint-brushcolour), [`paint.text.outline`](cmd-paint.md#paint-text-outline).

## paint.brushTurn

```text
paint.brushTurn
```

Turns the picked-up brush a quarter turn clockwise.

Needs: a picked-up brush.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[40, 30], [70, 50]] tool="DRAW" fg=1
paint.grab pts=[[40, 30], [71, 53]]
paint.brushTurn
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz).

## paint.clear

```text
paint.clear
```

Fills the shown frame with the background color. Pixels in a protected color stay as they are.

> **Note:** In an empty slot it makes a new picture with one plain frame.

```spl alone
paint.slot value=0
paint.bg value=4
paint.clear
```

```result
song.video: added a map
```

See also: [`paint.bg`](cmd-paint.md#paint-bg), [`paint.protect`](cmd-paint.md#paint-protect).

## paint.colour

```text
paint.colour k=WHOLE value=WHOLE
```

Sets one color of the picture's palette. Every pixel in that color changes with it.

Table: Arguments of paint.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 255 |  | The place in the palette. |
| `value` | whole number | Yes | 0 to 4095 |  | Red times 256, plus green times 16, plus blue, each from 0 to 15. |

```spl alone
paint.slot value=0
paint.colour k=6 value=15 * 256 + 8 * 16 + 2
```

```result
song.video: added a map
```

See also: [`paint.gun`](cmd-paint.md#paint-gun), [`paint.spread`](cmd-paint.md#paint-spread), [`paint.palette`](cmd-paint.md#paint-palette).

## paint.copyColour

```text
paint.copyColour [from=WHOLE] [to=WHOLE]
```

Copies the red, green and blue of one color to another place of the palette.

Table: Arguments of paint.copyColour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No | 0 to 255 |  | The color to copy. Left out, the drawing color. |
| `to` | whole number | No | 0 to 255 |  | The place that takes the copy. Left out, the background color. |

Errors: Refused when both are the same place.

```spl alone
paint.slot value=0
paint.copyColour from=1 to=20
```

```result
song.video: added a map
```

See also: [`paint.swap`](cmd-paint.md#paint-swap), [`paint.colour`](cmd-paint.md#paint-colour).

## paint.cycleAdd

```text
paint.cycleAdd
```

Adds a color cycle: a run of colors that move along by one place again and again, so that still pixels seem to flow. It runs between the background color and the drawing color, eight steps a second.

Needs: a picture with fewer than four cycles.

> **Note:** When both colors are the same, the cycle takes 16 colors.

```spl alone
paint.slot value=0
paint.bg value=32
paint.fg value=47
paint.cycleAdd
```

```result
song.video: added a map
```

See also: [`paint.cycleSet`](cmd-paint.md#paint-cycleset), [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom), [`paint.cycleDel`](cmd-paint.md#paint-cycledel), [`paint.spread`](cmd-paint.md#paint-spread).

## paint.cycleDel

```text
paint.cycleDel [k=WHOLE]
```

Removes a color cycle from the picture. The colors stay where they are.

Table: Arguments of paint.cycleDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The color cycle, counted from 0. Left out, the one the panel shows. |

Needs: a picture with a color cycle.

```spl alone
paint.slot value=0
paint.cycleAdd
paint.cycleDel k=0
```

```result
song.video.clips[0].cycle length: was 1, now 0
```

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd).

## paint.cycleFrom

```text
paint.cycleFrom [k=WHOLE]
```

Moves a color cycle to the run between the background color and the drawing color.

Table: Arguments of paint.cycleFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The color cycle, counted from 0. Left out, the one the panel shows. |

Needs: a picture with a color cycle, and two different colors.

```spl alone
paint.slot value=0
paint.cycleAdd
paint.bg value=64
paint.fg value=79
paint.cycleFrom k=0
```

The song does not change.

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleSet`](cmd-paint.md#paint-cycleset).

## paint.cyclePreview

```text
paint.cyclePreview
```

Runs the color cycles on the paint page while the song is stopped, or stops them.

```spl alone
paint.slot value=0
paint.cyclePreview
```

The song does not change.

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.move.play`](cmd-paint.md#paint-move-play).

## paint.cycleRange

```text
paint.cycleRange value=WHOLE
```

Chooses which color cycle the cycle panel shows. The other cycle commands use it when `k` is left out.

Table: Arguments of paint.cycleRange

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The cycle, counted from 0. |

Needs: a picture with a color cycle.

```spl alone
paint.slot value=0
paint.cycleAdd
paint.cycleRange value=0
```

The song does not change.

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleSet`](cmd-paint.md#paint-cycleset).

## paint.cycleSet

```text
paint.cycleSet [k=WHOLE] key=TEXT value=WHOLE
```

Changes one setting of a color cycle.

Table: Arguments of paint.cycleSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The color cycle, counted from 0. Left out, the one the panel shows. |
| `key` | string | Yes |  |  | "lo" the first color, "hi" the last color, "rate" the speed, "beat" what the speed counts, "rev" the direction or "on". |
| `value` | whole number | Yes |  |  | "lo", "hi" and "rate" run from 0 to 255. "beat" is 0 for steps a second or 1 for steps a beat. "rev" is 0 for up or 1 for down. "on" is 0 or 1. |

Needs: a picture with a color cycle.

```spl alone
paint.slot value=0
paint.cycleAdd
paint.cycleSet k=0 key="rate" value=4
```

```result
song.video.clips[0].cycle[0].rate: was 8, now 4
```

See also: [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview).

## paint.delFrame

```text
paint.delFrame
```

Deletes the shown frame from the picture.

Needs: a picture with two frames or more.

```spl alone
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
paint.delFrame
```

```result
song.video.clips[0].n: was 2, now 1
song.video.clips[0].fd length: was 2, now 1
```

See also: [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.clear`](cmd-paint.md#paint-clear).

## paint.exchange

```text
paint.exchange
```

Exchanges the drawing color and the background color.

Needs: the paint page.

```spl alone
go.vid
vid.view value=8
paint.fg value=5
paint.exchange
```

The song does not change.

See also: [`paint.fg`](cmd-paint.md#paint-fg), [`paint.bg`](cmd-paint.md#paint-bg), [`paint.swap`](cmd-paint.md#paint-swap).

## paint.fg

```text
paint.fg value=WHOLE
```

Sets the color that the tools draw in.

Table: Arguments of paint.fg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 255 |  | The color. It starts at 1, which is white. |

```spl alone
paint.fg value=6
```

The song does not change.

See also: [`paint.bg`](cmd-paint.md#paint-bg), [`paint.pick`](cmd-paint.md#paint-pick), [`paint.colour`](cmd-paint.md#paint-colour).

## paint.focus

```text
paint.focus
```

Hides the tools on the paint page so that the picture fills it, or brings the tools back.

Needs: the paint page.

```spl alone
go.vid
vid.view value=8
paint.focus
```

The song does not change.

See also: [`paint.zoom`](cmd-paint.md#paint-zoom), [`paint.panel`](cmd-paint.md#paint-panel).

## paint.frame

```text
paint.frame value=WHOLE
```

Chooses the frame of the picture that is shown and painted on.

Table: Arguments of paint.frame

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The frame, counted from 0. |

Needs: a picture with two frames or more.

Errors: A number past the last frame is taken as the last frame.

```spl alone
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
paint.frame value=0
```

The song does not change.

See also: [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.step`](cmd-paint.md#paint-step).

## paint.freeMask

```text
paint.freeMask
```

Releases every protected color, so that painting can change any pixel.

```spl alone
paint.fg value=1
paint.protect
paint.freeMask
```

The song does not change.

See also: [`paint.protect`](cmd-paint.md#paint-protect), [`paint.invertMask`](cmd-paint.md#paint-invertmask).

## paint.grab

```text
paint.grab pts=LIST
```

Copies a box of the picture and makes it the brush. The brush keeps its own colors and leaves out the background.

Table: Arguments of paint.grab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | Two opposite corners of the box, each a list of x and y in pixels. |

Needs: a picture in the selected slot.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [90, 80]] tool="SOLIDBOX" fg=2
paint.grab pts=[[55, 55], [95, 85]]
```

The song does not change.

See also: [`paint.brush`](cmd-paint.md#paint-brush), [`paint.mode`](cmd-paint.md#paint-mode), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.guides

```text
paint.guides value=WHOLE
```

Shows guide lines over the picture for the edges that a television hides.

Table: Arguments of paint.guides

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 OFF, 1 ACTION for the area where movement is seen, 2 TITLE for the smaller area where words are safe, or 3 BOTH. |

```spl alone
paint.guides value=2
```

The song does not change.

See also: [`paint.twitter`](cmd-paint.md#paint-twitter), [`paint.makeSafe`](cmd-paint.md#paint-makesafe).

## paint.gun

```text
paint.gun gun=WHOLE value=WHOLE
```

Sets how much red, green or blue the drawing color has. Every pixel in that color changes with it.

Table: Arguments of paint.gun

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `gun` | whole number | Yes |  |  | 0 red, 1 green or 2 blue. |
| `value` | whole number | Yes | 0 to 15 |  | The amount. |

```spl alone
paint.slot value=0
paint.fg value=6
paint.gun gun=0 value=15
```

```result
song.video: added a map
```

See also: [`paint.colour`](cmd-paint.md#paint-colour), [`paint.fg`](cmd-paint.md#paint-fg).

## paint.invertMask

```text
paint.invertMask
```

Protects the colors that were free, and frees the colors that were protected.

```spl alone
paint.fg value=1
paint.protect
paint.invertMask
```

The song does not change.

See also: [`paint.protect`](cmd-paint.md#paint-protect), [`paint.freeMask`](cmd-paint.md#paint-freemask).

## paint.key

```text
paint.key
```

Shows color 0 as a checker pattern on the paint page, to mark where the layer below shows through, or shows it as black again.

```spl alone
paint.key
```

The song does not change.

See also: [`vid.blend`](cmd-video.md#vid-blend), [`paint.bg`](cmd-paint.md#paint-bg).

## paint.magnify

```text
paint.magnify pts=LIST
```

Shows the picture twice as large around a point. From four times as large it goes back to the whole picture.

Table: Arguments of paint.magnify

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list with one point, `[[x, y]]`, in pixels. |

```spl alone
paint.magnify pts=[[160, 100]]
```

The song does not change.

See also: [`paint.zoom`](cmd-paint.md#paint-zoom), [`paint.pan`](cmd-paint.md#paint-pan).

## paint.makeSafe

```text
paint.makeSafe
```

Moves each color that is too bright or too strong for television toward gray until it is legal.

Errors: Refused when every color is legal already.

```spl alone
paint.slot value=0
paint.makeSafe
```

```result
song.video: added a map
```

See also: [`paint.palette`](cmd-paint.md#paint-palette), [`paint.guides`](cmd-paint.md#paint-guides).

## paint.mode

```text
paint.mode value=WHOLE
```

Sets how a picked-up brush puts its pixels on the picture.

Table: Arguments of paint.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 COLOUR draws its shape in the drawing color. 1 MATTE keeps its own colors and leaves out the background. 2 REPLACE puts down the whole box, background included. |

```spl alone
paint.mode value=1
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brush`](cmd-paint.md#paint-brush).

## paint.move.cyclic

```text
paint.move.cyclic value=WHOLE
```

Sets whether the flight stops one step before its end, so that the frames repeat without a pause.

Table: Arguments of paint.move.cyclic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1 for on or 0 for off. |

```spl alone
paint.move.cyclic value=1
```

The song does not change.

See also: [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.play`](cmd-paint.md#paint-move-play).

## paint.move.draw

```text
paint.move.draw
```

Draws the flight of the brush into the picture. It starts on the shown frame and adds frames as it needs them.

Errors: Refused when the flight needs more than 64 frames or more clip memory than is free.

> **Note:** The numbers come from the `paint.move` commands. `edit.undo` takes the whole flight back.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [90, 80]] tool="SOLIDBOX" fg=2
paint.grab pts=[[55, 55], [95, 85]]
paint.move.preset value=1
paint.move.steps value=8
paint.move.draw
```

```result
song.video.clips[0].n: was 1, now 8
song.video.clips[0].fd length: was 1, now 8
```

See also: [`paint.move.preset`](cmd-paint.md#paint-move-preset), [`paint.move.play`](cmd-paint.md#paint-move-play), [`paint.grab`](cmd-paint.md#paint-grab).

## paint.move.dx

```text
paint.move.dx value=WHOLE
```

Sets how far the brush flies across the picture.

Table: Arguments of paint.move.dx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -1024 to 1024 |  | The distance in pixels. Below 0 it flies to the left. |

```spl alone
paint.move.dx value=240
```

The song does not change.

See also: [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.move.dy

```text
paint.move.dy value=WHOLE
```

Sets how far the brush flies down the picture.

Table: Arguments of paint.move.dy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -1024 to 1024 |  | The distance in pixels. Below 0 it flies up. |

```spl alone
paint.move.dy value=-80
```

The song does not change.

See also: [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.move.dz

```text
paint.move.dz value=WHOLE
```

Sets how far the brush flies away into the picture, where it looks smaller.

Table: Arguments of paint.move.dz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -1024 to 4096 |  | The distance. It starts at 2048. Below 0 the brush comes toward the viewer. |

```spl alone
paint.move.dz value=1024
```

The song does not change.

See also: [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.eye`](cmd-paint.md#paint-move-eye).

## paint.move.ease

```text
paint.move.ease value=WHOLE
```

Sets how the steps of the flight are spaced.

Table: Arguments of paint.move.ease

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 evenly, 1 slow at the start, 2 slow at the end, or 3 slow at both ends. It starts at 2. |

```spl alone
paint.move.ease value=3
```

The song does not change.

See also: [`paint.move.steps`](cmd-paint.md#paint-move-steps).

## paint.move.eye

```text
paint.move.eye value=WHOLE
```

Sets how far the viewer is from the picture. A near viewer sees a deep perspective, and a far one sees almost none.

Table: Arguments of paint.move.eye

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 64 to 1024 |  | The distance. |

```spl alone
paint.move.eye value=128
```

The song does not change.

See also: [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`vid.eye`](cmd-video.md#vid-eye).

## paint.move.hold

```text
paint.move.hold value=WHOLE
```

Sets how many frames the brush rests where it lands, with its trail gone.

Table: Arguments of paint.move.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 63 |  | The number of frames. |

Needs: `paint.move.still` at 0.

```spl alone
paint.move.still value=0
paint.move.hold value=12
```

The song does not change.

See also: [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.steps`](cmd-paint.md#paint-move-steps).

## paint.move.place

```text
paint.move.place pts=LIST
```

Sets the place where the flight starts or lands, both x and y at once.

Table: Arguments of paint.move.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list with one point, `[[x, y]]`, in pixels. |

```spl alone
paint.move.place pts=[[160, 100]]
```

The song does not change.

See also: [`paint.move.x`](cmd-paint.md#paint-move-x), [`paint.move.y`](cmd-paint.md#paint-move-y), [`paint.move.way`](cmd-paint.md#paint-move-way).

## paint.move.play

```text
paint.move.play
```

Plays the frames of the picture on the paint page, or stops them. The song stays where it is.

Needs: a picture with two frames or more.

```spl alone
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
paint.move.play
```

The song does not change.

See also: [`paint.beats`](cmd-paint.md#paint-beats), [`paint.step`](cmd-paint.md#paint-step).

## paint.move.preset

```text
paint.move.preset value=WHOLE
```

Sets every number of the flight to a ready-made move.

Table: Arguments of paint.move.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 SPIN IN, 1 FLY ACROSS, 2 TUMBLE, 3 CARD FLIP, 4 ZOOM AWAY, 5 REVOLVE, 6 SPIRAL or 7 SWOOP IN. |

```spl alone
paint.move.preset value=3
```

The song does not change.

See also: [`paint.move.draw`](cmd-paint.md#paint-move-draw), [`paint.move.steps`](cmd-paint.md#paint-move-steps).

## paint.move.ramp

```text
paint.move.ramp value=WHOLE
```

Draws the steps of the flight in a run of colors that begins at the drawing color. With a color cycle over the same run, the trail seems to flow.

Table: Arguments of paint.move.ramp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 32 |  | The number of colors in the run. 0 or 1 keeps one color. |

Needs: `paint.mode` at 0, so that the brush takes the drawing color.

```spl alone
paint.mode value=0
paint.move.ramp value=16
```

The song does not change.

See also: [`paint.mode`](cmd-paint.md#paint-mode), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.move.still`](cmd-paint.md#paint-move-still).

## paint.move.steps

```text
paint.move.steps value=WHOLE
```

Sets how many times the brush is drawn along the flight. Each step is a frame, except when `paint.move.still` puts them all in one.

Table: Arguments of paint.move.steps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 64 |  | The number of steps. It starts at 24. |

```spl alone
paint.move.steps value=16
```

The song does not change.

See also: [`paint.move.ease`](cmd-paint.md#paint-move-ease), [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.move.still

```text
paint.move.still value=WHOLE
```

Sets whether all steps of the flight are drawn into the shown frame, as a trail on a still picture.

Table: Arguments of paint.move.still

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1 draws every step in one frame. 0 gives each step a frame of its own. |

```spl alone
paint.move.still value=1
paint.move.still value=0
```

The song does not change.

See also: [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.ramp`](cmd-paint.md#paint-move-ramp).

## paint.move.trails

```text
paint.move.trails value=WHOLE
```

Sets how many earlier steps are drawn again behind the brush in each frame.

Table: Arguments of paint.move.trails

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 64 |  | The number of steps. 64 leaves every step behind. |

Needs: `paint.move.still` at 0.

```spl alone
paint.move.still value=0
paint.move.trails value=6
```

The song does not change.

See also: [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.hold`](cmd-paint.md#paint-move-hold).

## paint.move.turnX

```text
paint.move.turnX value=WHOLE
```

Sets how far the brush tumbles during the flight, its top edge coming toward the viewer.

Table: Arguments of paint.move.turnX

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -3600 to 3600 |  | The turn in degrees. 360 is once around. |

```spl alone
paint.move.turnX value=360
```

The song does not change.

See also: [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.eye`](cmd-paint.md#paint-move-eye).

## paint.move.turnY

```text
paint.move.turnY value=WHOLE
```

Sets how far the brush turns like a door during the flight, its right edge coming toward the viewer.

Table: Arguments of paint.move.turnY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -3600 to 3600 |  | The turn in degrees. 180 shows its back. |

```spl alone
paint.move.turnY value=180
```

The song does not change.

See also: [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.eye`](cmd-paint.md#paint-move-eye).

## paint.move.turnZ

```text
paint.move.turnZ value=WHOLE
```

Sets how far the brush spins like a wheel during the flight, clockwise.

Table: Arguments of paint.move.turnZ

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -3600 to 3600 |  | The turn in degrees. It starts at 720, twice around. |

```spl alone
paint.move.turnZ value=360
```

The song does not change.

See also: [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.brushTurn`](cmd-paint.md#paint-brushturn).

## paint.move.way

```text
paint.move.way value=WHOLE
```

Sets whether the brush leaves from the chosen place or lands on it.

Table: Arguments of paint.move.way

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 FROM HERE or 1 TO HERE. It starts at 1. |

```spl alone
paint.move.way value=0
```

The song does not change.

See also: [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.x`](cmd-paint.md#paint-move-x).

## paint.move.x

```text
paint.move.x value=WHOLE
```

Sets the horizontal place where the flight of the brush starts, or where it lands when `paint.move.way` is 1.

Table: Arguments of paint.move.x

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -320 to 639 |  | The place in pixels from the left edge. It starts at 160. |

```spl alone
paint.move.x value=40
```

The song does not change.

See also: [`paint.move.y`](cmd-paint.md#paint-move-y), [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.way`](cmd-paint.md#paint-move-way).

## paint.move.y

```text
paint.move.y value=WHOLE
```

Sets the vertical place where the flight of the brush starts, or where it lands when `paint.move.way` is 1.

Table: Arguments of paint.move.y

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -200 to 399 |  | The place in pixels from the top edge. It starts at 100. |

```spl alone
paint.move.y value=150
```

The song does not change.

See also: [`paint.move.x`](cmd-paint.md#paint-move-x), [`paint.move.place`](cmd-paint.md#paint-move-place), [`paint.move.way`](cmd-paint.md#paint-move-way).

## paint.new

```text
paint.new [copy=WHOLE]
```

Makes a painting of its own beside the eight shared slots, and selects it. No other picture can take its place.

Table: Arguments of paint.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `copy` | whole number | No |  |  | 1 starts it with every frame of the selected picture. Left out, it starts empty. |

```spl alone
paint.new
```

```result
song.video: added a map
```

See also: [`paint.slot`](cmd-paint.md#paint-slot), [`vid.place`](cmd-video.md#vid-place).

## paint.onion

```text
paint.onion
```

Shows the frame before in blue and the next frame in pink under the frame being painted, or stops showing them.

> **Note:** Only the paint page looks different. The picture does not change.

```spl alone
paint.onion
```

The song does not change.

See also: [`paint.frame`](cmd-paint.md#paint-frame), [`paint.addFrame`](cmd-paint.md#paint-addframe).

## paint.opt

```text
paint.opt key=TEXT value=WHOLE
```

Changes one setting of the selected tool. Each tool has its own settings.

Table: Arguments of paint.opt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | DRAW has "spacing" and "back". AIRBRUSH has "size" and "flow". GRADIENT has "range", "dir" and "dither". BRUSH has "frames" and "cut". DITHER has "level", and SOLIDOVAL has "tv". |
| `value` | whole number | Yes |  |  | "spacing" runs from 1 to 128, "size" from 2 to 40, "flow" from 1 to 32, "level" from 0 to 16, "range" from 2 to 32 and "frames" from 1 to 64. "back" is 0 FORWARD, 1 REVERSE or 2 BOUNCE. "dir" is 0 down, 1 up, 2 right, 3 left, 4 out or 5 in. "cut", "tv" and the "dither" of GRADIENT are 0 or 1. |

Needs: a tool that has the setting.

```spl alone
paint.tool key="AIRBRUSH"
paint.opt key="size" value=24
```

The song does not change.

See also: [`paint.tool`](cmd-paint.md#paint-tool).

## paint.palette

```text
paint.palette value=WHOLE
```

Replaces the whole palette of the picture with a ready-made one. The pixels keep their numbers and take the new colors.

Table: Arguments of paint.palette

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 DEFAULT, 1 GREYS or 2 TV SAFE. |

```spl alone
paint.slot value=0
paint.palette value=1
```

```result
song.video: added a map
```

See also: [`paint.colour`](cmd-paint.md#paint-colour), [`paint.makeSafe`](cmd-paint.md#paint-makesafe).

## paint.pan

```text
paint.pan dx=WHOLE dy=WHOLE
```

Moves the enlarged view over the picture.

Table: Arguments of paint.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dx` | whole number | Yes |  |  | The number of pixels to the right. A number below 0 goes left. |
| `dy` | whole number | Yes |  |  | The number of pixels down. A number below 0 goes up. |

Needs: a view that is enlarged.

```spl alone
paint.zoom value=2
paint.pan dx=40 dy=20
```

The song does not change.

See also: [`paint.zoom`](cmd-paint.md#paint-zoom), [`paint.magnify`](cmd-paint.md#paint-magnify).

## paint.panel

```text
paint.panel key=TEXT
```

Chooses the panel that the paint page shows under the colors.

Table: Arguments of paint.panel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | "TOOL", "BRUSH", "TEXT", "MOVE", "PALETTE", "CYCLE", "TV" or "PHOTO". |

```spl alone
paint.panel key="PALETTE"
```

The song does not change.

See also: [`paint.tool`](cmd-paint.md#paint-tool), [`paint.palette`](cmd-paint.md#paint-palette).

## paint.photo.drop

```text
paint.photo.drop
```

Lets the photo go and leaves the picture as it was.

Needs: a photo from `paint.photo.import` or `paint.photo.take`.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [260, 140]] tool="SOLIDOVAL" fg=2
paint.photo.take
paint.photo.drop
```

The song does not change.

See also: [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.import`](cmd-paint.md#paint-photo-import).

## paint.photo.import

```text
paint.photo.import
```

Asks for a PNG or JPEG file and shows it as the picture could look in 256 colors.

> **Note:** The browser opens its own window to choose the file. Nothing reaches the picture until `paint.photo.keep`.

```spl alone
paint.photo.import
```

The song does not change.

See also: [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.take`](cmd-paint.md#paint-photo-take).

## paint.photo.keep

```text
paint.photo.keep
```

Puts the photo, as it is shown, into the frame of the picture.

Needs: a photo from `paint.photo.import` or `paint.photo.take`.

> **Note:** One `edit.undo` takes it back.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [260, 140]] tool="SOLIDOVAL" fg=2
paint.photo.take
paint.photo.set key="bright" value=-20
paint.photo.keep
```

```result
song.video.clips[0].pal[1]: was 4095, now 0
song.video.clips[0].pal[2]: was 3840, now 3328
song.video.clips[0].fd[0]: was "wgJ+AMUCewDIAngAygJ2AM0CcwDPAnEA0QJvANMCbQDWAmoA2AJo..., now "wgJ+AcUCewHIAngBygJ2Ac0CcwHPAnEB0QJvAdMCbQHWAmoB2AJo...
```

See also: [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.drop`](cmd-paint.md#paint-photo-drop).

## paint.photo.set

```text
paint.photo.set key=TEXT value=WHOLE
```

Changes one setting of how the photo is made into a picture.

Table: Arguments of paint.photo.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | "fit", "zoom", "x", "y", "bright", "contrast", "poster", "colours", "dither" or "own". |
| `value` | whole number | Yes |  |  | "bright", "contrast", "x" and "y" run from -100 to 100, "zoom" from 100 to 800 percent, "colours" from 2 to 255 and "poster" from 2 to 16. "fit" is 0 FILL, 1 FIT or 2 STRETCH. "dither" is 0 NONE, 1 a pattern of 4 by 4, 2 a pattern of 8 by 8 or 3 DIFFUSE. "own" is 0 for the colors of the picture or 1 for a palette made from the photo. |

Needs: a photo from `paint.photo.import` or `paint.photo.take`.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [260, 140]] tool="SOLIDOVAL" fg=2
paint.photo.take
paint.photo.set key="contrast" value=40
```

The song does not change.

See also: [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.import`](cmd-paint.md#paint-photo-import).

## paint.photo.take

```text
paint.photo.take
```

Takes the shown frame as the photo, so that the photo settings can change it.

Needs: a picture in the selected slot.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [260, 140]] tool="SOLIDOVAL" fg=2
paint.photo.take
```

The song does not change.

See also: [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep).

## paint.pick

```text
paint.pick pts=LIST
```

Takes the drawing color from a pixel of the picture.

Table: Arguments of paint.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list with one point, `[[x, y]]`, in pixels. |

Needs: a picture in the selected slot.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [90, 80]] tool="SOLIDBOX" fg=2
paint.pick pts=[[75, 70]]
```

The song does not change.

See also: [`paint.fg`](cmd-paint.md#paint-fg).

## paint.pickup

```text
paint.pickup
```

Selects the tool that picks up part of the picture as a brush. The next drag on the picture marks the part.

Needs: the paint page.

```spl alone
go.vid
vid.view value=8
paint.pickup
```

The song does not change.

See also: [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brush`](cmd-paint.md#paint-brush).

## paint.protect

```text
paint.protect
```

Protects every pixel that has the drawing color, so that painting cannot change it. A second use with the same color releases it.

```spl alone
paint.fg value=1
paint.protect
```

The song does not change.

See also: [`paint.invertMask`](cmd-paint.md#paint-invertmask), [`paint.freeMask`](cmd-paint.md#paint-freemask), [`paint.clear`](cmd-paint.md#paint-clear).

## paint.rampPreview

```text
paint.rampPreview value=WHOLE
```

Shows on the paint page how a gradient between the drawing color and the background color looks, before `paint.spread` makes it.

Table: Arguments of paint.rampPreview

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 hides it, 1 shows the gradient and 2 shows it moving as a color cycle. |

Needs: a drawing color and a background color at least two places apart.

```spl alone
paint.fg value=48
paint.bg value=32
paint.rampPreview value=1
```

The song does not change.

See also: [`paint.spread`](cmd-paint.md#paint-spread).

## paint.slot

```text
paint.slot value=WHOLE
```

Chooses the picture that the other `paint` commands work on.

Table: Arguments of paint.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The slot, counted from 0. The eight shared slots come first, then the paintings from `paint.new`. |

> **Note:** The choice belongs to the screen, so the song does not change.

```spl alone
paint.slot value=2
```

The song does not change.

See also: [`paint.new`](cmd-paint.md#paint-new), [`paint.frame`](cmd-paint.md#paint-frame).

## paint.spread

```text
paint.spread [from=WHOLE] [to=WHOLE] [cycle=WHOLE]
```

Fills the palette places between two colors with an even gradient from one to the other.

Table: Arguments of paint.spread

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No | 0 to 255 |  | The first color. Left out, the drawing color. |
| `to` | whole number | No | 0 to 255 |  | The last color. Left out, the background color. |
| `cycle` | whole number | No |  |  | 1 also adds a color cycle over the gradient. Left out, only the colors change. |

Needs: two colors at least two places apart.

```spl alone
paint.slot value=0
paint.colour k=32 value=0
paint.colour k=47 value=15 * 256 + 12 * 16
paint.spread from=32 to=47
```

```result
song.video.clips[0].pal[33]: was 768, now 272
song.video.clips[0].pal[34]: was 1280, now 544
song.video.clips[0].pal[35]: was 1536, now 800
song.video.clips[0].pal[36]: was 2048, now 1072
and 10 more changes
```

See also: [`paint.rampPreview`](cmd-paint.md#paint-ramppreview), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.colour`](cmd-paint.md#paint-colour).

## paint.step

```text
paint.step d=WHOLE
```

Shows the next frame or the one before. After the last frame comes the first.

Table: Arguments of paint.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | Below 0 goes back one frame. Above 0 goes forward one frame. |

Needs: the paint page, and a picture with two frames or more.

```spl alone
go.vid
vid.view value=8
paint.slot value=0
paint.stroke pts=[[40, 100], [280, 100]] tool="LINE" fg=1
paint.addFrame
paint.step d=1
```

The song does not change.

See also: [`paint.frame`](cmd-paint.md#paint-frame), [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.onion`](cmd-paint.md#paint-onion).

## paint.stroke

```text
paint.stroke pts=LIST [tool=TEXT] [fg=WHOLE] [frame=WHOLE]
```

Draws on the shown frame with a tool, as a drag of the mouse does.

Table: Arguments of paint.stroke

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list of points, each a list of x and y in pixels. DRAW follows them all. Shapes such as BOX and LINE use the first and the last. |
| `tool` | string | No |  |  | The tool, as in `paint.tool`. Left out, the selected tool. |
| `fg` | whole number | No | 0 to 255 |  | The color to draw in. Left out, the drawing color. |
| `frame` | whole number | No |  |  | The frame to draw on, counted from 0. Left out, the shown frame. |

> **Note:** In an empty slot it makes a new picture. An oval is drawn out from its middle.

```spl alone
paint.slot value=0
paint.brush value=3
paint.stroke pts=[[20, 150], [80, 90], [150, 130], [300, 40]] tool="DRAW" fg=6
```

```result
song.video: added a map
```

See also: [`paint.tool`](cmd-paint.md#paint-tool), [`paint.fg`](cmd-paint.md#paint-fg), [`paint.clear`](cmd-paint.md#paint-clear), [`paint.addFrame`](cmd-paint.md#paint-addframe).

## paint.swap

```text
paint.swap [a=WHOLE] [b=WHOLE]
```

Exchanges two places of the palette, and the pixels that use them. The picture looks the same.

Table: Arguments of paint.swap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `a` | whole number | No | 0 to 255 |  | The first color. Left out, the drawing color. |
| `b` | whole number | No | 0 to 255 |  | The second color. Left out, the background color. |

Needs: a picture in the selected slot, and two different colors.

```spl alone
paint.slot value=0
paint.stroke pts=[[60, 60], [90, 80]] tool="SOLIDBOX" fg=2
paint.swap a=2 b=33
```

```result
song.video.clips[0].pal[2]: was 3840, now 768
song.video.clips[0].pal[33]: was 768, now 3840
song.video.clips[0].fd[0]: was "/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/..., now "/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/...
```

See also: [`paint.copyColour`](cmd-paint.md#paint-copycolour), [`paint.exchange`](cmd-paint.md#paint-exchange).

## paint.text.brush

```text
paint.text.brush
```

Picks the words up as the brush, to draw with, to turn or to fly in.

Needs: words from `paint.text.words`.

```spl alone
paint.text.words value="SIDE TWO"
paint.text.brush
```

The song does not change.

See also: [`paint.text.words`](cmd-paint.md#paint-text-words), [`paint.brushTurn`](cmd-paint.md#paint-brushturn), [`paint.move.draw`](cmd-paint.md#paint-move-draw).

## paint.text.face

```text
paint.text.face value=WHOLE
```

Chooses the typeface of the words.

Table: Arguments of paint.text.face

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 SANS, 1 WIDE, 2 SERIF, 3 PIXEL, 4 NEWS, 5 ROUND, 6 SCRIPT, 7 TECHNO, 8 SLAB, 9 TERMINAL, 10 SPORT or 11 STENCIL. 12 to 19 are BLOCK, DOTS, OUTLINE, STRIPES, SLANT, SHADOW, BUBBLE and TALL. |

```spl alone
paint.text.face value=2
```

The song does not change.

See also: [`paint.text.words`](cmd-paint.md#paint-text-words), [`paint.text.size`](cmd-paint.md#paint-text-size), [`vid.font`](cmd-video.md#vid-font).

## paint.text.outline

```text
paint.text.outline value=WHOLE
```

Draws a line around the letters in the background color.

Table: Arguments of paint.text.outline

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 3 |  | The width of the line in pixels. 0 draws none. |

```spl alone
paint.text.outline value=1
```

The song does not change.

See also: [`paint.text.shadow`](cmd-paint.md#paint-text-shadow), [`paint.bg`](cmd-paint.md#paint-bg).

## paint.text.shadow

```text
paint.text.shadow value=WHOLE
```

Draws a shadow below and to the right of the letters in the background color.

Table: Arguments of paint.text.shadow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 8 |  | The distance in pixels. 0 draws none. |

```spl alone
paint.text.shadow value=3
```

The song does not change.

See also: [`paint.text.outline`](cmd-paint.md#paint-text-outline), [`paint.bg`](cmd-paint.md#paint-bg).

## paint.text.size

```text
paint.text.size value=WHOLE
```

Sets the height of the words.

Table: Arguments of paint.text.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 7 to 100 |  | The height of a capital letter in pixels. It starts at 24. |

```spl alone
paint.text.size value=48
```

The song does not change.

See also: [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.outline`](cmd-paint.md#paint-text-outline).

## paint.text.words

```text
paint.text.words value=TEXT
```

Sets the words that the TEXT tool draws and that `paint.text.brush` picks up.

Table: Arguments of paint.text.words

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | One line, up to 40 characters. |

```spl alone
paint.text.words value="NIGHT TRAIN"
```

The song does not change.

See also: [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.size`](cmd-paint.md#paint-text-size), [`paint.text.brush`](cmd-paint.md#paint-text-brush).

## paint.tool

```text
paint.tool key=TEXT
```

Chooses the tool that draws.

Table: Arguments of paint.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | "DRAW", "AIRBRUSH", "LINE", "CURVE", "BOX", "SOLIDBOX", "OVAL", "SOLIDOVAL", "SHAPE", "TEXT", "DITHER", "BRUSH", "PICK", "MAGNIFY", "GRADIENT", "FILL" or "MOVE". |

```spl alone
paint.tool key="AIRBRUSH"
```

The song does not change.

See also: [`paint.opt`](cmd-paint.md#paint-opt), [`paint.stroke`](cmd-paint.md#paint-stroke), [`paint.brush`](cmd-paint.md#paint-brush).

## paint.twitter

```text
paint.twitter
```

Marks the rows where a line one pixel high flickers on an interlaced television, or removes the marks.

```spl alone
paint.twitter
```

The song does not change.

See also: [`paint.guides`](cmd-paint.md#paint-guides), [`paint.makeSafe`](cmd-paint.md#paint-makesafe).

## paint.zoom

```text
paint.zoom value=WHOLE
```

Sets how large the paint page shows the picture.

Table: Arguments of paint.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1 for the whole picture, 2 for twice as large or 4 for four times as large. |

```spl alone
paint.zoom value=2
```

The song does not change.

See also: [`paint.magnify`](cmd-paint.md#paint-magnify), [`paint.pan`](cmd-paint.md#paint-pan).

## Related topics

- [Pictures that hear the music](../pictures.md)
- [Scenes, layers and transitions](../video.md)
