# Operator commands

<!-- reference -->

Operator commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`cube.focus`](#cube-focus) | Lay the cube large over the page to turn it and place or type the point. |
| [`cube.make`](#cube-make) | Run a script that makes a cube. |
| [`cube.path`](#cube-path) | Start a path where the point stands. Then each click in the cube adds a place. |
| [`cube.rec`](#cube-rec) | Arm: the next drag of the point is recorded as a path that loops. |
| [`cube.try`](#cube-try) | The operator you are on plays a set, and a note plays. |
| [`cube.view`](#cube-view) | Turn the cube to look at it from another side. |
| [`cube.wander`](#cube-wander) | Make a looping path that wanders round the point. Again for another. |
| [`fm.bankSave`](#fm-banksave) | Save the bank of 32 as a file (.syx), its performances with it. |
| [`fm.export`](#fm-export) | Save the voice as a file (.syx) the original reads. |
| [`fm.exportBank`](#fm-exportbank) | Save a bank of 32 (.syx): the user presets of this kind in this sound's category. |
| [`fm.import`](#fm-import) | Read a six- or four-operator bank or voice (.syx) into your presets. |
| [`fm.listen`](#fm-listen) | Wait for a voice or a bank sent over MIDI, and read it in. |
| [`fm.name`](#fm-name) | Name the voice: ten characters, as the file holds it. |
| [`fm.op`](#fm-op) |  |
| [`fm.send`](#fm-send) | Send the voice out over MIDI, to a synth that reads it. |
| [`fm.slot`](#fm-slot) | Pick this slot of the bank. |
| [`fm.slotHear`](#fm-slothear) | Put the slot's voice on the sound and play a note. |
| [`fm.slotMove`](#fm-slotmove) | Move the slot down the bank. |
| [`fm.slotName`](#fm-slotname) | Rename the slot's voice: ten characters. |
| [`fm.slotSend`](#fm-slotsend) | Put the slot's voice on DRUMS. |
| [`fm.slotStore`](#fm-slotstore) | Store the sound's FM voice in the slot. |
| [`fm.value`](#fm-value) | A number of an FM voice. |
| [`fm.view`](#fm-view) | Fm view. |
| [`fm.wide`](#fm-wide) | Edit the voice across the whole width: its operators, envelopes and algorithm. |
| [`op.chorus`](#op-chorus) | Unison by a ratio: 1.005 thickens, 2.010 rings like a bell. OFF, SPRD tunes it. |
| [`op.copy`](#op-copy) | Copy this operator to the next one. |
| [`op.face`](#op-face) | Pitch, unison, pan and the volume envelope. |
| [`op.init`](#op-init) | Reset this operator, keeping its kind. |
| [`op.keep`](#op-keep) | Keep this operator as a sound of your own, its shape the outline after. |
| [`op.kind`](#op-kind) | Operator kind. |
| [`op.live`](#op-live) | Play its voice design itself as the note sounds. |
| [`op.modular`](#op-modular) | Make operator A a modular synth. |
| [`op.morph`](#op-morph) | Move through the frames automatically. Set the path on the TABLE page. |
| [`op.morphAxis`](#op-morphaxis) | Which way through the table the envelope moves. |
| [`op.morphDepth`](#op-morphdepth) | How far the envelope moves the table at its peak. Below 0 it moves back. |
| [`op.morphMode`](#op-morphmode) | Moves through the table with an envelope (ENV) or along a path set on TABLE (AUTO). |
| [`op.partial`](#op-partial) | Draw the partials: the first is the note, the next an octave up, and so on. |
| [`op.rack`](#op-rack) | Open its design on DESIGN: its modules, knobs and cables. |
| [`op.rackKnob`](#op-rackknob) | Knob 1 of its design. |
| [`op.resynth`](#op-resynth) | Keep the sample's partials with the song, to edit. Until then, found as it plays. |
| [`op.rsPartial`](#op-rspartial) | A partial found in the sample: how loud at its loudest, its own envelope kept. |
| [`op.sample`](#op-sample) | A sample. |
| [`op.select`](#op-select) | An operator. |
| [`op.shape`](#op-shape) | The shape. |
| [`op.slice`](#op-slice) | All of the sample, the slice under each key, or one slice. |
| [`op.tab`](#op-tab) | Operator tab. |
| [`op.table`](#op-table) | Wavetable set. |
| [`op.toTable`](#op-totable) | Open the wavetable on the TABLE page. |
| [`op.trick`](#op-trick) | Ring: its sign flips with that operator, the STELLATE 84 way. |
| [`op.value`](#op-value) | An operator setting. |

## cube.focus

```text
cube.focus id=TEXT
```

Lay the cube large over the page to turn it and place or type the point.

Table: Arguments of cube.focus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`cube.make`](cmd-op.md#cube-make), [`cube.path`](cmd-op.md#cube-path).

## cube.make

```text
cube.make script=TEXT
```

Run a script that makes a cube.

Table: Arguments of cube.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `script` | string | Yes |  |  |  |

See also: [`cube.focus`](cmd-op.md#cube-focus), [`cube.path`](cmd-op.md#cube-path), [`cube.rec`](cmd-op.md#cube-rec).

## cube.path

```text
cube.path k=WHOLE
```

Start a path where the point stands. Then each click in the cube adds a place.

Table: Arguments of cube.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`cube.focus`](cmd-op.md#cube-focus), [`cube.make`](cmd-op.md#cube-make), [`cube.rec`](cmd-op.md#cube-rec), [`cube.try`](cmd-op.md#cube-try).

## cube.rec

```text
cube.rec id=TEXT
```

Arm: the next drag of the point is recorded as a path that loops.

Table: Arguments of cube.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`cube.make`](cmd-op.md#cube-make), [`cube.path`](cmd-op.md#cube-path), [`cube.try`](cmd-op.md#cube-try), [`cube.view`](cmd-op.md#cube-view).

## cube.try

```text
cube.try name=TEXT [lfo=TRUE]
```

The operator you are on plays a set, and a note plays.

Table: Arguments of cube.try

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `lfo` | true or false | No |  |  |  |

See also: [`cube.path`](cmd-op.md#cube-path), [`cube.rec`](cmd-op.md#cube-rec), [`cube.view`](cmd-op.md#cube-view), [`cube.wander`](cmd-op.md#cube-wander).

## cube.view

```text
cube.view id=TEXT [v=TEXT] [yaw=NUMBER] [pitch=NUMBER]
```

Turn the cube to look at it from another side.

Table: Arguments of cube.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `v` | string | No |  |  |  |
| `yaw` | number | No |  |  |  |
| `pitch` | number | No |  |  |  |

See also: [`cube.rec`](cmd-op.md#cube-rec), [`cube.try`](cmd-op.md#cube-try), [`cube.wander`](cmd-op.md#cube-wander).

## cube.wander

```text
cube.wander k=WHOLE [seed=WHOLE]
```

Make a looping path that wanders round the point. Again for another.

Table: Arguments of cube.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`cube.try`](cmd-op.md#cube-try), [`cube.view`](cmd-op.md#cube-view).

## fm.bankSave

```text
fm.bankSave
```

Save the bank of 32 as a file (.syx), its performances with it.

See also: [`fm.export`](cmd-op.md#fm-export), [`fm.exportBank`](cmd-op.md#fm-exportbank).

## fm.export

```text
fm.export k=WHOLE
```

Save the voice as a file (.syx) the original reads.

Table: Arguments of fm.export

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fm.bankSave`](cmd-op.md#fm-banksave), [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.import`](cmd-op.md#fm-import).

## fm.exportBank

```text
fm.exportBank k=WHOLE
```

Save a bank of 32 (.syx): the user presets of this kind in this sound's category.

Table: Arguments of fm.exportBank

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fm.bankSave`](cmd-op.md#fm-banksave), [`fm.export`](cmd-op.md#fm-export), [`fm.import`](cmd-op.md#fm-import), [`fm.listen`](cmd-op.md#fm-listen).

## fm.import

```text
fm.import
```

Read a six- or four-operator bank or voice (.syx) into your presets.

See also: [`fm.export`](cmd-op.md#fm-export), [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.listen`](cmd-op.md#fm-listen), [`fm.name`](cmd-op.md#fm-name).

## fm.listen

```text
fm.listen
```

Wait for a voice or a bank sent over MIDI, and read it in.

See also: [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.import`](cmd-op.md#fm-import), [`fm.name`](cmd-op.md#fm-name), [`fm.op`](cmd-op.md#fm-op).

## fm.name

```text
fm.name k=WHOLE value=TEXT
```

Name the voice: ten characters, as the file holds it.

Table: Arguments of fm.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`fm.import`](cmd-op.md#fm-import), [`fm.listen`](cmd-op.md#fm-listen), [`fm.op`](cmd-op.md#fm-op), [`fm.send`](cmd-op.md#fm-send).

## fm.op

```text
fm.op k=WHOLE op=WHOLE
```

Table: Arguments of fm.op

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `op` | whole number | Yes |  |  |  |

See also: [`fm.listen`](cmd-op.md#fm-listen), [`fm.name`](cmd-op.md#fm-name), [`fm.send`](cmd-op.md#fm-send), [`fm.slot`](cmd-op.md#fm-slot).

## fm.send

```text
fm.send k=WHOLE
```

Send the voice out over MIDI, to a synth that reads it.

Table: Arguments of fm.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fm.name`](cmd-op.md#fm-name), [`fm.op`](cmd-op.md#fm-op), [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotHear`](cmd-op.md#fm-slothear).

## fm.slot

```text
fm.slot i=WHOLE
```

Pick this slot of the bank.

Table: Arguments of fm.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`fm.op`](cmd-op.md#fm-op), [`fm.send`](cmd-op.md#fm-send), [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotMove`](cmd-op.md#fm-slotmove).

## fm.slotHear

```text
fm.slotHear i=WHOLE
```

Put the slot's voice on the sound and play a note.

Table: Arguments of fm.slotHear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`fm.send`](cmd-op.md#fm-send), [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotMove`](cmd-op.md#fm-slotmove), [`fm.slotName`](cmd-op.md#fm-slotname).

## fm.slotMove

```text
fm.slotMove i=WHOLE d=WHOLE
```

Move the slot down the bank.

Table: Arguments of fm.slotMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `d` | whole number | Yes |  |  |  |

See also: [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.slotSend`](cmd-op.md#fm-slotsend).

## fm.slotName

```text
fm.slotName i=WHOLE value=TEXT
```

Rename the slot's voice: ten characters.

Table: Arguments of fm.slotName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotMove`](cmd-op.md#fm-slotmove), [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.slotStore`](cmd-op.md#fm-slotstore).

## fm.slotSend

```text
fm.slotSend i=WHOLE [t=WHOLE]
```

Put the slot's voice on DRUMS.

Table: Arguments of fm.slotSend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `t` | whole number | No |  |  |  |

See also: [`fm.slotMove`](cmd-op.md#fm-slotmove), [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.value`](cmd-op.md#fm-value).

## fm.slotStore

```text
fm.slotStore i=WHOLE
```

Store the sound's FM voice in the slot.

Table: Arguments of fm.slotStore

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.value`](cmd-op.md#fm-value), [`fm.view`](cmd-op.md#fm-view).

## fm.value

```text
fm.value k=WHOLE i=WHOLE value=NUMBER
```

A number of an FM voice.

Table: Arguments of fm.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.view`](cmd-op.md#fm-view), [`fm.wide`](cmd-op.md#fm-wide).

## fm.view

```text
fm.view v=WHOLE
```

Fm view.

Table: Arguments of fm.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.value`](cmd-op.md#fm-value), [`fm.wide`](cmd-op.md#fm-wide).

## fm.wide

```text
fm.wide k=WHOLE
```

Edit the voice across the whole width: its operators, envelopes and algorithm.

Table: Arguments of fm.wide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fm.value`](cmd-op.md#fm-value), [`fm.view`](cmd-op.md#fm-view).

## op.chorus

```text
op.chorus k=WHOLE value=NUMBER
```

Unison by a ratio: 1.005 thickens, 2.010 rings like a bell. OFF, SPRD tunes it.

Table: Arguments of op.chorus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 8 |  |  |

See also: [`op.copy`](cmd-op.md#op-copy), [`op.face`](cmd-op.md#op-face).

## op.copy

```text
op.copy k=WHOLE
```

Copy this operator to the next one.

Table: Arguments of op.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.chorus`](cmd-op.md#op-chorus), [`op.face`](cmd-op.md#op-face), [`op.init`](cmd-op.md#op-init).

## op.face

```text
op.face k=WHOLE v=WHOLE
```

Pitch, unison, pan and the volume envelope.

Table: Arguments of op.face

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`op.chorus`](cmd-op.md#op-chorus), [`op.copy`](cmd-op.md#op-copy), [`op.init`](cmd-op.md#op-init), [`op.keep`](cmd-op.md#op-keep).

## op.init

```text
op.init k=WHOLE
```

Reset this operator, keeping its kind.

Table: Arguments of op.init

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.copy`](cmd-op.md#op-copy), [`op.face`](cmd-op.md#op-face), [`op.keep`](cmd-op.md#op-keep), [`op.kind`](cmd-op.md#op-kind).

## op.keep

```text
op.keep k=WHOLE value=TEXT
```

Keep this operator as a sound of your own, its shape the outline after.

Table: Arguments of op.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`op.face`](cmd-op.md#op-face), [`op.init`](cmd-op.md#op-init), [`op.kind`](cmd-op.md#op-kind), [`op.live`](cmd-op.md#op-live).

## op.kind

```text
op.kind k=WHOLE type=TEXT
```

Operator kind.

Table: Arguments of op.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `type` | string | Yes |  |  |  |

See also: [`op.init`](cmd-op.md#op-init), [`op.keep`](cmd-op.md#op-keep), [`op.live`](cmd-op.md#op-live), [`op.modular`](cmd-op.md#op-modular).

## op.live

```text
op.live k=WHOLE
```

Play its voice design itself as the note sounds.

Table: Arguments of op.live

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.keep`](cmd-op.md#op-keep), [`op.kind`](cmd-op.md#op-kind), [`op.modular`](cmd-op.md#op-modular), [`op.morph`](cmd-op.md#op-morph).

## op.modular

```text
op.modular k=WHOLE name=TEXT
```

Make operator A a modular synth.

Table: Arguments of op.modular

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

See also: [`op.kind`](cmd-op.md#op-kind), [`op.live`](cmd-op.md#op-live), [`op.morph`](cmd-op.md#op-morph), [`op.morphAxis`](cmd-op.md#op-morphaxis).

## op.morph

```text
op.morph k=WHOLE
```

Move through the frames automatically. Set the path on the TABLE page.

Table: Arguments of op.morph

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.live`](cmd-op.md#op-live), [`op.modular`](cmd-op.md#op-modular), [`op.morphAxis`](cmd-op.md#op-morphaxis), [`op.morphDepth`](cmd-op.md#op-morphdepth).

## op.morphAxis

```text
op.morphAxis k=WHOLE value=WHOLE
```

Which way through the table the envelope moves.

Table: Arguments of op.morphAxis

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.modular`](cmd-op.md#op-modular), [`op.morph`](cmd-op.md#op-morph), [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphMode`](cmd-op.md#op-morphmode).

## op.morphDepth

```text
op.morphDepth k=WHOLE value=WHOLE
```

How far the envelope moves the table at its peak. Below 0 it moves back.

Table: Arguments of op.morphDepth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes | -100 to 100 |  |  |

See also: [`op.morph`](cmd-op.md#op-morph), [`op.morphAxis`](cmd-op.md#op-morphaxis), [`op.morphMode`](cmd-op.md#op-morphmode), [`op.partial`](cmd-op.md#op-partial).

## op.morphMode

```text
op.morphMode k=WHOLE value=WHOLE
```

Moves through the table with an envelope (ENV) or along a path set on TABLE (AUTO).

Table: Arguments of op.morphMode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.morphAxis`](cmd-op.md#op-morphaxis), [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.partial`](cmd-op.md#op-partial), [`op.rack`](cmd-op.md#op-rack).

## op.partial

```text
op.partial h=WHOLE k=WHOLE value=WHOLE
```

Draw the partials: the first is the note, the next an octave up, and so on.

Table: Arguments of op.partial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphMode`](cmd-op.md#op-morphmode), [`op.rack`](cmd-op.md#op-rack), [`op.rackKnob`](cmd-op.md#op-rackknob).

## op.rack

```text
op.rack k=WHOLE
```

Open its design on DESIGN: its modules, knobs and cables.

Table: Arguments of op.rack

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.morphMode`](cmd-op.md#op-morphmode), [`op.partial`](cmd-op.md#op-partial), [`op.rackKnob`](cmd-op.md#op-rackknob), [`op.resynth`](cmd-op.md#op-resynth).

## op.rackKnob

```text
op.rackKnob k=WHOLE n=WHOLE value=WHOLE
```

Knob 1 of its design.

Table: Arguments of op.rackKnob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.partial`](cmd-op.md#op-partial), [`op.rack`](cmd-op.md#op-rack), [`op.resynth`](cmd-op.md#op-resynth), [`op.rsPartial`](cmd-op.md#op-rspartial).

## op.resynth

```text
op.resynth k=WHOLE
```

Keep the sample's partials with the song, to edit. Until then, found as it plays.

Table: Arguments of op.resynth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.rack`](cmd-op.md#op-rack), [`op.rackKnob`](cmd-op.md#op-rackknob), [`op.rsPartial`](cmd-op.md#op-rspartial), [`op.sample`](cmd-op.md#op-sample).

## op.rsPartial

```text
op.rsPartial h=WHOLE k=WHOLE value=WHOLE
```

A partial found in the sample: how loud at its loudest, its own envelope kept.

Table: Arguments of op.rsPartial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.rackKnob`](cmd-op.md#op-rackknob), [`op.resynth`](cmd-op.md#op-resynth), [`op.sample`](cmd-op.md#op-sample), [`op.select`](cmd-op.md#op-select).

## op.sample

```text
op.sample group=TEXT k=WHOLE
```

A sample.

Table: Arguments of op.sample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`op.resynth`](cmd-op.md#op-resynth), [`op.rsPartial`](cmd-op.md#op-rspartial), [`op.select`](cmd-op.md#op-select), [`op.shape`](cmd-op.md#op-shape).

## op.select

```text
op.select k=WHOLE
```

An operator.

Table: Arguments of op.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.rsPartial`](cmd-op.md#op-rspartial), [`op.sample`](cmd-op.md#op-sample), [`op.shape`](cmd-op.md#op-shape), [`op.slice`](cmd-op.md#op-slice).

## op.shape

```text
op.shape k=WHOLE table=TEXT [x=WHOLE]
```

The shape.

Table: Arguments of op.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `table` | string | Yes |  |  |  |
| `x` | whole number | No |  |  |  |

See also: [`op.sample`](cmd-op.md#op-sample), [`op.select`](cmd-op.md#op-select), [`op.slice`](cmd-op.md#op-slice), [`op.tab`](cmd-op.md#op-tab).

## op.slice

```text
op.slice k=WHOLE value=WHOLE
```

All of the sample, the slice under each key, or one slice.

Table: Arguments of op.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.select`](cmd-op.md#op-select), [`op.shape`](cmd-op.md#op-shape), [`op.tab`](cmd-op.md#op-tab), [`op.table`](cmd-op.md#op-table).

## op.tab

```text
op.tab k=WHOLE tab=TEXT
```

Operator tab.

Table: Arguments of op.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `tab` | string | Yes |  |  |  |

See also: [`op.shape`](cmd-op.md#op-shape), [`op.slice`](cmd-op.md#op-slice), [`op.table`](cmd-op.md#op-table), [`op.toTable`](cmd-op.md#op-totable).

## op.table

```text
op.table k=WHOLE value=WHOLE
```

Wavetable set.

Table: Arguments of op.table

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`op.slice`](cmd-op.md#op-slice), [`op.tab`](cmd-op.md#op-tab), [`op.toTable`](cmd-op.md#op-totable), [`op.trick`](cmd-op.md#op-trick).

## op.toTable

```text
op.toTable k=WHOLE
```

Open the wavetable on the TABLE page.

Table: Arguments of op.toTable

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`op.tab`](cmd-op.md#op-tab), [`op.table`](cmd-op.md#op-table), [`op.trick`](cmd-op.md#op-trick), [`op.value`](cmd-op.md#op-value).

## op.trick

```text
op.trick k=WHOLE key=TEXT value=NUMBER
```

Ring: its sign flips with that operator, the STELLATE 84 way.

Table: Arguments of op.trick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 4 |  |  |

See also: [`op.table`](cmd-op.md#op-table), [`op.toTable`](cmd-op.md#op-totable), [`op.value`](cmd-op.md#op-value).

## op.value

```text
op.value k=WHOLE key=TEXT value=NUMBER
```

An operator setting.

Table: Arguments of op.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`op.toTable`](cmd-op.md#op-totable), [`op.trick`](cmd-op.md#op-trick).
