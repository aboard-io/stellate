# Operator commands

<!-- reference -->

A sound has four operators, A to D. Each one is a source: a wave, a recording, a voice, a modelled instrument, or a whole FM voice. These commands choose what an operator is and set its values.

The commands act on the selected sound: the sound of the selected track, or the selected pad when the track is in DRUMS. Use `track.select` first. The algorithm, which `sound.algo` sets, decides which operators are heard and which ones bend another.

The commands that start with `fm` work on an operator that holds a complete FM voice of six operators (`"FM6"`) or four (`"FM4"`). They also keep a bank of 32 voices beside the song. The commands that start with `cube` work on an operator that reads a cube of waves.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`cube.focus`](#cube-focus) | Shows the picture of a cube large over the page. |
| [`cube.make`](#cube-make) | Runs one of the four example scripts that compute a cube, adds the cube to the song and plays it on the selected operator. |
| [`cube.path`](#cube-path) | Starts a new path at the point where the operator stands in its cube. |
| [`cube.rec`](#cube-rec) | Arms the recording of a cube's point, or disarms it. |
| [`cube.try`](#cube-try) | Puts the selected operator on a cube, or on any wavetable set, and plays a note. |
| [`cube.view`](#cube-view) | Changes how the picture of a cube looks, or turns it. |
| [`cube.wander`](#cube-wander) | Makes a path of eight places that wanders around the operator's point in the cube, and comes back to it in a loop. |
| [`fm.bankSave`](#fm-banksave) | Saves the bank of 32 voices as a `.syx` file. |
| [`fm.export`](#fm-export) | Saves an FM voice as a `.syx` file, which the hardware synths of its kind can read. |
| [`fm.exportBank`](#fm-exportbank) | Saves a `.syx` file of 32 voices: your presets of this kind that are in the category of the sound. |
| [`fm.import`](#fm-import) | Opens the computer's file window to choose a `.syx` file, and puts its voices in the library as presets of your own. |
| [`fm.listen`](#fm-listen) | Starts to wait for an FM voice or bank sent over MIDI, and reads it into the library. |
| [`fm.name`](#fm-name) | Names an FM voice. |
| [`fm.op`](#fm-op) | Shows one operator inside the FM voice on the page. |
| [`fm.send`](#fm-send) | Sends an FM voice over MIDI to every connected output. |
| [`fm.slot`](#fm-slot) | Selects a slot of the bank of FM voices. |
| [`fm.slotHear`](#fm-slothear) | Puts the voice of a slot on the selected track and plays one note. |
| [`fm.slotMove`](#fm-slotmove) | Moves a voice one slot up or down the bank. |
| [`fm.slotName`](#fm-slotname) | Names the voice in a slot of the bank. |
| [`fm.slotSend`](#fm-slotsend) | Puts the voice of a slot on a track, without a note. |
| [`fm.slotStore`](#fm-slotstore) | Stores the FM voice of the selected sound in a slot of the bank. |
| [`fm.value`](#fm-value) | Sets one number of an FM voice. |
| [`fm.view`](#fm-view) | Chooses what the FM page shows. |
| [`fm.wide`](#fm-wide) | Opens an FM voice across the whole SOUND page, or puts the four cards back. |
| [`op.chorus`](#op-chorus) | Tunes the unison of an operator by a ratio in place of cents. |
| [`op.copy`](#op-copy) | Copies an operator to the one after it: A to B, B to C, C to D and D to A. |
| [`op.face`](#op-face) | Turns the card of a TABLE operator to its other side. |
| [`op.init`](#op-init) | Resets every value of an operator. |
| [`op.keep`](#op-keep) | Saves an operator in the library as an operator sound of your own. |
| [`op.kind`](#op-kind) | Chooses what an operator is. |
| [`op.live`](#op-live) | Switches an operator between its voice design and the waves printed from it. |
| [`op.modular`](#op-modular) | Turns an operator into a modular synth: it builds one of the ready racks, prints its waves and plays the rack itself on each note. |
| [`op.morph`](#op-morph) | Turns the AUTOMORPH of a TABLE operator on or off. |
| [`op.morphAxis`](#op-morphaxis) | Chooses the axis of the set along which the envelope moves the operator. |
| [`op.morphDepth`](#op-morphdepth) | Sets how far the envelope moves the operator through its set. |
| [`op.morphMode`](#op-morphmode) | Chooses what moves a TABLE operator through its wavetable set. |
| [`op.partial`](#op-partial) | Sets how loud one partial of a drawn additive sound is. |
| [`op.rack`](#op-rack) | Opens the rack that an operator plays on the DESIGN page, with its modules, knobs and cables. |
| [`op.rackKnob`](#op-rackknob) | Turns one of the knobs that a rack gives to its operator. |
| [`op.resynth`](#op-resynth) | Analyses the recording of an ADD operator, and keeps its partials in the song so that you can change them. |
| [`op.rsPartial`](#op-rspartial) | Sets how loud one partial of an analysed recording is. |
| [`op.sample`](#op-sample) | Chooses the recorded instrument that an operator plays. |
| [`op.select`](#op-select) | Selects an operator. |
| [`op.shape`](#op-shape) | Puts an operator on a wavetable set, and on one of the waves in it. |
| [`op.slice`](#op-slice) | Chooses which slice of a chopped recording an operator plays. |
| [`op.tab`](#op-tab) | Shows the sound of an operator on its card, or its own mangles. |
| [`op.table`](#op-table) | Chooses the wavetable set of an operator by its number. |
| [`op.toTable`](#op-totable) | Opens the wavetable set of an operator on the TABLE page, and selects the operator. |
| [`op.trick`](#op-trick) | Ties the wave of an operator to another operator, as sound chips do. |
| [`op.value`](#op-value) | Sets one value of an operator. |

## cube.focus

```text
cube.focus id=TEXT
```

Shows the picture of a cube large over the page. Used again, it puts the page back.

Table: Arguments of cube.focus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the cube's picture on the page, such as `"tb.k.wire"` for the one on TABLE. |

```spl alone
go.table
cube.focus id="tb.k.wire"
```

The song does not change.

See also: [`cube.view`](cmd-op.md#cube-view), [`table.view`](cmd-table.md#table-view).

## cube.make

```text
cube.make script=TEXT
```

Runs one of the four example scripts that compute a cube, adds the cube to the song and plays it on the selected operator.

Table: Arguments of cube.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `script` | string | Yes |  |  | `"examples/cube-glass"`, `"examples/cube-pipe"`, `"examples/cube-tide"` or `"examples/cube-gravel"`. |

Needs: a track that is not in AUDIO.

```spl alone
track.select t=2
cube.make script="examples/cube-glass"
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "GLASS"
song.tables length: was 0, now 1
```

See also: [`cube.try`](cmd-op.md#cube-try), [`table.put`](cmd-table.md#table-put), [A sound with three directions](../cubes.md#build-your-own).

## cube.path

```text
cube.path k=WHOLE
```

Starts a new path at the point where the operator stands in its cube. The path has one place, and `paths.addPlace` adds more.

Table: Arguments of cube.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: a TABLE operator, and fewer than 4 paths on the sound. Changes: the song's library of paths, the paths of the sound, and `drive` of the operator.

```spl alone
track.select t=2
op.shape k=0 table="ANALOG CUBE"
cube.path k=0
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`cube.wander`](cmd-op.md#cube-wander), [`paths.new`](cmd-paths.md#paths-new), [Modulation](../modulation.md#a-walk-through-places).

## cube.rec

```text
cube.rec id=TEXT
```

Arms the recording of a cube's point, or disarms it. While it is armed, the next drag of the point becomes a path that loops.

Table: Arguments of cube.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the cube's picture on the page, such as `"tb.k.wire"` for the one on TABLE. |

```spl alone
track.select t=2
go.table
cube.rec id="tb.k.wire"
```

The song does not change.

See also: [`paths.record`](cmd-paths.md#paths-record), [`cube.view`](cmd-op.md#cube-view).

## cube.try

```text
cube.try name=TEXT [lfo=TRUE]
```

Puts the selected operator on a cube, or on any wavetable set, and plays a note.

Table: Arguments of cube.try

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the set. `"HARMONY"` opens the CHORDS page in place of a set. |
| `lfo` | true or false | No |  |  | `true` gives the set to LFO 1 as its shape, in place of the operator. |

Needs: a track that is not in AUDIO.

```spl alone
track.select t=2
cube.try name="HORN CUBE"
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "HORN CUBE"
```

See also: [`op.shape`](cmd-op.md#op-shape), [`cube.make`](cmd-op.md#cube-make), [A sound with three directions](../cubes.md).

## cube.view

```text
cube.view id=TEXT [v=TEXT] [yaw=NUMBER] [pitch=NUMBER]
```

Changes how the picture of a cube looks, or turns it.

Table: Arguments of cube.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the cube's picture on the page, such as `"tb.k.wire"` for the one on TABLE. |
| `v` | string | No |  |  | The picture: `"wire"`, `"slices"`, `"frames"`, `"ribbon"` or `"torus"`. Without it, the picture stays the same kind. |
| `yaw` | number | No |  |  | The turn around the upright axis. |
| `pitch` | number | No |  |  | The tilt. |

```spl alone
go.table
cube.view id="tb.k.wire" v="slices"
```

The song does not change.

See also: [`cube.focus`](cmd-op.md#cube-focus), [`table.view`](cmd-table.md#table-view).

## cube.wander

```text
cube.wander k=WHOLE [seed=WHOLE]
```

Makes a path of eight places that wanders around the operator's point in the cube, and comes back to it in a loop. Each use with no seed gives another path.

Table: Arguments of cube.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `seed` | whole number | No |  |  | A number that chooses the path. The same number gives the same path. Without it, the time chooses. |

Needs: a TABLE operator, and fewer than 4 paths on the sound. Changes: the song's library of paths, the paths of the sound, and `drive` of the operator.

```spl alone
track.select t=2
op.shape k=0 table="ANALOG CUBE"
cube.wander k=0 seed=7
```

```result
song.tracks[2].patch.ops[0].drive: added 1
song.tracks[2].patch.paths: added a list of 1
song.paths: added a list of 1
```

See also: [`cube.path`](cmd-op.md#cube-path), [`paths.lay`](cmd-paths.md#paths-lay), [A sound with three directions](../cubes.md#a-walk-through-it).

## fm.bankSave

```text
fm.bankSave
```

Saves the bank of 32 voices as a `.syx` file.

```spl alone
track.select t=2
fm.bankSave
```

The song does not change.

See also: [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.slotStore`](cmd-op.md#fm-slotstore).

## fm.export

```text
fm.export k=WHOLE
```

Saves an FM voice as a `.syx` file, which the hardware synths of its kind can read.

Table: Arguments of fm.export

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.export k=0
```

The song does not change.

See also: [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.send`](cmd-op.md#fm-send), [`fm.import`](cmd-op.md#fm-import).

## fm.exportBank

```text
fm.exportBank k=WHOLE
```

Saves a `.syx` file of 32 voices: your presets of this kind that are in the category of the sound. With no such presets, the voice of the operator is the first.

Table: Arguments of fm.exportBank

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.exportBank k=0
```

The song does not change.

See also: [`fm.export`](cmd-op.md#fm-export), [`fm.bankSave`](cmd-op.md#fm-banksave).

## fm.import

```text
fm.import
```

Opens the computer's file window to choose a `.syx` file, and puts its voices in the library as presets of your own.

Needs: a person to choose the file. A script cannot name it.

This command has no example here. It opens the computer's file window, and a script cannot choose the file.

See also: [`fm.export`](cmd-op.md#fm-export), [`fm.listen`](cmd-op.md#fm-listen), [Files, sharing and exports](../files.md).

## fm.listen

```text
fm.listen
```

Starts to wait for an FM voice or bank sent over MIDI, and reads it into the library. Used again, it stops.

Needs: a MIDI input, and the browser's permission to use MIDI.

```spl alone
fm.listen
```

The song does not change.

See also: [`fm.send`](cmd-op.md#fm-send), [`fm.import`](cmd-op.md#fm-import).

## fm.name

```text
fm.name k=WHOLE value=TEXT
```

Names an FM voice. The name is a part of the voice and goes into its file.

Table: Arguments of fm.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | string | Yes |  |  | The name, up to 10 characters. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.name k=0 value="GLASS KEYS"
```

```result
song.tracks[2].patch.ops[0].fm[145]: was 73, now 71
song.tracks[2].patch.ops[0].fm[146]: was 78, now 76
song.tracks[2].patch.ops[0].fm[147]: was 73, now 65
song.tracks[2].patch.ops[0].fm[148]: was 84, now 83
and 6 more changes
```

See also: [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.export`](cmd-op.md#fm-export).

## fm.op

```text
fm.op k=WHOLE op=WHOLE
```

Shows one operator inside the FM voice on the page.

Table: Arguments of fm.op

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `op` | whole number | Yes |  |  | The operator of the FM voice, counted from 1: up to 6 in FM6 and up to 4 in FM4. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.op k=0 op=2
```

The song does not change.

See also: [`fm.value`](cmd-op.md#fm-value), [`fm.wide`](cmd-op.md#fm-wide).

## fm.send

```text
fm.send k=WHOLE
```

Sends an FM voice over MIDI to every connected output.

Table: Arguments of fm.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an FM6 or FM4 operator, a MIDI output, and the browser's permission to use MIDI.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.send k=0
```

The song does not change.

See also: [`fm.export`](cmd-op.md#fm-export), [`fm.listen`](cmd-op.md#fm-listen).

## fm.slot

```text
fm.slot i=WHOLE
```

Selects a slot of the bank of FM voices.

Table: Arguments of fm.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |

```spl alone
track.select t=2
fm.view v=2
fm.slot i=4
```

The song does not change.

See also: [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.view`](cmd-op.md#fm-view).

## fm.slotHear

```text
fm.slotHear i=WHOLE
```

Puts the voice of a slot on the selected track and plays one note.

Table: Arguments of fm.slotHear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |

Needs: a track that is not in DRUMS. Changes: the FM operator of the sound. When there is none, operator A becomes one.

```spl alone
track.select t=2
fm.slotHear i=3
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FM6"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].fm: added a list of 155
```

See also: [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.slot`](cmd-op.md#fm-slot).

## fm.slotMove

```text
fm.slotMove i=WHOLE d=WHOLE
```

Moves a voice one slot up or down the bank. It changes places with the voice that is there.

Table: Arguments of fm.slotMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |
| `d` | whole number | Yes | -1 or 1 |  | -1 for up, 1 for down. |

```spl alone
track.select t=2
fm.slotMove i=0 d=1
```

The song does not change.

See also: [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotName`](cmd-op.md#fm-slotname).

## fm.slotName

```text
fm.slotName i=WHOLE value=TEXT
```

Names the voice in a slot of the bank.

Table: Arguments of fm.slotName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |
| `value` | string | Yes |  |  | The name, up to 10 characters. |

> **Note:** The bank is not a part of the song. Save it with `fm.bankSave`.

```spl alone
track.select t=2
fm.slotName i=0 value="GLASS KEYS"
```

The song does not change.

See also: [`fm.name`](cmd-op.md#fm-name), [`fm.bankSave`](cmd-op.md#fm-banksave).

## fm.slotSend

```text
fm.slotSend i=WHOLE [t=WHOLE]
```

Puts the voice of a slot on a track, without a note.

Table: Arguments of fm.slotSend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a track that is not in DRUMS.

```spl alone
fm.slotSend i=0 t=2
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FM6"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].fm: added a list of 155
```

See also: [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotStore`](cmd-op.md#fm-slotstore).

## fm.slotStore

```text
fm.slotStore i=WHOLE
```

Stores the FM voice of the selected sound in a slot of the bank. It replaces the voice that was there.

Table: Arguments of fm.slotStore

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The slot of the bank, counted from 0. There are 32. |

Needs: an FM operator of the same kind as the bank, FM6 or FM4.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.slotStore i=0
```

The song does not change.

See also: [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.bankSave`](cmd-op.md#fm-banksave).

## fm.value

```text
fm.value k=WHOLE i=WHOLE value=NUMBER
```

Sets one number of an FM voice.

Table: Arguments of fm.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `i` | whole number | Yes | 0 to 154 in FM6 |  | The place of the number in the voice, counted from 0, in the order of the voice's file. In FM6, 134 is the algorithm, 135 is the feedback, and 121 is the level of operator 1. |
| `value` | number | Yes | 0 to 127 |  | The new value. Most numbers of FM6 go from 0 to 99, and an algorithm from 0 to 31. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.value k=0 i=134 value=4
```

```result
song.tracks[2].patch.ops[0].fm[134]: was 0, now 4
```

See also: [`fm.op`](cmd-op.md#fm-op), [`fm.view`](cmd-op.md#fm-view), [`op.kind`](cmd-op.md#op-kind).

## fm.view

```text
fm.view v=WHOLE
```

Chooses what the FM page shows.

Table: Arguments of fm.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 2 |  | 0 shows the envelopes, levels and pitches. 1 shows the scaling over the keyboard and the velocity. 2 shows the bank of 32 voices. |

```spl alone
track.select t=2
fm.view v=2
```

The song does not change.

See also: [`fm.op`](cmd-op.md#fm-op), [`fm.slot`](cmd-op.md#fm-slot).

## fm.wide

```text
fm.wide k=WHOLE
```

Opens an FM voice across the whole SOUND page, or puts the four cards back.

Table: Arguments of fm.wide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an FM6 or FM4 operator.

```spl alone
track.select t=2
op.kind k=0 type="FM6"
fm.wide k=0
```

The song does not change.

See also: [`fm.op`](cmd-op.md#fm-op), [`fm.view`](cmd-op.md#fm-view).

## op.chorus

```text
op.chorus k=WHOLE value=NUMBER
```

Tunes the unison of an operator by a ratio in place of cents. An operator with one voice gets a second.

Table: Arguments of op.chorus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | number | Yes | 0 to 8 |  | The ratio between the voices. 1.005 thickens the sound, and 2.01 rings like a bell. 0 turns it off, and the setting `detune` tunes the unison again. |

Needs: a kind of operator that has a unison.

```spl alone
track.select t=2
op.chorus k=0 value=1.005
```

```result
song.tracks[2].patch.ops[0].chorus: added 1.005
```

See also: [`op.value`](cmd-op.md#op-value).

## op.copy

```text
op.copy k=WHOLE
```

Copies an operator to the one after it: A to B, B to C, C to D and D to A. The copy replaces what was there.

Table: Arguments of op.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

```spl alone
track.select t=2
op.copy k=0
```

```result
song.tracks[2].patch.ops[1].type: was "OFF", now "TABLE"
song.tracks[2].patch.ops[1].pos: was 0, now 85
song.tracks[2].patch.ops[1].table: was "SAW", now "BASICS"
song.tracks[2].patch.ops[1].posY: was 0, now 64
and 2 more changes
```

See also: [`op.init`](cmd-op.md#op-init), [`op.kind`](cmd-op.md#op-kind).

## op.face

```text
op.face k=WHOLE v=WHOLE
```

Turns the card of a TABLE operator to its other side.

Table: Arguments of op.face

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `v` | whole number | Yes |  |  | 0 shows the pitch, the unison, the pan and the volume envelope. 1 shows the place in the set and what moves it. |

Needs: a TABLE operator.

```spl alone
track.select t=2
op.face k=0 v=1
```

The song does not change.

See also: [`op.tab`](cmd-op.md#op-tab), [`op.toTable`](cmd-op.md#op-totable).

## op.init

```text
op.init k=WHOLE
```

Resets every value of an operator. It keeps its kind and its mangles.

Table: Arguments of op.init

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Changes: the values, the envelope and the wavetable path of the operator.

```spl alone
track.select t=2
op.value k=0 key="unison" value=4
op.init k=0
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].unison: was 4, now 1
song.tracks[2].patch.ops[0].table: was "BASICS", now "SAW"
song.tracks[2].patch.ops[0].posY: was 64, now 0
and 2 more changes
```

See also: [`sound.init`](cmd-sound.md#sound-init), [`op.kind`](cmd-op.md#op-kind).

## op.keep

```text
op.keep k=WHOLE value=TEXT
```

Saves an operator in the library as an operator sound of your own. The library lists it under USER.

Table: Arguments of op.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | string | Yes |  |  | The name, up to 14 characters. Without it, the page asks for a name. |

Needs: an operator of a modelled kind, such as PIANO, WIND, BRASS, GUITAR or STRUCK.

```spl alone
track.select t=2
op.kind k=0 type="PIANO"
op.keep k=0 value="DARK PIANO"
```

The song does not change.

See also: [`sound.keep`](cmd-sound.md#sound-keep), [`preset.load`](cmd-sound.md#preset-load), [Instruments made of parts](../models.md).

## op.kind

```text
op.kind k=WHOLE type=TEXT
```

Chooses what an operator is. [Operator kinds](ref-operators.md) lists them all.

Table: Arguments of op.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `type` | string | Yes |  |  | The kind: `"OFF"`, `"OSC"`, `"TABLE"`, `"FM"`, `"NOISE"`, `"PLUCK"`, `"SAMPLE"`, `"VOICE"`, `"DRUM"`, `"ADD"`, `"FM6"`, `"PIANO"` and others. |

> **Note:** `"OSC"` gives a TABLE operator on the set BASICS, where the plain waves are. `"NOISE"` gives one on the set NOISE.

```spl alone
track.select t=2
op.kind k=1 type="PLUCK"
```

```result
song.tracks[2].patch.ops[1].type: was "OFF", now "PLUCK"
```

See also: [`op.value`](cmd-op.md#op-value), [`sound.algo`](cmd-sound.md#sound-algo), [`op.init`](cmd-op.md#op-init), [`op.shape`](cmd-op.md#op-shape).

## op.live

```text
op.live k=WHOLE
```

Switches an operator between its voice design and the waves printed from it. Live, the design runs as the note sounds, and its knobs can move.

Table: Arguments of op.live

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: a TABLE operator on a set that was printed from a voice design with no DELAY.

> **Note:** The printed waves cost the computer less.

```spl alone
track.select t=2
op.modular k=0 name="acid-box"
op.live k=0
```

```result
song.tracks[2].patch.ops[0].live: was 1, now 0
```

See also: [`op.modular`](cmd-op.md#op-modular), [`op.rack`](cmd-op.md#op-rack).

## op.modular

```text
op.modular k=WHOLE name=TEXT
```

Turns an operator into a modular synth: it builds one of the ready racks, prints its waves and plays the rack itself on each note.

Table: Arguments of op.modular

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `name` | string | Yes |  |  | The name of the rack's file, such as `"acid-box"`, `"dnb-rig"`, `"east"` or `"west"`. |

Changes: the operator, its envelope, the song's wavetable sets and its voice designs.

```spl alone
track.select t=2
op.modular k=0 name="acid-box"
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 60
song.tracks[2].patch.ops[0].table: was "BASICS", now "ACID BOX"
and 3 more changes
```

See also: [`op.rackKnob`](cmd-op.md#op-rackknob), [`op.rack`](cmd-op.md#op-rack), [`op.live`](cmd-op.md#op-live).

## op.morph

```text
op.morph k=WHOLE
```

Turns the AUTOMORPH of a TABLE operator on or off. On, each note follows the path that the TABLE page shows.

Table: Arguments of op.morph

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: a TABLE operator.

```spl alone
track.select t=2
op.morph k=0
```

```result
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.mode: added "AUTO"
```

See also: [`morph.on`](cmd-sound.md#morph-on), [`op.morphMode`](cmd-op.md#op-morphmode), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint).

## op.morphAxis

```text
op.morphAxis k=WHOLE value=WHOLE
```

Chooses the axis of the set along which the envelope moves the operator.

Table: Arguments of op.morphAxis

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes | 0 to 2 |  | 0 for X, 1 for Y, 2 for Z. |

Needs: a TABLE operator with `op.morphMode` at 1.

```spl alone
track.select t=2
op.morphMode k=0 value=1
op.morphAxis k=0 value=1
```

```result
song.tracks[2].patch.ops[0].morph.axis: was "X", now "Y"
```

See also: [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphMode`](cmd-op.md#op-morphmode).

## op.morphDepth

```text
op.morphDepth k=WHOLE value=WHOLE
```

Sets how far the envelope moves the operator through its set.

Table: Arguments of op.morphDepth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes | -100 to 100 % |  | The distance at the top of the envelope, in percent of the set. Less than 0 moves it back. |

Needs: a TABLE operator with `op.morphMode` at 1.

```spl alone
track.select t=2
op.morphMode k=0 value=1
op.morphDepth k=0 value=60
```

```result
song.tracks[2].patch.ops[0].morph.depth: was 100, now 60
```

See also: [`op.morphMode`](cmd-op.md#op-morphmode), [`op.morphAxis`](cmd-op.md#op-morphaxis).

## op.morphMode

```text
op.morphMode k=WHOLE value=WHOLE
```

Chooses what moves a TABLE operator through its wavetable set.

Table: Arguments of op.morphMode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes | 0 to 2 |  | 0 is OFF, 1 is ENV, an envelope for each note, and 2 is AUTO, the path on the TABLE page. |

Needs: a TABLE operator.

```spl alone
track.select t=2
op.morphMode k=0 value=1
```

```result
song.tracks[2].patch.ops[0].morph.on: was 0, now 1
song.tracks[2].patch.ops[0].morph.mode: added "ENV"
song.tracks[2].patch.ops[0].morph.env: added {"a":0,"d":2000,"s":40,"r":300}
song.tracks[2].patch.ops[0].morph.depth: added 100
```

See also: [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphAxis`](cmd-op.md#op-morphaxis), [`op.morph`](cmd-op.md#op-morph).

## op.partial

```text
op.partial h=WHOLE k=WHOLE value=WHOLE
```

Sets how loud one partial of a drawn additive sound is.

Table: Arguments of op.partial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes | 0 to 15 |  | The partial, counted from 0. 0 is the note itself, and 1 is an octave up. |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes | 0 to 100 |  | The level. |

Needs: an ADD operator that plays drawn partials.

```spl alone
track.select t=2
op.kind k=0 type="ADD"
op.partial k=0 h=2 value=70
```

```result
song.tracks[2].patch.ops[0].partials[2]: was 0, now 70
```

See also: [`op.rsPartial`](cmd-op.md#op-rspartial), [`table.harmonics`](cmd-table.md#table-harmonics), [A sound from four operators](../sound.md#sixteen-sines).

## op.rack

```text
op.rack k=WHOLE
```

Opens the rack that an operator plays on the DESIGN page, with its modules, knobs and cables.

Table: Arguments of op.rack

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an operator that plays a voice design, which `op.modular` makes.

```spl alone
track.select t=2
op.modular k=0 name="acid-box"
op.rack k=0
```

The song does not change.

See also: [`op.modular`](cmd-op.md#op-modular), [`op.rackKnob`](cmd-op.md#op-rackknob).

## op.rackKnob

```text
op.rackKnob k=WHOLE n=WHOLE value=WHOLE
```

Turns one of the knobs that a rack gives to its operator.

Table: Arguments of op.rackKnob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `n` | whole number | Yes | 1 to 3 |  | The knob: 1, 2 or 3 for the second, third and fourth knob of the rack. The first one is the pitch. |
| `value` | whole number | Yes | 0 to 100 |  | The new place of the knob. |

Needs: an operator that plays a voice design, which `op.modular` makes.

```spl alone
track.select t=2
op.modular k=0 name="acid-box"
op.rackKnob k=0 n=1 value=80
```

```result
song.micro[0].graph.defaults[1]: was 50, now 80
song.micro[0].defaults[1]: was 50, now 80
```

See also: [`op.modular`](cmd-op.md#op-modular), [`op.rack`](cmd-op.md#op-rack).

## op.resynth

```text
op.resynth k=WHOLE
```

Analyses the recording of an ADD operator, and keeps its partials in the song so that you can change them. Used again, it goes back to the partials as found.

Table: Arguments of op.resynth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: an ADD operator with `wave` at 1, which is RESYNTH, and a recording.

This command has no example here. The analysis needs the sound engine, which the machine that makes this page does not have.

See also: [`op.rsPartial`](cmd-op.md#op-rspartial), [`op.sample`](cmd-op.md#op-sample), [`op.partial`](cmd-op.md#op-partial).

## op.rsPartial

```text
op.rsPartial h=WHOLE k=WHOLE value=WHOLE
```

Sets how loud one partial of an analysed recording is. The partial keeps its own rise and fall.

Table: Arguments of op.rsPartial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes | 0 to 16 |  | The partial, counted from 0, or 16 for the noise between the partials. |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes | 0 to 100 |  | The level at the loudest moment of the partial. |

Needs: an ADD operator that `op.resynth` analysed.

This command has no example here. It needs the partials that the sound engine finds, and the machine that makes this page has no engine.

See also: [`op.resynth`](cmd-op.md#op-resynth), [`op.partial`](cmd-op.md#op-partial).

## op.sample

```text
op.sample group=TEXT k=WHOLE
```

Chooses the recorded instrument that an operator plays.

Table: Arguments of op.sample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | Yes |  |  | The name of the instrument, as the SAMPLE page lists it, such as `"CELLO"`. |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

> **Note:** The kind of the operator does not change. Use `op.kind` with `"SAMPLE"` first.

```spl alone
track.select t=2
op.kind k=0 type="SAMPLE"
op.sample k=0 group="CELLO"
```

```result
song.tracks[2].patch.ops[0].sample: was "", now "CELLO"
```

See also: [`sample.use`](cmd-sample.md#sample-use), [`op.kind`](cmd-op.md#op-kind), [Samples and slices](../samples.md).

## op.select

```text
op.select k=WHOLE
```

Selects an operator. The commands for its wavetable path act on the selected one.

Table: Arguments of op.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

```spl alone
track.select t=2
op.select k=1
```

The song does not change.

See also: [`op.kind`](cmd-op.md#op-kind), [`morph.on`](cmd-sound.md#morph-on).

## op.shape

```text
op.shape k=WHOLE table=TEXT [x=WHOLE]
```

Puts an operator on a wavetable set, and on one of the waves in it. An operator of another kind becomes a TABLE operator.

Table: Arguments of op.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `table` | string | Yes |  |  | The name of the set, such as `"BASICS"`, or `"CHIP RAM"` for the waves drawn on the CHIP page. |
| `x` | whole number | No |  |  | The wave in the set, counted from 0. In `"BASICS"`, 0 is the sine, and 2 is the saw. Without it, the place in the set stays. |

```spl alone
track.select t=2
op.shape k=0 table="BASICS" x=3
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 127
```

See also: [`op.table`](cmd-op.md#op-table), [`op.kind`](cmd-op.md#op-kind), [`table.use`](cmd-table.md#table-use).

## op.slice

```text
op.slice k=WHOLE value=WHOLE
```

Chooses which slice of a chopped recording an operator plays.

Table: Arguments of op.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes |  |  | 0 plays all of the recording. 1 plays a slice for each key. 2 plays the first slice on every key, 3 the second, and so on. |

Needs: a SAMPLE operator with slices, which `sample.toKeys` makes.

```spl alone
track.select t=2
sample.audition group="CELLO"
sample.chop how="8 PARTS"
sample.toKeys
op.slice k=0 value=3
```

```result
song.tracks[2].patch.ops[0].slice: was -2, now 1
```

See also: [`sample.chop`](cmd-sample.md#sample-chop), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [Samples and slices](../samples.md#cut-it-up).

## op.tab

```text
op.tab k=WHOLE tab=TEXT
```

Shows the sound of an operator on its card, or its own mangles.

Table: Arguments of op.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `tab` | string | Yes |  |  | `"SOUND"` or `"MANGLE"`. |

Needs: for `"MANGLE"`, an operator that is not OFF, on a track that is not in DRUMS.

```spl alone
track.select t=2
op.tab k=0 tab="MANGLE"
```

The song does not change.

See also: [`op.select`](cmd-op.md#op-select), [`mangles`](lib-presets.md#mangles).

## op.table

```text
op.table k=WHOLE value=WHOLE
```

Chooses the wavetable set of an operator by its number. `op.shape` takes the name.

Table: Arguments of op.table

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | Yes |  |  | The place in the list of sets, counted from 0. [Wavetable sets](ref-wavetables.md) lists them, and the song's own sets come last. |

Needs: a TABLE or VECTOR operator.

```spl alone
track.select t=2
op.table k=0 value=30
```

```result
song.tracks[2].patch.ops[0].table: was "BASICS", now "RESO SWEEP"
```

See also: [`op.shape`](cmd-op.md#op-shape), [`op.toTable`](cmd-op.md#op-totable), [`table.set`](cmd-table.md#table-set).

## op.toTable

```text
op.toTable k=WHOLE
```

Opens the wavetable set of an operator on the TABLE page, and selects the operator.

Table: Arguments of op.toTable

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |

Needs: a TABLE operator.

```spl alone
track.select t=2
op.toTable k=0
```

The song does not change.

See also: [`op.table`](cmd-op.md#op-table), [`table.set`](cmd-table.md#table-set), [`table.view`](cmd-table.md#table-view).

## op.trick

```text
op.trick k=WHOLE key=TEXT value=NUMBER
```

Ties the wave of an operator to another operator, as sound chips do.

Table: Arguments of op.trick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `key` | string | Yes |  |  | `"sync"` starts the wave again each time the other operator completes a cycle. `"ring"` flips its sign with the other operator. |
| `value` | number | Yes | 0 to 4 |  | The other operator: 1 for A to 4 for D. 0 turns the trick off. |

```spl alone
track.select t=2
op.kind k=1 type="OSC"
op.trick k=1 key="sync" value=1
```

```result
song.tracks[2].patch.ops[1].sync: added 1
```

See also: [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`sound.algo`](cmd-sound.md#sound-algo).

## op.value

```text
op.value k=WHOLE key=TEXT value=NUMBER
```

Sets one value of an operator.

Table: Arguments of op.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `key` | string | Yes |  |  | The setting, such as `"level"`, `"ratio"`, `"fine"`, `"fb"`, `"unison"`, `"detune"`, `"pan"`, `"vel"`, `"pos"` or `"start"`. |
| `value` | number | Yes |  |  | The new value, in the unit of the setting. |

> **Note:** Most settings go from 0 to 100: `level`, `fb`, `vel`, `damp`, `snap`, `breath`, `sub` and `dens`. `pan` and `bend` go from -100 to 100, and `pmod` from 0 to 200.

> **Note:** The pitch: `ratio` is a place in a list, and 3 is the note itself. The tuning: `fine` is -50 to 50 cents, `coarse` is -48 to 48 semitones, and `hz` is 10 to 8000.

> **Note:** `fixed` at 1 plays the pitch `hz` on every key. `keytrack` at 0 stops the pitch from following the keys.

> **Note:** The unison: `unison` is 1 to 8 voices, and `detune` is 0 to 100.

> **Note:** A wavetable: `pos`, `posY` and `posZ` are 0 to 127. `drive` is the path that moves the point, 1 to 4, or 0 for none.

> **Note:** A recording: `start` is 0 to 100 percent, `rev` at 1 plays it backward, and `root` is the key of its own pitch.

```spl alone
track.select t=2
op.value k=0 key="unison" value=4
```

```result
song.tracks[2].patch.ops[0].unison: was 1, now 4
```

See also: [`op.kind`](cmd-op.md#op-kind), [`op.chorus`](cmd-op.md#op-chorus), [`env.value`](cmd-modulation.md#env-value).

## Related topics

- [A sound from four operators](../sound.md)
- [A sound with three directions](../cubes.md)
- [Instruments made of parts](../models.md)
