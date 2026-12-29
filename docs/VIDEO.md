# Pictures in the song

Arrange already cuts a film in scenes. Its objects include shapes, photos, picture scripts printed as loops and clips from Footage. Videos edits the same film. The older four-channel video commands and pixel programs drive a separate chip. The Room camera is footage by slot. Its lens sees the solids and the optical pass, including colored panes, mirrors and kaleidoscopes. The standing television can read the camera or the film through a worn tape head. The smaller monitor can read the patchable video synth and scope. Lab machines put the controls of a shared effect in reach on a physical panel.

## One connection

Keep the film row and the existing source names. Add picture cables to song.optics. A cable names the source at an input. A camera, synth or scope is named by slot, footage by library name, a photo by picture name, a track by number and a field by color. The dry edit feeds the glitch machine. The wet film can feed any number of televisions and projectors. The machine can also take a different source and a second key picture. A bypass leaves the dry edit intact. The song stores the settings, lanes and modulation. Only the renderer owns frame memory.

Draw light in the Room's WebGL2 context. A projector looks down its lens to get depth, then lights visible surfaces that it can see. A white cloth on feet gives the light a neutral home. The television keeps its curved face and tape path and gains tuning, phosphor and light. Cameras read the preceding picture when the signal returns to their own set. Exchange pictures after drawing, never recurse through a live cable.

Add a desk in the Room and open the same controls from Arrange. Follow the signal from line and frame voltages through scan, key and color, tape damage, memory and feedback to output. Limit abrupt changes by default. Apply the same pass after the edit when making a movie. No Canvas changes.

## Patching

The two input cables, power, flash switch, preset, knob values and modulation assignments live in `song.optics.raster`. Each television or projector carries its own `video.channel` in the Room track. Turning the TV channel dial unplugs that cable. Channel zero is the film and the other positions are camera slots plus one. Tape heads still take precedence. Every Glitch cabinet and the Video row edit the same insert.

| Source | What it reads |
| --- | --- |
| `dry` | Video clips before Glitch |
| `film`, `glitch` | The edited film with the insert, or its previous frame when patched back into the insert |
| `camera:1`, `scope:2`, `synth:3` | The thing at that Room slot |
| `clip:cat`, `clip:own:ID` | Footage, including a local reel packed with the song |
| `photo:the-moon.png` | A still in Pictures |
| `track:0` | The track's stereo trace |
| `field:ff8438` | A solid color in six hexadecimal digits |

Use `optics.cable` with `from` and either a display `slot` or an insert `port` of `in` or `key`. An empty string restores the normal connection. On the cabinet, Patch opens the same panel as Glitch on the Video row. Pick a control's name for its sound input, depth and automation lane. A lane reads from 0 to 1. The knob reads from 0 to 100. Modulation adds to the result.

```js
S88C.exec('optics.cable', {port:'key', from:'clip:bert'})
S88C.exec('optics.preset', {name:'Paper cut'})
S88C.exec('optics.set', {key:'SOFT', value:24})
S88C.exec('optics.move', {key:'CUT', by:'LFO', track:0, lfo:1, deep:30})
S88C.exec('optics.power', {on:false})
```

## Time and light

The signal runs at 25 pictures per second. The live camera exchanges completed pictures across slots and skips missed fields. The shader reads the prior input and output while writing a different texture. An idle song without a viewer allocates no signal targets. The Room uses its own context and rounds widths up in steps of 128 pixels, capped at 384 on narrow screens and 896 elsewhere. Arrange runs the same shader against the composited edit. Movie export waits for requested source frames, starts with fresh memory and uses the movie dimensions.

A projector draws a depth map of the solids from its lens. The visible room depth gives the point to shade. Testing it against the lens depth puts shadows on receivers, including the moving ones. The luminous contributions add. Four samples along each intersecting sight line show dust inside the throw.

Allow rapid flashes starts off. The shader limits each color channel's change between successive fields. The limiter covers the processed signal. It cannot certify an entire movie for flash safety, particularly across cuts to unprocessed footage, fresh starts and overlapping beams.
