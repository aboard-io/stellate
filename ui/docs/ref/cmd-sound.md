# Sound commands

<!-- reference -->

Sound commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`morph.aimPoint`](#morph-aimpoint) | Morph to a point in the cube. |
| [`morph.clear`](#morph-clear) | Remove every leg. |
| [`morph.delLeg`](#morph-delleg) | Remove this leg. |
| [`morph.from`](#morph-from) | Where it starts along HARMONICS. |
| [`morph.leg`](#morph-leg) | Change the leg's time. |
| [`morph.loop`](#morph-loop) | What the automorph does at the end of the path. |
| [`morph.move`](#morph-move) | Leg 1 ends here: a point in the cube (a frame it ended on becomes the point). |
| [`morph.on`](#morph-on) | Automorph on or off. It restarts on each note. On, it is the operator's MORPH. |
| [`morph.point`](#morph-point) | A leg's point. |
| [`morph.sync`](#morph-sync) | In milliseconds. Click to sync to the tempo. |
| [`morph.time`](#morph-time) | Leg time. |
| [`preset.delete`](#preset-delete) | Delete a preset. |
| [`preset.hear`](#preset-hear) | Hear the pattern once on DRUMS, before you load it. |
| [`preset.load`](#preset-load) | Load a preset. |
| [`presets.cat`](#presets-cat) | Preset category. |
| [`presets.feel`](#presets-feel) | Show THE LIBRARY by its feel or its tempo. |
| [`presets.kind`](#presets-kind) | Preset kind. |
| [`presets.pick`](#presets-pick) | Select a preset. |
| [`presets.search`](#presets-search) | Type part of a name, or of a genre: the list shows only those. |
| [`solid.add`](#solid-add) | Add a solid to the stage. |
| [`solid.amb`](#solid-amb) | Ambient light: lights every face evenly. |
| [`solid.cam`](#solid-cam) | The camera that sees the solids. |
| [`solid.camEase`](#solid-camease) | Camera easing from this key to the next. |
| [`solid.camKey`](#solid-camkey) | Set a camera and lighting key at the cursor. |
| [`solid.camKeyDel`](#solid-camkeydel) | Delete the camera key at the cursor. |
| [`solid.data`](#solid-data) | The chart's numbers, each with a name if you like: SALES 12, RENT 7. |
| [`solid.find`](#solid-find) | Search every folder by name. |
| [`solid.folder`](#solid-folder) | Which of the library's folders is shown. |
| [`solid.grow`](#solid-grow) | Build the chart up a piece at a time over its first bar (adds keys). |
| [`solid.import`](#solid-import) | Import an OBJ or STL model (simplified to fit the chip). |
| [`solid.lib`](#solid-lib) | Browse hundreds of 3D models. Click again to go back. |
| [`solid.light`](#solid-light) | A light on the solids (light 1). |
| [`solid.spin`](#solid-spin) | Spin the solid once around over the whole scene (adds two keys). |
| [`sound.add`](#sound-add) | Add a copy of this sound to the track, then change it: a section can switch back. |
| [`sound.algo`](#sound-algo) | Algorithm. |
| [`sound.audition`](#sound-audition) | Hold to hear a note as it plays now. Let go to hear its release. |
| [`sound.builtGm`](#sound-builtgm) | Load a General MIDI program or the GM drum kit, modelled with no samples. |
| [`sound.builtHybrid`](#sound-builthybrid) | Load a surreal electro-acoustic BUILT v2 hybrid instrument on operator A. |
| [`sound.edit`](#sound-edit) | Bring this sound to the front to edit it. The song still plays the same. |
| [`sound.gm`](#sound-gm) | Play one of THE GM CARD's sounds, by number. |
| [`sound.init`](#sound-init) | Reset this pad to a plain saw. |
| [`sound.keep`](#sound-keep) | Save this sound to the library as a user preset. |
| [`sound.name`](#sound-name) | Sound name. |
| [`sound.pad`](#sound-pad) | A pad. |
| [`sound.remove`](#sound-remove) | Remove this track sound. The sections that chose it keep the sound before. |
| [`sound.toChip`](#sound-tochip) | Chip voices and macros: arps, duties, noise drums, the buzzer. |
| [`sound.toDriver`](#sound-todriver) | The driver: arps, waves, pulse and filter, a tick at a time. |

## morph.aimPoint

```text
morph.aimPoint x=WHOLE y=WHOLE z=WHOLE
```

Morph to a point in the cube.

Table: Arguments of morph.aimPoint

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | Yes |  |  |  |
| `z` | whole number | Yes |  |  |  |

See also: [`morph.clear`](cmd-sound.md#morph-clear), [`morph.delLeg`](cmd-sound.md#morph-delleg).

## morph.clear

```text
morph.clear
```

Remove every leg.

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.delLeg`](cmd-sound.md#morph-delleg), [`morph.from`](cmd-sound.md#morph-from).

## morph.delLeg

```text
morph.delLeg k=WHOLE
```

Remove this leg.

Table: Arguments of morph.delLeg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.clear`](cmd-sound.md#morph-clear), [`morph.from`](cmd-sound.md#morph-from), [`morph.leg`](cmd-sound.md#morph-leg).

## morph.from

```text
morph.from axis=WHOLE value=WHOLE
```

Where it starts along HARMONICS.

Table: Arguments of morph.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`morph.clear`](cmd-sound.md#morph-clear), [`morph.delLeg`](cmd-sound.md#morph-delleg), [`morph.leg`](cmd-sound.md#morph-leg), [`morph.loop`](cmd-sound.md#morph-loop).

## morph.leg

```text
morph.leg k=WHOLE steps=WHOLE
```

Change the leg's time.

Table: Arguments of morph.leg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `steps` | whole number | Yes |  |  |  |

See also: [`morph.delLeg`](cmd-sound.md#morph-delleg), [`morph.from`](cmd-sound.md#morph-from), [`morph.loop`](cmd-sound.md#morph-loop), [`morph.move`](cmd-sound.md#morph-move).

## morph.loop

```text
morph.loop value=WHOLE
```

What the automorph does at the end of the path.

Table: Arguments of morph.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`morph.from`](cmd-sound.md#morph-from), [`morph.leg`](cmd-sound.md#morph-leg), [`morph.move`](cmd-sound.md#morph-move), [`morph.on`](cmd-sound.md#morph-on).

## morph.move

```text
morph.move k=WHOLE x=WHOLE y=WHOLE z=WHOLE
```

Leg 1 ends here: a point in the cube (a frame it ended on becomes the point).

Table: Arguments of morph.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | Yes |  |  |  |
| `z` | whole number | Yes |  |  |  |

See also: [`morph.leg`](cmd-sound.md#morph-leg), [`morph.loop`](cmd-sound.md#morph-loop), [`morph.on`](cmd-sound.md#morph-on), [`morph.point`](cmd-sound.md#morph-point).

## morph.on

```text
morph.on
```

Automorph on or off. It restarts on each note. On, it is the operator's MORPH.

See also: [`morph.loop`](cmd-sound.md#morph-loop), [`morph.move`](cmd-sound.md#morph-move), [`morph.point`](cmd-sound.md#morph-point), [`morph.sync`](cmd-sound.md#morph-sync).

## morph.point

```text
morph.point axis=WHOLE k=WHOLE value=WHOLE
```

A leg's point.

Table: Arguments of morph.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`morph.move`](cmd-sound.md#morph-move), [`morph.on`](cmd-sound.md#morph-on), [`morph.sync`](cmd-sound.md#morph-sync), [`morph.time`](cmd-sound.md#morph-time).

## morph.sync

```text
morph.sync k=WHOLE
```

In milliseconds. Click to sync to the tempo.

Table: Arguments of morph.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`morph.on`](cmd-sound.md#morph-on), [`morph.point`](cmd-sound.md#morph-point), [`morph.time`](cmd-sound.md#morph-time).

## morph.time

```text
morph.time k=WHOLE [sync=WHOLE] [time=WHOLE]
```

Leg time.

Table: Arguments of morph.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `sync` | whole number | No |  |  |  |
| `time` | whole number | No |  |  |  |

See also: [`morph.point`](cmd-sound.md#morph-point), [`morph.sync`](cmd-sound.md#morph-sync).

## preset.delete

```text
preset.delete kind=TEXT name=TEXT
```

Delete a preset.

Table: Arguments of preset.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`preset.hear`](cmd-sound.md#preset-hear), [`preset.load`](cmd-sound.md#preset-load).

## preset.hear

```text
preset.hear for=TEXT name=TEXT
```

Hear the pattern once on DRUMS, before you load it.

Table: Arguments of preset.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `for` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

See also: [`preset.delete`](cmd-sound.md#preset-delete), [`preset.load`](cmd-sound.md#preset-load).

## preset.load

```text
preset.load for=TEXT name=TEXT [pad=WHOLE] [slot=WHOLE] [t=WHOLE] [op=WHOLE]
```

Load a preset.

Table: Arguments of preset.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `for` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`preset.delete`](cmd-sound.md#preset-delete), [`preset.hear`](cmd-sound.md#preset-hear).

## presets.cat

```text
presets.cat cat=TEXT
```

Preset category.

Table: Arguments of presets.cat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cat` | string | Yes |  |  |  |

See also: [`presets.feel`](cmd-sound.md#presets-feel), [`presets.kind`](cmd-sound.md#presets-kind).

## presets.feel

```text
presets.feel value=WHOLE
```

Show THE LIBRARY by its feel or its tempo.

Table: Arguments of presets.feel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`presets.cat`](cmd-sound.md#presets-cat), [`presets.kind`](cmd-sound.md#presets-kind), [`presets.pick`](cmd-sound.md#presets-pick).

## presets.kind

```text
presets.kind v=WHOLE
```

Preset kind.

Table: Arguments of presets.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`presets.cat`](cmd-sound.md#presets-cat), [`presets.feel`](cmd-sound.md#presets-feel), [`presets.pick`](cmd-sound.md#presets-pick), [`presets.search`](cmd-sound.md#presets-search).

## presets.pick

```text
presets.pick i=WHOLE
```

Select a preset.

Table: Arguments of presets.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`presets.feel`](cmd-sound.md#presets-feel), [`presets.kind`](cmd-sound.md#presets-kind), [`presets.search`](cmd-sound.md#presets-search).

## presets.search

```text
presets.search value=TEXT
```

Type part of a name, or of a genre: the list shows only those.

Table: Arguments of presets.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`presets.kind`](cmd-sound.md#presets-kind), [`presets.pick`](cmd-sound.md#presets-pick).

## solid.add

```text
solid.add [kind=TEXT] [text=TEXT] [x=WHOLE] [y=WHOLE] [w=WHOLE] [h=WHOLE] [col=WHOLE] [n=WHOLE] [item=TEXT] [mesh=TEXT] [data=MAP|TEXT] [chart=TEXT]
```

Add a solid to the stage.

Table: Arguments of solid.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | No |  |  |  |
| `text` | string | No |  |  |  |
| `x` | whole number | No |  |  |  |
| `y` | whole number | No |  |  |  |
| `w` | whole number | No |  |  |  |
| `h` | whole number | No |  |  |  |
| `col` | whole number | No |  |  |  |
| `n` | whole number | No |  |  |  |
| `item` | string | No |  |  |  |
| `mesh` | string | No |  |  |  |
| `data` | map or string | No |  |  |  |
| `chart` | string | No |  |  |  |

See also: [`solid.amb`](cmd-sound.md#solid-amb), [`solid.cam`](cmd-sound.md#solid-cam).

## solid.amb

```text
solid.amb value=WHOLE
```

Ambient light: lights every face evenly.

Table: Arguments of solid.amb

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`solid.add`](cmd-sound.md#solid-add), [`solid.cam`](cmd-sound.md#solid-cam), [`solid.camEase`](cmd-sound.md#solid-camease).

## solid.cam

```text
solid.cam key=TEXT value=WHOLE
```

The camera that sees the solids.

Table: Arguments of solid.cam

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`solid.add`](cmd-sound.md#solid-add), [`solid.amb`](cmd-sound.md#solid-amb), [`solid.camEase`](cmd-sound.md#solid-camease), [`solid.camKey`](cmd-sound.md#solid-camkey).

## solid.camEase

```text
solid.camEase value=WHOLE
```

Camera easing from this key to the next.

Table: Arguments of solid.camEase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`solid.amb`](cmd-sound.md#solid-amb), [`solid.cam`](cmd-sound.md#solid-cam), [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.camKeyDel`](cmd-sound.md#solid-camkeydel).

## solid.camKey

```text
solid.camKey
```

Set a camera and lighting key at the cursor.

See also: [`solid.cam`](cmd-sound.md#solid-cam), [`solid.camEase`](cmd-sound.md#solid-camease), [`solid.camKeyDel`](cmd-sound.md#solid-camkeydel), [`solid.data`](cmd-sound.md#solid-data).

## solid.camKeyDel

```text
solid.camKeyDel
```

Delete the camera key at the cursor.

See also: [`solid.camEase`](cmd-sound.md#solid-camease), [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.data`](cmd-sound.md#solid-data), [`solid.find`](cmd-sound.md#solid-find).

## solid.data

```text
solid.data value=MAP|TEXT
```

The chart's numbers, each with a name if you like: SALES 12, RENT 7.

Table: Arguments of solid.data

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map or string | Yes |  |  |  |

See also: [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.camKeyDel`](cmd-sound.md#solid-camkeydel), [`solid.find`](cmd-sound.md#solid-find), [`solid.folder`](cmd-sound.md#solid-folder).

## solid.find

```text
solid.find value=TEXT
```

Search every folder by name.

Table: Arguments of solid.find

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`solid.camKeyDel`](cmd-sound.md#solid-camkeydel), [`solid.data`](cmd-sound.md#solid-data), [`solid.folder`](cmd-sound.md#solid-folder), [`solid.grow`](cmd-sound.md#solid-grow).

## solid.folder

```text
solid.folder value=WHOLE
```

Which of the library's folders is shown.

Table: Arguments of solid.folder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`solid.data`](cmd-sound.md#solid-data), [`solid.find`](cmd-sound.md#solid-find), [`solid.grow`](cmd-sound.md#solid-grow), [`solid.import`](cmd-sound.md#solid-import).

## solid.grow

```text
solid.grow [beats=WHOLE]
```

Build the chart up a piece at a time over its first bar (adds keys).

Table: Arguments of solid.grow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beats` | whole number | No |  |  |  |

See also: [`solid.find`](cmd-sound.md#solid-find), [`solid.folder`](cmd-sound.md#solid-folder), [`solid.import`](cmd-sound.md#solid-import), [`solid.lib`](cmd-sound.md#solid-lib).

## solid.import

```text
solid.import
```

Import an OBJ or STL model (simplified to fit the chip).

See also: [`solid.folder`](cmd-sound.md#solid-folder), [`solid.grow`](cmd-sound.md#solid-grow), [`solid.lib`](cmd-sound.md#solid-lib), [`solid.light`](cmd-sound.md#solid-light).

## solid.lib

```text
solid.lib [on=WHOLE]
```

Browse hundreds of 3D models. Click again to go back.

Table: Arguments of solid.lib

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No |  |  |  |

See also: [`solid.grow`](cmd-sound.md#solid-grow), [`solid.import`](cmd-sound.md#solid-import), [`solid.light`](cmd-sound.md#solid-light), [`solid.spin`](cmd-sound.md#solid-spin).

## solid.light

```text
solid.light n=WHOLE key=TEXT value=WHOLE
```

A light on the solids (light 1).

Table: Arguments of solid.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`solid.import`](cmd-sound.md#solid-import), [`solid.lib`](cmd-sound.md#solid-lib), [`solid.spin`](cmd-sound.md#solid-spin).

## solid.spin

```text
solid.spin [turns=WHOLE] [tip=WHOLE]
```

Spin the solid once around over the whole scene (adds two keys).

Table: Arguments of solid.spin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `turns` | whole number | No |  |  |  |
| `tip` | whole number | No |  |  |  |

See also: [`solid.lib`](cmd-sound.md#solid-lib), [`solid.light`](cmd-sound.md#solid-light).

## sound.add

```text
sound.add
```

Add a copy of this sound to the track, then change it: a section can switch back.

See also: [`sound.algo`](cmd-sound.md#sound-algo), [`sound.audition`](cmd-sound.md#sound-audition).

## sound.algo

```text
sound.algo value=WHOLE
```

Algorithm.

Table: Arguments of sound.algo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sound.add`](cmd-sound.md#sound-add), [`sound.audition`](cmd-sound.md#sound-audition), [`sound.builtGm`](cmd-sound.md#sound-builtgm).

## sound.audition

```text
sound.audition [on=TRUE] [tap=TRUE]
```

Hold to hear a note as it plays now. Let go to hear its release.

Table: Arguments of sound.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  |  |
| `tap` | true or false | No |  |  |  |

See also: [`sound.add`](cmd-sound.md#sound-add), [`sound.algo`](cmd-sound.md#sound-algo), [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid).

## sound.builtGm

```text
sound.builtGm value=WHOLE
```

Load a General MIDI program or the GM drum kit, modelled with no samples.

Table: Arguments of sound.builtGm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sound.algo`](cmd-sound.md#sound-algo), [`sound.audition`](cmd-sound.md#sound-audition), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid), [`sound.edit`](cmd-sound.md#sound-edit).

## sound.builtHybrid

```text
sound.builtHybrid name=TEXT
```

Load a surreal electro-acoustic BUILT v2 hybrid instrument on operator A.

Table: Arguments of sound.builtHybrid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`sound.audition`](cmd-sound.md#sound-audition), [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`sound.edit`](cmd-sound.md#sound-edit), [`sound.gm`](cmd-sound.md#sound-gm).

## sound.edit

```text
sound.edit p=WHOLE
```

Bring this sound to the front to edit it. The song still plays the same.

Table: Arguments of sound.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid), [`sound.gm`](cmd-sound.md#sound-gm), [`sound.init`](cmd-sound.md#sound-init).

## sound.gm

```text
sound.gm value=WHOLE
```

Play one of THE GM CARD's sounds, by number.

Table: Arguments of sound.gm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid), [`sound.edit`](cmd-sound.md#sound-edit), [`sound.init`](cmd-sound.md#sound-init), [`sound.keep`](cmd-sound.md#sound-keep).

## sound.init

```text
sound.init
```

Reset this pad to a plain saw.

See also: [`sound.edit`](cmd-sound.md#sound-edit), [`sound.gm`](cmd-sound.md#sound-gm), [`sound.keep`](cmd-sound.md#sound-keep), [`sound.name`](cmd-sound.md#sound-name).

## sound.keep

```text
sound.keep value=TEXT
```

Save this sound to the library as a user preset.

Table: Arguments of sound.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`sound.gm`](cmd-sound.md#sound-gm), [`sound.init`](cmd-sound.md#sound-init), [`sound.name`](cmd-sound.md#sound-name), [`sound.pad`](cmd-sound.md#sound-pad).

## sound.name

```text
sound.name value=NUMBER
```

Sound name.

Table: Arguments of sound.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | INIT |  |

See also: [`sound.init`](cmd-sound.md#sound-init), [`sound.keep`](cmd-sound.md#sound-keep), [`sound.pad`](cmd-sound.md#sound-pad), [`sound.remove`](cmd-sound.md#sound-remove).

## sound.pad

```text
sound.pad pad=WHOLE
```

A pad.

Table: Arguments of sound.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |

See also: [`sound.keep`](cmd-sound.md#sound-keep), [`sound.name`](cmd-sound.md#sound-name), [`sound.remove`](cmd-sound.md#sound-remove), [`sound.toChip`](cmd-sound.md#sound-tochip).

## sound.remove

```text
sound.remove p=WHOLE
```

Remove this track sound. The sections that chose it keep the sound before.

Table: Arguments of sound.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`sound.name`](cmd-sound.md#sound-name), [`sound.pad`](cmd-sound.md#sound-pad), [`sound.toChip`](cmd-sound.md#sound-tochip), [`sound.toDriver`](cmd-sound.md#sound-todriver).

## sound.toChip

```text
sound.toChip
```

Chip voices and macros: arps, duties, noise drums, the buzzer.

See also: [`sound.pad`](cmd-sound.md#sound-pad), [`sound.remove`](cmd-sound.md#sound-remove), [`sound.toDriver`](cmd-sound.md#sound-todriver).

## sound.toDriver

```text
sound.toDriver
```

The driver: arps, waves, pulse and filter, a tick at a time.

See also: [`sound.remove`](cmd-sound.md#sound-remove), [`sound.toChip`](cmd-sound.md#sound-tochip).
