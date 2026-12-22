# Motion commands

<!-- reference -->

The `motion` commands draw animated scenes for the video layers. A scene is a stage of 320 by 200 pixels with up to 16 shapes, and each shape moves between poses that are saved at keys on a timeline.

A new scene starts empty: make one with `motion.new`, add shapes with `motion.add`, and send the scene to a layer with `motion.air`. The commands work on the selected scene and the selected shape. Time inside a scene is counted in sixteenth notes from 0, so a bar holds 16. The middle of the stage is x 160, y 100, and y grows downward. A pose is saved where the cursor stands, which `motion.at` moves. Solids with depth, the camera and the lights have their own commands, which start with `solid`.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`motion.add`](#motion-add) | Adds a flat shape in front of the others and selects it. |
| [`motion.air`](#motion-air) | Shows the scene on a video layer all the time, as the picture the layer plays when no cue changes it. |
| [`motion.at`](#motion-at) | Moves the cursor of the scene's timeline. |
| [`motion.bars`](#motion-bars) | Sets how long the scene lasts before it repeats or stops. |
| [`motion.bg`](#motion-bg) | Sets the color behind the shapes. |
| [`motion.del`](#motion-del) | Deletes the selected shape and its keys. |
| [`motion.ease`](#motion-ease) | Sets how the shape travels from the key at or before the cursor to the next key. |
| [`motion.home`](#motion-home) | Puts a layer back in the middle of the screen, at its own size and facing forward. |
| [`motion.key`](#motion-key) | Saves a pose of the selected shape at the cursor. |
| [`motion.keyDel`](#motion-keydel) | Deletes the key at the cursor. |
| [`motion.keyGo`](#motion-keygo) | Moves the cursor to the next key of the selected shape, or to the one before. |
| [`motion.layer`](#motion-layer) | Selects a video layer and opens the motion page on it, where the layer moves, grows and turns as a whole. |
| [`motion.loop`](#motion-loop) | Switches between a scene that repeats and a scene that holds its last frame. |
| [`motion.name`](#motion-name) | Names the selected scene, as it is shown in the list of scenes and in the sequence. |
| [`motion.new`](#motion-new) | Makes an empty scene and leaves it selected, ready for shapes. |
| [`motion.path`](#motion-path) | Gives the selected shape a line to travel along. |
| [`motion.pick`](#motion-pick) | Selects a shape of the scene, so that the next commands change it. |
| [`motion.points`](#motion-points) | Gives a POLY its own corners, or a LATHE solid its own outline. |
| [`motion.pose`](#motion-pose) | Sets one number of the pose at the cursor, and saves a key there if there is none. |
| [`motion.raise`](#motion-raise) | Moves the selected shape one place toward the front or the back. |
| [`motion.remove`](#motion-remove) | Deletes the selected scene with all of its shapes and keys. |
| [`motion.scene`](#motion-scene) | Chooses the scene that the other `motion` commands change. |
| [`motion.set`](#motion-set) | Sets one property of the selected shape that stays the same for the whole scene. |
| [`motion.slot`](#motion-slot) | Sets the picture slot that the scene is drawn into while it plays. |
| [`motion.tab`](#motion-tab) | Chooses the panel of settings beside the stage on the motion page. |
| [`motion.text`](#motion-text) | Sets the words of the selected TEXT shape or LETTER solid. |
| [`motion.tool`](#motion-tool) | Chooses what a drag on the stage of the motion page does. |
| [`motion.track`](#motion-track) | Chooses the track whose notes the scene follows. |
| [`motion.wait`](#motion-wait) | Makes the shape hold the key at or before the cursor until a note plays, or lets it move on again. |

## motion.add

```text
motion.add kind=TEXT [text=TEXT] [x=WHOLE] [y=WHOLE] [w=WHOLE] [h=WHOLE] [col=WHOLE] [n=WHOLE] [font=TEXT] [fit=WHOLE]
```

Adds a flat shape in front of the others and selects it.

Table: Arguments of motion.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | "LINE", "BOX", "OVAL", "POLY", "TEXT" or "SPRITE". A SPRITE is a picture from a clip slot. A POLY has 3 to 24 equal sides, or corners of its own from `motion.points`. |
| `text` | string | No |  |  | The words of a TEXT shape, up to 24 characters. |
| `x` | whole number | No | -999 to 999 |  | The middle of the shape in pixels from the left edge. Left out, the middle of the stage. |
| `y` | whole number | No | -999 to 999 |  | The middle of the shape in pixels from the top edge. Left out, the middle of the stage. |
| `w` | whole number | No | 1 to 640 |  | The width in pixels. |
| `h` | whole number | No | 1 to 400 |  | The height in pixels. |
| `col` | whole number | No | 0 to 255 |  | The color. |
| `n` | whole number | No | 3 to 24 |  | The number of sides of a POLY. |
| `font` | string | No |  |  | The typeface of a TEXT shape, by name. |
| `fit` | whole number | No |  |  | The width in pixels, from 1 to 320, that a TEXT shape is sized to fill. |

Needs: a selected scene with fewer than 16 shapes.

Errors: `font` and `fit` are refused for any kind other than TEXT.

```spl alone
motion.new
motion.add kind="TEXT" text="Night Train" x=160 y=60 col=1 fit=240
```

```result
song.video.motion[0].shapes length: was 0, now 1
```

See also: [`motion.set`](cmd-motion.md#motion-set), [`motion.key`](cmd-motion.md#motion-key), [`motion.points`](cmd-motion.md#motion-points).

## motion.air

```text
motion.air ch=WHOLE [key=TRUE]
```

Shows the scene on a video layer all the time, as the picture the layer plays when no cue changes it.

Table: Arguments of motion.air

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The video layer, counted from 0. There are four. |
| `key` | true or false | No |  |  | `true` also sets the layer to blend by KEY, so the scene's color 0 is clear. Left out, the blend stays as it is. |

Needs: a selected scene whose slot no other scene uses. Changes: the layer's generator becomes CLIP, its slot becomes the scene's slot, and its fader goes to 255.

Errors: Refused when another scene uses the same slot. `motion.slot` moves this one.

```spl alone
motion.new
motion.add kind="OVAL" x=160 y=100 w=80 h=80 col=2
motion.air ch=2 key=true
```

```result
song.video.channels[2].gen: was "CYCLE", now "CLIP"
song.video.channels[2].fader: was 0, now 255
song.video.channels[2].blend: was "SCREEN", now "KEY"
song.video.channels[2].clip: was 0, now 7
```

See also: [`motion.slot`](cmd-motion.md#motion-slot), [`vid.place`](cmd-video.md#vid-place), [`vid.blend`](cmd-video.md#vid-blend).

## motion.at

```text
motion.at value=NUMBER
```

Moves the cursor of the scene's timeline. The stage shows that moment, and `motion.key` saves a pose there.

Table: Arguments of motion.at

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The time in sixteenth notes from the start of the scene, from 0 to its length. A scene of 2 bars is 32 long. |

Needs: a selected scene.

> **Note:** The cursor belongs to the screen, so the song does not change.

```spl alone
motion.new
motion.add kind="BOX"
motion.at value=16
```

The song does not change.

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.keyGo`](cmd-motion.md#motion-keygo).

## motion.bars

```text
motion.bars value=WHOLE
```

Sets how long the scene lasts before it repeats or stops.

Table: Arguments of motion.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 16 |  | The length in bars. |

Needs: a selected scene.

```spl alone
motion.new
motion.bars value=8
```

```result
song.video.motion[0].bars: was 2, now 8
```

See also: [`motion.loop`](cmd-motion.md#motion-loop), [`motion.at`](cmd-motion.md#motion-at).

## motion.bg

```text
motion.bg value=WHOLE
```

Sets the color behind the shapes.

Table: Arguments of motion.bg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 255 |  | The color. Color 0 is clear on a layer whose blend is KEY, so the layers below show through it. |

Needs: a selected scene.

```spl alone
motion.new
motion.bg value=4
```

```result
song.video.motion[0].bg: was 0, now 4
```

See also: [`motion.air`](cmd-motion.md#motion-air), [`vid.blend`](cmd-video.md#vid-blend).

## motion.del

```text
motion.del
```

Deletes the selected shape and its keys.

Needs: a selected shape.

```spl alone
motion.new
motion.add kind="BOX"
motion.del
```

```result
song.video.motion[0].shapes length: was 1, now 0
```

See also: [`motion.bars`](cmd-motion.md#motion-bars), [`motion.bg`](cmd-motion.md#motion-bg), [`motion.ease`](cmd-motion.md#motion-ease), [`motion.home`](cmd-motion.md#motion-home).

## motion.ease

```text
motion.ease value=WHOLE
```

Sets how the shape travels from the key at or before the cursor to the next key.

Table: Arguments of motion.ease

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 LINEAR, 1 EASE IN, 2 EASE OUT, 3 BOTH, 4 STEP, 5 GLIDE, 6 CURVE, 7 RISE or 8 FALL. STEP stays in place and jumps at the next key. |

Needs: a selected shape.

```spl alone
motion.new
motion.add kind="BOX" x=40
motion.at value=32
motion.key x=280
motion.at value=0
motion.ease value=3
```

```result
song.video.motion[0].shapes[0].keys[0].ease: was "LINEAR", now "BOTH"
```

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.wait`](cmd-motion.md#motion-wait).

## motion.home

```text
motion.home ch=WHOLE
```

Puts a layer back in the middle of the screen, at its own size and facing forward.

Table: Arguments of motion.home

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The video layer, counted from 0. There are four. |

Changes: the layer's x and y become 0, its zoom 256, its three turns 0 and its eye 256.

Errors: Refused when the layer stands that way already.

```spl alone
vid.x ch=1 value=80
vid.rotZ ch=1 value=20
motion.home ch=1
```

```result
song.video.channels[1].x: was 80, now 0
song.video.channels[1].rotZ: was 20, now 0
```

See also: [`motion.layer`](cmd-motion.md#motion-layer), [`vid.x`](cmd-video.md#vid-x), [`vid.zoom`](cmd-video.md#vid-zoom).

## motion.key

```text
motion.key [x=NUMBER] [y=NUMBER] [z=NUMBER] [s=NUMBER] [r=NUMBER] [rx=NUMBER] [ry=NUMBER] [p=NUMBER] [g=NUMBER]
```

Saves a pose of the selected shape at the cursor. The shape moves from each key to the next.

Table: Arguments of motion.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | No | -999 to 999 |  | The place from the left edge in pixels. |
| `y` | number | No | -999 to 999 |  | The place from the top edge in pixels. |
| `z` | number | No | -999 to 999 |  | The depth of a solid. |
| `s` | number | No | 1 to 1600 |  | The size in percent. |
| `r` | number | No |  |  | The turn in degrees, from -3600 to 3600, so a shape can turn ten times. |
| `rx` | number | No | -3600 to 3600 |  | The tilt of a solid in degrees. |
| `ry` | number | No | -3600 to 3600 |  | The swing of a solid in degrees. |
| `p` | number | No |  |  | The place along the path from `motion.path`, from 0 at its start to 1000 at its end. |
| `g` | number | No | 0 to 1000 |  | How much of a CHART is drawn. |

Needs: a selected shape with fewer than 32 keys, or with a key at the cursor.

> **Note:** A value that is left out keeps what the shape has at that moment. A key that stands at the cursor is replaced.

```spl alone
motion.new
motion.add kind="BOX" x=40 y=100
motion.at value=32
motion.key x=280 r=180
```

```result
song.video.motion[0].shapes[0].keys length: was 1, now 2
```

See also: [`motion.at`](cmd-motion.md#motion-at), [`motion.pose`](cmd-motion.md#motion-pose), [`motion.ease`](cmd-motion.md#motion-ease), [`motion.keyDel`](cmd-motion.md#motion-keydel).

## motion.keyDel

```text
motion.keyDel
```

Deletes the key at the cursor.

Needs: a key at the cursor that is not the only key of the shape.

```spl alone
motion.new
motion.add kind="BOX"
motion.at value=8
motion.key x=200
motion.keyDel
```

```result
song.video.motion[0].shapes[0].keys length: was 2, now 1
```

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.keyGo`](cmd-motion.md#motion-keygo).

## motion.keyGo

```text
motion.keyGo d=WHOLE
```

Moves the cursor to the next key of the selected shape, or to the one before.

Table: Arguments of motion.keyGo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | Below 0 goes to the key before the cursor. 0 or more goes to the next key. |

Needs: a selected shape.

> **Note:** The cursor stays where it is when there is no key on that side.

```spl alone
motion.new
motion.add kind="BOX"
motion.at value=24
motion.key x=260
motion.keyGo d=-1
```

The song does not change.

See also: [`motion.at`](cmd-motion.md#motion-at), [`motion.key`](cmd-motion.md#motion-key).

## motion.layer

```text
motion.layer ch=WHOLE
```

Selects a video layer and opens the motion page on it, where the layer moves, grows and turns as a whole.

Table: Arguments of motion.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The video layer, counted from 0. There are four. |

```spl alone
motion.layer ch=1
```

The song does not change.

See also: [`vid.x`](cmd-video.md#vid-x), [`vid.zoom`](cmd-video.md#vid-zoom), [`motion.home`](cmd-motion.md#motion-home).

## motion.loop

```text
motion.loop
```

Switches between a scene that repeats and a scene that holds its last frame. A new scene repeats.

Needs: a selected scene.

```spl alone
motion.new
motion.loop
```

```result
song.video.motion[0].loop: was 1, now 0
```

See also: [`motion.bars`](cmd-motion.md#motion-bars).

## motion.name

```text
motion.name value=TEXT
```

Names the selected scene, as it is shown in the list of scenes and in the sequence.

Table: Arguments of motion.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 16 characters. |

Needs: a selected scene.

```spl alone
motion.new
motion.name value="CITY LIGHTS"
```

```result
song.video.motion[0].name: was "SCENE 1", now "CITY LIGHTS"
```

See also: [`motion.scene`](cmd-motion.md#motion-scene), [`motion.new`](cmd-motion.md#motion-new).

## motion.new

```text
motion.new [independent=WHOLE] [slot=WHOLE] [bars=WHOLE] [palette=LIST]
```

Makes an empty scene and leaves it selected, ready for shapes. The scene loops, has a background of 0 and listens to no track.

Table: Arguments of motion.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `independent` | whole number | No |  |  | 1 gives the scene a slot of its own past the eight shared slots. Left out, the scene takes one of the eight. |
| `slot` | whole number | No | 0 to 7 |  | The picture slot the scene plays into. Left out, the highest free slot is used. |
| `bars` | whole number | No | 1 to 16 |  | The length in bars. Left out, 2. |
| `palette` | list | No |  |  | A list of colors that replace the standard ones. Each is a list of four numbers: the color from 0 to 255, then red, green and blue from 0 to 15. |

Needs: the selected place must not hold a scene yet. Choose the empty place with `motion.scene` first.

```spl alone
motion.new bars=4 palette=[[1, 15, 13, 8], [2, 12, 3, 4]]
```

```result
song.video: added a map
```

See also: [`motion.scene`](cmd-motion.md#motion-scene), [`motion.add`](cmd-motion.md#motion-add), [`motion.air`](cmd-motion.md#motion-air).

## motion.path

```text
motion.path pts=LIST
```

Gives the selected shape a line to travel along. The first path of a shape with one key also adds a key at the end, so the shape goes from start to end over the whole scene.

Table: Arguments of motion.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list of points, each a list of x and y in pixels. Up to 128 points are kept, and an empty list removes the path. |

Needs: a selected shape.

```spl alone
motion.new
motion.add kind="OVAL" w=20 h=20
motion.path pts=[[20, 160], [100, 60], [220, 60], [300, 160]]
```

```result
song.video.motion[0].shapes[0].path length: was 0, now 4
song.video.motion[0].shapes[0].keys length: was 1, now 2
```

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.pose`](cmd-motion.md#motion-pose).

## motion.pick

```text
motion.pick value=WHOLE
```

Selects a shape of the scene, so that the next commands change it.

Table: Arguments of motion.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The shape, counted from 0 at the back. |

Needs: a scene with a shape.

```spl alone
motion.new
motion.add kind="BOX"
motion.add kind="OVAL"
motion.pick value=0
```

The song does not change.

See also: [`motion.add`](cmd-motion.md#motion-add), [`motion.raise`](cmd-motion.md#motion-raise).

## motion.points

```text
motion.points pts=LIST
```

Gives a POLY its own corners, or a LATHE solid its own outline.

Table: Arguments of motion.points

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | A list of points, each a list of x and y in pixels from the middle of the shape. A POLY takes 3 to 64 corners and a LATHE takes 2 to 16. An empty list goes back to the regular shape. |

Needs: a selected POLY shape or LATHE solid.

```spl alone
motion.new
motion.add kind="POLY" w=80 h=80
motion.points pts=[[0, -40], [40, 30], [0, 10], [-40, 30]]
```

```result
song.video.motion[0].shapes[0].pts length: was 0, now 4
```

See also: [`motion.add`](cmd-motion.md#motion-add), [`motion.set`](cmd-motion.md#motion-set).

## motion.pose

```text
motion.pose key=TEXT value=NUMBER
```

Sets one number of the pose at the cursor, and saves a key there if there is none.

Table: Arguments of motion.pose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The number: "x", "y", "s" size or "r" turn. A shape with a path has "p", a solid has "z", "rx" and "ry", and a CHART has "g". |
| `value` | number | Yes |  |  | The setting: "x" from -200 to 520, "y" from -200 to 400, "s" from 1 to 800 percent, "r" from -1440 to 1440 degrees. |

Needs: a selected shape that has the number.

Errors: Refused for "p" when the shape has no path, and for "z", "rx" and "ry" when it is flat.

```spl alone
motion.new
motion.add kind="OVAL"
motion.at value=8
motion.pose key="s" value=150
```

```result
song.video.motion[0].shapes[0].keys length: was 1, now 2
```

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.set`](cmd-motion.md#motion-set).

## motion.raise

```text
motion.raise d=WHOLE
```

Moves the selected shape one place toward the front or the back.

Table: Arguments of motion.raise

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | Below 0 moves the shape back one place. 0 or more moves it forward one place. |

Needs: a scene with two shapes or more.

Errors: Refused when the shape is at that end already.

```spl alone
motion.new
motion.add kind="BOX" col=4
motion.add kind="TEXT" text="TONIGHT"
motion.pick value=0
motion.raise d=1
```

```result
song.video.motion[0].shapes[0].kind: was "BOX", now "TEXT"
song.video.motion[0].shapes[0].col: was 4, now 1
song.video.motion[0].shapes[0].h: was 60, now 28
song.video.motion[0].shapes[0].text: was "", now "TONIGHT"
and 4 more changes
```

See also: [`motion.pick`](cmd-motion.md#motion-pick), [`motion.add`](cmd-motion.md#motion-add).

## motion.remove

```text
motion.remove
```

Deletes the selected scene with all of its shapes and keys.

Needs: a selected scene.

> **Note:** `edit.undo` brings the scene back.

```spl alone
motion.new
motion.remove
```

```result
song.video.motion length: was 1, now 0
```

See also: [`motion.pose`](cmd-motion.md#motion-pose), [`motion.raise`](cmd-motion.md#motion-raise), [`motion.scene`](cmd-motion.md#motion-scene), [`motion.set`](cmd-motion.md#motion-set).

## motion.scene

```text
motion.scene value=WHOLE
```

Chooses the scene that the other `motion` commands change. The cursor goes back to 0 and the first shape is selected.

Table: Arguments of motion.scene

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The place in the list of scenes, counted from 0. Places come four at a time, and `motion.new` makes a scene in an empty one. |

Errors: A number past the last place is taken as the last place.

> **Note:** The choice belongs to the screen, so the song does not change.

```spl alone
motion.new
motion.scene value=1
motion.new
motion.scene value=0
say "The first of two scenes is selected"
```

```result
The first of two scenes is selected
```

See also: [`motion.new`](cmd-motion.md#motion-new), [`motion.name`](cmd-motion.md#motion-name), [`motion.remove`](cmd-motion.md#motion-remove).

## motion.set

```text
motion.set key=TEXT value=WHOLE
```

Sets one property of the selected shape that stays the same for the whole scene.

Table: Arguments of motion.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The property: "col" color, "fill", "w" width, "h" height, "face" typeface, "n" sides, "clip" the slot a SPRITE shows, "follow", "vel" or "pitch". Solids add "chart", "pull", "shade" and "dither". |
| `value` | whole number | Yes |  |  | The setting. Colors run from 0 to 255, "w" from 1 to 640, "h" from 1 to 400, "n" from 3 to 24, "clip" from 0 to 7 and "vel" from 0 to 100. "fill" and "follow" take 0 or 1. |

Needs: a selected shape that has the property.

Errors: Refused when the shape has no such property: a BOX has no "face".

> **Note:** "vel" is how far the loudness of a note scales each move. "pitch" lets the newest note pick the place: 0 off, 1 across, 2 up, 3 along the path. Both listen to the track from `motion.track`.

> **Note:** "follow" at 1 turns the shape to face along its path. "pull" is the slice of a pie that stands out, "shade" is 0 flat, 1 smooth or 2 wire.

```spl alone
motion.new
motion.add kind="BOX"
motion.set key="col" value=9
```

```result
song.video.motion[0].shapes[0].col: was 1, now 9
```

See also: [`motion.pose`](cmd-motion.md#motion-pose), [`motion.track`](cmd-motion.md#motion-track), [`motion.add`](cmd-motion.md#motion-add).

## motion.slot

```text
motion.slot value=WHOLE
```

Sets the picture slot that the scene is drawn into while it plays. A layer shows the scene when it plays a clip from the same slot.

Table: Arguments of motion.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The slot, counted from 0. |

Needs: a selected scene.

```spl alone
motion.new
motion.slot value=2
```

```result
song.video.motion[0].slot: was 7, now 2
```

See also: [`motion.air`](cmd-motion.md#motion-air), [`vid.clip`](cmd-video.md#vid-clip).

## motion.tab

```text
motion.tab key=TEXT
```

Chooses the panel of settings beside the stage on the motion page.

Table: Arguments of motion.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | "SCENE" for the scene, "SHAPE" for the selected shape, or "CHANNEL" for the whole layer. |

Errors: "SHAPE" is refused when no shape is selected.

```spl alone
motion.new
motion.add kind="BOX"
motion.tab key="SHAPE"
```

The song does not change.

See also: [`motion.layer`](cmd-motion.md#motion-layer), [`motion.tool`](cmd-motion.md#motion-tool).

## motion.text

```text
motion.text value=TEXT
```

Sets the words of the selected TEXT shape or LETTER solid.

Table: Arguments of motion.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The words, up to 24 characters. A LETTER solid turns them into capitals and shows the first 8. |

Needs: a selected TEXT shape or LETTER solid.

```spl alone
motion.new
motion.add kind="TEXT"
motion.text value="Side Two"
```

```result
song.video.motion[0].shapes[0].text: was "STELLATE", now "Side Two"
```

See also: [`motion.add`](cmd-motion.md#motion-add), [`motion.set`](cmd-motion.md#motion-set).

## motion.tool

```text
motion.tool key=TEXT
```

Chooses what a drag on the stage of the motion page does.

Table: Arguments of motion.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | "MOVE" moves the shape, "PATH" draws a path for it, and "DRAW" draws the corners of a new shape. |

```spl alone
go.vid
vid.view value=9
motion.tool key="PATH"
```

The song does not change.

See also: [`motion.path`](cmd-motion.md#motion-path), [`motion.points`](cmd-motion.md#motion-points).

## motion.track

```text
motion.track value=WHOLE
```

Chooses the track whose notes the scene follows. Keys that wait for a note, and shapes that follow velocity or pitch, listen to it.

Table: Arguments of motion.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 for no track, 1 for track 0, 2 for track 1, and so on. |

Needs: a selected scene.

```spl alone
motion.new
motion.track value=1
```

```result
song.video.motion[0].track: was -1, now 0
```

See also: [`motion.wait`](cmd-motion.md#motion-wait), [`motion.set`](cmd-motion.md#motion-set).

## motion.wait

```text
motion.wait
```

Makes the shape hold the key at or before the cursor until a note plays, or lets it move on again. The notes come from the track that `motion.track` chooses.

Needs: a selected shape.

```spl alone
motion.new
motion.track value=1
motion.add kind="BOX"
motion.wait
```

```result
song.video.motion[0].shapes[0].keys[0].wait: was 0, now 1
```

See also: [`motion.track`](cmd-motion.md#motion-track), [`motion.ease`](cmd-motion.md#motion-ease).

## Related topics

- [Scenes, layers and transitions](../video.md)
- [Pictures that hear the music](../pictures.md)
