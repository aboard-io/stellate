# Motion commands

<!-- reference -->

Motion commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`motion.add`](#motion-add) | Add a shape to the stage. |
| [`motion.air`](#motion-air) | Make this scene layer 1's default picture, timed clips go in Sequence. |
| [`motion.at`](#motion-at) | The timeline's cursor in sixteenths: the time shown, and where a key goes. |
| [`motion.bars`](#motion-bars) | How many bars long the scene's timeline is. |
| [`motion.bg`](#motion-bg) | The stage's colour. 0 is the key: a KEY channel shows through it. |
| [`motion.del`](#motion-del) | Delete the selected shape and its keys. |
| [`motion.ease`](#motion-ease) | Easing from this key to the next. |
| [`motion.home`](#motion-home) | Channel 1 back in the middle, its own size, facing you. |
| [`motion.key`](#motion-key) | Save this pose at the cursor. |
| [`motion.keyDel`](#motion-keydel) | Remove the pose at the cursor. |
| [`motion.keyGo`](#motion-keygo) | The cursor to the shape's next key. |
| [`motion.layer`](#motion-layer) | Move layer 1: its place, size and turn, on MOTION. |
| [`motion.loop`](#motion-loop) | Loop the scene, or hold the last frame. |
| [`motion.name`](#motion-name) | Name this picture in Scenes and Sequence. |
| [`motion.new`](#motion-new) | Start an empty scene, two bars long. |
| [`motion.path`](#motion-path) | Draw a path for the shape to follow. Empty clears it. |
| [`motion.pick`](#motion-pick) | The selected shape. |
| [`motion.points`](#motion-points) | A POLY's corners about its middle, or a LATHE's profile. None: its own. |
| [`motion.pose`](#motion-pose) | A number of the pose at the cursor. |
| [`motion.raise`](#motion-raise) | Bring this shape in front of the one above it. |
| [`motion.remove`](#motion-remove) | Delete this scene and everything in it. |
| [`motion.scene`](#motion-scene) | Choose a scene to edit. |
| [`motion.set`](#motion-set) | A setting of the shape. |
| [`motion.slot`](#motion-slot) | The slot of the clip memory the scene is drawn into as it plays. |
| [`motion.tab`](#motion-tab) | The scene: its length, where it plays, camera, lights, cost. |
| [`motion.text`](#motion-text) | What the TEXT says, 24 letters at most. A LETTER solid: 8. |
| [`motion.tool`](#motion-tool) | What a drag on the stage does. |
| [`motion.track`](#motion-track) | The track whose notes trigger WAIT keys, VELOCITY and PITCH. |
| [`motion.wait`](#motion-wait) | Hold this key until the NOTES FROM track plays a note. |

## motion.add

```text
motion.add kind=TEXT [text=TEXT] [x=WHOLE] [y=WHOLE] [w=WHOLE] [h=WHOLE] [col=WHOLE] [n=WHOLE] [font=TEXT] [fit=WHOLE]
```

Add a shape to the stage.

Table: Arguments of motion.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  |  |
| `text` | string | No |  |  |  |
| `x` | whole number | No |  |  |  |
| `y` | whole number | No |  |  |  |
| `w` | whole number | No |  |  |  |
| `h` | whole number | No |  |  |  |
| `col` | whole number | No |  |  |  |
| `n` | whole number | No |  |  |  |
| `font` | string | No |  |  |  |
| `fit` | whole number | No |  |  |  |

See also: [`motion.air`](cmd-motion.md#motion-air), [`motion.at`](cmd-motion.md#motion-at).

## motion.air

```text
motion.air ch=WHOLE [key=TRUE]
```

Make this scene layer 1's default picture, timed clips go in Sequence.

Table: Arguments of motion.air

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `key` | true or false | No |  |  |  |

See also: [`motion.add`](cmd-motion.md#motion-add), [`motion.at`](cmd-motion.md#motion-at), [`motion.bars`](cmd-motion.md#motion-bars).

## motion.at

```text
motion.at value=NUMBER
```

The timeline's cursor in sixteenths: the time shown, and where a key goes.

Table: Arguments of motion.at

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`motion.add`](cmd-motion.md#motion-add), [`motion.air`](cmd-motion.md#motion-air), [`motion.bars`](cmd-motion.md#motion-bars), [`motion.bg`](cmd-motion.md#motion-bg).

## motion.bars

```text
motion.bars value=WHOLE
```

How many bars long the scene's timeline is.

Table: Arguments of motion.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.air`](cmd-motion.md#motion-air), [`motion.at`](cmd-motion.md#motion-at), [`motion.bg`](cmd-motion.md#motion-bg), [`motion.del`](cmd-motion.md#motion-del).

## motion.bg

```text
motion.bg value=WHOLE
```

The stage's colour. 0 is the key: a KEY channel shows through it.

Table: Arguments of motion.bg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.at`](cmd-motion.md#motion-at), [`motion.bars`](cmd-motion.md#motion-bars), [`motion.del`](cmd-motion.md#motion-del), [`motion.ease`](cmd-motion.md#motion-ease).

## motion.del

```text
motion.del
```

Delete the selected shape and its keys.

See also: [`motion.bars`](cmd-motion.md#motion-bars), [`motion.bg`](cmd-motion.md#motion-bg), [`motion.ease`](cmd-motion.md#motion-ease), [`motion.home`](cmd-motion.md#motion-home).

## motion.ease

```text
motion.ease value=WHOLE
```

Easing from this key to the next.

Table: Arguments of motion.ease

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.bg`](cmd-motion.md#motion-bg), [`motion.del`](cmd-motion.md#motion-del), [`motion.home`](cmd-motion.md#motion-home), [`motion.key`](cmd-motion.md#motion-key).

## motion.home

```text
motion.home ch=WHOLE
```

Channel 1 back in the middle, its own size, facing you.

Table: Arguments of motion.home

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`motion.del`](cmd-motion.md#motion-del), [`motion.ease`](cmd-motion.md#motion-ease), [`motion.key`](cmd-motion.md#motion-key), [`motion.keyDel`](cmd-motion.md#motion-keydel).

## motion.key

```text
motion.key [x=NUMBER] [y=NUMBER] [z=NUMBER] [s=NUMBER] [r=NUMBER] [rx=NUMBER] [ry=NUMBER] [p=NUMBER] [g=NUMBER]
```

Save this pose at the cursor.

Table: Arguments of motion.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | No |  |  |  |
| `y` | number | No |  |  |  |
| `z` | number | No |  |  |  |
| `s` | number | No |  |  |  |
| `r` | number | No |  |  |  |
| `rx` | number | No |  |  |  |
| `ry` | number | No |  |  |  |
| `p` | number | No |  |  |  |
| `g` | number | No |  |  |  |

See also: [`motion.ease`](cmd-motion.md#motion-ease), [`motion.home`](cmd-motion.md#motion-home), [`motion.keyDel`](cmd-motion.md#motion-keydel), [`motion.keyGo`](cmd-motion.md#motion-keygo).

## motion.keyDel

```text
motion.keyDel
```

Remove the pose at the cursor.

See also: [`motion.home`](cmd-motion.md#motion-home), [`motion.key`](cmd-motion.md#motion-key), [`motion.keyGo`](cmd-motion.md#motion-keygo), [`motion.layer`](cmd-motion.md#motion-layer).

## motion.keyGo

```text
motion.keyGo d=WHOLE
```

The cursor to the shape's next key.

Table: Arguments of motion.keyGo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`motion.key`](cmd-motion.md#motion-key), [`motion.keyDel`](cmd-motion.md#motion-keydel), [`motion.layer`](cmd-motion.md#motion-layer), [`motion.loop`](cmd-motion.md#motion-loop).

## motion.layer

```text
motion.layer ch=WHOLE
```

Move layer 1: its place, size and turn, on MOTION.

Table: Arguments of motion.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`motion.keyDel`](cmd-motion.md#motion-keydel), [`motion.keyGo`](cmd-motion.md#motion-keygo), [`motion.loop`](cmd-motion.md#motion-loop), [`motion.name`](cmd-motion.md#motion-name).

## motion.loop

```text
motion.loop
```

Loop the scene, or hold the last frame.

See also: [`motion.keyGo`](cmd-motion.md#motion-keygo), [`motion.layer`](cmd-motion.md#motion-layer), [`motion.name`](cmd-motion.md#motion-name), [`motion.new`](cmd-motion.md#motion-new).

## motion.name

```text
motion.name value=TEXT
```

Name this picture in Scenes and Sequence.

Table: Arguments of motion.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`motion.layer`](cmd-motion.md#motion-layer), [`motion.loop`](cmd-motion.md#motion-loop), [`motion.new`](cmd-motion.md#motion-new), [`motion.path`](cmd-motion.md#motion-path).

## motion.new

```text
motion.new [independent=WHOLE] [slot=WHOLE] [bars=WHOLE] [palette=LIST]
```

Start an empty scene, two bars long.

Table: Arguments of motion.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `independent` | whole number | No |  |  |  |
| `slot` | whole number | No |  |  |  |
| `bars` | whole number | No |  |  |  |
| `palette` | list | No |  |  |  |

See also: [`motion.loop`](cmd-motion.md#motion-loop), [`motion.name`](cmd-motion.md#motion-name), [`motion.path`](cmd-motion.md#motion-path), [`motion.pick`](cmd-motion.md#motion-pick).

## motion.path

```text
motion.path pts=LIST
```

Draw a path for the shape to follow. Empty clears it.

Table: Arguments of motion.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`motion.name`](cmd-motion.md#motion-name), [`motion.new`](cmd-motion.md#motion-new), [`motion.pick`](cmd-motion.md#motion-pick), [`motion.points`](cmd-motion.md#motion-points).

## motion.pick

```text
motion.pick value=WHOLE
```

The selected shape.

Table: Arguments of motion.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.new`](cmd-motion.md#motion-new), [`motion.path`](cmd-motion.md#motion-path), [`motion.points`](cmd-motion.md#motion-points), [`motion.pose`](cmd-motion.md#motion-pose).

## motion.points

```text
motion.points pts=LIST
```

A POLY's corners about its middle, or a LATHE's profile. None: its own.

Table: Arguments of motion.points

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  |  |

See also: [`motion.path`](cmd-motion.md#motion-path), [`motion.pick`](cmd-motion.md#motion-pick), [`motion.pose`](cmd-motion.md#motion-pose), [`motion.raise`](cmd-motion.md#motion-raise).

## motion.pose

```text
motion.pose key=TEXT value=NUMBER
```

A number of the pose at the cursor.

Table: Arguments of motion.pose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`motion.pick`](cmd-motion.md#motion-pick), [`motion.points`](cmd-motion.md#motion-points), [`motion.raise`](cmd-motion.md#motion-raise), [`motion.remove`](cmd-motion.md#motion-remove).

## motion.raise

```text
motion.raise d=WHOLE
```

Bring this shape in front of the one above it.

Table: Arguments of motion.raise

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`motion.points`](cmd-motion.md#motion-points), [`motion.pose`](cmd-motion.md#motion-pose), [`motion.remove`](cmd-motion.md#motion-remove), [`motion.scene`](cmd-motion.md#motion-scene).

## motion.remove

```text
motion.remove
```

Delete this scene and everything in it.

See also: [`motion.pose`](cmd-motion.md#motion-pose), [`motion.raise`](cmd-motion.md#motion-raise), [`motion.scene`](cmd-motion.md#motion-scene), [`motion.set`](cmd-motion.md#motion-set).

## motion.scene

```text
motion.scene value=WHOLE
```

Choose a scene to edit.

Table: Arguments of motion.scene

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.raise`](cmd-motion.md#motion-raise), [`motion.remove`](cmd-motion.md#motion-remove), [`motion.set`](cmd-motion.md#motion-set), [`motion.slot`](cmd-motion.md#motion-slot).

## motion.set

```text
motion.set key=TEXT value=WHOLE
```

A setting of the shape.

Table: Arguments of motion.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.remove`](cmd-motion.md#motion-remove), [`motion.scene`](cmd-motion.md#motion-scene), [`motion.slot`](cmd-motion.md#motion-slot), [`motion.tab`](cmd-motion.md#motion-tab).

## motion.slot

```text
motion.slot value=WHOLE
```

The slot of the clip memory the scene is drawn into as it plays.

Table: Arguments of motion.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.scene`](cmd-motion.md#motion-scene), [`motion.set`](cmd-motion.md#motion-set), [`motion.tab`](cmd-motion.md#motion-tab), [`motion.text`](cmd-motion.md#motion-text).

## motion.tab

```text
motion.tab key=TEXT
```

The scene: its length, where it plays, camera, lights, cost.

Table: Arguments of motion.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |

See also: [`motion.set`](cmd-motion.md#motion-set), [`motion.slot`](cmd-motion.md#motion-slot), [`motion.text`](cmd-motion.md#motion-text), [`motion.tool`](cmd-motion.md#motion-tool).

## motion.text

```text
motion.text value=TEXT
```

What the TEXT says, 24 letters at most. A LETTER solid: 8.

Table: Arguments of motion.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`motion.slot`](cmd-motion.md#motion-slot), [`motion.tab`](cmd-motion.md#motion-tab), [`motion.tool`](cmd-motion.md#motion-tool), [`motion.track`](cmd-motion.md#motion-track).

## motion.tool

```text
motion.tool key=TEXT
```

What a drag on the stage does.

Table: Arguments of motion.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |

See also: [`motion.tab`](cmd-motion.md#motion-tab), [`motion.text`](cmd-motion.md#motion-text), [`motion.track`](cmd-motion.md#motion-track), [`motion.wait`](cmd-motion.md#motion-wait).

## motion.track

```text
motion.track value=WHOLE
```

The track whose notes trigger WAIT keys, VELOCITY and PITCH.

Table: Arguments of motion.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`motion.text`](cmd-motion.md#motion-text), [`motion.tool`](cmd-motion.md#motion-tool), [`motion.wait`](cmd-motion.md#motion-wait).

## motion.wait

```text
motion.wait
```

Hold this key until the NOTES FROM track plays a note.

See also: [`motion.tool`](cmd-motion.md#motion-tool), [`motion.track`](cmd-motion.md#motion-track).
