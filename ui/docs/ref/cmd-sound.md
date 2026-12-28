# Sound commands

<!-- reference -->

A sound is what a track plays its notes with: four operators, a filter, envelopes and modulation. These commands name, reset, copy and save sounds, load presets, and move a wave cube along a path.

The commands act on the selected sound. That is the sound of the selected track, or the selected pad when the track is in DRUMS. Use `track.select` first.

The commands that start with `morph` set the AUTOMORPH of the selected operator: a path of legs through its wave cube, which starts again on each note. Legs are counted from 0.

The commands that start with `presets` change what the list of presets shows. They do not change the song. The commands that start with `solid` put solids, lights and a camera into a MOTION scene, and they need a scene: `motion.new` makes one.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`morph.aimPoint`](#morph-aimpoint) | Adds a leg to the path that ends at a point in the cube, and turns the AUTOMORPH on. |
| [`morph.clear`](#morph-clear) | Removes every leg of the path and turns the AUTOMORPH off. |
| [`morph.from`](#morph-from) | Sets where the path starts, along one axis of the cube. |
| [`morph.leg`](#morph-leg) | Makes a leg longer or shorter in steps, as a drag on the leg does. |
| [`morph.loop`](#morph-loop) | Sets what the AUTOMORPH does at the end of its path. |
| [`morph.move`](#morph-move) | Moves the end of a leg to another point in the cube. |
| [`morph.on`](#morph-on) | Turns the AUTOMORPH of the operator on or off. |
| [`morph.point`](#morph-point) | Changes where a leg ends, along one axis of the cube. |
| [`morph.removeLeg`](#morph-removeleg) | Removes one leg of the path. |
| [`morph.sync`](#morph-sync) | Switches a leg between milliseconds and a note length. |
| [`morph.time`](#morph-time) | Sets how long one leg of the path takes, in milliseconds or as a note length. |
| [`preset.load`](#preset-load) | Loads a preset by its name into a track, a pad, an operator, an effect slot or a pattern. |
| [`preset.remove`](#preset-remove) | Deletes a preset of your own from the library. |
| [`rack.instrument`](#rack-instrument) | Makes the selected rack a playable instrument and keeps its SPL in Sounds. |
| [`rack.module`](#rack-module) | Adds a module to the rack of the track. |
| [`solid.add`](#solid-add) | Adds a solid to the MOTION scene and selects it: a basic shape, letters, a chart, or a model from the library. |
| [`solid.amb`](#solid-amb) | Sets the ambient light, which lights every face the same. |
| [`solid.cam`](#solid-cam) | Sets one value of the camera that sees the solids. |
| [`solid.camEase`](#solid-camease) | Sets how the camera moves from the key at or before the cursor to the next one. |
| [`solid.camKey`](#solid-camkey) | Adds a key for the camera and the lights at the cursor. |
| [`solid.camKeyRemove`](#solid-camkeyremove) | Removes the camera key at the cursor. |
| [`solid.data`](#solid-data) | Sets the numbers that the selected chart draws. |
| [`solid.grow`](#solid-grow) | Adds keys to the selected chart so that it builds up piece by piece from the start of the scene. |
| [`solid.import`](#solid-import) | Opens the computer's file window to choose an OBJ or STL model, and adds the model to the scene. |
| [`solid.light`](#solid-light) | Sets one value of one of the two lights on the solids. |
| [`solid.spin`](#solid-spin) | Turns the selected solid around over the whole scene. |
| [`sound.add`](#sound-add) | Adds a copy of the track's sound to the track's list of sounds. |
| [`sound.algo`](#sound-algo) | Chooses how the four operators connect: which ones are heard, and which ones bend another. |
| [`sound.audition`](#sound-audition) | Plays one note of the selected sound: the pad on a drum track, or C in the keyboard's octave on the others. |
| [`sound.blend`](#sound-blend) | Sets where the sound is between its four voices, as a point on a square. |
| [`sound.blended`](#sound-blended) | Blends the four voices by one point, or leaves each at its own level. |
| [`sound.builtGm`](#sound-builtgm) | Loads a General MIDI program, or the General MIDI drum kit of 47 pieces. |
| [`sound.builtHybrid`](#sound-builthybrid) | Loads one of seven modelled instruments that do not exist outside the program, such as a plate struck by magnets, on operator A. |
| [`sound.edit`](#sound-edit) | Brings another sound of the track to the front, so that the sound commands and pages change it. |
| [`sound.feed`](#sound-feed) | Lets another track work on a voice of the sound. |
| [`sound.gm`](#sound-gm) | Loads one of the sounds of THE GM CARD, a set of recorded instruments, into the selected track. |
| [`sound.init`](#sound-init) | Resets the selected sound to a plain saw wave: operator A plays the saw, and operators B, C and D are off. |
| [`sound.join`](#sound-join) | Makes one voice of the sound work on another. |
| [`sound.keep`](#sound-keep) | Saves the selected sound in the library as a preset of your own. |
| [`sound.name`](#sound-name) | Names the selected sound. |
| [`sound.pad`](#sound-pad) | Selects a pad of the drum track and plays it for a moment, so that the sound commands act on it. |
| [`sound.put`](#sound-put) | Puts a whole sound on the selected track, or on the selected pad of a drum track: a patch, a drum kit, clips, a studio or a rack. |
| [`sound.remove`](#sound-remove) | Removes an added sound from the track. |
| [`sound.round`](#sound-round) | Makes two waves carry the blend of the four voices round and round, or lets the blend stand still again. |
| [`sound.voice`](#sound-voice) | Puts one whole voice in the sound, or takes it out. |

## morph.aimPoint

```text
morph.aimPoint x=WHOLE y=WHOLE z=WHOLE
```

Adds a leg to the path that ends at a point in the cube, and turns the AUTOMORPH on.

Table: Arguments of morph.aimPoint

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  | The place along the X axis of the cube, 0 to 127. |
| `y` | whole number | Yes |  |  | The place along the Y axis of the cube, 0 to 127. |
| `z` | whole number | Yes |  |  | The place along the Z axis of the cube, 0 to 127. |

Needs: a cube chosen with `cube.set`, or room for one: a song holds 64 sets.

> **Note:** When the set that `cube.set` chose is not a cube, the command makes a cube of 2 by 2 by 2 from its first eight frames.

```spl alone
track.select track=2
cube.set value=36
morph.aimPoint x=127 y=64 z=0
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "ANALOG CUBE"
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.from: was 0, now 4
song.tracks[2].patch.ops[0].morph.stages length: was 2, now 1
and 1 more changes
```

See also: [`morph.move`](cmd-sound.md#morph-move), [`morph.from`](cmd-sound.md#morph-from), [`cube.aimAt`](cmd-table.md#cube-aimat), [Wave cubes](../cubes.md).

## morph.clear

```text
morph.clear
```

Removes every leg of the path and turns the AUTOMORPH off.

Needs: at least one leg.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.clear
```

```result
song.tracks[2].patch.ops[0].morph.on: was 1, now 0
song.tracks[2].patch.ops[0].morph.stages length: was 1, now 0
```

See also: [`morph.removeLeg`](cmd-sound.md#morph-removeleg), [`morph.on`](cmd-sound.md#morph-on).

## morph.from

```text
morph.from axis=WHOLE value=WHOLE
```

Sets where the path starts, along one axis of the cube.

Table: Arguments of morph.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | whole number | Yes |  |  | The axis of the cube: 0 for X, 1 for Y, 2 for Z. |
| `value` | whole number | Yes |  |  | The place along the axis, 0 to 127. |

Needs: a cube chosen with `cube.set`.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.from axis=0 value=30
```

```result
song.tracks[2].patch.ops[0].morph.from: was 4, now {"x":30,"y":64,"z":0}
```

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.point`](cmd-sound.md#morph-point).

## morph.leg

```text
morph.leg leg=WHOLE steps=WHOLE
```

Makes a leg longer or shorter in steps, as a drag on the leg does.

Table: Arguments of morph.leg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |
| `steps` | whole number | Yes |  |  | The number of steps. In milliseconds each step is 6 percent of the time, and in note lengths each step is one place in the list. More than 0 makes it longer. |

Needs: a leg, which `morph.aimPoint` adds.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.leg leg=0 steps=6
```

```result
song.tracks[2].patch.ops[0].morph.stages[0].time: was 400, now 570
```

See also: [`morph.time`](cmd-sound.md#morph-time), [`morph.sync`](cmd-sound.md#morph-sync).

## morph.loop

```text
morph.loop value=WHOLE
```

Sets what the AUTOMORPH does at the end of its path.

Table: Arguments of morph.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 2 |  | 0 plays the path once and stays at the end. 1 starts it again. 2 goes back and forth. |

Needs: an operator with an AUTOMORPH.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.loop value=2
```

```result
song.tracks[2].patch.ops[0].morph.loop: was 0, now 2
```

See also: [`morph.on`](cmd-sound.md#morph-on), [`morph.time`](cmd-sound.md#morph-time).

## morph.move

```text
morph.move leg=WHOLE x=WHOLE y=WHOLE z=WHOLE
```

Moves the end of a leg to another point in the cube. A leg that ended on a frame ends at the point instead.

Table: Arguments of morph.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |
| `x` | whole number | Yes |  |  | The place along the X axis of the cube, 0 to 127. |
| `y` | whole number | Yes |  |  | The place along the Y axis of the cube, 0 to 127. |
| `z` | whole number | Yes |  |  | The place along the Z axis of the cube, 0 to 127. |

Needs: a cube chosen with `cube.set`, and a leg.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.move leg=0 x=64 y=127 z=64
```

```result
song.tracks[2].patch.ops[0].morph.stages[0].x: was 127, now 64
song.tracks[2].patch.ops[0].morph.stages[0].y: was 64, now 127
song.tracks[2].patch.ops[0].morph.stages[0].z: was 0, now 64
```

See also: [`morph.point`](cmd-sound.md#morph-point), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint).

## morph.on

```text
morph.on
```

Turns the AUTOMORPH of the operator on or off. On, each note moves through the wave cube along the path.

> **Note:** When the operator does not play the set that `cube.set` chose, it becomes a TABLE operator on that set.

```spl alone
track.select track=2
cube.set value=6
morph.on
```

```result
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.mode: added "AUTO"
```

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.loop`](cmd-sound.md#morph-loop).

## morph.point

```text
morph.point axis=WHOLE leg=WHOLE value=WHOLE
```

Changes where a leg ends, along one axis of the cube.

Table: Arguments of morph.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | whole number | Yes |  |  | The axis of the cube: 0 for X, 1 for Y, 2 for Z. |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |
| `value` | whole number | Yes |  |  | The place along the axis, 0 to 127. |

Needs: a leg that ends at a point, which `morph.aimPoint` adds.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.point leg=0 axis=2 value=100
```

```result
song.tracks[2].patch.ops[0].table: changed
song.tracks[2].patch.ops[0].morph.from: changed
song.tracks[2].patch.ops[0].morph.stages[0].z: changed
song.tables length: changed
```

See also: [`morph.move`](cmd-sound.md#morph-move), [`morph.from`](cmd-sound.md#morph-from).

## morph.removeLeg

```text
morph.removeLeg leg=WHOLE
```

Removes one leg of the path. The legs after it move up one place.

Table: Arguments of morph.removeLeg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |

Needs: a leg, which `morph.aimPoint` adds.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.aimPoint x=0 y=127 z=64
morph.removeLeg leg=0
```

```result
song.tracks[2].patch.ops[0].morph.stages length: was 2, now 1
```

See also: [`morph.clear`](cmd-sound.md#morph-clear), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint).

## morph.sync

```text
morph.sync leg=WHOLE
```

Switches a leg between milliseconds and a note length. A leg that becomes a note length starts at 1/4.

Table: Arguments of morph.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |

Needs: a leg, which `morph.aimPoint` adds.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.sync leg=0
```

```result
song.tracks[2].patch.ops[0].morph.stages[0].sync: was 0, now 5
```

See also: [`morph.time`](cmd-sound.md#morph-time), [`morph.leg`](cmd-sound.md#morph-leg).

## morph.time

```text
morph.time leg=WHOLE [sync=WHOLE] [time=WHOLE]
```

Sets how long one leg of the path takes, in milliseconds or as a note length.

Table: Arguments of morph.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg of the path, counted from 0. |
| `sync` | whole number | No | 1 to 12 |  | The note length: 1 is 4 bars, 2 is 2 bars, 3 a bar, 4 is 1/2, 5 is 1/4, 6 is 1/8, 7 is 1/16, 8 is 1/32, 9 is 1/4T, 10 is 1/8T, 11 is 1/16T and 12 is 1/8 dotted. |
| `time` | whole number | No | 10 to 20000 |  | The time in milliseconds. It is not used when `sync` is given. |

Needs: a leg, which `morph.aimPoint` adds.

```spl alone
track.select track=2
morph.aimPoint x=127 y=64 z=0
morph.time leg=0 sync=5
```

```result
song.tracks[2].patch.ops[0].morph.stages[0].sync: was 0, now 5
```

See also: [`morph.sync`](cmd-sound.md#morph-sync), [`morph.leg`](cmd-sound.md#morph-leg), [`morph.loop`](cmd-sound.md#morph-loop).

## preset.load

```text
preset.load for=TEXT name=TEXT [pad=WHOLE] [slot=WHOLE] [track=WHOLE] [operator=WHOLE]
```

Loads a preset by its name into a track, a pad, an operator, an effect slot or a pattern.

Table: Arguments of preset.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `for` | string | Yes |  |  | What to load: `"patch"`, `"kit"`, `"pad"`, `"op"`, `"insert"`, `"fx"`, `"mangles"`, `"grooves"`, `"library"` or `"voice"`. |
| `name` | string | Yes |  |  | The name of the preset, as the list shows it. |
| `pad` | whole number | No |  |  | The pad for `"pad"`, 0 to 7. Without it, the selected pad. |
| `slot` | whole number | No |  |  | The insert slot, or the effect slot A to C, counted from 0. Without it, 0. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `operator` | whole number | No |  |  | The operator for `"op"`: 0 for A to 3 for D. Without it, the selected operator. |

Needs: a preset of that kind and name. `"pad"` needs a track in DRUMS, and `"voice"` a VOICE operator.

> **Note:** The presets for `"op"` are those of the kind of operator that is there now.

```spl alone
preset.load for="patch" name="Squelch acid bass" track=1
```

```result
song.tracks[1].patch.name: was "INIT", now "Squelch acid bass"
song.tracks[1].patch.filter: was 1, now 2
song.tracks[1].patch.cut: was 110, now 38
song.tracks[1].patch.res: was 10, now 90
and 39 more changes
```

See also: [`sound.keep`](cmd-sound.md#sound-keep).

## preset.remove

```text
preset.remove kind=TEXT name=TEXT
```

Deletes a preset of your own from the library. On screen the page asks first.

Table: Arguments of preset.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | The kind: `"patches"`, `"kits"`, `"fx"`, `"inserts"`, `"mangles"`, `"grooves"`, `"library"` or `"voices"`. |
| `name` | string | Yes |  |  | The name it was saved with. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** A deleted preset does not come back with undo.

```spl alone
track.select track=1
sound.keep value="RUBBER BASS"
preset.remove kind="patches" name="RUBBER BASS"
```

The song does not change.

See also: [`sound.keep`](cmd-sound.md#sound-keep), [`preset.load`](cmd-sound.md#preset-load).

## rack.instrument

```text
rack.instrument name=TEXT family=TEXT [slots=LIST] [module=TEXT] [replace=TRUE]
```

Makes the selected rack a playable instrument and keeps its SPL in Sounds.

Table: Arguments of rack.instrument

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name to show on the track and in Sounds, up to 24 characters. |
| `family` | string | Yes |  |  | The group in Sounds where the instrument belongs, such as Bass or Keys. |
| `slots` | list | No |  |  | Up to eight knobs in order. Each has a name and a list of targets. Each target has a panel key and optional from and to values in panel units. Put the larger value first to reverse it. Omit slots to use the suggested knobs. |
| `module` | string | No |  |  | The panel name of a sound source to play on its own. Omit for the whole rack. |
| `replace` | true or false | No |  |  | Set to true to replace a saved instrument with the same name. |

> **Note:** Use the knob name with track.knob or instrument.cc. A lane uses host: followed by the name. Values run from 0 to 100.

```spl alone
use "classics"
track.select track=1
silverfish(rack("SILVERFISH"), {})
rack.instrument name="Silver bass" family="Bass"
```

```result
song.tracks[1].patch.name: changed
song.tracks[1].patch.ops[0].table: changed
song.tracks[1].preset.for: changed
song.tracks[1].preset.sum: changed
and 5 more changes
```

See also: [`rack.module`](cmd-sound.md#rack-module).

## rack.module

```text
rack.module [name=TEXT] [module=MAP] [effect=TEXT] [from=TEXT] [to=TEXT] [instead=TEXT] [row=WHOLE] [before=TEXT] [spot=MAP] [corner=WHOLE]
```

Adds a module to the rack of the track. It waits there to be patched.

Table: Arguments of rack.module

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | Its name. |
| `module` | map | No |  |  | A module of a library instead: a map with `lib`, `fn`, `title` and `args`. |
| `effect` | string | No |  |  | The name of an effect to add as a module, such as "NOISE GATE". |
| `from` | string | No |  |  | An output that goes into it. |
| `to` | string | No |  |  | An input it goes into. What went there goes through it. |
| `instead` | string | No |  |  | A module that it takes the place, the cables and the knobs of. |
| `row` | whole number | No |  |  | The row of the rack, counted from 0. |
| `before` | string | No |  |  | The module to put it in front of, by its panel name. |
| `spot` | map | No |  |  | The place in a case: a map with `row` and `x`. |
| `corner` | whole number | No |  |  | The corner of the cube to change, 0 to 7, when the rack is a cube of eight. Without it, the first. |

Needs: a rack on the track. Changes: the rack.

Errors: Refused when there is no effect of that name, when there is no room, and when an effect would be the fifth heavy one.

```spl alone
use "classics"
track.select track=1
silverfish(rack("SILVERFISH"), {})
rack.module effect="NOISE GATE"
```

```result
song.micro[0].graph.nodes length: was 17, now 28
song.micro[0].graph.case: added a map
```

See also: [`rack.instrument`](cmd-sound.md#rack-instrument), [`effect`](lib-euro-effects.md#effect).

## solid.add

```text
solid.add [kind=TEXT] [text=TEXT] [x=WHOLE] [y=WHOLE] [width=WHOLE] [height=WHOLE] [colour=WHOLE] [count=WHOLE] [item=TEXT] [mesh=TEXT] [data=MAP|TEXT] [chart=TEXT]
```

Adds a solid to the MOTION scene and selects it: a basic shape, letters, a chart, or a model from the library.

Table: Arguments of solid.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | No |  |  | What to add, when `item` is not given: `"CUBE"`, `"BALL"`, `"TUBE"`, `"CONE"`, `"RING"`, `"LATHE"`, `"LETTER"`, `"TEAPOT"` or `"CHART"`. |
| `text` | string | No |  |  | The letters of a `"LETTER"` solid. |
| `x` | whole number | No |  |  | The center of the solid, from the left of a picture that is 320 wide. Without it, 160. |
| `y` | whole number | No |  |  | The center of the solid, from the top of a picture that is 200 high. Without it, 100. |
| `width` | whole number | No | 1 to 640 |  | The width. Without it, 80. |
| `height` | whole number | No | 1 to 400 |  | The height. Without it, 60. |
| `colour` | whole number | No | 0 to 255 |  | The color, as its number in the palette. |
| `count` | whole number | No | 3 to 24 |  | The number of sides of a round shape. Without it, 12. |
| `item` | string | No |  |  | A model of the library, as `"FOLDER/NAME"`. It is used in place of `kind`. |
| `mesh` | string | No |  |  | The points and faces of an imported model, as text. Use it with `item="IMPORT"`. |
| `data` | map or string | No |  |  | The numbers of a chart, as `solid.data` takes them. |
| `chart` | string | No |  |  | How a chart is drawn: `"PIE"`, `"BARS"`, `"LINE"` or `"AREA"`. Without it, a pie. |

Needs: a scene with fewer than 16 shapes.

```spl alone
motion.new
solid.add kind="LETTER" text="HELLO"
```

```result
song.video.motion[0].shapes length: was 0, now 1
```

See also: [`solid.spin`](cmd-sound.md#solid-spin), [`solid.cam`](cmd-sound.md#solid-cam), [Video](../video.md).

## solid.amb

```text
solid.amb value=WHOLE
```

Sets the ambient light, which lights every face the same. A new scene has 20.

Table: Arguments of solid.amb

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The brightness. At 0, a face that no light reaches is black. |

```spl alone
motion.new
solid.add kind="BALL"
solid.amb value=50
```

```result
song.video.motion[0].amb: was 20, now 50
```

See also: [`solid.light`](cmd-sound.md#solid-light), [`solid.cam`](cmd-sound.md#solid-cam).

## solid.cam

```text
solid.cam key=TEXT value=WHOLE
```

Sets one value of the camera that sees the solids.

Table: Arguments of solid.cam

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | `"yaw"` turns the camera around the center, `"pitch"` tilts it to look down, and `"eye"` is its distance. |
| `value` | whole number | Yes | -360 to 360 for `"yaw"`, -90 to 90 for `"pitch"`, 64 to 4000 for `"eye"` |  | The new value: degrees for `"yaw"` and `"pitch"`, and units of the scene for `"eye"`. A small distance gives a stronger perspective. |

> **Note:** When the camera has keys, the value goes into a key at the cursor.

```spl alone
motion.new
solid.add kind="CUBE"
solid.cam key="yaw" value=45
```

```result
song.video.motion[0].cam.yaw: was 0, now 45
```

See also: [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.light`](cmd-sound.md#solid-light).

## solid.camEase

```text
solid.camEase value=WHOLE
```

Sets how the camera moves from the key at or before the cursor to the next one.

Table: Arguments of solid.camEase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 8 |  | 0 LINEAR, 1 EASE IN, 2 EASE OUT, 3 BOTH, 4 STEP, 5 GLIDE, 6 CURVE, 7 RISE, 8 FALL. |

Needs: a camera key.

```spl alone
motion.new
solid.camKey
solid.camEase value=3
```

```result
song.video.motion[0].camKeys[0].ease: was "LINEAR", now "BOTH"
```

See also: [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.cam`](cmd-sound.md#solid-cam).

## solid.camKey

```text
solid.camKey
```

Adds a key for the camera and the lights at the cursor. The camera moves from key to key as the scene plays.

Needs: a scene with no camera key at the cursor, and fewer than 32 of them.

```spl alone
motion.new
solid.camKey
```

```result
song.video.motion[0].camKeys: added a list of 1
```

See also: [`solid.camKeyRemove`](cmd-sound.md#solid-camkeyremove), [`solid.camEase`](cmd-sound.md#solid-camease), [`solid.cam`](cmd-sound.md#solid-cam).

## solid.camKeyRemove

```text
solid.camKeyRemove
```

Removes the camera key at the cursor. After the last key, the camera stays where it was.

Needs: a camera key at the cursor.

```spl alone
motion.new
solid.camKey
solid.camKeyRemove
```

```result
song.video.motion[0].camKeys: removed
```

See also: [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.camEase`](cmd-sound.md#solid-camease).

## solid.data

```text
solid.data value=MAP|TEXT
```

Sets the numbers that the selected chart draws.

Table: Arguments of solid.data

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map or string | Yes |  |  | The numbers as text, with a comma between them and a name before each if you want one. A list or a map of numbers is also possible. |

Needs: a selected chart.

```spl alone
motion.new
solid.add kind="CHART"
solid.data value="KICK 12, SNARE 8, HAT 24"
```

```result
song.video.motion[0].shapes[0].data: was "SALES 12, RENT 7, ADS 4, TAX 5", now "KICK 12, SNARE 8, HAT 24"
```

See also: [`solid.grow`](cmd-sound.md#solid-grow), [`solid.add`](cmd-sound.md#solid-add).

## solid.grow

```text
solid.grow [beats=WHOLE]
```

Adds keys to the selected chart so that it builds up piece by piece from the start of the scene.

Table: Arguments of solid.grow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beats` | whole number | No |  |  | How long the building takes. Without it, 4. |

Needs: a selected chart.

```spl alone
motion.new
solid.add kind="CHART"
solid.grow beats=8
```

```result
song.video.motion[0].shapes[0].keys length: was 1, now 5
```

See also: [`solid.data`](cmd-sound.md#solid-data), [`solid.spin`](cmd-sound.md#solid-spin).

## solid.import

```text
solid.import
```

Opens the computer's file window to choose an OBJ or STL model, and adds the model to the scene. A model with too many faces is simplified.

Needs: a person to choose the file. A script cannot name it.

This command has no example here. It opens the computer's file window, and a script cannot choose the file.

See also: [`solid.add`](cmd-sound.md#solid-add).

## solid.light

```text
solid.light light=WHOLE key=TEXT value=WHOLE
```

Sets one value of one of the two lights on the solids.

Table: Arguments of solid.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `light` | whole number | Yes | 0 to 1 |  | The light: 0 or 1. |
| `key` | string | Yes |  |  | `"az"` is the direction around the scene, where 0 is the front. `"el"` is the height, and `"level"` the brightness. |
| `value` | whole number | Yes | -360 to 360 for `"az"`, -90 to 90 for `"el"`, 0 to 100 for `"level"` |  | The new value: degrees for `"az"` and `"el"`, and percent for `"level"`. |

> **Note:** When the camera has keys, the value goes into a key at the cursor.

```spl alone
motion.new
solid.add kind="BALL"
solid.light light=0 key="az" value=45
```

```result
song.video.motion[0].lights[0].az: was -40, now 45
```

See also: [`solid.amb`](cmd-sound.md#solid-amb), [`solid.cam`](cmd-sound.md#solid-cam).

## solid.spin

```text
solid.spin [turns=WHOLE] [tip=WHOLE]
```

Turns the selected solid around over the whole scene. The two new keys replace the keys it had.

Table: Arguments of solid.spin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `turns` | whole number | No | -4 to 4 |  | The number of full turns. Less than 0 turns it the other way. Without it, 1. |
| `tip` | whole number | No | -360 to 360 |  | How far the solid leans toward you. Without it, the lean it has, or 20. |

Needs: a selected solid.

```spl alone
motion.new
solid.add kind="TEAPOT"
solid.spin turns=2
```

```result
song.video.motion[0].shapes[0].keys length: was 1, now 2
```

See also: [`solid.add`](cmd-sound.md#solid-add), [`solid.cam`](cmd-sound.md#solid-cam).

## sound.add

```text
sound.add
```

Adds a copy of the track's sound to the track's list of sounds. Change the copy, and a section can then choose between the two.

Needs: fewer than 15 added sounds on the track. Changes: the track's list `sounds`.

```spl alone
track.select track=2
sound.add
```

```result
song.tracks[2].sounds: added a list of 1
```

See also: [`sound.edit`](cmd-sound.md#sound-edit), [`sound.remove`](cmd-sound.md#sound-remove), [`sound`](lib-matrix.md#sound).

## sound.algo

```text
sound.algo value=WHOLE
```

Chooses how the four operators connect: which ones are heard, and which ones bend another. [Algorithms](ref-algorithms.md) lists them.

Table: Arguments of sound.algo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 11 |  | The algorithm, counted from 0: 0 is STACK, where D bends C, C bends B and B bends A. 11 is LAYER, where nothing bends anything. |

```spl alone
track.select track=2
sound.algo value=0
```

```result
song.tracks[2].patch.algo: was 11, now 0
```

See also: [`op.kind`](cmd-op.md#op-kind), [The sound of a track](../sound.md), [`op.value`](cmd-op.md#op-value).

## sound.audition

```text
sound.audition [on=TRUE] [tap=TRUE]
```

Plays one note of the selected sound: the pad on a drum track, or C in the keyboard's octave on the others.

Table: Arguments of sound.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | `true` starts the note and holds it. `false` lets go, and the release is heard. |
| `tap` | true or false | No |  |  | `true` starts the note and lets go at once. Give this or `on`. |

```spl alone
track.select track=2
sound.audition tap=true
```

The song does not change.

See also: [`sound.pad`](cmd-sound.md#sound-pad).

## sound.blend

```text
sound.blend x=NUMBER y=NUMBER
```

Sets where the sound is between its four voices, as a point on a square. The corners are the voices.

Table: Arguments of sound.blend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | Yes |  |  | How far across. Voices 1 and 3 are at 0, and voices 2 and 4 at 100. |
| `y` | number | Yes |  |  | How far up. Voices 1 and 2 are at 0, and voices 3 and 4 at 100. |

Needs: a melodic track.

```spl alone
track.select track=2
sound.blend x=30 y=60
```

```result
song.tracks[2].vecOn: added 1
song.tracks[2].vecX: added 30
song.tracks[2].vecY: added 60
```

See also: [`sound.blended`](cmd-sound.md#sound-blended).

## sound.blended

```text
sound.blended
```

Blends the four voices by one point, or leaves each at its own level. The command switches between the two.

Needs: a melodic track.

```spl alone
track.select track=2
sound.blended
```

```result
song.tracks[2].vecOn: added 1
```

See also: [`sound.blend`](cmd-sound.md#sound-blend).

## sound.builtGm

```text
sound.builtGm value=WHOLE
```

Loads a General MIDI program, or the General MIDI drum kit of 47 pieces. The General MIDI table says what plays a program: a physical model, an ordinary synth patch or the neural network.

Table: Arguments of sound.builtGm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 128 |  | The program: 0 to 127 for the instruments, counted from 0, and 128 for the drum kit. |

Needs: a track that is not in DRUMS or AUDIO.

```spl alone
track.select track=2
sound.builtGm value=4
```

```result
song.tracks[2].patch.name: was "INIT", now "Tine piano, model"
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.gain: was 0, now 5.8
song.tracks[2].patch.slop: was 15, now 0
and 27 more changes
```

See also: [`sound.gm`](cmd-sound.md#sound-gm), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid), [Models of instruments](../models.md).

## sound.builtHybrid

```text
sound.builtHybrid name=TEXT
```

Loads one of seven modelled instruments that do not exist outside the program, such as a plate struck by magnets, on operator A. It turns operators B, C and D off.

Table: Arguments of sound.builtHybrid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | `"supersaw-board"`, `"talking-acid"`, `"bowed-fm-bell"`, `"sub-organ-brass"`, `"glass-choir-pluck"`, `"magnetic-rain-plate"` or `"neural-reed-synth"`. |

Needs: a track that is not in DRUMS or AUDIO.

```spl alone
track.select track=3
sound.builtHybrid name="magnetic-rain-plate"
```

```result
song.tracks[3].patch.name: was "INIT", now "MAGNETIC RAIN PLATE"
song.tracks[3].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[3].patch.ops[0].pos: was 85, now 64
song.tracks[3].patch.ops[0].cons: was 100, now 50
and 4 more changes
```

See also: [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`op.kind`](cmd-op.md#op-kind), [Models of instruments](../models.md).

## sound.edit

```text
sound.edit sound=WHOLE
```

Brings another sound of the track to the front, so that the sound commands and pages change it. The song plays the same as before, because the sections keep the sounds they had.

Table: Arguments of sound.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sound` | whole number | Yes |  |  | The sound, counted from 1 among the added ones. The sound that is at the front now takes its place in the list. |

Needs: a sound that `sound.add` made.

```spl alone
track.select track=2
sound.add
sound.name value="KEYS SOFT"
sound.edit sound=1
```

```result
song.sections[0].pc: added [-1,-1,1]
song.tracks[2].patch.name: was "KEYS SOFT", now "INIT"
song.tracks[2].sounds[0].name: was "INIT", now "KEYS SOFT"
song.tracks[2].sounds[0].patch.name: was "INIT", now "KEYS SOFT"
```

See also: [`sound.add`](cmd-sound.md#sound-add), [`sound.remove`](cmd-sound.md#sound-remove).

## sound.feed

```text
sound.feed from=WHOLE to=WHOLE mode=WHOLE amount=NUMBER
```

Lets another track work on a voice of the sound. A voice hears one track, so a second one takes the place of the first.

Table: Arguments of sound.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The track that does the work, from 0. |
| `to` | whole number | Yes | 0 to 3 |  | The voice that is changed, from 0. |
| `mode` | whole number | Yes | 0 to 6 |  | How the first works on the second: 0 not at all, 1 bends its phase, 2 ring, 3 takes away, 4 sets it going, 5 folds, 6 its loudness follows. |
| `amount` | number | Yes | −100 to 100 |  | How strongly. Below 0 it works the other way round. |

Needs: two tracks.

```spl alone
track.select track=2
sound.feed from=1 to=0 mode=2 amount=40
```

```result
song.tracks[2].patch.n9Input: added [[1,0,2,40]]
```

See also: [`sound.join`](cmd-sound.md#sound-join).

## sound.gm

```text
sound.gm value=WHOLE
```

Loads one of the sounds of THE GM CARD, a set of recorded instruments, into the selected track.

Table: Arguments of sound.gm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 128 |  | The General MIDI program: 0 to 127 for the instruments, counted from 0, and 128 for the drum kit. |

Needs: THE GM CARD in the machine's memory, which `machine.gm` fetches, and a track that is not in DRUMS or AUDIO.

This command has no example here. THE GM CARD is a separate download, and the song here has no card.

See also: [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`preset.load`](cmd-sound.md#preset-load), [Memory and the budget](../memory.md).

## sound.init

```text
sound.init
```

Resets the selected sound to a plain saw wave: operator A plays the saw, and operators B, C and D are off. On a drum track it resets the selected pad, which keeps its MIDI note.

Changes: every value of the sound, its name and its modulation routes.

```spl alone
track.select track=1
preset.load for="patch" name="Squelch acid bass"
sound.init
```

```result
song.tracks[1].patch.name: was "Squelch acid bass", now "INIT"
song.tracks[1].patch.filter: was 2, now 1
song.tracks[1].patch.cut: was 38, now 110
song.tracks[1].patch.res: was 90, now 10
and 39 more changes
```

See also: [`op.init`](cmd-op.md#op-init), [`preset.load`](cmd-sound.md#preset-load), [`sound.name`](cmd-sound.md#sound-name).

## sound.join

```text
sound.join from=WHOLE to=WHOLE mode=WHOLE amount=NUMBER
```

Makes one voice of the sound work on another. It takes the place of what the first did to the second before.

Table: Arguments of sound.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes | 0 to 3 |  | The voice that does the work, from 0. |
| `to` | whole number | Yes | 0 to 3 |  | The voice that is changed, from 0. |
| `mode` | whole number | Yes | 0 to 6 |  | How the first works on the second: 0 not at all, 1 bends its phase, 2 ring, 3 takes away, 4 sets it going, 5 folds, 6 its loudness follows. |
| `amount` | number | Yes | −100 to 100 |  | How strongly. Below 0 it works the other way round. |

Needs: two voices in the sound.

```spl alone
track.select track=2
sound.join from=0 to=1 mode=1 amount=40
```

```result
song.tracks[2].patch.n9Mat: added [[0,1,1,40]]
```

See also: [`sound.feed`](cmd-sound.md#sound-feed).

## sound.keep

```text
sound.keep value=TEXT
```

Saves the selected sound in the library as a preset of your own. The category is USER, or DRUM for a pad.

Table: Arguments of sound.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the preset, up to 14 characters. Without it, the page asks for a name. |

> **Note:** The preset is kept in the browser, not in the song.

```spl alone
track.select track=1
sound.keep value="RUBBER BASS"
```

The song does not change.

See also: [`preset.load`](cmd-sound.md#preset-load), [`preset.remove`](cmd-sound.md#preset-remove), [Songs and files](../files.md).

## sound.name

```text
sound.name value=NUMBER
```

Names the selected sound. A pad of a drum track takes the name when the track is in DRUMS.

Table: Arguments of sound.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | INIT | The new name, up to 24 characters. |

```spl alone
track.select track=1
sound.name value="RUBBER BASS"
```

```result
song.tracks[1].patch.name: was "INIT", now "RUBBER BASS"
```

See also: [`sound.keep`](cmd-sound.md#sound-keep), [`sound.init`](cmd-sound.md#sound-init), [`track.rename`](cmd-track.md#track-rename).

## sound.pad

```text
sound.pad pad=WHOLE
```

Selects a pad of the drum track and plays it for a moment, so that the sound commands act on it.

Table: Arguments of sound.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, 0 to 7. |

Needs: a selected track in DRUMS.

```spl alone
track.select track=0
sound.pad pad=2
sound.name value="CLOSED HAT"
```

```result
song.tracks[0].kit[2].name: was "PAD 3", now "CLOSED HAT"
```

See also: [`drum.pad`](cmd-drum.md#drum-pad), [`pad.select`](cmd-drum.md#pad-select), [Drum kits](../drum-kits.md).

## sound.put

```text
sound.put sound=MAP [name=TEXT] [lyric=TEXT] [kept=MAP] [card=TRUE]
```

Puts a whole sound on the selected track, or on the selected pad of a drum track: a patch, a drum kit, clips, a studio or a rack.

Table: Arguments of sound.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sound` | map | Yes |  |  | The sound: a map with one of `patch`, `kit`, `clips`, `studio` or `rack`. On a pad, only `patch`. |
| `name` | string | No |  |  | The name of the track, up to 24 letters. |
| `lyric` | string | No |  |  | The words it sings, set only when the track has none. |
| `kept` | map | No |  |  | What the track keeps of the kind it was, as it holds it. |
| `card` | true or false | No |  |  | `true` when the sound comes from a card of samples. The song then uses the General MIDI card. |

Needs: a selected track. Changes: the sound of the track, and its name.

Errors: `sound.put REFUSED` when the map holds no sound the track can take. An audio track takes clips only.

```spl alone
track.select track=2
sound.put sound={patch: song.tracks[0].patch} name="COPY"
say song.tracks[2].name
```

```result
COPY
```

See also: [`track.addPreset`](cmd-track.md#track-addpreset), [`patch.set`](cmd-view.md#patch-set).

## sound.remove

```text
sound.remove sound=WHOLE
```

Removes an added sound from the track. A section that chose it goes on with the sound of the section before.

Table: Arguments of sound.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sound` | whole number | Yes |  |  | The sound to remove, counted from 1. The sound at the front cannot be removed. |

Needs: a sound that `sound.add` made.

```spl alone
track.select track=2
sound.add
sound.remove sound=1
```

```result
song.tracks[2].sounds: removed
```

See also: [`sound.add`](cmd-sound.md#sound-add), [`sound.edit`](cmd-sound.md#sound-edit).

## sound.round

```text
sound.round
```

Makes two waves carry the blend of the four voices round and round, or lets the blend stand still again.

Needs: a melodic track.

```spl alone
track.select track=2
sound.blended
sound.round
```

```result
song.tracks[2].patch.lfo[0].rate: was 50, now 38
song.tracks[2].patch.lfo[0].retrig: was 1, now 0
song.tracks[2].patch.lfo[0].phase: added 0
song.tracks[2].patch.lfo[1].shape: was 7, now 0
and 9 more changes
```

See also: [`sound.blend`](cmd-sound.md#sound-blend), [`sound.blended`](cmd-sound.md#sound-blended).

## sound.voice

```text
sound.voice voice=WHOLE [settings=MAP]
```

Puts one whole voice in the sound, or takes it out.

Table: Arguments of sound.voice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | whole number | Yes |  |  | The leg of the path, counted from 0. |
| `settings` | map | No |  |  | The voice, as an operator of the song. Without it, the voice is taken out, with what it did to the others. |

Needs: a melodic track.

```spl alone
track.select track=2
sound.voice voice=3
```

```result
song.tracks[2].patch.ops[3].level: was 100, now 0
```

See also: [`sound.join`](cmd-sound.md#sound-join).

## Related topics

- [The sound of a track](../sound.md)
- [Tunings and scales](../tunings.md)
- [Songs and files](../files.md)
- [Models of instruments](../models.md)
